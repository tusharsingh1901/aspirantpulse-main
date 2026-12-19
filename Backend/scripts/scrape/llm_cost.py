"""Track LLM token usage and estimate API cost."""

from __future__ import annotations

import os
from dataclasses import dataclass, field
from typing import Any

# USD per 1M tokens: (input, output). Update as provider prices change.
MODEL_PRICING: dict[str, tuple[float, float]] = {
    "claude-sonnet-4-6": (3.0, 15.0),
    "claude-sonnet-4": (3.0, 15.0),
    "claude-3-5-sonnet": (3.0, 15.0),
    "claude-3-7-sonnet": (3.0, 15.0),
    "claude-opus-4": (15.0, 75.0),
    "claude-opus-4-6": (15.0, 75.0),
    "claude-3-opus": (15.0, 75.0),
    "claude-3-5-haiku": (0.80, 4.0),
    "claude-haiku-4-5": (0.80, 4.0),
    "gpt-4.1": (2.0, 8.0),
    "gpt-4.1-mini": (0.40, 1.60),
    "gpt-4o": (2.50, 10.0),
    "gpt-4o-mini": (0.15, 0.60),
    "gpt-4-turbo": (10.0, 30.0),
    "o1": (15.0, 60.0),
    "o1-mini": (3.0, 12.0),
    "o3-mini": (1.10, 4.40),
    "llama-3.3-70b-versatile": (0.0, 0.0),
    "llama3.2": (0.0, 0.0),
    "kimi-k3": (0.0, 0.0),
    "kimi-k3:cloud": (0.0, 0.0),
}


def uses_anthropic_api(client: Any) -> bool:
    base = str(getattr(client, "base_url", "") or "")
    return "anthropic.com" in base


def supports_openai_json_mode(client: Any) -> bool:
    """OpenAI-style response_format json_object; not supported on Anthropic/Ollama Cloud."""
    base = str(getattr(client, "base_url", "") or "")
    return not any(host in base for host in ("anthropic.com", "ollama.com"))


def _usage_as_dict(usage: Any) -> dict[str, Any]:
    if usage is None:
        return {}
    if isinstance(usage, dict):
        return usage
    if hasattr(usage, "model_dump"):
        try:
            return usage.model_dump()
        except Exception:
            pass
    return {k: getattr(usage, k) for k in ("prompt_tokens", "completion_tokens", "input_tokens", "output_tokens", "total_tokens")}


def _token_fields(usage: Any) -> tuple[int, int]:
    data = _usage_as_dict(usage)
    if not data:
        return 0, 0
    input_tokens = data.get("prompt_tokens") or data.get("input_tokens") or 0
    output_tokens = data.get("completion_tokens") or data.get("output_tokens") or 0
    return int(input_tokens or 0), int(output_tokens or 0)


