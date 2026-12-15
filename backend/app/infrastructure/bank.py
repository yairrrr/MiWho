"""Load the committed question bank once; no network or database IO."""

import json
from functools import lru_cache
from pathlib import Path

from app.domain.questions.bank import BankDataError, QuestionBank, parse_item, parse_topic

BANK_DIR = Path(__file__).resolve().parents[1] / "data" / "bank"
MAX_FILE_BYTES = 2_000_000


def _read(path: Path) -> object:
    if not path.is_file() or path.is_symlink() or path.stat().st_size > MAX_FILE_BYTES:
        raise BankDataError(f"unreadable bank file: {path.name}")
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError):
        raise BankDataError(f"invalid JSON in bank file: {path.name}") from None


def load_bank(directory: Path = BANK_DIR) -> QuestionBank:
    general = _read(directory / "general.json")
    if not isinstance(general, dict) or not isinstance(general.get("items"), list):
        raise BankDataError("general.json must hold an items list")
    raw_categories = general.get("categories", [])
    if not isinstance(raw_categories, list) or not all(
        isinstance(c, list) and len(c) == 2 and all(isinstance(v, str) and v for v in c) for c in raw_categories
    ):
        raise BankDataError("general.json categories must be [id, title] pairs")
    categories = [(c[0], c[1]) for c in raw_categories]
    topics = [parse_topic(_read(path)) for path in sorted((directory / "topics").glob("*.json"))]
    known = {category_id for category_id, _ in categories}
    for topic in topics:
        if topic.category not in known:
            raise BankDataError(f"topic {topic.topic_id}: unknown category {topic.category}")
    return QuestionBank([parse_item(item) for item in general["items"]], topics, categories)


@lru_cache(maxsize=1)
def get_bank() -> QuestionBank:
    return load_bank()
