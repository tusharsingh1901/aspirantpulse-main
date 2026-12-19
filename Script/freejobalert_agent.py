#!/usr/bin/env python3
"""LLM-powered FreeJobAlert scraper and agent.

Copy this single file anywhere. Install deps once:
  pip install requests beautifulsoup4 openai python-dotenv

Set an API key in a .env next to this script (see Script/.env.example), then run:
  python freejobalert_agent.py              # LLM extracts every notification (default)
  python freejobalert_agent.py --chat       # ask questions about jobs
  python freejobalert_agent.py --ask "..."  # one-shot question
  python freejobalert_agent.py --rules      # HTML parsing only, no LLM

For Groq Cloud, set GROQ_API_KEY. The default model order is
openai/gpt-oss-120b, qwen/qwen3.8-27b, then openai/gpt-oss-20b.
Rerun with --resume to continue an interrupted batch from its checkpoint.

Outputs: fja_listings.json, fja_details.json, fja_master.json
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
from urllib.parse import unquote, urljoin, urlparse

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

SOURCE_URL = "https://www.freejobalert.com/latest-notifications/"
USER_AGENT = (
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
)
LISTING_OUT = Path("fja_listings.json")
RAW_OUT = Path("fja_details.json")
MASTER_OUT = Path("fja_master.json")
SPINNER_FRAMES = "◐◓◑◒"
MAX_TOOL_ROUNDS = 8
MAX_LLM_PAGE_CHARS = 14_000
ALLOWED_HOSTS = {"freejobalert.com", "www.freejobalert.com"}
LISTING_PAGES = {
    "latest-notifications": SOURCE_URL,
    "bank-jobs": "https://www.freejobalert.com/bank-jobs/",
    "railway-jobs": "https://www.freejobalert.com/railway-jobs/",
    "engineering-jobs": "https://www.freejobalert.com/engineering-jobs/",
    "teaching-jobs": "https://www.freejobalert.com/teaching-faculty-jobs/",
    "defence-jobs": "https://www.freejobalert.com/police-defence-jobs/",
    "government-jobs": "https://www.freejobalert.com/government-jobs/",
}
SKIP_LINK_HOSTS = (
    "whatsapp.com", "t.me", "telegram", "instagram.com", "facebook.com",
    "youtube.com", "play.google.com", "x.com", "twitter.com",
)
POSTS_RE = re.compile(r"([\d,]+)\s+[Pp]osts?")
MONTHS = {
    "january": 1, "february": 2, "march": 3, "april": 4, "may": 5, "june": 6,
    "july": 7, "august": 8, "september": 9, "october": 10, "november": 11, "december": 12,
}
DATE_RE = re.compile(
    r"(\d{1,2})\s+(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{4})",
    re.IGNORECASE,
)
SLASH_DATE_RE = re.compile(r"(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})")
BLOCK_MARKERS = (
    "Access is Blocked",
    "This Website is blocked",
    "blocked by the administrator",
    "Musigma Block",
    "ns-template-wrap",
)

# Set from CLI: {"http": "...", "https": "..."} or None for direct / env proxy
_HTTP_PROXIES: dict[str, str] | None = None


class SiteBlockedError(PermissionError):
    """Raised when a firewall or WAF blocks freejobalert.com."""


def _browser_headers(url: str) -> dict[str, str]:
    return {
        "User-Agent": USER_AGENT,
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-IN,en-US;q=0.9,en;q=0.8",
        "Accept-Encoding": "gzip, deflate",
        "Connection": "keep-alive",
        "Upgrade-Insecure-Requests": "1",
        "Sec-Fetch-Dest": "document",
        "Sec-Fetch-Mode": "navigate",
        "Sec-Fetch-Site": "none",
        "Sec-Fetch-User": "?1",
        "Referer": "https://www.freejobalert.com/",
        "Cache-Control": "no-cache",
    }


def _is_blocked(status_code: int, text: str) -> bool:
    if status_code in {403, 451}:
        return True
    lower = text.lower()
    return any(marker.lower() in lower for marker in BLOCK_MARKERS)


def _blocked_message(url: str, status_code: int) -> str:
    return (
        f"Cannot reach {url} (HTTP {status_code}). "
        "Your network firewall (Netskope/corporate proxy) is blocking freejobalert.com.\n\n"
        "Try one of these:\n"
        "  1. Mobile hotspot or VPN, then run again\n"
        "  2. Pass a proxy:  python freejobalert_agent.py --proxy http://host:port\n"
        "  3. Save the listing page in Chrome (Ctrl+S), then:\n"
        "     python freejobalert_agent.py --listings-html page.html --rules\n\n"
        "HTTPS_PROXY in .env is also supported."
    )


def set_proxies(proxy_url: str | None) -> None:
    global _HTTP_PROXIES
    if not proxy_url:
        _HTTP_PROXIES = None
        return
    _HTTP_PROXIES = {"http": proxy_url, "https": proxy_url}


def fetch_html(url: str, timeout: int = 30) -> str:
    session = requests.Session()
    response = session.get(
        url,
        headers=_browser_headers(url),
        timeout=timeout,
        proxies=_HTTP_PROXIES,
        allow_redirects=True,
    )
    response.encoding = response.apparent_encoding or "utf-8"
    text = response.text
    if _is_blocked(response.status_code, text):
        raise SiteBlockedError(_blocked_message(url, response.status_code))
    response.raise_for_status()
    return text


def clean_text(value: str) -> str:
    text = unescape(value).replace("\xa0", " ")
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


def sanitize_url(url: str) -> str:
    cleaned = unquote(str(url or "")).strip().strip("'\"")
    while cleaned.endswith(('"', "'", "%22")):
        cleaned = cleaned[:-1].rstrip()
    if cleaned.endswith("%22"):
        cleaned = cleaned[:-3].rstrip()
    return cleaned


def url_key(url: str) -> str:
    return sanitize_url(url).rstrip("/").lower()


def table_rows(table: Tag) -> list[list[str]]:
    rows: list[list[str]] = []
    for row in table.select("tr"):
        cells = [clean_text(c.get_text(" ", strip=True)) for c in row.select("th, td")]
        cells = [c for c in cells if c]
        if cells:
            rows.append(cells)
    return rows


def header_index(headers: list[str], *needles: str) -> int | None:
    for index, header in enumerate(headers):
        lower = header.lower()
        if any(n in lower for n in needles):
            return index
    return None


def cell_link(table_row: Tag, col_index: int | None, base_url: str) -> str | None:
    cells = table_row.select("td, th")
    if col_index is None or col_index >= len(cells):
        col_index = len(cells) - 1
    if col_index < 0 or col_index >= len(cells):
        return None
    anchor = cells[col_index].find("a", href=True)
    if not isinstance(anchor, Tag):
        for cell in reversed(cells):
            anchor = cell.find("a", href=True)
            if isinstance(anchor, Tag):
                break
    if not isinstance(anchor, Tag):
        return None
    return sanitize_url(urljoin(base_url, str(anchor["href"])))


def parse_posts(text: str | None) -> int | None:
    if not text:
        return None
    match = POSTS_RE.search(text)
    if not match:
        return None
    try:
        return int(match.group(1).replace(",", ""))
    except ValueError:
        return None


# ---------------------------------------------------------------------------
# Listing scrape
# ---------------------------------------------------------------------------

def parse_listing_table(table: Tag, category: str, source_url: str) -> list[dict[str, Any]]:
    rows = table_rows(table)
    if len(rows) < 2:
        return []

    headers = [h.lower() for h in rows[0]]
    idx_date = header_index(headers, "post date")
    idx_board = header_index(headers, "recruitment board", "bank name", "organization")
    idx_post = header_index(headers, "post name", "exam / post name", "exam/post name")
    idx_qual = header_index(headers, "qualification")
    idx_advt = header_index(headers, "advt")
    idx_last = header_index(headers, "last date")
    idx_info = header_index(headers, "more information", "get details")

    jobs: list[dict[str, Any]] = []
    trs = table.select("tr")[1:]
    for row_index, row_cells in enumerate(rows[1:], start=0):
        if not row_cells or row_cells[0].strip() in {".", "-", ""}:
            continue
        tr = trs[row_index] if row_index < len(trs) else None

        def pick(index: int | None, fallback: int | None = None) -> str:
            if index is not None and index < len(row_cells):
                return row_cells[index]
            if fallback is not None and fallback < len(row_cells):
                return row_cells[fallback]
            return ""

        post_date = pick(idx_date, 0)
        board = pick(idx_board, 1 if len(row_cells) >= 7 else None)
        post_name = pick(idx_post, 1 if len(row_cells) <= 6 else 2)
        qualification = pick(idx_qual, 2 if len(row_cells) <= 6 else 3)
        advt_no = pick(idx_advt, 3 if len(row_cells) <= 6 else 4)
        last_date = pick(idx_last, 4 if len(row_cells) <= 6 else 5)

        url = None
        if isinstance(tr, Tag):
            url = cell_link(tr, idx_info, source_url)
        if not url and isinstance(tr, Tag):
            url = cell_link(tr, None, source_url)
        if not url:
            continue

        jobs.append({
            "category": category,
            "post_date": post_date or None,
            "recruitment_board": board or None,
            "post_name": post_name or None,
            "qualification": qualification or None,
            "advertisement_no": advt_no or None,
            "last_date": last_date or None,
            "posts": parse_posts(post_name),
            "title": post_name or board or "Notification",
            "url": url,
        })
    return jobs


def parse_listings(html: str, source_url: str) -> list[dict[str, Any]]:
    soup = BeautifulSoup(html, "html.parser")
    content = (
        soup.select_one("#content")
        or soup.select_one("article")
        or soup.select_one(".post")
        or soup
    )

    category = "Uncategorized"
    jobs: list[dict[str, Any]] = []
    seen: set[str] = set()

    for element in content.find_all(["h3", "h4", "table"], recursive=True):
        if element.name in {"h3", "h4"}:
            category = clean_text(element.get_text(" ", strip=True))
            continue
        if element.name != "table":
            continue
        for job in parse_listing_table(element, category, source_url):
            url = job.get("url")
            if not url or url in seen:
                continue
            seen.add(url)
            job["rank"] = len(jobs) + 1
            jobs.append(job)
    return jobs


def scrape_listing(url: str, html: str | None = None) -> dict[str, Any]:
    page_html = html if html is not None else fetch_html(url)
    jobs = parse_listings(page_html, source_url=url)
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
            job.get("post_name") or "",
            job.get("recruitment_board") or "",
            job.get("category") or "",
            job.get("qualification") or "",
            job.get("last_date") or "",
            job.get("url") or "",
        ]).lower()
        if all(term in haystack for term in terms):
            matches.append(job)
    return matches


# ---------------------------------------------------------------------------
# Detail page extraction (rules)
# ---------------------------------------------------------------------------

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


def list_after_heading(heading: Tag) -> list[str]:
    for candidate in (heading.find_next(["ul", "ol"]), heading.find_next_sibling(["ul", "ol"])):
        if isinstance(candidate, Tag):
            items = [
                clean_text(item.get_text(" ", strip=True))
                for item in candidate.find_all("li")
                if clean_text(item.get_text(" ", strip=True))
            ]
            if items:
                return items
    return []


def table_after_heading(soup: BeautifulSoup, *needles: str) -> Tag | None:
    lowered = [n.lower() for n in needles]
    for tag in soup.select("h2, h3, h4, h5"):
        text = clean_text(tag.get_text(" ", strip=True)).lower()
        if any(n in text for n in lowered):
            nxt = tag.find_next("table")
            if isinstance(nxt, Tag):
                return nxt
    return None


def kv_table_pairs(table: Tag) -> dict[str, str]:
    pairs: dict[str, str] = {}
    for row in table_rows(table):
        if len(row) == 2:
            pairs[row[0]] = row[1]
    return pairs


def event_date_table(table: Tag) -> dict[str, str]:
    rows = table_rows(table)
    if len(rows) < 2:
        return {}
    header = " ".join(rows[0]).lower()
    if "event" in header and "date" in header:
        return {row[0]: row[1] for row in rows[1:] if len(row) >= 2}
    return kv_table_pairs(table)


def vacancy_table(table: Tag) -> list[dict[str, str]]:
    rows = table_rows(table)
    if len(rows) < 2:
        return []
    header = " ".join(rows[0]).lower()
    if "post name" not in header:
        return []
    out: list[dict[str, str]] = []
    for row in rows[1:]:
        if len(row) >= 2 and row[0].lower() != "total":
            out.append({"post_name": row[0], "posts": row[1]})
    return out


def links_table(table: Tag, page_url: str) -> list[dict[str, str]]:
    links: list[dict[str, str]] = []
    seen: set[str] = set()
    for row in table.select("tr"):
        cells = row.select("td, th")
        if len(cells) < 2:
            continue
        label = clean_text(cells[0].get_text(" ", strip=True))
        if not label or label.lower() in {"link description", "link"}:
            continue
        for anchor in cells[1].select("a[href]"):
            href = sanitize_url(urljoin(page_url, str(anchor.get("href"))))
            if not href.startswith("http") or href in seen:
                continue
            if any(host in href.lower() for host in SKIP_LINK_HOSTS):
                continue
            seen.add(href)
            links.append({
                "label": label,
                "action": clean_text(anchor.get_text(" ", strip=True)) or label,
                "url": href,
            })
    return links


def parse_json_ld(soup: BeautifulSoup) -> dict[str, Any]:
    for script in soup.select('script[type="application/ld+json"]'):
        raw = script.string or script.get_text()
        if not raw:
            continue
        try:
            data = json.loads(raw)
        except json.JSONDecodeError:
            continue
        items = data if isinstance(data, list) else [data]
        for item in items:
            if not isinstance(item, dict):
                continue
            if item.get("@type") in {"JobPosting", "NewsArticle", "Article"}:
                return item
            graph = item.get("@graph")
            if isinstance(graph, list):
                for node in graph:
                    if isinstance(node, dict) and node.get("@type") in {"JobPosting", "NewsArticle", "Article"}:
                        return node
    return {}


def article_links(soup: BeautifulSoup, page_url: str) -> list[dict[str, str]]:
    links: list[dict[str, str]] = []
    seen: set[str] = set()
    root = soup.select_one("#content") or soup.select_one("article") or soup.select_one(".post") or soup
    for anchor in root.select("a[href]"):
        href = urljoin(page_url, str(anchor.get("href")))
        label = clean_text(anchor.get_text(" ", strip=True))
        if not label or not href.startswith("http") or href in seen:
            continue
        if any(host in href.lower() for host in SKIP_LINK_HOSTS):
            continue
        seen.add(href)
        links.append({"label": label, "action": label, "url": href})
    return links[:40]


def extract_job_details(html: str, url: str) -> dict[str, Any]:
    url = sanitize_url(url)
    soup = BeautifulSoup(html, "html.parser")
    for tag in soup.select("script, style, noscript"):
        tag.decompose()

    ld = parse_json_ld(soup)
    root = soup.select_one("#content") or soup.select_one("article") or soup.select_one(".post") or soup
    h1 = root.select_one("h1") or soup.select_one("h1")
    published = soup.select_one("time[datetime], .entry-date, .posted-on")

    overview: dict[str, str] = {}
    for table in root.select("table"):
        sample = " ".join(" ".join(row) for row in table_rows(table)[:3]).lower()
        if any(k in sample for k in ("company name", "post name", "no of posts", "advt no")):
            overview = kv_table_pairs(table)
            break

    important_dates: dict[str, str] = {}
    dates_table = table_after_heading(root, "important dates")
    if isinstance(dates_table, Tag):
        important_dates = event_date_table(dates_table)

    important_links: list[dict[str, str]] = []
    links_table_tag = table_after_heading(root, "important links")
    if isinstance(links_table_tag, Tag):
        important_links = links_table(links_table_tag, url)
    if not important_links:
        important_links = article_links(soup, url)

    vacancies: list[dict[str, str]] = []
    vacancy_table_tag = table_after_heading(root, "vacancy", "vacancies")
    if isinstance(vacancy_table_tag, Tag):
        vacancies = vacancy_table(vacancy_table_tag)

    eligibility: list[dict[str, str]] = []
    age_limit: dict[str, str] = {}
    salary: str | None = None
    selection_process: list[str] = []
    how_to_apply: list[str] = []

    for tag in root.select("h2, h3, h4"):
        text = clean_text(tag.get_text(" ", strip=True)).lower()
        items = list_after_heading(tag)
        if "eligibility" in text:
            eligibility = [{"post_name": "General", "eligibility": item} for item in items]
        elif "age limit" in text:
            age_limit = labeled_pairs(items) or {f"rule_{i + 1}": item for i, item in enumerate(items)}
        elif "salary" in text or "stipend" in text:
            salary = " ".join(items) if items else clean_text(tag.find_next(string=True) or "")
        elif "selection process" in text:
            selection_process = items
        elif "how to apply" in text:
            how_to_apply = items

    intro_parts: list[str] = []
    if h1:
        for sib in h1.next_siblings:
            name = getattr(sib, "name", None)
            if name in {"h2", "h3", "h4"}:
                break
            if name == "p":
                text = clean_text(sib.get_text(" ", strip=True))
                if text and len(text) > 40:
                    intro_parts.append(text)
            if len(intro_parts) >= 2:
                break
    short_details = " ".join(intro_parts) or clean_text(str(ld.get("description") or ""))[:2000]

    application_fee: dict[str, str] = {}
    fee_items = []
    fee_heading = next(
        (t for t in root.select("h2, h3, h4") if "application fee" in clean_text(t.get_text()).lower()),
        None,
    )
    if isinstance(fee_heading, Tag):
        fee_items = list_after_heading(fee_heading)
        application_fee = labeled_pairs(fee_items) or {f"note_{i + 1}": item for i, item in enumerate(fee_items)}

    title = clean_text(h1.get_text(" ", strip=True)) if h1 else clean_text(str(ld.get("title") or ld.get("headline") or ""))
    organization = overview.get("Company Name") or overview.get("Recruitment Board")
    qualification = overview.get("Qualification")
    total_posts = overview.get("No of Posts") or overview.get("No. of Posts")

    return {
        "url": url,
        "title": title,
        "subtitle": overview.get("Post Name"),
        "post_date": (
            published.get("datetime") if isinstance(published, Tag) and published.get("datetime")
            else clean_text(published.get_text()) if isinstance(published, Tag) else ld.get("datePublished")
        ),
        "short_details": short_details,
        "organization": organization,
        "qualification": qualification,
        "total_posts": total_posts,
        "advertisement_no": overview.get("Advt No") or overview.get("Advt No."),
        "salary": salary or overview.get("Salary"),
        "job_type": overview.get("Job Type"),
        "apply_mode": overview.get("Apply Mode"),
        "location": overview.get("Location"),
        "overview": overview,
        "important_dates": important_dates or {
            k: v for k, v in overview.items()
            if "date" in k.lower() or k.lower() == "last date"
        },
        "application_fee": application_fee,
        "age_limit": age_limit or {
            k: overview[k] for k in overview if "age" in k.lower()
        },
        "selection_process": selection_process,
        "how_to_apply": how_to_apply,
        "vacancies": vacancies,
        "eligibility": eligibility,
        "important_links": important_links,
        "json_ld": ld or None,
    }


# ---------------------------------------------------------------------------
# LLM client + extraction
# ---------------------------------------------------------------------------

def _load_env() -> None:
    try:
        from dotenv import load_dotenv

        load_dotenv()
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

    ollama_key = os.getenv("OLLAMA_API_KEY")
    if ollama_key:
        return (
            OpenAI(
                api_key=ollama_key,
                base_url=os.getenv("OLLAMA_BASE_URL", "https://ollama.com/v1"),
            ),
            os.getenv("OLLAMA_MODEL", "kimi-k3:cloud"),
        )

    anthropic_key = os.getenv("ANTHROPIC_API_KEY")
    if anthropic_key:
        return (
            OpenAI(api_key=anthropic_key, base_url="https://api.anthropic.com/v1/"),
            os.getenv("ANTHROPIC_MODEL", os.getenv("OPENAI_MODEL", "claude-sonnet-4-6")),
        )

    groq_key = os.getenv("GROQ_API_KEY")
    if groq_key:
        return (
            OpenAI(api_key=groq_key, base_url="https://api.groq.com/openai/v1"),
            os.getenv("GROQ_MODEL", "openai/gpt-oss-120b"),
        )

    openai_key = os.getenv("OPENAI_API_KEY")
    if openai_key:
        kwargs: dict[str, str] = {"api_key": openai_key}
        base_url = os.getenv("OPENAI_BASE_URL")
        if base_url:
            kwargs["base_url"] = base_url
        return OpenAI(**kwargs), os.getenv("OPENAI_MODEL", "gpt-4.1-mini")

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
        "No LLM key found. Set one of:\n"
        "  OLLAMA_API_KEY=...      (Ollama Cloud, default kimi-k3:cloud)\n"
        "  ANTHROPIC_API_KEY=...   (Claude, default claude-sonnet-4-6)\n"
        "  OPENAI_API_KEY=...\n"
        "  GROQ_API_KEY=...\n"
        "  OLLAMA_MODEL=llama3.2 + OPENAI_BASE_URL=http://127.0.0.1:11434/v1 (local)\n"
        "Optional: GROQ_MODEL, GROQ_FALLBACK_MODELS, OLLAMA_MODEL, OLLAMA_BASE_URL, "
        "ANTHROPIC_MODEL, OPENAI_MODEL\n"
        "Or pass --rules to scrape without an LLM."
    )


def page_text_for_llm(html: str) -> str:
    soup = BeautifulSoup(html, "html.parser")
    for tag in soup.select("script, style, noscript, nav, footer, header"):
        tag.decompose()
    content = soup.select_one("#content") or soup.select_one("article") or soup.select_one(".post") or soup.body or soup
    text = content.get_text("\n", strip=True)
    text = re.sub(r"\n{3,}", "\n\n", text)
    if len(text) > MAX_LLM_PAGE_CHARS:
        text = text[:MAX_LLM_PAGE_CHARS].rstrip() + "\n...[truncated]"
    return text


DETAIL_EXTRACTION_PROMPT = """You extract structured data from a FreeJobAlert.com job notification article.

