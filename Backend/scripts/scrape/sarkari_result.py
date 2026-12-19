#!/usr/bin/env python3
"""LLM-powered Sarkari Result job scraper and agent.

Install deps once:
  pip install requests beautifulsoup4 openai python-dotenv

Requires llm_cost.py in the same folder (tracks token usage and cost).

Set GROQ_API_KEY, OPENAI_API_KEY, or OLLAMA_API_KEY in Backend/.env
(see Backend/scripts/scrape/.env.example), then run:
  python sarkariresult.py              # LLM extracts every job page (default)
  python sarkariresult.py --chat       # ask questions about jobs
  python sarkariresult.py --ask "..."  # one-shot question
  python sarkariresult.py --rules      # HTML parsing only, no LLM

Groq Cloud defaults to openai/gpt-oss-120b, then qwen/qwen3.8-27b,
then openai/gpt-oss-20b. Set GROQ_MODEL to override the primary model.
Rerun with --resume to continue an interrupted batch from its checkpoint.

Output: ../data/jobs_master.json
"""

from __future__ import annotations

import argparse
import itertools
import json
import os
import re
import sys
import threading
import time
from collections import Counter
from datetime import date, datetime, timezone
from html import unescape
from pathlib import Path
from typing import Any, Callable
from urllib.parse import urljoin, urlparse

import requests
from bs4 import BeautifulSoup, Tag

from llm_cost import (
    LLMUsageTracker,
    ModelFallbackExhausted,
    chat_completion,
    format_llm_cost,
    print_llm_cost,
)
from scraper_checkpoint import JobCheckpoint

# ---------------------------------------------------------------------------
# Config
# ---------------------------------------------------------------------------

SOURCE_URL = "https://sarkariresult.com.cm/latest-jobs/"
USER_AGENT = (
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
)
MASTER_OUT = Path(__file__).resolve().parents[1] / "data" / "jobs_master.json"
SPINNER_FRAMES = "◐◓◑◒"
MAX_TOOL_ROUNDS = 8
MAX_LLM_PAGE_CHARS = 14_000
ALLOWED_HOSTS = {"sarkariresult.com.cm", "www.sarkariresult.com.cm"}
LISTING_PAGES = {
    "latest-jobs": SOURCE_URL,
    "admit-card": "https://sarkariresult.com.cm/admit-card/",
    "result": "https://sarkariresult.com.cm/result/",
    "admission": "https://sarkariresult.com.cm/admission/",
    "syllabus": "https://sarkariresult.com.cm/syllabus/",
    "answer-key": "https://sarkariresult.com.cm/answer-key/",
}

POSTS_RE = re.compile(r"\(([\d,]+)\s+[Pp]osts?\)", re.UNICODE)
LAST_DATE_RE = re.compile(r"(?:–|-)?\s*Last Date:\s*(.+)$", re.IGNORECASE)
STATUS_MARKERS = ("Start", "Date Extend", "Link Active", "Last Date Today", "Updated")
SKIP_LINK_HOSTS = (
    "whatsapp.com", "t.me", "telegram", "instagram.com", "facebook.com",
    "youtube.com", "play.google.com", "x.com", "twitter.com",
)
SKIP_LINK_LABELS = {"check sarkari result", "sarkari result"}

MONTHS = {
    "january": 1, "february": 2, "march": 3, "april": 4, "may": 5, "june": 6,
    "july": 7, "august": 8, "september": 9, "october": 10, "november": 11, "december": 12,
}
DATE_RE = re.compile(
    r"(\d{1,2})\s+(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{4})",
    re.IGNORECASE,
)
YEAR_RE = re.compile(r"\b(19|20)\d{2}\b")
NORM_POSTS_RE = re.compile(r"([\d,]+)")
AGE_RE = re.compile(r"(\d+(?:\.\d+)?)")
FEE_RE = re.compile(r"₹\s*([\d,]+)")
ADVT_RE = re.compile(
    r"(?:Advt(?:isement)?\.?\s*No\.?\s*[:.]?\s*)([A-Za-z0-9][A-Za-z0-9 ./_-]{2,40})",
    re.IGNORECASE,
)
ORG_RE = re.compile(r"^(.+?)\s+(?:has released|have released|released a)", re.IGNORECASE)
AS_ON_RE = re.compile(r"as on\s+(\d{1,2}\s+[A-Za-z]+\s+\d{4})", re.IGNORECASE)

DATE_FIELD_RULES: list[tuple[str, tuple[str, ...]]] = [
    ("registration_start", ("form registration start", "registration start")),
    ("registration_end", ("form registration last", "registration last")),
    ("apply_start", ("online apply start", "application start", "form submission start")),
    ("apply_end", (
        "online apply last", "last date for apply", "last date to apply",
        "form submission last", "form complete last", "last date for apply online",
    )),
    ("fee_end", (
        "fee payment last", "last date for fee", "last date pay exam fee",
        "pay exam fee last", "last date for fee payment",
    )),
    ("correction_end", ("correction last", "last date correction", "form correction last", "correction date")),
    ("pre_exam", ("pre exam",)),
    ("mains_exam", ("mains exam", "tier-ii exam", "paper-ii exam")),
    ("exam", ("exam date", "tier-i exam", "paper-i exam", "pet exam")),
    ("admit_card", ("admit card", "pre admit card", "mains admit")),
    ("result", ("result", "merit list")),
]
LINK_TYPE_RULES: list[tuple[str, tuple[str, ...]]] = [
    ("correction", ("correction",)),
    ("syllabus", ("syllabus", "exam pattern", "prospectus")),
    ("notification", ("notification", "short notice", "date extend notice", "circle wise")),
    ("registration", ("registration",)),
    ("login", ("login",)),
    ("apply", ("apply online", "apply", "online form")),
    ("official_website", ("official website",)),
]
CATEGORY_TOKENS = {
    "general": ("general", "ur", "all category", "all candidates"),
    "obc": ("obc", "bc", "ebc"), "ews": ("ews",), "sc": ("sc",), "st": ("st",),
    "ph": ("ph", "pwd", "pwbd"), "female": ("female", "women"),
}


