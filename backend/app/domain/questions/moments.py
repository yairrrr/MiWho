"""Turn questionnaire answers into the most surprising game questions.

Pure domain layer. The engine looks at how the group actually answered each
bank item and collects *moments* — a lone dissenter, a near 50/50 split,
something everyone agreed on, the person who rated themselves highest, two
people who answered almost identically. Each moment is scored for surprise,
and the game is assembled from the best ones in a light → personal →
unifying arc. Wording always comes from the item's hand-written phrasings.

Privacy: an item marked ``anonymous`` only ever produces group numbers, and
only when the numbers cannot point at a person (``ANON_MIN_GROUP`` answers,
at least two people on each side).
"""

from collections import Counter
from dataclasses import dataclass, field
from itertools import combinations
from random import Random

from app.domain.questions.bank import BankItem, Questionnaire, SCALE_MAX, text_for
from app.domain.questions.dataset import ProfileDataset
from app.domain.questions.question import Difficulty, QuestionOption

ANON_MIN_GROUP = 5
TOPIC_SHARE = 0.7
MAX_SUMMARY_LINES = 4

COUNT, MAJORITY, SPLIT, LONE, PAIR, TOP, AUTHOR, TWINS, UNANIMITY = (
    "BANK_COUNT", "BANK_MAJORITY", "BANK_SPLIT", "BANK_LONE", "BANK_PAIR",
    "BANK_TOP", "BANK_AUTHOR", "BANK_TWINS", "BANK_UNANIMITY",
)
_PERSONAL = frozenset({LONE, PAIR, TOP, AUTHOR, TWINS})
_KIND_CAP = {AUTHOR: 2, TWINS: 1, UNANIMITY: 1, SPLIT: 3, LONE: 2, PAIR: 2}
# A class is not a party: with children and teenagers no question may point
# at the one who answered differently from everyone else.
CLASSROOM = frozenset({"kids", "teens"})
_PAIR_TAILS = ("מסתבר שיש לכם משהו במשותף.", "יש לכם על מה לדבר.", "ידעתם את זה אחד על השני?")
_AUTHOR_TAILS = ("עכשיו יש לכם על מה לשאול.", "מי היה מנחש?", "מגיע לנו לשמוע את הסיפור המלא.")
GENERAL_CLOSING = "עכשיו אתם מכירים אחד את השני קצת יותר. שווה להמשיך את השיחה גם אחרי שהמשחק נגמר."


@dataclass(frozen=True)
class Moment:
    kind: str
    item_ids: tuple[str, ...]
    text: str
    options: tuple[str, ...]
    correct: int
    explanation: str
    score: float
    is_topic: bool
    # The player the question singles out, if any.
    focus: str | None = None
    difficulty: Difficulty = Difficulty.EASY
    field_keys: tuple[str, ...] = ()


@dataclass(frozen=True)
class BankGame:
    moments: tuple[Moment, ...]
    summary_title: str = ""
    summary_lines: tuple[str, ...] = ()
    summary_closing: str = ""


@dataclass
class _Answers:
    """One item's answers, in player order."""

    item: BankItem
    by_player: dict[str, str | int] = field(default_factory=dict)

    @property
    def n(self) -> int:
        return len(self.by_player)

    def counts(self) -> list[int]:
        tally = Counter(self.by_player.values())
        return [tally.get(index, 0) for index in range(len(self.item.options))]


def collect(dataset: ProfileDataset, questionnaire: Questionnaire) -> list[_Answers]:
    result = []
    for item in questionnaire.items:
        answers = _Answers(item)
        for player_id, value in dataset.values_for(item.field_key):
            if item.kind == "choice" and type(value) is int and 0 <= value < len(item.options):
                answers.by_player[player_id] = value
            elif item.kind == "scale" and type(value) is int and 1 <= value <= SCALE_MAX:
                answers.by_player[player_id] = value
            elif item.kind == "text" and isinstance(value, str) and value.strip():
                answers.by_player[player_id] = value.strip()
        result.append(answers)
    return result


def _safe_numbers(answers: _Answers, count: int) -> bool:
    """May this count be shown? Anonymous items need a crowd on both sides."""
    if not answers.item.anonymous:
        return True
    return answers.n >= ANON_MIN_GROUP and 2 <= count <= answers.n - 2


