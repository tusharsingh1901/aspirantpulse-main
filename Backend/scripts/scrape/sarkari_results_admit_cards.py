#!/usr/bin/env python3
"""LLM-powered Sarkari Result admit card scraper.

Install deps once:
  pip install requests beautifulsoup4 openai python-dotenv

Requires llm_cost.py in the same folder (tracks token usage and cost).

Set GROQ_API_KEY, OPENAI_API_KEY, or OLLAMA_API_KEY in Backend/.env
(see Backend/scripts/scrape/.env.example), then run:
  python admit_cards.py                  # scrape listing + all detail pages (LLM)
  python admit_cards.py --max-items 5    # cap detail pages (useful for testing)
  python admit_cards.py --listings-only  # scrape listing only (no file written)
  python admit_cards.py --detail-url URL # one admit card page to stdout
  python admit_cards.py --rules          # HTML parsing only, no LLM

Groq Cloud defaults to openai/gpt-oss-120b, then qwen/qwen3.8-27b,
then openai/gpt-oss-20b. Set GROQ_MODEL to override the primary model.
Rerun with --resume to continue an interrupted batch from its checkpoint.

Output: ../data/admit_master.json
"""

from __future__ import annotations

import argparse
import json
import re
import sys
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Callable
from urllib.parse import urljoin, urlparse

from bs4 import Tag

from llm_cost import (
    LLMUsageTracker,
    ModelFallbackExhausted,
    chat_completion,
    format_llm_cost,
    print_llm_cost,
)
from scraper_checkpoint import JobCheckpoint
from sarkari_result import (
    ALLOWED_HOSTS,
    Spinner,
    clean_text,
    extract_advertisement_no,
    extract_job_details,
    extract_organization,
    extract_status,
    fetch_html,
    flexible_date,
    map_date_field,
    normalize_links,
    page_text_for_llm,
    resolve_client,
    slug_from_url,
)

# ---------------------------------------------------------------------------
# Config
# ---------------------------------------------------------------------------

SOURCE_URL = "https://sarkariresult.com.cm/admit-card/"
MASTER_OUT = Path(__file__).resolve().parents[1] / "data" / "admit_master.json"

TITLE_SUFFIX_RE = re.compile(r"\s[–-]\s+(.+)$")
ADMIT_LISTING_STATUS = (
    "Out", "Exam Date", "Exam City Details", "Postponed", "Revised", "Schedule",
    "Application Status", "Fee Payment", "Interview Letter", "Dummy",
    "PE & MT", "PET", "PST", "DV", "Mains", "Pre",
)


# ---------------------------------------------------------------------------
# Listing scrape (no "Last Date:" suffix on admit-card page)
# ---------------------------------------------------------------------------

def extract_listing_status(title: str) -> str | None:
    match = TITLE_SUFFIX_RE.search(title)
    if match:
        return clean_text(match.group(1))
    for marker in ADMIT_LISTING_STATUS:
        if marker.lower() in title.lower():
            return marker
    return None


def split_listing_title(full_title: str) -> tuple[str, str | None]:
    match = TITLE_SUFFIX_RE.search(full_title)
    if match:
        base = clean_text(full_title[: match.start()])
        return base or full_title, clean_text(match.group(1))
    return full_title, None


def _admit_from_item(item: Tag, source_url: str) -> dict[str, Any] | None:
    if "latest-post-ad" in (item.get("class") or []):
        return None
    link = item.find("a")
    if not isinstance(link, Tag) or not link.get("href"):
        return None
    full_title = clean_text(link.get_text(" ", strip=True))
    if not full_title:
        return None
    title, suffix_status = split_listing_title(full_title)
    return {
        "title": title,
        "full_title": full_title,
        "url": urljoin(source_url, str(link["href"])),
        "listing_status": suffix_status or extract_listing_status(full_title),
        "status_tags": extract_status(full_title),
    }


def parse_admit_listings(html: str, source_url: str) -> list[dict[str, Any]]:
    from bs4 import BeautifulSoup

    soup = BeautifulSoup(html, "html.parser")
    lists = soup.select("ul.wp-block-latest-posts, ul.wp-block-latest-posts__list")
    if not lists:
        raise ValueError("Could not find admit card list on the page.")

    items: list[dict[str, Any]] = []
    seen: set[str] = set()
    for listing in lists:
        for item in listing.find_all("li", recursive=False):
            if not isinstance(item, Tag):
                continue
            parsed = _admit_from_item(item, source_url)
            if parsed and parsed["url"] not in seen:
                seen.add(parsed["url"])
                parsed["rank"] = len(items) + 1
                items.append(parsed)
    return items