# ---------------------------------------------------------------------------
# HTTP + text helpers
# ---------------------------------------------------------------------------

def fetch_html(url: str, timeout: int = 60, retries: int = 3) -> str:
    headers = {
        "User-Agent": USER_AGENT,
        "Accept": "text/html,application/xhtml+xml",
        "Accept-Language": "en-US,en;q=0.9",
    }
    last_exc: Exception | None = None
    for attempt in range(retries):
        try:
            response = requests.get(url, headers=headers, timeout=timeout)
            response.raise_for_status()
            response.encoding = response.apparent_encoding or "utf-8"
            return response.text
        except (requests.Timeout, requests.ConnectionError) as exc:
            last_exc = exc
            if attempt < retries - 1:
                time.sleep(2**attempt)
    assert last_exc is not None
    raise last_exc


def as_text(value: object) -> str:
    """Coerce LLM/HTML field values to a plain string."""
    if value is None:
        return ""
    if isinstance(value, str):
        return value
    if isinstance(value, (int, float, bool)):
        return str(value)
    if isinstance(value, dict):
        for key in ("text", "value", "amount", "amount_text", "date"):
            if value.get(key) not in (None, ""):
                return as_text(value[key])
        parts = [as_text(v) for v in value.values() if v not in (None, "")]
        return " ".join(p for p in parts if p)
    if isinstance(value, list):
        return ", ".join(as_text(v) for v in value if v not in (None, ""))
    return str(value)


def clean_text(value: str) -> str:
    text = unescape(as_text(value)).replace("\xa0", " ")
    text = re.sub(r"\s+", " ", text).strip()
    return text.replace("–", "-").strip(" -")


class Spinner:
    def __init__(self, message: str = "Working") -> None:
        self.message = message
        self._stop = threading.Event()
        self._thread: threading.Thread | None = None
        self._tty: Any = None

    def __enter__(self) -> Spinner:
        self._tty = self._open_tty()
        self._write("\033[?25l")
        self._thread = threading.Thread(target=self._spin, daemon=True)
        self._thread.start()
        return self

    def __exit__(self, *_args: object) -> None:
        self._stop.set()
        if self._thread is not None:
            self._thread.join()
        self._write(f"\r\033[2K{self.message} done.\n\033[?25h")
        if self._tty not in {None, sys.stderr}:
            self._tty.close()

    def _open_tty(self) -> Any:
        for stream in (sys.stderr, sys.stdout):
            try:
                if stream.isatty():
                    return stream
            except Exception:
                continue
        try:
            return open("/dev/tty", "w", encoding="utf-8", buffering=1)
        except OSError:
            return sys.stderr

    def _write(self, text: str) -> None:
        target = self._tty or sys.stderr
        try:
            os.write(target.fileno(), text.encode("utf-8", errors="replace"))
        except OSError:
            target.write(text)
            target.flush()

    def _spin(self) -> None:
        for frame in itertools.cycle(SPINNER_FRAMES):
            if self._stop.is_set():
                break
            self._write(f"\r\033[2K{frame} {self.message}")
            if self._stop.wait(0.08):
                break


# ---------------------------------------------------------------------------
# Listing scrape
# ---------------------------------------------------------------------------

def extract_posts_from_title(title: str) -> int | None:
    match = POSTS_RE.search(title)
    return int(match.group(1).replace(",", "")) if match else None


def extract_status(title: str) -> list[str]:
    return [m for m in STATUS_MARKERS if m.lower() in title.lower()]


def _job_from_item(item: Tag, source_url: str) -> dict[str, Any] | None:
    if "latest-post-ad" in (item.get("class") or []):
        return None
    link = item.find("a")
    if not isinstance(link, Tag) or not link.get("href"):
        return None
    title = clean_text(link.get_text(" ", strip=True))
    if not title:
        return None
    date_node = item.select_one(".admit-card-date")
    last_date = clean_text(date_node.get_text(" ", strip=True)) if date_node else ""
    if not last_date:
        item_text = clean_text(item.get_text(" ", strip=True))
        date_match = LAST_DATE_RE.search(item_text)
        if date_match:
            last_date = clean_text(date_match.group(1))
    return {
        "title": title,
        "url": urljoin(source_url, str(link["href"])),
        "last_date": last_date or None,
        "posts": extract_posts_from_title(title),
        "status": extract_status(title),
    }


def parse_jobs(html: str, source_url: str) -> list[dict[str, Any]]:
    soup = BeautifulSoup(html, "html.parser")
    lists = soup.select("ul.latest-posts-last-date") or soup.select("ul.wp-block-latest-posts")
    if not lists:
        lists = soup.select(".sarkari-admit-card-list ul")
    if not lists:
        raise ValueError("Could not find a job list on the page.")

    jobs: list[dict[str, Any]] = []
    seen: set[str] = set()
    for job_list in lists:
        for item in job_list.find_all("li", recursive=False):
            if not isinstance(item, Tag):
                continue
            job = _job_from_item(item, source_url)
            if job and job["url"] not in seen:
                seen.add(job["url"])
                job["rank"] = len(jobs) + 1
                jobs.append(job)
    return jobs


def scrape_listing(url: str) -> dict[str, Any]:
    jobs = parse_jobs(fetch_html(url), source_url=url)
    return {
        "source": url,
        "scraped_at": datetime.now(timezone.utc).isoformat(),
        "count": len(jobs),
        "jobs": jobs,
    }


def search_jobs(jobs: list[dict[str, Any]], query: str) -> list[dict[str, Any]]:
    terms = [term for term in query.lower().split() if term]
    if not terms:
        return jobs
    matches: list[dict[str, Any]] = []
    for job in jobs:
        haystack = " ".join([
            job.get("title") or "",
            job.get("last_date") or "",
            " ".join(job.get("status") or []),
            job.get("url") or "",
        ]).lower()
        if all(term in haystack for term in terms):
            matches.append(job)
    return matches