def _estimate_tokens_from_text(text: str) -> int:
    """Rough fallback when the API omits usage (~4 chars per token for English)."""
    if not text:
        return 0
    return max(1, len(text) // 4)


def chat_completion(
    client: Any,
    model: str,
    messages: list[dict[str, Any]],
    *,
    tracker: LLMUsageTracker | None = None,
    phase: str = "default",
    json_mode: bool = False,
    temperature: float = 0,
    **extra: Any,
) -> Any:
    """Create a chat completion; skip OpenAI json_object mode on Anthropic."""
    kwargs: dict[str, Any] = {
        "model": model,
        "messages": messages,
        "temperature": temperature,
        **extra,
    }
    if json_mode and supports_openai_json_mode(client):
        kwargs["response_format"] = {"type": "json_object"}
    response = client.chat.completions.create(**kwargs)
    if tracker is not None:
        tracker.record(response, model, phase=phase, messages=messages)
    return response


def lookup_pricing(model: str) -> tuple[float, float, str]:
    """Return (input_per_mtok, output_per_mtok, pricing_source)."""
    env_in = os.getenv("LLM_INPUT_PRICE_PER_MTOK")
    env_out = os.getenv("LLM_OUTPUT_PRICE_PER_MTOK")
    if env_in is not None and env_out is not None:
        return float(env_in), float(env_out), "env"

    lower = model.lower()
    for key, prices in MODEL_PRICING.items():
        if key in lower:
            return prices[0], prices[1], f"table:{key}"

    if "haiku" in lower:
        return 0.80, 4.0, "table:haiku"
    if "opus" in lower:
        return 15.0, 75.0, "table:opus"
    if "sonnet" in lower:
        return 3.0, 15.0, "table:sonnet"
    if "mini" in lower or "llama" in lower or "ollama" in lower:
        return 0.0, 0.0, "table:free_or_local"
    return 0.0, 0.0, "unknown"


def estimate_cost_usd(model: str, input_tokens: int, output_tokens: int) -> dict[str, Any]:
    in_price, out_price, source = lookup_pricing(model)
    input_cost = (input_tokens / 1_000_000) * in_price
    output_cost = (output_tokens / 1_000_000) * out_price
    total = input_cost + output_cost
    result: dict[str, Any] = {
        "input_tokens": input_tokens,
        "output_tokens": output_tokens,
        "total_tokens": input_tokens + output_tokens,
        "input_cost_usd": round(input_cost, 6),
        "output_cost_usd": round(output_cost, 6),
        "total_cost_usd": round(total, 6),
        "pricing_source": source,
        "input_price_per_mtok_usd": in_price,
        "output_price_per_mtok_usd": out_price,
    }
    fx = os.getenv("LLM_USD_TO_INR")
    if fx:
        rate = float(fx)
        result["total_cost_inr"] = round(total * rate, 4)
        result["usd_to_inr"] = rate
    return result


@dataclass
class LLMUsageTracker:
    model: str = ""
    calls: int = 0
    input_tokens: int = 0
    output_tokens: int = 0
    by_phase: dict[str, dict[str, int]] = field(default_factory=dict)

    def record(
        self,
        response: Any,
        model: str,
        phase: str = "default",
        messages: list[dict[str, Any]] | None = None,
    ) -> None:
        self.model = model
        self.calls += 1
        usage = getattr(response, "usage", None)
        input_tokens, output_tokens = _token_fields(usage)
        estimated = False
        if input_tokens == 0 and output_tokens == 0:
            if messages:
                prompt_text = " ".join(str(m.get("content", "")) for m in messages)
                input_tokens = _estimate_tokens_from_text(prompt_text)
            choice = response.choices[0] if getattr(response, "choices", None) else None
            message = getattr(choice, "message", None) if choice else None
            content = getattr(message, "content", None) if message else None
            output_tokens = _estimate_tokens_from_text(str(content or ""))
            estimated = input_tokens > 0 or output_tokens > 0
        self.input_tokens += input_tokens
        self.output_tokens += output_tokens
        bucket = self.by_phase.setdefault(
            phase,
            {"calls": 0, "input_tokens": 0, "output_tokens": 0, "estimated": False},
        )
        bucket["calls"] += 1
        bucket["input_tokens"] += input_tokens
        bucket["output_tokens"] += output_tokens
        bucket["estimated"] = bucket["estimated"] or estimated

    def to_dict(self, model: str | None = None) -> dict[str, Any]:
        active_model = model or self.model or "unknown"
        cost = estimate_cost_usd(active_model, self.input_tokens, self.output_tokens)
        estimated = any(p.get("estimated") for p in self.by_phase.values())
        return {
            "model": active_model,
            "calls": self.calls,
            "input_tokens": self.input_tokens,
            "output_tokens": self.output_tokens,
            "total_tokens": self.input_tokens + self.output_tokens,
            "estimated": estimated,
            "by_phase": self.by_phase,
            "cost": cost,
        }


def format_llm_cost(summary: dict[str, Any]) -> str:
    if not summary or summary.get("calls", 0) == 0:
        return "LLM cost: no token usage recorded (local model or usage not returned)."
    cost = summary.get("cost") or {}
    token_note = " (~4 chars/token)" if summary.get("estimated") else ""
    lines = [
        f"LLM cost ({summary.get('model', 'unknown')}): "
        f"{summary.get('calls', 0)} calls, "
        f"{summary.get('total_tokens', 0):,} tokens "
        f"({summary.get('input_tokens', 0):,} in / {summary.get('output_tokens', 0):,} out){token_note}",
        f"  Cost: ${cost.get('total_cost_usd', 0):.4f} USD",
    ]
    if "total_cost_inr" in cost:
        lines.append(f"           ₹{cost['total_cost_inr']:.2f} INR (@ {cost.get('usd_to_inr')} USD/INR)")
    source = cost.get("pricing_source", "unknown")
    if source == "unknown":
        lines.append("  Note: model not in price table — set LLM_INPUT_PRICE_PER_MTOK / LLM_OUTPUT_PRICE_PER_MTOK in .env")
    elif source == "env":
        lines.append("  Pricing: from .env overrides")
    by_phase = summary.get("by_phase") or {}
    if len(by_phase) > 1:
        for phase, stats in by_phase.items():
            lines.append(
                f"  - {phase}: {stats['calls']} calls, "
                f"{stats['input_tokens'] + stats['output_tokens']:,} tokens"
            )
    return "\n".join(lines)


def print_llm_cost(summary: dict[str, Any]) -> None:
    print(format_llm_cost(summary))