def scrape_listing(url: str) -> dict[str, Any]:
    items = parse_admit_listings(fetch_html(url), source_url=url)
    return {
        "source": url,
        "scraped_at": datetime.now(timezone.utc).isoformat(),
        "count": len(items),
        "items": items,
    }


# ---------------------------------------------------------------------------
# Detail extraction (LLM + rules fallback)
# ---------------------------------------------------------------------------

ADMIT_DETAIL_EXTRACTION_PROMPT = """You extract structured data from a Sarkari Result admit-card / exam-update page.

Return ONLY valid JSON (no markdown) with exactly these keys:
- title (string)
- subtitle (string)
- post_date (string or null)
- short_details (string)
- exam_name (string or null — e.g. "SSC CGL Tier-I 2026")
- organization (string or null — conducting body)
- admit_card_status (string or null — e.g. "Out", "Before Exam", "Exam City Details")
- important_dates (object: label -> value)
- exam_schedule (object: label -> value — exam dates, shifts, city intimation, PET/PST dates)
- application_fee (object: label -> value, if present)
- age_limit (object: label -> value, if present)
- instructions (array of strings — candidate instructions, documents required, etc.)
- important_links (array of {"label": str, "action": str, "url": str})

Copy labels and values from the page. Use {} or [] when a section is missing.
Never invent exam dates, admit card links, or URLs."""