# ---------------------------------------------------------------------------
# Job page detail extraction
# ---------------------------------------------------------------------------

def heading_list_items(soup: BeautifulSoup, heading: str) -> list[str]:
    needle = heading.lower()
    node = next(
        (tag for tag in soup.select("h3, h4, h5")
         if needle in clean_text(tag.get_text(" ", strip=True)).lower()),
        None,
    )
    if node is None:
        return []
    next_list = node.find_next(["ul", "ol"])
    if not isinstance(next_list, Tag):
        return []
    return [
        clean_text(item.get_text(" ", strip=True))
        for item in next_list.find_all("li")
        if clean_text(item.get_text(" ", strip=True))
    ]


def labeled_pairs(lines: list[str]) -> dict[str, str]:
    pairs: dict[str, str] = {}
    for line in lines:
        if ":" not in line:
            continue
        key, value = line.split(":", 1)
        key, value = clean_text(key), clean_text(value)
        if key and value:
            pairs[key] = value
    return pairs


def table_rows(table: Tag) -> list[list[str]]:
    rows: list[list[str]] = []
    for row in table.select("tr"):
        cells = [clean_text(c.get_text(" ", strip=True)) for c in row.select("th, td")]
        cells = [c for c in cells if c]
        if cells:
            rows.append(cells)
    return rows


def vacancy_and_eligibility(soup: BeautifulSoup) -> tuple[list[dict], list[dict]]:
    vacancies: list[dict] = []
    eligibility: list[dict] = []
    for table in soup.select("#content table"):
        rows = table_rows(table)
        if len(rows) < 2:
            continue
        header = " ".join(rows[0]).lower()
        if "no. of post" in header or "no of post" in header:
            for row in rows[1:]:
                if len(row) >= 2:
                    vacancies.append({"post_name": row[0], "posts": row[1]})
        elif "eligibility" in header:
            for row in rows[1:]:
                if len(row) >= 2:
                    eligibility.append({"post_name": row[0], "eligibility": row[1]})
    return vacancies, eligibility


def important_links(soup: BeautifulSoup, page_url: str) -> list[dict]:
    links: list[dict] = []
    seen: set[str] = set()
    for table in soup.select("#content table"):
        for row in table.select("tr"):
            cells = row.select("th, td")
            if len(cells) < 2:
                continue
            label = clean_text(cells[0].get_text(" ", strip=True))
            if (
                not label or len(label) > 80
                or label.lower() in SKIP_LINK_LABELS
                or label.lower().startswith("latest post")
            ):
                continue
            for anchor in cells[1].select("a[href]"):
                href = urljoin(page_url, str(anchor.get("href")))
                if not href.startswith("http") or href in seen:
                    continue
                if any(host in href.lower() for host in SKIP_LINK_HOSTS):
                    continue
                seen.add(href)
                links.append({
                    "label": label,
                    "action": clean_text(anchor.get_text(" ", strip=True)),
                    "url": href,
                })
    return links


def extract_job_details(html: str, url: str) -> dict:
    soup = BeautifulSoup(html, "html.parser")
    for tag in soup.select("script, style, noscript"):
        tag.decompose()

    content = soup.select_one("#content") or soup
    h1, h2 = soup.select_one("h1"), soup.select_one("h2")
    short = content.select_one(".short_Details")
    published = soup.select_one("time.entry-date")
    vacancies, eligibility = vacancy_and_eligibility(soup)

    total_posts = None
    for tag in soup.select("h5"):
        if "total post" in clean_text(tag.get_text()).lower():
            nxt = tag.find_next(["div", "p", "li"])
            if nxt:
                total_posts = clean_text(nxt.get_text(" ", strip=True))
            break

    return {
        "url": url,
        "title": clean_text(h1.get_text(" ", strip=True)) if h1 else "",
        "subtitle": clean_text(h2.get_text(" ", strip=True)) if h2 else "",
        "post_date": published.get("datetime") or clean_text(published.get_text()) if published else None,
        "short_details": clean_text(short.get_text(" ", strip=True)) if short else "",
        "important_dates": labeled_pairs(heading_list_items(soup, "Important Dates")),
        "application_fee": labeled_pairs(heading_list_items(soup, "Application Fee")),
        "age_limit": labeled_pairs(heading_list_items(soup, "Age Limit")),
        "total_posts": total_posts,
        "vacancies": vacancies,
        "eligibility": eligibility,
        "important_links": important_links(soup, url),
    }


# ---------------------------------------------------------------------------
# LLM client + extraction
# ---------------------------------------------------------------------------

def _load_env() -> None:
    try:
        from dotenv import load_dotenv

        load_dotenv(Path(__file__).resolve().parents[2] / ".env")
    except ImportError:
        pass


def _require_openai():
    try:
        from openai import OpenAI

        return OpenAI
    except ImportError as exc:
        raise SystemExit(
            "LLM mode requires: pip install openai python-dotenv\n"
            "Or pass --rules to scrape without an LLM."
        ) from exc


