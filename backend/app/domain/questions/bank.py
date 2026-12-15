"""The hand-written item bank behind audience/topic games.

Pure domain layer: parsing and selection only, no IO. Every *item* is one
card a player answers before the game, and carries the Hebrew phrasings the
game questions are built from, so wording is always written by a person:

- ``prompt``   — the card shown to the player.
- ``recap``    — a noun phrase that reads naturally after "שאלנו על".
- ``options``  — ``label`` (what the player taps) and ``plural`` (a
  gender-neutral plural verb phrase: "היו מוותרים על הטלפון לשבוע").
- scale items  — ``top_q`` / ``low_q``: the "who rated themselves…" question.

Any text may be a plain string or a mapping with a ``default`` plus
per-audience overrides, which is how wording changes with the audience.
"""

from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from random import Random

AUDIENCES: tuple[str, ...] = ("kids", "teens", "friends", "work")
ITEM_KINDS: tuple[str, ...] = ("choice", "scale", "text")
FIELD_PREFIX = "q."
SCALE_MAX = 5

# Warm-up fields kept from the original profile; the classic engine turns
# them into one or two opening questions.
BASE_FIELD_KEYS: tuple[str, ...] = ("favorite_food", "hobby", "favorite_music")
FREE_TEXT_BASE_KEY = "personal_fact"

MIN_ANSWERS = 5
TOPIC_GENERAL_ITEMS = 3
OPEN_GENERAL_ITEMS = 13
MAX_TEXT_ITEMS = 2
MIN_SCALE_ITEMS = 3

Text = str | Mapping[str, str]


INSIGHT_MAX = 200
CLOSING_MAX = 260


class BankDataError(ValueError):
    """The committed bank is malformed; it must never become game content."""


def text_for(value: Text, audience: str) -> str:
    """Resolve an audience-dependent text."""
    if isinstance(value, str):
        return value
    return value.get(audience) or value["default"]


@dataclass(frozen=True)
class BankOption:
    label: Text
    plural: Text


@dataclass(frozen=True)
class BankItem:
    item_id: str
    kind: str
    prompt: Text
    recap: Text = ""
    options: tuple[BankOption, ...] = ()
    low: Text = ""
    high: Text = ""
    top_q: Text = ""
    low_q: Text = ""
    audiences: frozenset[str] = frozenset(AUDIENCES)
    # Answers are shown only as group numbers, never with a name.
    anonymous: bool = False
    # Teasing items never accompany a serious topic.
    spicy: bool = False
    topic_id: str | None = None
    max_length: int = 60

    @property
    def field_key(self) -> str:
        return FIELD_PREFIX + self.item_id


@dataclass(frozen=True)
class Insight:
    """One hand-written sentence for the closing screen, about one answer.

    ``many`` is used when most of the group gave that answer, ``some`` when
    fewer did. Both may use ``{count}`` and ``{total}``.
    """

    item_id: str
    option: int
    many: Text
    some: Text


@dataclass(frozen=True)
class Topic:
    topic_id: str
    title: str
    category: str
    kind: str  # "social" | "content"
    tone: str  # "serious" | "light"
    blurb: str
    audiences: frozenset[str]
    items: tuple[BankItem, ...]
    # What the closing screen may say about the group, and the message it ends on.
    summary: tuple[Insight, ...] = ()
    closing: Text = ""


@dataclass(frozen=True)
class Card:
    """One questionnaire card as the player sees it."""

    field_key: str
    kind: str  # "base" | "choice" | "scale" | "text"
    prompt: str = ""
    options: tuple[str, ...] = ()
    low: str = ""
    high: str = ""
    max_length: int = 0


@dataclass(frozen=True)
class Questionnaire:
    audience: str
    topic: Topic | None
    cards: tuple[Card, ...]
    items: tuple[BankItem, ...]
    min_answers: int

    @property
    def items_by_key(self) -> dict[str, BankItem]:
        return {item.field_key: item for item in self.items}


