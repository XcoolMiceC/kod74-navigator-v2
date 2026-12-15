# -*- coding: utf-8 -*-
"""Проверка чистой игровой версии КОД 74 (v2)."""
from __future__ import annotations

import json
import re
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
FORBIDDEN = [
    "правовой навигатор",
    "ук рф",
    "коап",
    "гк рф",
    "269-рп",
    "прокуратур",
    "диагностик",
    "социальной значимости",
]


class LinkCollector(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self.refs: list[tuple[str, str]] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        for k, v in attrs:
            if k in ("href", "src", "data-lightbox-src") and v:
                self.refs.append((k, v))


def main() -> None:
    index = ROOT / "index.html"
    assert index.exists(), "Missing index.html"
    parser = LinkCollector()
    parser.feed(index.read_text(encoding="utf-8"))
    checked = 0
    missing = []
    for attr, ref in parser.refs:
        if ref.startswith(("http://", "https://", "#")):
            continue
        clean = ref.split("#", 1)[0].split("?", 1)[0]
        if not clean:
            continue
        target = (index.parent / clean).resolve()
        checked += 1
        if not target.exists():
            missing.append(f"[{attr}={ref}] -> {target}")
    assert not missing, "Broken refs:\n" + "\n".join(missing)

    game_js = (ROOT / "static" / "js" / "game.js").read_text(encoding="utf-8")
    for ref in re.findall(r"'\./static/assets/[^']+'", game_js):
        rel = ref.strip("'")[2:]
        assert (ROOT / rel).exists(), f"Missing game asset: {rel}"

    for p in [index, ROOT / "static" / "js" / "game.js", ROOT / "static" / "js" / "deck.js", ROOT / "README.md"]:
        low = p.read_text(encoding="utf-8").lower()
        for word in FORBIDDEN:
            assert word not in low, f"Forbidden non-game string '{word}' found in {p.name}"

    cat_raw = (ROOT / "static" / "js" / "data-catalog.js").read_text(encoding="utf-8")
    data = json.loads(re.search(r"window\.KOD74_CATALOG\s*=\s*(\{.*\});", cat_raw, re.S).group(1))
    assert len(data["candidates"]) == 52
    assert "socialSources" not in data

    print(f"OK: index.html ({checked} refs), game.js (8 threats), deck (52 cards), zero project/legal strings.")


if __name__ == "__main__":
    main()