def resolve_client() -> tuple[Any, str]:
    _load_env()
    OpenAI = _require_openai()

    openai_key = os.getenv("OPENAI_API_KEY")
    openai_base = os.getenv("OPENAI_API_BASE") or os.getenv("OPENAI_BASE_URL")
    if openai_key and openai_base:
        return (
            OpenAI(api_key=openai_key, base_url=openai_base),
            os.getenv("OPENAI_MODEL") or os.getenv("OLLAMA_MODEL") or "gpt-oss-20b",
        )

    ollama_key = os.getenv("OLLAMA_API_KEY")
    if ollama_key:
        return (
            OpenAI(
                api_key=ollama_key,
                base_url=os.getenv("OLLAMA_BASE_URL", "https://ollama.com/v1"),
            ),
            os.getenv("OLLAMA_MODEL", "gpt-oss:20b"),
        )

    groq_key = os.getenv("GROQ_API_KEY")
    if groq_key:
        return (
            OpenAI(
                api_key=groq_key,
                base_url="https://api.groq.com/openai/v1",
            ),
            os.getenv("GROQ_MODEL", "openai/gpt-oss-120b"),
        )

    if os.getenv("OLLAMA_MODEL") or os.getenv("OPENAI_BASE_URL", "").startswith(
        "http://127.0.0.1:11434"
    ):
        return (
            OpenAI(
                api_key=os.getenv("OPENAI_API_KEY", "ollama"),
                base_url=os.getenv("OPENAI_BASE_URL", "http://127.0.0.1:11434/v1"),
            ),
            os.getenv("OLLAMA_MODEL", os.getenv("OPENAI_MODEL", "llama3.2")),
        )

    raise SystemExit(
        "No LLM provider configuration found. Set one of:\n"
        "  OPENAI_API_KEY=... and OPENAI_API_BASE=...   (GPT-OSS or another OpenAI-compatible endpoint)\n"
        "  GROQ_API_KEY=...      (Groq Cloud; optional GROQ_MODEL)\n"
        "  OLLAMA_API_KEY=...      (Ollama Cloud, default model gpt-oss:20b)\n"
        "  OLLAMA_MODEL=llama3.2 + OPENAI_BASE_URL=http://127.0.0.1:11434/v1 (local)\n"
        "Optional: OPENAI_MODEL, GROQ_MODEL, GROQ_FALLBACK_MODELS, OLLAMA_MODEL, OLLAMA_BASE_URL\n"
        "Or pass --rules to scrape without an LLM."
    )


def page_text_for_llm(html: str) -> str:
    soup = BeautifulSoup(html, "html.parser")
    for tag in soup.select("script, style, noscript, nav, footer, header"):
        tag.decompose()
    content = soup.select_one("#content") or soup.select_one("main") or soup.body or soup
    text = content.get_text("\n", strip=True)
    text = re.sub(r"\n{3,}", "\n\n", text)
    if len(text) > MAX_LLM_PAGE_CHARS:
        text = text[:MAX_LLM_PAGE_CHARS].rstrip() + "\n...[truncated]"
    return text


DETAIL_EXTRACTION_PROMPT = """You extract structured data from a Sarkari Result job posting page.

Return ONLY valid JSON (no markdown) with exactly these keys:
- title (string)
- subtitle (string)
- post_date (string or null)
- short_details (string)
- important_dates (object: label -> value)
- application_fee (object: label -> value)
- age_limit (object: label -> value)
- total_posts (string or null)
- vacancies (array of {"post_name": str, "posts": str})
- eligibility (array of {"post_name": str, "eligibility": str})
- important_links (array of {"label": str, "action": str, "url": str})

Copy labels and values from the page. Use {} or [] when a section is missing.
Never invent deadlines, fees, vacancies, or URLs."""


def extract_job_details_llm(
    client: Any,
    model: str,
    html: str,
    url: str,
    tracker: LLMUsageTracker | None = None,
) -> dict:
    page_text = page_text_for_llm(html)
    messages = [
        {"role": "system", "content": DETAIL_EXTRACTION_PROMPT},
        {"role": "user", "content": f"URL: {url}\n\nPage text:\n{page_text}"},
    ]
    response = chat_completion(
        client,
        model,
        messages,
        tracker=tracker,
        phase="detail_extraction",
        json_mode=True,
        temperature=0,
    )
    content = (response.choices[0].message.content or "").strip()
    if content.startswith("```"):
        content = re.sub(r"^```(?:json)?\s*|\s*```$", "", content, flags=re.DOTALL).strip()
    parsed = json.loads(content)
    if not isinstance(parsed, dict):
        raise ValueError("LLM did not return a JSON object")
    parsed["url"] = url
    parsed.setdefault("important_dates", {})
    parsed.setdefault("application_fee", {})
    parsed.setdefault("age_limit", {})
    parsed.setdefault("vacancies", [])
    parsed.setdefault("eligibility", [])
    parsed.setdefault("important_links", [])
    if not isinstance(parsed["important_dates"], dict):
        parsed["important_dates"] = {}
    if not isinstance(parsed["application_fee"], dict):
        parsed["application_fee"] = {}
    if not isinstance(parsed["age_limit"], dict):
        parsed["age_limit"] = {}
    if not isinstance(parsed["vacancies"], list):
        parsed["vacancies"] = []
    if not isinstance(parsed["eligibility"], list):
        parsed["eligibility"] = []
    if not isinstance(parsed["important_links"], list):
        parsed["important_links"] = []
    return parsed


def make_detail_extractor(
    mode: str,
    client: Any | None = None,
    model: str | None = None,
    tracker: LLMUsageTracker | None = None,
) -> Callable[[str, str], dict]:
    if mode == "rules":
        return extract_job_details
    if client is None or model is None:
        client, model = resolve_client()

    def _extract(html: str, url: str) -> dict:
        return extract_job_details_llm(client, model, html, url, tracker=tracker)

    return _extract


# ---------------------------------------------------------------------------
# Normalization (master schema)
# ---------------------------------------------------------------------------

def slug_from_url(url: str) -> str:
    return urlparse(url).path.strip("/").split("/")[-1] or "job"


def flexible_date(text: str | None) -> dict | None:
    text = as_text(text)
    if not text:
        return None
    cleaned = re.sub(r"\s+", " ", text).strip(" -")
    if not cleaned:
        return None
    lower = cleaned.lower()
    if lower in {"na", "n/a", "n.a.", "-"}:
        return {"text": cleaned, "iso": None, "kind": "na"}
    if any(t in lower for t in (
        "coming soon", "available soon", "notify later", "update soon",
        "updated here soon", "will be updated",
    )):
        return {"text": cleaned, "iso": None, "kind": "coming_soon"}

    matches = list(DATE_RE.finditer(cleaned))
    if not matches:
        return {"text": cleaned, "iso": None, "kind": "unknown" if YEAR_RE.search(cleaned) else "unknown"}

    first = matches[0]
    iso = f"{int(first.group(3)):04d}-{MONTHS[first.group(2).lower()]:02d}-{int(first.group(1)):02d}"
    return {"text": cleaned, "iso": iso, "kind": "date_range" if len(matches) > 1 else "date"}