def extract_admit_details_llm(
    client: Any,
    model: str,
    html: str,
    url: str,
    tracker: LLMUsageTracker | None = None,
) -> dict:
    page_text = page_text_for_llm(html)
    messages = [
        {"role": "system", "content": ADMIT_DETAIL_EXTRACTION_PROMPT},
        {"role": "user", "content": f"URL: {url}\n\nPage text:\n{page_text}"},
    ]
    response = chat_completion(
        client,
        model,
        messages,
        tracker=tracker,
        phase="admit_detail_extraction",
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
        ("important_dates", {}),
        ("exam_schedule", {}),
        ("application_fee", {}),
        ("age_limit", {}),
        ("instructions", []),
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
        return extract_admit_details_llm(client, model, html, url, tracker=tracker)

    return _extract


# ---------------------------------------------------------------------------
# Master schema
# ---------------------------------------------------------------------------

def normalize_exam_dates(raw_dates: dict[str, str], raw_schedule: dict[str, str]) -> dict:
    dates = {
        k: None for k in (
            "apply_start", "apply_end", "fee_end", "correction_end",
            "exam", "pre_exam", "mains_exam", "admit_card", "result",
            "pet_pst", "dv", "city_intimation",
        )
    }
    combined = {**(raw_dates or {}), **(raw_schedule or {})}
    for label, value in combined.items():
        text = label.lower()
        parsed = flexible_date(value)
        if not parsed:
            continue
        if any(n in text for n in ("admit card", "hall ticket", "call letter")):
            field = "admit_card"
        elif any(n in text for n in ("exam city", "city details", "centre", "center")):
            field = "city_intimation"
        elif any(n in text for n in ("pet", "pst", "pe & mt", "physical")):
            field = "pet_pst"
        elif any(n in text for n in ("dv", "document verification")):
            field = "dv"
        else:
            field = map_date_field(label)
        if field and dates.get(field) is None:
            dates[field] = parsed
    return dates


def admit_card_links(raw_links: list[dict]) -> list[dict]:
    links = normalize_links(raw_links)
    admit: list[dict] = []
    for link in links:
        text = f"{link.get('label', '')} {link.get('type', '')}".lower()
        if any(k in text for k in ("admit", "hall ticket", "call letter", "download", "login")):
            admit.append(link)
    return admit


def normalize_admit(item: dict) -> dict:
    summary = item.get("short_details") or None
    listing_title = item.get("listing_title") or item.get("full_title") or item.get("title")
    org = item.get("organization") or extract_organization(summary)
    raw_dates = item.get("important_dates") or {}
    raw_schedule = item.get("exam_schedule") or {}
    raw_links = item.get("important_links") or []

    return {
        "id": slug_from_url(item.get("url") or ""),
        "url": item.get("url"),
        "title": item.get("title") or listing_title,
        "subtitle": item.get("subtitle") or listing_title,
        "exam_name": item.get("exam_name"),
        "organization": org,
        "advertisement_no": extract_advertisement_no(summary),
        "listing_status": item.get("listing_status"),
        "admit_card_status": item.get("admit_card_status") or item.get("listing_status"),
        "published_at": item.get("post_date"),
        "summary": summary,
        "dates": normalize_exam_dates(raw_dates, raw_schedule),
        "instructions": item.get("instructions") or [],
        "admit_links": admit_card_links(raw_links),
        "links": normalize_links(raw_links),
        "raw": {
            "important_dates": raw_dates,
            "exam_schedule": raw_schedule,
            "important_links": raw_links,
        },
    }


def write_master(source: dict, path: Path, meta: dict | None = None) -> dict:
    items = [normalize_admit(i) for i in source.get("items", []) if not i.get("error")]
    payload = {
        "source": source.get("source"),
        "extracted_at": datetime.now(timezone.utc).isoformat(),
        "count": len(items),
        "items": items,
    }
    if meta:
        payload.update(meta)
    path.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return payload


def summarize_raw(items: list[dict]) -> dict:
    fields = [
        "title", "subtitle", "post_date", "short_details", "exam_name", "organization",
        "admit_card_status", "important_dates", "exam_schedule", "instructions", "important_links",
    ]
    coverage: dict[str, int] = {}
    ok = [i for i in items if not i.get("error")]
    for item in ok:
        for field in fields:
            if item.get(field):
                coverage[field] = coverage.get(field, 0) + 1
    return {
        "items_attempted": len(items),
        "items_ok": len(ok),
        "items_failed": len(items) - len(ok),
        "field_coverage": {f: {"found": coverage.get(f, 0), "of": len(ok)} for f in fields},
    }


def extract_details(
    listing_items: list[dict],
    delay: float,
    extractor: Callable[[str, str], dict],
    mode_label: str = "llm",
    timeout: int = 60,
    checkpoint: JobCheckpoint | None = None,
    usage: LLMUsageTracker | None = None,
) -> list[dict]:
    details: list[dict] = []
    total = len(listing_items)
    label = "LLM extracting" if mode_label == "llm" else "Extracting details"
    with Spinner(f"{label} 0/{total}") as spinner:
        for index, listing in enumerate(listing_items, start=1):
            url = listing["url"]
            if checkpoint and checkpoint.is_complete(url):
                spinner.message = f"{label} {index}/{total}"
                continue
            try:
                html = fetch_html(url, timeout=timeout)
            except Exception as exc:  # noqa: BLE001
                result = {
                    "url": url,
                    "listing_title": listing.get("title"),
                    "listing_status": listing.get("listing_status"),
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
                parsed["listing_title"] = listing.get("title")
                parsed["full_title"] = listing.get("full_title")
                parsed["listing_status"] = listing.get("listing_status")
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
                    "listing_title": listing.get("title"),
                    "listing_status": listing.get("listing_status"),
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
                        parsed["listing_title"] = listing.get("title")
                        parsed["full_title"] = listing.get("full_title")
                        parsed["listing_status"] = listing.get("listing_status")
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
                            "listing_title": listing.get("title"),
                            "listing_status": listing.get("listing_status"),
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
                        "listing_title": listing.get("title"),
                        "listing_status": listing.get("listing_status"),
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
    return checkpoint.results_for(listing_items) if checkpoint else details


def validate_url(url: str) -> None:
    host = urlparse(url).netloc.lower().removeprefix("www.")
    if host not in ALLOWED_HOSTS:
        raise ValueError(f"URL host not allowed: {host}")


def run(
    listing_url: str = SOURCE_URL,
    master_out: Path = MASTER_OUT,
    delay: float = 0.25,
    timeout: int = 60,
    mode: str = "llm",
    max_items: int | None = None,
    listings_only: bool = False,
    client: Any | None = None,
    model: str | None = None,
    usage: LLMUsageTracker | None = None,
    resume: bool = False,
) -> dict:
    if max_items is not None and max_items < 1:
        raise ValueError("max_items must be at least 1")

    usage = usage or LLMUsageTracker()
    if mode == "llm" and client is None and not listings_only:
        client, model = resolve_client()
    if listings_only:
        usage.model = model or usage.model
        extractor = make_detail_extractor(mode, client, model, usage)
        with Spinner("Scraping admit card listings"):
            listing = scrape_listing(listing_url)
        return {
            "listing_count": listing["count"],
            "listings_only": True,
        }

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
            "items": checkpoint.listing_jobs,
        }
    else:
        with Spinner("Scraping admit card listings"):
            listing = scrape_listing(listing_url)
        items = listing["items"][:max_items] if max_items is not None else listing["items"]
        listing["count"] = len(items)
        listing["items"] = items
        checkpoint = JobCheckpoint.create(
            checkpoint_path,
            listing_url,
            items,
            mode=mode,
            usage=usage.snapshot(),
        )

    items = listing["items"]

    raw_items = extract_details(
        items,
        delay=delay,
        extractor=extractor,
        mode_label=mode,
        timeout=timeout,
        checkpoint=checkpoint,
        usage=usage,
    )
    llm_usage = usage.to_dict(model) if mode == "llm" else None
    summary = summarize_raw(raw_items)
    raw_payload = {
        "source": listing["source"],
        "items": raw_items,
    }
    master = write_master(
        raw_payload,
        master_out,
        meta={
            "listing_count": listing["count"],
            "extraction_mode": mode,
            "llm_model": usage.model if mode == "llm" else None,
            "llm_usage": llm_usage,
            "summary": summary,
        },
    )
    return {
        "listing_count": listing["count"],
        "master_count": master["count"],
        "failed": summary["items_failed"],
        "master_out": str(master_out.resolve()),
        "summary": summary,
        "llm_usage": llm_usage,
    }


def extract_one_url(url: str, mode: str = "llm") -> dict:
    validate_url(url)
    usage = LLMUsageTracker()
    client = model = None
    if mode == "llm":
        client, model = resolve_client()
        usage.model = model
    extractor = make_detail_extractor(mode, client, model, usage)
    html = fetch_html(url)
    try:
        result = extractor(html, url)
    except Exception as exc:  # noqa: BLE001
        if mode == "llm":
            result = extract_job_details(html, url)
            result["extraction"] = "rules_fallback"
            result["llm_error"] = str(exc)
        else:
            raise
    if mode == "llm":
        result["llm_usage"] = usage.to_dict(model)
    return result


def main() -> int:
    parser = argparse.ArgumentParser(
        description="LLM-powered Sarkari Result admit card scraper"
    )
    parser.add_argument("--url", default=SOURCE_URL, help="Admit card listing page URL")
    parser.add_argument("--master-out", type=Path, default=MASTER_OUT, help="Output master JSON path")
    parser.add_argument("--delay", type=float, default=0.25, help="Delay between detail requests (seconds)")
    parser.add_argument("--timeout", type=int, default=60, help="HTTP read timeout per page (seconds)")
    parser.add_argument(
        "--rules",
        action="store_true",
        help="Use HTML parsing only (no LLM). Default is LLM extraction.",
    )
    parser.add_argument("--max-items", type=int, help="Cap how many detail pages to fetch")
    parser.add_argument(
        "--resume",
        action="store_true",
        help="Resume from the checkpoint and skip completed items.",
    )
    parser.add_argument(
        "--listings-only",
        action="store_true",
        help="Only parse the listing page; skip detail pages",
    )
    parser.add_argument(
        "--detail-url",
        metavar="URL",
        help="Fetch and extract one admit card page (JSON to stdout)",
    )
    args = parser.parse_args()
    mode = "rules" if args.rules else "llm"

    if args.detail_url:
        try:
            result = extract_one_url(args.detail_url, mode=mode)
        except SystemExit as exc:
            print(exc, file=sys.stderr)
            return 1
        except Exception as exc:  # noqa: BLE001
            print(f"Error: {exc}", file=sys.stderr)
            return 1
        print(json.dumps(result, ensure_ascii=False, indent=2))
        if mode == "llm" and result.get("llm_usage"):
            print(f"\n{format_llm_cost(result['llm_usage'])}", file=sys.stderr)
        return 0

    try:
        result = run(
            listing_url=args.url,
            master_out=args.master_out,
            delay=args.delay,
            timeout=args.timeout,
            mode=mode,
            max_items=args.max_items,
            listings_only=args.listings_only,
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
    if result.get("listings_only"):
        print(f"Listing items: {result['listing_count']} (no file written)")
        return 0
    print(
        f"Master JSON: {result['master_count']} items "
        f"({result['failed']} failed) from {result['listing_count']} listings "
        f"-> {result['master_out']}"
    )
    if result.get("llm_usage"):
        print_llm_cost(result["llm_usage"])
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