Return ONLY valid JSON (no markdown) with exactly these keys:
- title, subtitle, post_date, short_details
- organization, qualification, total_posts, advertisement_no
- salary, job_type, apply_mode, location
- overview (object: label -> value from the summary table)
- important_dates, application_fee, age_limit (objects: label -> value)
- selection_process (array of strings)
- how_to_apply (array of strings)
- vacancies (array of {"post_name", "posts"})
- eligibility (array of {"post_name", "eligibility"})
- important_links (array of {"label", "action", "url"})

Copy labels and values from the page. Use {} or [] when a section is missing.
Never invent deadlines, fees, vacancies, or URLs."""


def extract_job_details_llm(
    client: Any,
    model: str,
    html: str,
    url: str,
    tracker: LLMUsageTracker | None = None,
) -> dict[str, Any]:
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
    for key, default in (
        ("overview", {}),
        ("important_dates", {}),
        ("application_fee", {}),
        ("age_limit", {}),
        ("selection_process", []),
        ("how_to_apply", []),
        ("vacancies", []),
        ("eligibility", []),
        ("important_links", []),
    ):
        parsed.setdefault(key, default)
        if isinstance(default, dict) and not isinstance(parsed[key], dict):
            parsed[key] = {}
        if isinstance(default, list) and not isinstance(parsed[key], list):
            parsed[key] = []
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
# Normalization
# ---------------------------------------------------------------------------

def slug_from_url(url: str) -> str:
    path = urlparse(url).path.strip("/")
    return path.replace("/", "-") or "notification"


def flexible_date(text: str | None) -> dict[str, Any] | None:
    if not text:
        return None
    cleaned = re.sub(r"\s+", " ", text).strip(" -")
    if not cleaned:
        return None
    lower = cleaned.lower()
    if lower in {"na", "n/a", "-", ".", "not mentioned"}:
        return {"text": cleaned, "iso": None, "kind": "na"}
    if any(t in lower for t in ("coming soon", "available soon", "notify later", "update soon", "walk in")):
        return {"text": cleaned, "iso": None, "kind": "special"}

    match = DATE_RE.search(cleaned)
    if match:
        iso = f"{int(match.group(3)):04d}-{MONTHS[match.group(2).lower()]:02d}-{int(match.group(1)):02d}"
        return {"text": cleaned, "iso": iso, "kind": "date"}

    slash = SLASH_DATE_RE.search(cleaned)
    if slash:
        year = int(slash.group(3))
        if year < 100:
            year += 2000
        iso = f"{year:04d}-{int(slash.group(2)):02d}-{int(slash.group(1)):02d}"
        return {"text": cleaned, "iso": iso, "kind": "date"}
    return {"text": cleaned, "iso": None, "kind": "unknown"}


def normalize_job(listing: dict[str, Any], detail: dict[str, Any]) -> dict[str, Any]:
    listing = listing or {}
    detail = detail or {}
    return {
        "id": slug_from_url(detail.get("url") or listing.get("url") or ""),
        "url": sanitize_url(detail.get("url") or listing.get("url") or ""),
        "title": detail.get("title") or listing.get("post_name") or listing.get("title"),
        "category": listing.get("category"),
        "organization": detail.get("organization") or listing.get("recruitment_board"),
        "post_name": listing.get("post_name") or detail.get("subtitle"),
        "qualification": detail.get("qualification") or listing.get("qualification"),
        "advertisement_no": detail.get("advertisement_no") or listing.get("advertisement_no"),
        "posts": listing.get("posts") or parse_posts(detail.get("total_posts")),
        "salary": detail.get("salary"),
        "job_type": detail.get("job_type"),
        "apply_mode": detail.get("apply_mode"),
        "location": detail.get("location"),
        "dates": {
            "post_date": flexible_date(listing.get("post_date")),
            "last_date": flexible_date(listing.get("last_date")),
            "listing_last_date": flexible_date(listing.get("last_date")),
        },
        "overview": detail.get("overview") or {},
        "important_dates": detail.get("important_dates") or {},
        "application_fee": detail.get("application_fee") or {},
        "age_limit": detail.get("age_limit") or {},
        "selection_process": detail.get("selection_process") or [],
        "how_to_apply": detail.get("how_to_apply") or [],
        "vacancies": detail.get("vacancies") or [],
        "eligibility": detail.get("eligibility") or [],
        "links": detail.get("important_links") or [],
        "summary": detail.get("short_details"),
        "published_at": detail.get("post_date"),
        "detail_fetched": bool(detail.get("title") or detail.get("short_details")),
    }


def write_master(listings: list[dict[str, Any]], details: list[dict[str, Any]], path: Path) -> dict[str, Any]:
    by_url = {url_key(item["url"]): item for item in listings if item.get("url")}
    seen: set[str] = set()
    jobs: list[dict[str, Any]] = []
    for detail in details:
        if detail.get("error"):
            key = url_key(detail.get("url") or "")
            listing = by_url.get(key, detail.get("listing") or {})
            job = normalize_job(listing, {})
            job["error"] = detail.get("error")
            job["detail_fetched"] = False
            jobs.append(job)
            seen.add(key)
            continue
        key = url_key(detail.get("url") or "")
        listing = by_url.get(key, detail.get("listing") or {})
        jobs.append(normalize_job(listing, detail))
        seen.add(key)
    for listing in listings:
        key = url_key(listing.get("url") or "")
        if key and key not in seen:
            jobs.append(normalize_job(listing, {}))
    payload = {
        "source": SOURCE_URL,
        "extracted_at": datetime.now(timezone.utc).isoformat(),
        "count": len(jobs),
        "jobs": jobs,
    }
    path.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return payload


# ---------------------------------------------------------------------------
# LLM agent
# ---------------------------------------------------------------------------

AGENT_TOOLS = [
    {
        "type": "function",
        "function": {
            "name": "scrape_listings",
            "description": (
                "Fetch a FreeJobAlert listing section. Returns category, board, post name, "
                "qualification, last date, and detail URL for each notification row."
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
            "description": "Search scraped notifications by keywords (SSC, bank, railway, etc.).",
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
            "description": "Open one FreeJobAlert notification page and return structured details.",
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
                "Scrape latest-notifications, LLM-extract every detail page, "
                "and write fja_listings.json, fja_details.json, fja_master.json."
            ),
            "parameters": {"type": "object", "properties": {}},
        },
    },
]


class FreeJobAlertAgent:
    def __init__(self, client: Any, model: str, detail_mode: str = "llm") -> None:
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
                    "You are a FreeJobAlert.com jobs agent. Today is "
                    f"{date.today().isoformat()}. "
                    "Use tools to read live pages from freejobalert.com only. "
                    "Never invent deadlines, fees, or vacancy counts. "
                    "For full listings call scrape_listings with no limit."
                ),
            }
        ]

    def scrape_listings(self, section: str = "latest-notifications", limit: int | None = None) -> dict[str, Any]:
        if section not in LISTING_PAGES:
            raise ValueError(f"Unknown section: {section}")
        payload = scrape_listing(LISTING_PAGES[section])
        self.cache[section] = payload
        jobs = payload["jobs"]
        if limit is not None:
            jobs = jobs[: max(1, int(limit))]
        LISTING_OUT.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        return {
            "source": payload["source"],
            "count": payload["count"],
            "returned": len(jobs),
            "saved_to": str(LISTING_OUT.resolve()),
            "jobs": jobs,
        }

    def search_listings(
        self,
        query: str,
        section: str = "latest-notifications",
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
            return {"error": "Only freejobalert.com URLs are allowed."}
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


def chat_loop(agent: FreeJobAlertAgent) -> None:
    print("FreeJobAlert agent. Ask in plain language. Type quit to exit.")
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

def summarize_raw(jobs: list[dict[str, Any]]) -> dict[str, Any]:
    fields = [
        "title", "organization", "qualification", "important_dates",
        "application_fee", "age_limit", "important_links", "short_details",
    ]
    coverage: Counter[str] = Counter()
    ok = [j for j in jobs if not j.get("error")]
    for job in ok:
        for field in fields:
            if job.get(field):
                coverage[field] += 1
    return {
        "jobs_attempted": len(jobs),
        "jobs_ok": len(ok),
        "jobs_failed": len(jobs) - len(ok),
        "field_coverage": {f: {"found": coverage[f], "of": len(ok)} for f in fields},
    }


def extract_details(
    listing_jobs: list[dict[str, Any]],
    delay: float,
    extractor: Callable[[str, str], dict],
    mode_label: str = "llm",
    checkpoint: JobCheckpoint | None = None,
    usage: LLMUsageTracker | None = None,
) -> list[dict[str, Any]]:
    details: list[dict[str, Any]] = []
    total = len(listing_jobs)
    label = "LLM extracting" if mode_label == "llm" else "Extracting details"
    with Spinner(f"{label} 0/{total}") as spinner:
        for index, job in enumerate(listing_jobs, start=1):
            url = sanitize_url(job["url"])
            if checkpoint and checkpoint.is_complete(url):
                spinner.message = f"{label} {index}/{total}"
                continue
            try:
                html = fetch_html(url)
            except Exception as exc:  # noqa: BLE001
                result = {
                    "url": url,
                    "listing": job,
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
                parsed["listing"] = {
                    "category": job.get("category"),
                    "post_date": job.get("post_date"),
                    "recruitment_board": job.get("recruitment_board"),
                    "post_name": job.get("post_name"),
                    "qualification": job.get("qualification"),
                    "advertisement_no": job.get("advertisement_no"),
                    "last_date": job.get("last_date"),
                }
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
                    "listing": job,
                    "error": str(exc),
                }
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
                        parsed["listing"] = job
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
                            "listing": job,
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
                    result = {"url": url, "listing": job, "error": str(exc)}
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


def extract_one_job(url: str, mode: str = "llm", client: Any | None = None, model: str | None = None) -> dict[str, Any]:
    url = sanitize_url(url)
    usage = LLMUsageTracker()
    if mode == "llm" and client is None:
        client, model = resolve_client()
    extractor = make_detail_extractor(mode, client, model, usage)
    html = fetch_html(url)
    detail = extractor(html, url)
    detail["llm_usage"] = usage.to_dict(model) if mode == "llm" else None
    return detail


def run(
    listing_url: str = SOURCE_URL,
    listing_out: Path = LISTING_OUT,
    raw_out: Path = RAW_OUT,
    master_out: Path = MASTER_OUT,
    delay: float = 0.25,
    mode: str = "llm",
    client: Any | None = None,
    model: str | None = None,
    listings_html: Path | None = None,
    max_jobs: int | None = None,
    listings_only: bool = False,
    usage: LLMUsageTracker | None = None,
    resume: bool = False,
) -> dict[str, Any]:
    if max_jobs is not None and max_jobs < 1:
        raise ValueError("max_jobs must be at least 1")

    usage = usage or LLMUsageTracker()
    if mode == "llm" and client is None:
        client, model = resolve_client()
    checkpoint_path = raw_out.with_suffix(raw_out.suffix + ".checkpoint.json")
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
        with Spinner("Scraping listings"):
            if listings_html is not None:
                saved_html = listings_html.read_text(encoding="utf-8", errors="replace")
                listing = scrape_listing(listing_url, html=saved_html)
            else:
                listing = scrape_listing(listing_url)

        if max_jobs is not None:
            listing["jobs"] = listing["jobs"][:max_jobs]
            listing["count"] = len(listing["jobs"])
        checkpoint = JobCheckpoint.create(
            checkpoint_path,
            listing_url,
            listing["jobs"],
            mode=mode,
            usage=usage.snapshot(),
        )

    listing_out.write_text(json.dumps(listing, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    if listings_only or not listing["jobs"]:
        master = write_master(listing["jobs"], [], master_out)
        llm_usage = usage.to_dict(model) if mode == "llm" else None
        return {
            "listing_count": listing["count"],
            "raw_count": 0,
            "master_count": master["count"],
            "failed": 0,
            "listing_out": str(listing_out.resolve()),
            "raw_out": str(raw_out.resolve()),
            "master_out": str(master_out.resolve()),
            "summary": {"jobs_attempted": 0, "jobs_ok": 0, "jobs_failed": 0},
            "llm_usage": llm_usage,
        }

    raw_jobs = extract_details(
        listing["jobs"],
        delay=delay,
        extractor=extractor,
        mode_label=mode,
        checkpoint=checkpoint,
        usage=usage,
    )
    llm_usage = usage.to_dict(model) if mode == "llm" else None
    raw_payload = {
        "source": listing["source"],
        "extracted_at": datetime.now(timezone.utc).isoformat(),
        "extraction_mode": mode,
        "llm_model": usage.model if mode == "llm" else None,
        "llm_usage": llm_usage,
        "count": len(raw_jobs),
        "jobs": raw_jobs,
    }
    raw_payload["summary"] = summarize_raw(raw_jobs)
    raw_out.write_text(json.dumps(raw_payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    master = write_master(listing["jobs"], raw_jobs, master_out)
    return {
        "listing_count": listing["count"],
        "raw_count": len(raw_jobs),
        "master_count": master["count"],
        "failed": raw_payload["summary"]["jobs_failed"],
        "listing_out": str(listing_out.resolve()),
        "raw_out": str(raw_out.resolve()),
        "master_out": str(master_out.resolve()),
        "summary": raw_payload["summary"],
        "llm_usage": llm_usage,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="LLM-powered FreeJobAlert scraper and agent")
    parser.add_argument("--url", default=SOURCE_URL, help="Listing page URL")
    parser.add_argument("--listing-out", type=Path, default=LISTING_OUT)
    parser.add_argument("--raw-out", type=Path, default=RAW_OUT)
    parser.add_argument("--master-out", type=Path, default=MASTER_OUT)
    parser.add_argument("--delay", type=float, default=0.25, help="Delay between detail requests (seconds)")
    parser.add_argument("--rules", action="store_true", help="HTML parsing only (no LLM)")
    parser.add_argument("--chat", action="store_true", help="Interactive LLM agent")
    parser.add_argument("--ask", metavar="QUESTION", help="One-shot question to the agent")
    parser.add_argument(
        "--proxy",
        help="HTTP(S) proxy, e.g. http://127.0.0.1:8080 (or set HTTPS_PROXY in .env)",
    )
    parser.add_argument(
        "--listings-html",
        type=Path,
        metavar="FILE",
        help="Saved listing page HTML (use when the site is blocked on your network)",
    )
    parser.add_argument("--max-jobs", type=int, help="Cap how many detail pages to fetch")
    parser.add_argument(
        "--resume",
        action="store_true",
        help="Resume from the scraper checkpoint without repeating completed jobs.",
    )
    parser.add_argument(
        "--listings-only",
        action="store_true",
        help="Only parse the listing table; skip detail pages",
    )
    parser.add_argument(
        "--detail-url",
        metavar="URL",
        help="Fetch and extract one job article (full detail JSON to stdout)",
    )
    args = parser.parse_args()

    _load_env()
    set_proxies(args.proxy or os.getenv("HTTPS_PROXY") or os.getenv("HTTP_PROXY"))

    mode = "rules" if args.rules else "llm"

    if args.detail_url:
        try:
            detail = extract_one_job(args.detail_url, mode=mode)
        except SiteBlockedError as exc:
            print(f"Blocked: {exc}", file=sys.stderr)
            return 1
        except Exception as exc:  # noqa: BLE001
            print(f"Error: {exc}", file=sys.stderr)
            return 1
        print(json.dumps(detail, ensure_ascii=False, indent=2))
        if detail.get("llm_usage"):
            print_llm_cost(detail["llm_usage"])
        return 0

    if args.chat or args.ask:
        try:
            client, model = resolve_client()
        except SystemExit as exc:
            print(exc, file=sys.stderr)
            return 1
        agent = FreeJobAlertAgent(client, model, detail_mode=mode)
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
            listing_out=args.listing_out,
            raw_out=args.raw_out,
            master_out=args.master_out,
            delay=args.delay,
            mode=mode,
            listings_html=args.listings_html,
            max_jobs=args.max_jobs,
            listings_only=args.listings_only,
            resume=args.resume,
        )
    except SiteBlockedError as exc:
        print(f"Blocked: {exc}", file=sys.stderr)
        return 1
    except SystemExit as exc:
        print(exc, file=sys.stderr)
        return 1
    except Exception as exc:  # noqa: BLE001
        print(f"Error: {exc}", file=sys.stderr)
        return 1

    mode_label = "LLM" if mode == "llm" else "rules"
    print(f"Mode: {mode_label}")
    print(f"Listings:   {result['listing_count']} -> {result['listing_out']}")
    print(f"Details:    {result['raw_count']} -> {result['raw_out']}")
    print(f"Master JSON: {result['master_count']} ({result['failed']} failed) -> {result['master_out']}")
    if result.get("llm_usage"):
        print_llm_cost(result["llm_usage"])
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