class QuestionBank:
    """All general items and topics, validated once at load."""

    def __init__(self, general: Sequence[BankItem], topics: Sequence[Topic],
                 categories: Sequence[tuple[str, str]] = ()) -> None:
        seen: set[str] = set()
        for item in (*general, *(i for t in topics for i in t.items)):
            if item.item_id in seen:
                raise BankDataError(f"duplicate item id: {item.item_id}")
            seen.add(item.item_id)
        if len({t.topic_id for t in topics}) != len(topics):
            raise BankDataError("duplicate topic id")
        self.general = tuple(general)
        self.topics = {t.topic_id: t for t in topics}
        self.categories = tuple(categories)

    def topic(self, topic_id: str | None) -> Topic | None:
        return self.topics.get(topic_id) if topic_id else None

    def questionnaire(self, audience: str, topic_id: str | None, seed: int) -> Questionnaire:
        """The cards for one room: stable for a given room, varied across rooms."""
        if audience not in AUDIENCES:
            raise ValueError("unknown audience")
        rng = Random(seed)
        topic = self.topic(topic_id)
        serious = topic is not None and topic.tone == "serious"
        allow_text = audience != "kids"

        pool = [i for i in self.general if audience in i.audiences
                and (allow_text or i.kind != "text") and not (serious and i.spicy)]
        rng.shuffle(pool)
        if topic is not None:
            topic_items = [i for i in topic.items if audience in i.audiences and (allow_text or i.kind != "text")]
            general = [i for i in pool if i.kind == "choice"][:TOPIC_GENERAL_ITEMS]
        else:
            topic_items = []
            texts = [i for i in pool if i.kind == "text"][:MAX_TEXT_ITEMS]
            scales = [i for i in pool if i.kind == "scale"][:MIN_SCALE_ITEMS]
            rest = [i for i in pool if i.kind == "choice"]
            general = (rest[:OPEN_GENERAL_ITEMS - len(texts) - len(scales)] + scales + texts)
            rng.shuffle(general)

        items = (*general[:2], *topic_items, *general[2:])
        cards = [Card(field_key=key, kind="base") for key in BASE_FIELD_KEYS]
        cards += [_card(item, audience) for item in items]
        if allow_text and not serious:
            cards.append(Card(field_key=FREE_TEXT_BASE_KEY, kind="base"))
        return Questionnaire(audience, topic, tuple(cards), tuple(items), min(MIN_ANSWERS, len(cards)))


def _card(item: BankItem, audience: str) -> Card:
    return Card(
        field_key=item.field_key,
        kind=item.kind,
        prompt=text_for(item.prompt, audience),
        options=tuple(text_for(o.label, audience) for o in item.options),
        low=text_for(item.low, audience),
        high=text_for(item.high, audience),
        max_length=item.max_length if item.kind == "text" else 0,
    )


# --- parsing ---------------------------------------------------------------------


def _require(condition: bool, message: str) -> None:
    if not condition:
        raise BankDataError(message)


def _text(value: object, where: str, *, maximum: int, required: bool = True) -> Text:
    if isinstance(value, str):
        _require((bool(value.strip()) or not required) and len(value) <= maximum and value.isprintable(), where)
        return value
    _require(isinstance(value, dict) and isinstance(value.get("default"), str), where)
    for key, text in value.items():  # type: ignore[union-attr]
        _require(key == "default" or key in AUDIENCES, where)
        _require(isinstance(text, str) and bool(text.strip()) and len(text) <= maximum and text.isprintable(), where)
    return dict(value)  # type: ignore[arg-type]


def _audiences(value: object, where: str, default: frozenset[str]) -> frozenset[str]:
    if value is None:
        return default
    _require(isinstance(value, list) and bool(value) and all(a in AUDIENCES for a in value), where)
    return frozenset(value)  # type: ignore[arg-type]