def parse_posts(value: object) -> int | None:
    if value is None:
        return None
    text = str(value)
    if re.search(r"\bn/?a\b", text, re.IGNORECASE):
        return None
    match = NORM_POSTS_RE.search(text.replace(",", "")) or NORM_POSTS_RE.search(text)
    if not match:
        return None
    try:
        return int(match.group(1).replace(",", ""))
    except ValueError:
        return None


def parse_years(value: str | None) -> float | None:
    value = as_text(value)
    if not value:
        return None
    match = AGE_RE.search(value)
    if not match:
        return None
    n = float(match.group(1))
    return int(n) if n.is_integer() else n


def extract_organization(summary: str | None) -> str | None:
    summary = as_text(summary)
    if not summary:
        return None
    match = ORG_RE.search(summary)
    return re.sub(r"\s+", " ", match.group(1).strip(" ,.-")) if match else None


def extract_advertisement_no(summary: str | None) -> str | None:
    summary = as_text(summary)
    if not summary:
        return None
    match = ADVT_RE.search(summary)
    return match.group(1).strip(" ).") if match else None


def map_date_field(label: str) -> str | None:
    text = label.lower()
    if "notification" in text:
        return None
    for field, needles in DATE_FIELD_RULES:
        if any(n in text for n in needles):
            return field
    return None


def normalize_dates(raw_dates: dict[str, str], listing_last_date: str | None) -> dict:
    dates = {
        k: None for k in (
            "apply_start", "apply_end", "registration_start", "registration_end",
            "fee_end", "correction_start", "correction_end", "exam", "pre_exam",
            "mains_exam", "admit_card", "result",
        )
    }
    dates["listing_last_date"] = flexible_date(listing_last_date)
    for label, value in (raw_dates or {}).items():
        field = map_date_field(as_text(label))
        value = as_text(value)
        parsed = flexible_date(value)
        if not field or not parsed:
            continue
        if field == "correction_end" and parsed["kind"] == "date_range":
            matches = list(DATE_RE.finditer(value))
            if len(matches) >= 2:
                dates["correction_start"] = flexible_date(matches[0].group(0))
                dates["correction_end"] = flexible_date(matches[1].group(0))
                continue
        if dates[field] is None:
            dates[field] = parsed
    return dates


def fee_categories(label: str) -> list[str]:
    text = as_text(label).lower()
    if "payment mode" in text or text in {"refund", "fess refund"}:
        return []
    found = [cat for cat, tokens in CATEGORY_TOKENS.items()
             if any(re.search(rf"\b{re.escape(t)}\b", text) for t in tokens)]
    if "all female" in text and "female" not in found:
        found.append("female")
    return found or ["other"]


def normalize_fees(raw_fees: dict[str, str]) -> list[dict]:
    fees: list[dict] = []
    for label, value in (raw_fees or {}).items():
        label = as_text(label)
        value = as_text(value)
        categories = fee_categories(label)
        if not categories:
            continue
        amount_match = FEE_RE.search(value.replace(",", ""))
        amount = int(amount_match.group(1)) if amount_match else None
        if amount is None and re.search(r"\b0\b|₹\s*0", value):
            amount = 0
        fees.append({"categories": categories, "amount_inr": amount, "amount_text": value, "note": label})
    return fees


def normalize_age(raw_age: dict[str, str], summary: str | None) -> dict | None:
    min_years = max_years = None
    by_post: list[dict] = []
    for label, value in (raw_age or {}).items():
        label = as_text(label)
        value = as_text(value)
        text = label.lower()
        years = parse_years(value)
        if years is None:
            continue
        if "minimum" in text:
            min_years = years
        elif "maximum" in text:
            max_years = years
        elif "age limit" not in text:
            by_post.append({"post_name": label, "min_years": None, "max_years": years})
    as_on = flexible_date(AS_ON_RE.search(summary).group(1)) if summary and AS_ON_RE.search(summary) else None
    if min_years is None and max_years is None and not by_post:
        return None
    return {"min_years": min_years, "max_years": max_years, "as_on": as_on, "by_post": by_post}


def link_type(label: str, action: str) -> str:
    text = f"{as_text(label)} {as_text(action)}".lower()
    for kind, needles in LINK_TYPE_RULES:
        if any(n in text for n in needles):
            return kind
    return "other"


def normalize_links(raw_links: list[dict]) -> list[dict]:
    links, seen = [], set()
    for item in raw_links or []:
        url = item.get("url")
        if not url or url in seen:
            continue
        seen.add(url)
        links.append({
            "type": link_type(item.get("label") or "", item.get("action") or ""),
            "label": as_text(item.get("label")),
            "url": as_text(url),
        })
    return links


def normalize_vacancies(raw_vacancies: list[dict], raw_eligibility: list[dict]) -> list[dict]:
    by_name: dict[str, dict] = {}
    for item in raw_vacancies or []:
        name = item.get("post_name") or "Unknown"
        by_name[name.lower()] = {"post_name": name, "posts": parse_posts(item.get("posts")), "eligibility": None}
    for item in raw_eligibility or []:
        name = item.get("post_name") or "Unknown"
        key = name.lower()
        if key in by_name:
            by_name[key]["eligibility"] = item.get("eligibility")
        else:
            by_name[key] = {"post_name": name, "posts": None, "eligibility": item.get("eligibility")}
    return list(by_name.values())


