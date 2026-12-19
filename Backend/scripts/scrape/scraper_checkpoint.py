import json
import os
import tempfile
from pathlib import Path
from typing import Any


class JobCheckpoint:
    VERSION = 1

    def __init__(
        self,
        path: Path,
        source: str,
        listing_jobs: list[dict[str, Any]],
        mode: str = "llm",
        results: dict[str, dict[str, Any]] | None = None,
        completed_urls: set[str] | None = None,
        usage: dict[str, Any] | None = None,
    ) -> None:
        self.path = path
        self.source = source
        self.listing_jobs = listing_jobs
        self.mode = mode
        self.results = results or {}
        self.completed_urls = completed_urls or set()
        self.usage = usage

    @classmethod
    def create(
        cls,
        path: Path,
        source: str,
        listing_jobs: list[dict[str, Any]],
        mode: str = "llm",
        usage: dict[str, Any] | None = None,
    ) -> "JobCheckpoint":
        checkpoint = cls(path, source, listing_jobs, mode=mode, usage=usage)
        checkpoint._save()
        return checkpoint

    @classmethod
    def load(
        cls, path: Path, source: str, mode: str = "llm"
    ) -> "JobCheckpoint | None":
        if not path.exists():
            return None

        payload = json.loads(path.read_text(encoding="utf-8"))
        if not isinstance(payload, dict) or payload.get("version") != cls.VERSION:
            raise ValueError(f"Unsupported checkpoint format: {path}")
        if payload.get("source") != source:
            raise ValueError(
                f"Checkpoint source does not match {source!r}: {path}"
            )
        if payload.get("mode") != mode:
            raise ValueError(
                f"Checkpoint mode does not match {mode!r}; start a fresh run "
                "without --resume."
            )

        listing_jobs = payload.get("listing_jobs")
        results = payload.get("results")
        completed_urls = payload.get("completed_urls")
        usage = payload.get("usage")
        if (
            not isinstance(listing_jobs, list)
            or not isinstance(results, dict)
            or not isinstance(completed_urls, list)
            or (usage is not None and not isinstance(usage, dict))
            or any(not isinstance(job, dict) for job in listing_jobs)
            or any(not isinstance(url, str) for url in completed_urls)
            or any(
                not isinstance(url, str) or not isinstance(result, dict)
                for url, result in results.items()
            )
        ):
            raise ValueError(f"Malformed checkpoint: {path}")

        return cls(
            path=path,
            source=source,
            listing_jobs=listing_jobs,
            mode=mode,
            results=results,
            completed_urls=set(completed_urls),
            usage=usage,
        )

    def is_complete(self, url: str) -> bool:
        return url in self.completed_urls

    def record(
        self,
        url: str,
        result: dict[str, Any],
        *,
        complete: bool,
        usage: dict[str, Any] | None = None,
    ) -> None:
        self.results[url] = result
        if complete:
            self.completed_urls.add(url)
        else:
            self.completed_urls.discard(url)
        if usage is not None:
            self.usage = usage
        self._save()

    def results_for(self, jobs: list[dict[str, Any]]) -> list[dict[str, Any]]:
        return [
            self.results[str(job["url"])]
            for job in jobs
            if str(job.get("url") or "") in self.results
        ]

    def _save(self) -> None:
        self.path.parent.mkdir(parents=True, exist_ok=True)
        payload = {
            "version": self.VERSION,
            "source": self.source,
            "mode": self.mode,
            "listing_jobs": self.listing_jobs,
            "results": self.results,
            "completed_urls": sorted(self.completed_urls),
            "usage": self.usage,
        }
        temporary_path: Path | None = None
        try:
            with tempfile.NamedTemporaryFile(
                mode="w",
                encoding="utf-8",
                dir=self.path.parent,
                prefix=f".{self.path.name}.",
                suffix=".tmp",
                delete=False,
            ) as handle:
                temporary_path = Path(handle.name)
                json.dump(payload, handle, ensure_ascii=False, indent=2)
                handle.write("\n")
            os.replace(temporary_path, self.path)
        finally:
            if temporary_path is not None and temporary_path.exists():
                temporary_path.unlink()