def parse_item(raw: object, *, topic_id: str | None = None,
               default_audiences: frozenset[str] = frozenset(AUDIENCES)) -> BankItem:
    _require(isinstance(raw, dict), "item must be an object")
    assert isinstance(raw, dict)
    item_id = raw.get("id")
    _require(isinstance(item_id, str) and 0 < len(item_id) <= 48
             and all(c.isascii() and (c.isalnum() or c == "_") for c in item_id), f"bad item id: {item_id!r}")
    where = f"item {item_id}"
    kind = raw.get("kind", "choice")
    _require(kind in ITEM_KINDS, f"{where}: kind")
    known = {"id", "kind", "prompt", "recap", "options", "low", "high", "top_q", "low_q",
             "audiences", "anonymous", "spicy", "max"}
    _require(set(raw) <= known, f"{where}: unknown keys {sorted(set(raw) - known)}")
    prompt = _text(raw.get("prompt"), f"{where}: prompt", maximum=140)
    audiences = _audiences(raw.get("audiences"), f"{where}: audiences", default_audiences)
    anonymous, spicy = raw.get("anonymous", False), raw.get("spicy", False)
    _require(isinstance(anonymous, bool) and isinstance(spicy, bool), f"{where}: flags")

    options: tuple[BankOption, ...] = ()
    recap: Text = ""
    low: Text = ""
    high: Text = ""
    top_q: Text = ""
    low_q: Text = ""
    max_length = 60
    if kind == "choice":
        recap = _text(raw.get("recap"), f"{where}: recap", maximum=90)
        raw_options = raw.get("options")
        _require(isinstance(raw_options, list) and 2 <= len(raw_options) <= 4, f"{where}: options")
        options = tuple(
            BankOption(
                label=_text(o.get("label") if isinstance(o, dict) else None, f"{where}: label", maximum=48),
                plural=_text(o.get("plural") if isinstance(o, dict) else None, f"{where}: plural", maximum=110),
            )
            for o in raw_options  # type: ignore[union-attr]
        )
    elif kind == "scale":
        _require(not anonymous, f"{where}: a scale item cannot be anonymous")
        low = _text(raw.get("low"), f"{where}: low", maximum=30)
        high = _text(raw.get("high"), f"{where}: high", maximum=30)
        top_q = _text(raw.get("top_q"), f"{where}: top_q", maximum=140)
        if raw.get("low_q") is not None:
            low_q = _text(raw.get("low_q"), f"{where}: low_q", maximum=140)
    else:
        _require(not anonymous, f"{where}: a text item cannot be anonymous")
        audiences = audiences - {"kids"}
        recap = _text(raw.get("recap"), f"{where}: recap", maximum=90)
        max_length = raw.get("max", 60)
        _require(type(max_length) is int and 10 <= max_length <= 80, f"{where}: max")
    return BankItem(item_id, kind, prompt, recap, options, low, high, top_q, low_q,
                    audiences, anonymous, spicy, topic_id, max_length)


def parse_topic(raw: object) -> Topic:
    _require(isinstance(raw, dict), "topic must be an object")
    assert isinstance(raw, dict)
    topic_id = raw.get("id")
    _require(isinstance(topic_id, str) and 0 < len(topic_id) <= 40
             and all(c.isascii() and (c.isalnum() or c == "_") for c in topic_id), f"bad topic id: {topic_id!r}")
    where = f"topic {topic_id}"
    _require(raw.get("kind") in ("social", "content") and raw.get("tone") in ("serious", "light"), f"{where}: kind/tone")
    audiences = _audiences(raw.get("audiences"), f"{where}: audiences", frozenset(AUDIENCES))
    raw_items = raw.get("items")
    _require(isinstance(raw_items, list) and len(raw_items) >= 8, f"{where}: needs at least 8 items")
    items = tuple(parse_item(i, topic_id=topic_id, default_audiences=audiences) for i in raw_items)  # type: ignore[union-attr]
    _require(all(i.audiences <= audiences for i in items), f"{where}: item audience outside the topic's")
    by_id = {i.item_id: i for i in items}
    _require(set(raw) <= {"id", "title", "category", "kind", "tone", "blurb", "audiences", "items",
                          "summary", "closing"}, f"{where}: unknown keys")
    raw_summary = raw.get("summary")
    _require(isinstance(raw_summary, list) and len(raw_summary) >= 4, f"{where}: needs at least 4 insights")
    summary: list[Insight] = []
    for entry in raw_summary:  # type: ignore[union-attr]
        _require(isinstance(entry, dict) and set(entry) == {"item", "option", "many", "some"}
                 and entry["item"] in by_id and by_id[entry["item"]].kind == "choice"
                 and type(entry["option"]) is int and 0 <= entry["option"] < len(by_id[entry["item"]].options),
                 f"{where}: summary")
        sentences = [_text(entry[key], f"{where}: insight {entry['item']}", maximum=INSIGHT_MAX)
                     for key in ("many", "some")]
        for sentence in sentences:
            for variant in ([sentence] if isinstance(sentence, str) else sentence.values()):
                try:
                    variant.format(count=2, total=5)
                except (KeyError, IndexError, ValueError) as error:
                    raise BankDataError(f"{where}: insight {entry['item']}: bad placeholder") from error
                _require("{count}" in variant, f"{where}: insight {entry['item']} must say how many")
        summary.append(Insight(entry["item"], entry["option"], *sentences))
    closing = _text(raw.get("closing"), f"{where}: closing", maximum=CLOSING_MAX)
    title = _text(raw.get("title"), f"{where}: title", maximum=40)
    blurb = _text(raw.get("blurb"), f"{where}: blurb", maximum=120)
    category = raw.get("category")
    _require(isinstance(title, str) and isinstance(blurb, str) and isinstance(category, str) and bool(category),
             f"{where}: title/blurb/category")
    return Topic(topic_id, title, category, raw["kind"], raw["tone"], blurb, audiences, items, tuple(summary), closing)  # type: ignore[arg-type]