def normalize_job(job: dict) -> dict:
    summary = as_text(job.get("short_details")) or None
    listing_title = as_text(job.get("listing_title") or job.get("subtitle"))
    return {
        "id": slug_from_url(job.get("url") or ""),
        "url": job.get("url"),
        "title": job.get("title") or listing_title,
        "subtitle": job.get("subtitle") or listing_title,
        "organization": extract_organization(summary),
        "advertisement_no": extract_advertisement_no(summary),
        "status": extract_status(listing_title or ""),
        "published_at": job.get("post_date"),
        "summary": summary,
        "total_posts": parse_posts(job.get("total_posts")),
        "dates": normalize_dates(job.get("important_dates") or {}, job.get("listing_last_date")),
        "age": normalize_age(job.get("age_limit") or {}, summary),
        "fees": normalize_fees(job.get("application_fee") or {}),
        "vacancies": normalize_vacancies(job.get("vacancies") or [], job.get("eligibility") or []),
        "links": normalize_links(job.get("important_links") or []),
        "raw": {
            "important_dates": job.get("important_dates") or {},
            "application_fee": job.get("application_fee") or {},
            "age_limit": job.get("age_limit") or {},
        },
    }


def write_master(source: dict, path: Path, meta: dict | None = None) -> dict:
    jobs = [normalize_job(j) for j in source.get("jobs", []) if not j.get("error")]
    payload = {
        "source": source.get("source"),
        "extracted_at": datetime.now(timezone.utc).isoformat(),
        "count": len(jobs),
        "jobs": jobs,
    }
    if meta:
        payload.update(meta)
    path.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return payload


# ---------------------------------------------------------------------------
# LLM agent (chat + tools)
# ---------------------------------------------------------------------------