def _number_options(correct: int, maximum: int, rng: Random) -> tuple[tuple[str, ...], int]:
    values = {correct}
    for delta in rng.sample([-3, -2, -1, 1, 2, 3], 6):
        if len(values) == 4:
            break
        if 0 <= correct + delta <= maximum:
            values.add(correct + delta)
    ordered = sorted(values)
    return tuple(str(v) for v in ordered), ordered.index(correct)


def _people(dataset: ProfileDataset, correct: str, others: list[str], rng: Random) -> tuple[tuple[str, ...], int]:
    picked = rng.sample(others, min(3, len(others))) + [correct]
    rng.shuffle(picked)
    return tuple(dataset.display_name_for(p) for p in picked), picked.index(correct)


def find_moments(dataset: ProfileDataset, questionnaire: Questionnaire, rng: Random) -> list[Moment]:
    audience = questionnaire.audience
    serious = questionnaire.topic is not None and questionnaire.topic.tone == "serious"
    classroom = audience in CLASSROOM
    # Naming the odd one out is party humour: adults only, never on a serious topic.
    may_single_out = not classroom and not serious
    collected = collect(dataset, questionnaire)
    moments: list[Moment] = []

    def say(value) -> str:
        return text_for(value, audience)

    for answers in collected:
        item, n = answers.item, answers.n
        base = dict(item_ids=(item.item_id,), is_topic=item.topic_id is not None, field_keys=(item.field_key,))
        players = list(answers.by_player)

        if item.kind == "text":
            if n < 2 or len(players) < 2:
                continue
            for player_id, value in answers.by_player.items():
                others = [p for p in dataset.player_ids if p != player_id]
                names, correct = _people(dataset, player_id, others, rng)
                moments.append(Moment(
                    AUTHOR, text=f"שאלנו: «{say(item.prompt)}» מישהו ענה: «{value}». של מי זה?",
                    options=names, correct=correct,
                    explanation=f"זה של {dataset.display_name_for(player_id)}. " + rng.choice(_AUTHOR_TAILS),
                    score=0.95, focus=player_id, difficulty=Difficulty.MEDIUM, **base))
            continue

        if item.kind == "scale":
            if n < 3 or (serious and item.topic_id is None):
                continue
            average = sum(answers.by_player.values()) / n  # type: ignore[arg-type]
            for question, pick, limit, score in ((item.top_q, max, 4, 0.9), (item.low_q, min, -2, 0.8)):
                if not question or (classroom and (pick is min or item.spicy)):
                    continue
                edge = pick(answers.by_player.values())  # type: ignore[type-var]
                holders = [p for p, v in answers.by_player.items() if v == edge]
                if len(holders) != 1 or (limit > 0 and edge < limit) or (limit < 0 and edge > -limit):
                    continue
                names, correct = _people(dataset, holders[0], [p for p in players if p != holders[0]], rng)
                moments.append(Moment(
                    TOP, text=say(question), options=names, correct=correct,
                    explanation=(f"הציון של {dataset.display_name_for(holders[0])}: {edge} מתוך {SCALE_MAX}. "
                                 f"הממוצע של הקבוצה: {average:.1f}."),
                    score=score, focus=holders[0], difficulty=Difficulty.MEDIUM, **base))
            continue

        if n < 3:
            continue
        counts = answers.counts()
        labels = [say(o.label) for o in item.options]
        chosen = [i for i, c in enumerate(counts) if c]
        leader = max(range(len(counts)), key=lambda i: counts[i])
        unique_leader = counts.count(counts[leader]) == 1

        # Everyone but one / the only one.
        if not item.anonymous and may_single_out:
            for index, count in enumerate(counts):
                if count != 1:
                    continue
                loner = next(p for p, v in answers.by_player.items() if v == index)
                others = [p for p in players if p != loner]
                names, correct = _people(dataset, loner, others, rng)
                name = dataset.display_name_for(loner)
                if len(chosen) == 2:
                    other = next(i for i in chosen if i != index)
                    text = f"כולם חוץ מאחד {say(item.options[other].plural)}. מי יוצא הדופן?"
                    explanation = f"התשובה של {name}: «{labels[index]}». כל שאר ה־{n - 1} בחרו «{labels[other]}»."
                    score = 0.92
                else:
                    text = f"שאלנו: «{say(item.prompt)}» רק אחד מכם ענה «{labels[index]}». מי?"
                    explanation = f"{name}, לבד מול {n - 1}. מישהו צריך ללכת נגד הזרם."
                    score = 0.82
                moments.append(Moment(LONE, text=text, options=names, correct=correct, explanation=explanation,
                                      score=score, focus=loner, difficulty=Difficulty.MEDIUM, **base))

        # Exactly two share an answer: a question that connects instead of isolating.
        if not item.anonymous and not serious and n >= 4:
            for index, count in enumerate(counts):
                if count != 2:
                    continue
                first, second = rng.sample([p for p, v in answers.by_player.items() if v == index], 2)
                names, correct = _people(dataset, second, [p for p in players if p not in (first, second)], rng)
                one, two = dataset.display_name_for(first), dataset.display_name_for(second)
                moments.append(Moment(
                    PAIR, text=f"שניים מכם {say(item.options[index].plural)}. אחד מהם: {one}. מי השני?",
                    options=names, correct=correct,
                    explanation=f"{one} ו{two}. " + rng.choice(_PAIR_TAILS),
                    score=0.86, focus=second, difficulty=Difficulty.MEDIUM, **base))

        # A near 50/50 split between two options.
        if len(item.options) == 2 and n >= 4 and counts[0] != counts[1] \
                and abs(counts[0] - counts[1]) <= max(1, n // 6) and _safe_numbers(answers, min(counts)):
            winner = 0 if counts[0] > counts[1] else 1
            order = [0, 1]
            rng.shuffle(order)
            moments.append(Moment(
                SPLIT, text=f"שאלנו: «{say(item.prompt)}» נחלקתם כמעט חצי־חצי. איזה צד בכל זאת ניצח?",
                options=tuple(f"אלה ש{say(item.options[i].plural)}" for i in order), correct=order.index(winner),
                explanation=(f"{counts[winner]} מול {counts[1 - winner]}. "
                             + ("שווה לדבר על זה." if serious and item.topic_id is not None else "יש לכם על מה להתווכח בהפסקה." if classroom else "יש לכם על מה להתווכח.")),
                score=0.88, difficulty=Difficulty.MEDIUM, **base))

        # The most common answer among three or more options.
        if len(item.options) >= 3 and unique_leader and len(chosen) >= 2 and _safe_numbers(answers, counts[leader]):
            order = list(range(len(labels)))
            rng.shuffle(order)
            margin = counts[leader] - sorted(counts)[-2]
            if counts[leader] * 4 >= n * 3:
                tail = "כמעט פה אחד."
            elif margin == 1:
                tail = "ניצחון על חודו של קול."
            else:
                tail = ""
            moments.append(Moment(
                MAJORITY, text=f"שאלנו: «{say(item.prompt)}» מה ענו הכי הרבה מכם?",
                options=tuple(labels[i] for i in order), correct=order.index(leader),
                explanation=f"«{labels[leader]}»: {counts[leader]} מתוך {n}. {tail}".strip(),
                score=0.6 - min(0.2, 0.05 * margin), **base))

        # How many of you…
        candidates = [i for i, c in enumerate(counts) if 0 < c < n and _safe_numbers(answers, c)
                      and not (c == 1 and not item.anonymous)]
        if candidates:
            index = min(candidates, key=lambda i: (abs(counts[i] - n / 3), i))
            options, correct = _number_options(counts[index], n, rng)
            few, many = counts[index] * 3 <= n, counts[index] * 3 >= 2 * n
            surprise = 0.15 if few or many else 0.0
            opener = rng.choice(("", "נחשו: ", "תסתכלו רגע סביב. "))
            if serious or not (few or many):
                tail = ""
            elif few:
                tail = " פחות ממה שחשבתם?"
            else:
                tail = " כמעט כולכם."
            moments.append(Moment(
                COUNT, text=f"{opener}כמה מכם {say(item.options[index].plural)}?", options=options, correct=correct,
                explanation=f"{counts[index]} מתוך {n}.{tail}", score=0.5 + surprise, **base))

    moments.extend(_unanimity(collected, audience, rng))
    twins = _twins(dataset, collected, rng)
    if twins is not None:
        moments.append(twins)
    return moments


def _unanimity(collected: list[_Answers], audience: str, rng: Random) -> list[Moment]:
    """One thing the whole group agreed on, hidden among things it did not."""
    choice = [a for a in collected if a.item.kind == "choice" and not a.item.anonymous and a.n >= 3]
    unanimous = [(a, a.counts().index(a.n)) for a in choice if a.n in a.counts()]
    decoys = []
    for answers in choice:
        counts = answers.counts()
        if answers.n not in counts:
            index = max(range(len(counts)), key=lambda i: counts[i])
            decoys.append(text_for(answers.item.options[index].plural, audience))
    if not unanimous or len(decoys) < 2:
        return []
    answers, index = rng.choice(unanimous)
    truth = text_for(answers.item.options[index].plural, audience)
    options = rng.sample(decoys, min(3, len(decoys))) + [truth]
    rng.shuffle(options)
    return [Moment(
        UNANIMITY, item_ids=(answers.item.item_id,), text="דבר אחד נכון לגבי כולכם, בלי יוצא מן הכלל. מה?",
        options=tuple(options), correct=options.index(truth),
        explanation=f"כל ה־{answers.n} ענו אותו דבר. יש לכם יותר במשותף ממה שחשבתם.",
        score=0.9, is_topic=answers.item.topic_id is not None, difficulty=Difficulty.HARD,
        field_keys=(answers.item.field_key,))]


def _twins(dataset: ProfileDataset, collected: list[_Answers], rng: Random) -> Moment | None:
    """Two players whose answers match more than any other pair's."""
    usable = [a for a in collected if a.item.kind == "choice" and not a.item.anonymous]
    if len(dataset.player_ids) < 4:
        return None
    best: list[tuple[int, tuple[str, str]]] = []
    for first, second in combinations(dataset.player_ids, 2):
        shared = [a for a in usable if first in a.by_player and second in a.by_player]
        same = sum(1 for a in shared if a.by_player[first] == a.by_player[second])
        if len(shared) >= 5 and same * 5 >= len(shared) * 4:
            best.append((same, (first, second)))
    if not best:
        return None
    top = max(score for score, _ in best)
    winners = [pair for score, pair in best if score == top]
    if len(winners) != 1:
        return None
    anchor, twin = winners[0] if rng.random() < 0.5 else winners[0][::-1]
    others = [p for p in dataset.player_ids if p not in (anchor, twin)]
    names, correct = _people(dataset, twin, others, rng)
    return Moment(
        TWINS, item_ids=("",), text=f"שניים מכם ענו כמעט אותו דבר על הכול. אחד מהם: {dataset.display_name_for(anchor)}. מי השני?",
        options=names, correct=correct,
        explanation=(f"{dataset.display_name_for(anchor)} ו{dataset.display_name_for(twin)} "
                     f"ענו אותו דבר על {top} שאלות. שווה לבדוק מה עוד משותף לכם."),
        score=0.87, is_topic=False, focus=twin, difficulty=Difficulty.HARD)


# --- assembling the game ------------------------------------------------------------


def _pick(pool: list[Moment], wanted: int, taken: list[Moment], total: int, rng: Random) -> None:
    """Greedy pick by score: one question per item, varied kinds, fair spotlight."""
    kind_cap = max(2, -(-total // 3))
    ranked = sorted(pool, key=lambda m: m.score + rng.random() * 0.08, reverse=True)
    # Two passes under the variety caps, then a last one that only keeps the
    # one-question-per-item rule, so a small group still gets a full game.
    for spotlight_cap, capped in ((1, True), (2, True), (3, False)):
        for moment in ranked:
            if wanted <= 0:
                return
            if moment in taken:
                continue
            used_items = {i for m in taken for i in m.item_ids}
            if any(i in used_items for i in moment.item_ids):
                continue
            cap = _KIND_CAP.get(moment.kind, kind_cap if capped else total)
            if sum(m.kind == moment.kind for m in taken) >= cap:
                continue
            if moment.focus is not None and sum(m.focus == moment.focus for m in taken) >= spotlight_cap:
                continue
            taken.append(moment)
            wanted -= 1


def _arc(moments: list[Moment]) -> list[Moment]:
    """Group questions and personal ones alternate; the unifying one closes."""
    closing = [m for m in moments if m.kind == UNANIMITY]
    group = sorted((m for m in moments if m.kind not in _PERSONAL and m.kind != UNANIMITY), key=lambda m: m.score)
    personal = sorted((m for m in moments if m.kind in _PERSONAL), key=lambda m: m.score)
    ordered: list[Moment] = []
    while group or personal:
        if group:
            ordered.append(group.pop(0))
        if personal:
            ordered.append(personal.pop(0))
    return ordered + closing


def build_bank_game(dataset: ProfileDataset, questionnaire: Questionnaire, *, count: int, seed: int) -> BankGame:
    """Pick and order up to ``count`` bank questions for this group."""
    rng = Random(seed)
    moments = find_moments(dataset, questionnaire, rng)
    taken: list[Moment] = []
    if questionnaire.topic is not None:
        topic_target = max(1, round(count * TOPIC_SHARE))
        _pick([m for m in moments if m.is_topic], topic_target, taken, count, rng)
        _pick([m for m in moments if not m.is_topic], count - len(taken), taken, count, rng)
    _pick(moments, count - len(taken), taken, count, rng)
    title, lines, closing = _summary(dataset, questionnaire)
    return BankGame(tuple(_arc(taken)), title, lines, closing)


def _summary(dataset: ProfileDataset, questionnaire: Questionnaire) -> tuple[str, tuple[str, ...], str]:
    """The closing screen: what the group found out, in hand-written words.

    A topic brings its own insights, each written twice — for when most of
    the group shares the answer and for when only some do — and a closing
    message. Only numbers appear, never a name.
    """
    audience = questionnaire.audience
    by_id = {a.item.item_id: a for a in collect(dataset, questionnaire)}
    topic = questionnaire.topic
    lines: list[str] = []
    if topic is not None:
        for insight in topic.summary:
            answers = by_id.get(insight.item_id)
            if answers is None or answers.n < 3 or len(lines) == MAX_SUMMARY_LINES:
                continue
            count = answers.counts()[insight.option]
            if count < 2 or not _safe_numbers(answers, count):
                continue
            template = insight.many if count * 5 >= answers.n * 3 else insight.some
            lines.append(text_for(template, audience).format(count=count, total=answers.n))
        return topic.title, tuple(lines), text_for(topic.closing, audience)
    # No topic: a one-sentence portrait of the group, and the one thing it could not agree on.
    ranked = sorted(
        ((max(a.counts()) / a.n, a.item.item_id) for a in by_id.values()
         if a.item.kind == "choice" and not a.item.anonymous and a.n >= 3), reverse=True)

    def leading(item_id: str) -> str:
        counts = by_id[item_id].counts()
        return text_for(by_id[item_id].item.options[counts.index(max(counts))].plural, audience)

    everyone = [leading(item_id) for share, item_id in ranked if share == 1][:1]
    most = [leading(item_id) for share, item_id in ranked if 0.6 <= share < 1][:3]
    if most:
        portrait = most[0] if len(most) == 1 else ", ".join(most[:-1]) + " ו" + most[-1]
        lines.append(f"אם צריך לתאר אתכם במשפט אחד: רובכם {portrait}.")
    if everyone:
        lines.append(f"ויש דבר אחד שמשותף לכולכם, בלי יוצא מן הכלל: כולכם {everyone[0]}.")
    for share, item_id in reversed(ranked):
        answers = by_id[item_id]
        if len(answers.item.options) == 2 and answers.n >= 4 and share <= 0.6:
            lines.append(f"על דבר אחד לא הצלחתם להסכים: «{text_for(answers.item.prompt, audience)}» "
                         "זה בסדר, ככה מתחילות שיחות טובות.")
            break
    return "", tuple(lines), (GENERAL_CLOSING if lines else "")


def options_for(moment: Moment) -> tuple[tuple[QuestionOption, ...], str]:
    options = tuple(QuestionOption(option_id=f"o{i}", text=text) for i, text in enumerate(moment.options))
    return options, f"o{moment.correct}"