AGENT_TOOLS = [
    {
        "type": "function",
        "function": {
            "name": "scrape_listings",
            "description": (
                "Fetch a Sarkari Result listing page. Returns title, url, optional last_date, "
                "posts, and status for each listed job."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "section": {"type": "string", "enum": list(LISTING_PAGES)},
                    "limit": {"type": "integer", "description": "Optional cap on results."},
                },
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "search_listings",
            "description": "Search scraped jobs by keywords (SSC, Police, etc.).",
            "parameters": {
                "type": "object",
                "properties": {
                    "query": {"type": "string"},
                    "section": {"type": "string", "enum": list(LISTING_PAGES)},
                    "limit": {"type": "integer"},
                },
                "required": ["query"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "get_job_details",
            "description": "Open one job page and return structured details.",
            "parameters": {
                "type": "object",
                "properties": {"url": {"type": "string"}},
                "required": ["url"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "run_full_extract",
            "description": (
                "Scrape every latest job, extract all details with the LLM, "
                "and write jobs_master.json."
            ),
            "parameters": {"type": "object", "properties": {}},
        },
    },
]


class JobAgent:
    def __init__(
        self,
        client: Any,
        model: str,
        detail_mode: str = "llm",
    ) -> None:
        self.client = client
        self.model = model
        self.detail_mode = detail_mode
        self.cache: dict[str, dict[str, Any]] = {}
        self.usage = LLMUsageTracker(model=model)
        self.extractor = make_detail_extractor(detail_mode, client, model, self.usage)
        self.messages: list[dict[str, Any]] = [
            {
                "role": "system",
                "content": (
                    "You are a Sarkari Result jobs agent. Today is "
                    f"{date.today().isoformat()}. "
                    "Use tools to read live pages. Never invent deadlines, fees, "
                    "or vacancy counts. If a field is missing, say so. "
                    "For full listings call scrape_listings with no limit. "
                    "List every returned job when asked."
                ),
            }
        ]

    def _listing_url(self, section: str | None) -> str:
        key = section or "latest-jobs"
        if key not in LISTING_PAGES:
            raise ValueError(f"Unknown section: {key}")
        return LISTING_PAGES[key]

    def scrape_listings(
        self,
        section: str = "latest-jobs",
        limit: int | None = None,
    ) -> dict[str, Any]:
        url = self._listing_url(section)
        payload = scrape_listing(url)
        self.cache[section] = payload
        jobs = payload["jobs"]
        if limit is not None:
            jobs = jobs[: max(1, int(limit))]
        return {
            "source": payload["source"],
            "count": payload["count"],
            "returned": len(jobs),
            "jobs": jobs,
        }

    def search_listings(
        self,
        query: str,
        section: str = "latest-jobs",
        limit: int | None = None,
    ) -> dict[str, Any]:
        if section not in self.cache:
            self.scrape_listings(section=section)
        jobs = search_jobs(self.cache[section]["jobs"], query)
        if limit is not None:
            jobs = jobs[: max(1, int(limit))]
        return {"query": query, "section": section, "count": len(jobs), "jobs": jobs}

    def get_job_details(self, url: str) -> dict[str, Any]:
        parsed = urlparse(url)
        host = (parsed.hostname or "").lower()
        if host not in ALLOWED_HOSTS or parsed.scheme not in {"http", "https"}:
            return {"error": "Only sarkariresult.com.cm job URLs are allowed."}
        html = fetch_html(url)
        try:
            return self.extractor(html, url)
        except Exception as exc:  # noqa: BLE001
            if self.detail_mode == "llm":
                try:
                    return extract_job_details(html, url)
                except Exception as fallback_exc:  # noqa: BLE001
                    return {"error": f"llm: {exc}; rules: {fallback_exc}", "url": url}
            return {"error": str(exc), "url": url}

    def run_full_extract(self) -> dict[str, Any]:
        return run(
            mode=self.detail_mode,
            client=self.client,
            model=self.model,
            usage=self.usage,
        )

    def _dispatch(self, name: str, arguments: dict[str, Any]) -> Any:
        handlers: dict[str, Callable[..., Any]] = {
            "scrape_listings": self.scrape_listings,
            "search_listings": self.search_listings,
            "get_job_details": self.get_job_details,
            "run_full_extract": lambda **_: self.run_full_extract(),
        }
        if name not in handlers:
            return {"error": f"Unknown tool: {name}"}
        return handlers[name](**arguments)

    def ask(self, user_message: str, verbose: bool = True) -> str:
        with Spinner("Thinking"):
            return self._run(user_message, verbose=verbose)

    def _run(self, user_message: str, verbose: bool = True) -> str:
        self.messages.append({"role": "user", "content": user_message})
        for _ in range(MAX_TOOL_ROUNDS):
            response = chat_completion(
                self.client,
                self.model,
                self.messages,
                tracker=self.usage,
                phase="agent",
                tools=AGENT_TOOLS,
                tool_choice="auto",
            )
            message = response.choices[0].message
            self.messages.append(message.model_dump(exclude_unset=True))
            if not message.tool_calls:
                return (message.content or "").strip()
            for call in message.tool_calls:
                try:
                    arguments = json.loads(call.function.arguments or "{}")
                except json.JSONDecodeError:
                    arguments = {}
                if verbose:
                    sys.stderr.write(f"\r\033[2K→ {call.function.name}({arguments})\n")
                    sys.stderr.flush()
                try:
                    result = self._dispatch(call.function.name, arguments)
                except Exception as exc:  # noqa: BLE001
                    result = {"error": str(exc)}
                self.messages.append({
                    "role": "tool",
                    "tool_call_id": call.id,
                    "content": json.dumps(result, ensure_ascii=False),
                })
        return "I hit the tool-call limit. Try a narrower question."


def chat_loop(agent: JobAgent) -> None:
    print("Sarkari Result job agent. Ask in plain language. Type quit to exit.")
    while True:
        try:
            user_message = input("\nYou: ").strip()
        except (EOFError, KeyboardInterrupt):
            print()
            return
        if not user_message:
            continue
        if user_message.lower() in {"quit", "exit", "q"}:
            return
        print(f"\nAgent: {agent.ask(user_message)}")


# ---------------------------------------------------------------------------
# Pipeline
# ---------------------------------------------------------------------------

def summarize_raw(jobs: list[dict]) -> dict:
    fields = [
        "title", "subtitle", "post_date", "short_details", "important_dates",
        "application_fee", "age_limit", "total_posts", "vacancies", "eligibility", "important_links",
    ]
    coverage: dict[str, int] = {}
    date_keys, fee_keys, age_keys, link_labels = Counter(), Counter(), Counter(), Counter()
    ok = [j for j in jobs if not j.get("error")]
    for job in ok:
        for field in fields:
            if job.get(field):
                coverage[field] = coverage.get(field, 0) + 1
        date_keys.update((job.get("important_dates") or {}).keys())
        fee_keys.update((job.get("application_fee") or {}).keys())
        age_keys.update((job.get("age_limit") or {}).keys())
        for link in job.get("important_links") or []:
            link_labels[link.get("label") or ""] += 1
    return {
        "jobs_attempted": len(jobs),
        "jobs_ok": len(ok),
        "jobs_failed": len(jobs) - len(ok),
        "field_coverage": {f: {"found": coverage.get(f, 0), "of": len(ok)} for f in fields},
        "important_date_labels": dict(date_keys.most_common()),
        "application_fee_labels": dict(fee_keys.most_common()),
        "age_limit_labels": dict(age_keys.most_common()),
        "important_link_labels": dict(link_labels.most_common(20)),
    }


def extract_details(
    listing_jobs: list[dict],
    delay: float,
    extractor: Callable[[str, str], dict],
    mode_label: str = "llm",
    timeout: int = 60,
    checkpoint: JobCheckpoint | None = None,
    usage: LLMUsageTracker | None = None,
) -> list[dict]:
    details: list[dict] = []
    total = len(listing_jobs)
    label = "LLM extracting" if mode_label == "llm" else "Extracting details"
    with Spinner(f"{label} 0/{total}") as spinner:
        for index, job in enumerate(listing_jobs, start=1):
            url = job["url"]
            if checkpoint and checkpoint.is_complete(url):
                spinner.message = f"{label} {index}/{total}"
                continue
            try:
                html = fetch_html(url, timeout=timeout)
            except Exception as exc:  # noqa: BLE001
                result = {
                    "url": url,
                    "listing_title": job.get("title"),
                    "listing_last_date": job.get("last_date"),
                    "error": f"fetch: {exc}",
                }
                details.append(result)
                if checkpoint:
                    checkpoint.record(
                        url,
                        result,
                        complete=False,
                        usage=usage.snapshot() if usage else None,
                    )
                spinner.message = f"{label} {index}/{total}"
                if delay > 0 and index < total:
                    time.sleep(delay)
                continue
            try:
                parsed = extractor(html, url)
                parsed["listing_title"] = job.get("title")
                parsed["listing_last_date"] = job.get("last_date")
                details.append(parsed)
                if checkpoint:
                    checkpoint.record(
                        url,
                        parsed,
                        complete=True,
                        usage=usage.snapshot() if usage else None,
                    )
            except ModelFallbackExhausted as exc:
                result = {
                    "url": url,
                    "listing_title": job.get("title"),
                    "listing_last_date": job.get("last_date"),
                    "error": str(exc),
                }
                details.append(result)
                if checkpoint:
                    checkpoint.record(
                        url,
                        result,
                        complete=False,
                        usage=usage.snapshot() if usage else None,
                    )
                raise
            except Exception as exc:  # noqa: BLE001
                if mode_label == "llm":
                    try:
                        parsed = extract_job_details(html, url)
                        parsed["listing_title"] = job.get("title")
                        parsed["listing_last_date"] = job.get("last_date")
                        parsed["extraction"] = "rules_fallback"
                        details.append(parsed)
                        if checkpoint:
                            checkpoint.record(
                                url,
                                parsed,
                                complete=True,
                                usage=usage.snapshot() if usage else None,
                            )
                    except Exception as fallback_exc:  # noqa: BLE001
                        result = {
                            "url": url,
                            "listing_title": job.get("title"),
                            "listing_last_date": job.get("last_date"),
                            "error": f"llm: {exc}; rules: {fallback_exc}",
                        }
                        details.append(result)
                        if checkpoint:
                            checkpoint.record(
                                url,
                                result,
                                complete=False,
                                usage=usage.snapshot() if usage else None,
                            )
                else:
                    result = {
                        "url": url,
                        "listing_title": job.get("title"),
                        "listing_last_date": job.get("last_date"),
                        "error": str(exc),
                    }
                    details.append(result)
                    if checkpoint:
                        checkpoint.record(
                            url,
                            result,
                            complete=False,
                            usage=usage.snapshot() if usage else None,
                        )
            spinner.message = f"{label} {index}/{total}"
            if delay > 0 and index < total:
                time.sleep(delay)
    return checkpoint.results_for(listing_jobs) if checkpoint else details


def run(
    listing_url: str = SOURCE_URL,
    master_out: Path = MASTER_OUT,
    delay: float = 0.25,
    timeout: int = 60,
    max_jobs: int | None = None,
    mode: str = "llm",
    client: Any | None = None,
    model: str | None = None,
    usage: LLMUsageTracker | None = None,
    resume: bool = False,
) -> dict:
    if max_jobs is not None and max_jobs < 1:
        raise ValueError("max_jobs must be at least 1")

    usage = usage or LLMUsageTracker()
    if mode == "llm" and client is None:
        client, model = resolve_client()
    checkpoint_path = master_out.with_suffix(master_out.suffix + ".checkpoint.json")
    checkpoint = (
        JobCheckpoint.load(checkpoint_path, listing_url, mode=mode) if resume else None
    )
    if checkpoint and checkpoint.usage:
        usage.restore(checkpoint.usage)
    else:
        usage.model = model or usage.model
    extractor = make_detail_extractor(mode, client, model, usage)

    if checkpoint:
        listing = {
            "source": listing_url,
            "count": len(checkpoint.listing_jobs),
            "jobs": checkpoint.listing_jobs,
        }
    else:
        with Spinner("Scraping job listings"):
            listing = scrape_listing(listing_url)

        listing_jobs = listing["jobs"][:max_jobs] if max_jobs is not None else listing["jobs"]
        listing["count"] = len(listing_jobs)
        listing["jobs"] = listing_jobs
        checkpoint = JobCheckpoint.create(
            checkpoint_path,
            listing_url,
            listing_jobs,
            mode=mode,
            usage=usage.snapshot(),
        )

    listing_jobs = listing["jobs"]
    raw_jobs = extract_details(
        listing_jobs,
        delay=delay,
        extractor=extractor,
        mode_label=mode,
        timeout=timeout,
        checkpoint=checkpoint,
        usage=usage,
    )
    llm_usage = usage.to_dict(model) if mode == "llm" else None
    summary = summarize_raw(raw_jobs)
    raw_payload = {
        "source": listing["source"],
        "jobs": raw_jobs,
    }
    master = write_master(
        raw_payload,
        master_out,
        meta={
            "listing_count": listing["count"],
            "processed_listing_count": len(listing_jobs),
            "extraction_mode": mode,
            "llm_model": usage.model if mode == "llm" else None,
            "llm_usage": llm_usage,
            "summary": summary,
        },
    )
    return {
        "listing_count": listing["count"],
        "processed_listing_count": len(listing_jobs),
        "master_count": master["count"],
        "failed": summary["jobs_failed"],
        "master_out": str(master_out.resolve()),
        "summary": summary,
        "llm_usage": llm_usage,
    }


def main() -> int:
    parser = argparse.ArgumentParser(
        description="LLM-powered Sarkari Result job scraper and agent"
    )
    parser.add_argument("--url", default=SOURCE_URL, help="Listing page URL")
    parser.add_argument("--master-out", type=Path, default=MASTER_OUT, help="Output master JSON path")
    parser.add_argument("--delay", type=float, default=0.25, help="Delay between job requests (seconds)")
    parser.add_argument("--timeout", type=int, default=60, help="HTTP read timeout per page (seconds)")
    parser.add_argument(
        "--max-jobs",
        type=int,
        help="Limit detail extraction and LLM calls to the first N listings.",
    )
    parser.add_argument(
        "--resume",
        action="store_true",
        help="Resume from the checkpoint and skip completed jobs.",
    )
    parser.add_argument(
        "--rules",
        action="store_true",
        help="Use HTML parsing only (no LLM). Default is LLM extraction.",
    )
    parser.add_argument("--chat", action="store_true", help="Interactive LLM agent")
    parser.add_argument("--ask", metavar="QUESTION", help="One-shot question to the agent")
    args = parser.parse_args()

    mode = "rules" if args.rules else "llm"

    if args.chat or args.ask:
        try:
            client, model = resolve_client()
        except SystemExit as exc:
            print(exc, file=sys.stderr)
            return 1
        agent = JobAgent(client, model, detail_mode=mode)
        if args.ask:
            print(agent.ask(args.ask))
            if mode == "llm":
                print_llm_cost(agent.usage.to_dict(model))
            return 0
        chat_loop(agent)
        if mode == "llm" and agent.usage.calls:
            print(f"\n{format_llm_cost(agent.usage.to_dict(model))}")
        return 0

    try:
        result = run(
            listing_url=args.url,
            master_out=args.master_out,
            delay=args.delay,
            timeout=args.timeout,
            max_jobs=args.max_jobs,
            mode=mode,
            resume=args.resume,
        )
    except SystemExit as exc:
        print(exc, file=sys.stderr)
        return 1
    except Exception as exc:  # noqa: BLE001
        print(f"Error: {exc}", file=sys.stderr)
        return 1

    mode_label = "LLM" if mode == "llm" else "rules"
    print(f"Mode: {mode_label}")
    print(
        f"Master JSON: {result['master_count']} jobs "
        f"({result['failed']} failed), processed "
        f"{result['processed_listing_count']} of {result['listing_count']} listings "
        f"-> {result['master_out']}"
    )
    if result.get("llm_usage"):
        print_llm_cost(result["llm_usage"])
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
