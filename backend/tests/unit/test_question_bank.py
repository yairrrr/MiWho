"""The audience/topic question bank: questionnaire, moments, privacy and game assembly."""

from random import Random

import pytest

from app.application.gameplay import GameplayConfig, GameplayService
from app.application.profile_rules import ProfileValidationError, build_questionnaire_profile
from app.domain.game import Game, GameState, Player, PlayerProfile, ProfileField
from app.domain.game.config import GameConfig
from app.domain.questions import ProfileDataset
from app.domain.questions.bank import (
    AUDIENCES,
    BankDataError,
    Insight,
    QuestionBank,
    Questionnaire,
    Topic,
    parse_item,
    parse_topic,
)
from app.domain.questions.moments import (
    ANON_MIN_GROUP,
    AUTHOR,
    COUNT,
    LONE,
    PAIR,
    SPLIT,
    TOP,
    UNANIMITY,
    build_bank_game,
    find_moments,
)
from app.infrastructure.bank import load_bank

NAMES = ["דנה", "עומר", "נועה", "יואב", "מאיה", "איתי", "שירה", "גל", "רוני", "תמר"]


def _choice(item_id, *, options=2, anonymous=False, **extra):
    return parse_item({
        "id": item_id, "prompt": f"שאלה {item_id}?", "recap": f"נושא {item_id}", "anonymous": anonymous,
        "options": [{"label": f"תשובה {i}", "plural": f"בחרו בתשובה {i} של {item_id}"} for i in range(options)],
        **extra,
    })


def _questionnaire(*items, topic=None, audience="friends"):
    return Questionnaire(audience, topic, (), tuple(items), 1)


def _dataset(answers: dict[str, list]):
    """answers: field_key -> one value per player (None = skipped)."""
    count = max(len(values) for values in answers.values())
    players = []
    for index in range(count):
        fields = tuple(ProfileField(key, values[index], True) for key, values in answers.items()
                       if index < len(values) and values[index] is not None)
        player = Player(f"p{index}", NAMES[index])
        player.profile = PlayerProfile(player.player_id, fields)
        players.append(player)
    return ProfileDataset(players, language="he")


def _kinds(moments):
    return {m.kind for m in moments}


# --- the committed bank ------------------------------------------------------------


def test_committed_bank_loads_with_enough_content_for_every_audience():
    bank = load_bank()
    assert len(bank.topics) >= 200
    assert sum(t.kind == 'social' for t in bank.topics.values()) >= 140
    for audience in AUDIENCES:
        questionnaire = bank.questionnaire(audience, None, seed=7)
        assert 14 <= len(questionnaire.cards) <= 20
        assert len({card.field_key for card in questionnaire.cards}) == len(questionnaire.cards)
    for topic in bank.topics.values():
        assert len(topic.summary) >= 4 and topic.closing, topic.topic_id
        assert topic.category in {category_id for category_id, _ in bank.categories}
        if topic.tone == "serious":
            assert all(item.kind == "choice" for item in topic.items), topic.topic_id


def test_kids_never_get_free_text_and_serious_topics_drop_teasing_cards():
    bank = load_bank()
    for seed in range(20):
        kids = bank.questionnaire("kids", None, seed)
        assert all(card.kind != "text" and card.field_key != "personal_fact" for card in kids.cards)
        serious = bank.questionnaire("teens", "exclusion", seed)
        assert not any(item.spicy for item in serious.items)
        assert all(item.kind == "choice" for item in serious.items)
        assert all(card.field_key != "personal_fact" for card in serious.cards)


def test_questionnaire_is_stable_per_room_and_varies_between_rooms():
    bank = load_bank()
    first = bank.questionnaire("friends", None, 1)
    assert first == bank.questionnaire("friends", None, 1)
    assert any(bank.questionnaire("friends", None, seed).cards != first.cards for seed in range(2, 8))


def test_topic_questionnaire_holds_every_topic_item_for_the_audience():
    bank = load_bank()
    questionnaire = bank.questionnaire("teens", "football", 3)
    topic_keys = {item.field_key for item in bank.topics["football"].items}
    assert topic_keys <= {card.field_key for card in questionnaire.cards}


def test_malformed_content_is_rejected():
    with pytest.raises(BankDataError):
        parse_item({"id": "x", "prompt": "?", "recap": "r", "options": [{"label": "a", "plural": "b"}]})
    with pytest.raises(BankDataError):
        parse_item({"id": "x", "kind": "scale", "prompt": "?", "low": "a", "high": "b", "top_q": "q", "anonymous": True})
    with pytest.raises(BankDataError):
        parse_topic({"id": "t", "title": "t", "category": "c", "kind": "social", "tone": "light", "blurb": "b", "items": []})
    with pytest.raises(BankDataError):
        QuestionBank([_choice("same"), _choice("same")], [])


# --- profile validation ------------------------------------------------------------


def test_questionnaire_profile_accepts_skips_but_needs_a_minimum():
    questionnaire = load_bank().questionnaire("friends", None, 1)
    cards = [card for card in questionnaire.cards if card.kind in ("choice", "scale")]
    submitted = [(card.field_key, 1, False) for card in cards[:5]]
    profile = build_questionnaire_profile("p1", submitted, questionnaire)
    assert len(profile.consented_fields()) == 5  # answering is the consent; skipping is the opt-out
    with pytest.raises(ProfileValidationError):
        build_questionnaire_profile("p1", submitted[:4], questionnaire)


@pytest.mark.parametrize("value", [-1, 99, True, "1", 1.0])
def test_questionnaire_profile_rejects_out_of_range_choices(value):
    questionnaire = load_bank().questionnaire("friends", None, 1)
    card = next(card for card in questionnaire.cards if card.kind == "choice")
    with pytest.raises(ProfileValidationError):
        build_questionnaire_profile("p1", [(card.field_key, value, True)], questionnaire)


def test_questionnaire_profile_rejects_unknown_fields_and_contact_details():
    questionnaire = load_bank().questionnaire("friends", None, 1)
    with pytest.raises(ProfileValidationError):
        build_questionnaire_profile("p1", [("city", "חיפה", True)], questionnaire)
    with pytest.raises(ProfileValidationError):
        build_questionnaire_profile("p1", [("favorite_food", "call 050-1234567", True)], questionnaire)


# --- moments -----------------------------------------------------------------------


def test_everyone_but_one_names_the_odd_one_out():
    item = _choice("a")
    dataset = _dataset({"q.a": [0, 0, 0, 1, 0]})
    lone = [m for m in find_moments(dataset, _questionnaire(item), Random(1)) if m.kind == LONE]
    assert len(lone) == 1
    assert lone[0].options[lone[0].correct] == "יואב"
    assert "כולם חוץ מאחד בחרו בתשובה 0 של a" in lone[0].text


@pytest.mark.parametrize("audience", ["kids", "teens"])
def test_a_class_is_never_asked_who_answered_differently_from_everyone(audience):
    binary, wide = _choice("a"), _choice("b", options=3)
    scale = parse_item({"id": "s", "kind": "scale", "prompt": "?", "low": "a", "high": "b",
                        "top_q": "מי הכי?", "low_q": "מי הכי פחות?"})
    dataset = _dataset({"q.a": [0, 0, 0, 1, 0], "q.b": [0, 0, 1, 2, 0], "q.s": [1, 3, 3, 5, 3]})
    moments = find_moments(dataset, _questionnaire(binary, wide, scale, audience=audience), Random(1))
    assert LONE not in _kinds(moments)
    assert not any("יוצא הדופן" in m.text or "רק אחד" in m.text or "הכי פחות" in m.text for m in moments)
    # The lone "1" is not offered as a "how many of you" answer either.
    assert all(m.options[m.correct] != "1" for m in moments if m.kind == COUNT)


def test_a_serious_topic_singles_nobody_out_even_among_adults():
    item = _choice("a")
    topic = Topic("t", "נושא", "c", "social", "serious", "b", frozenset(AUDIENCES), (item,))
    dataset = _dataset({"q.a": [0, 0, 0, 1, 0, 0]})
    kinds = _kinds(find_moments(dataset, _questionnaire(item, topic=topic), Random(1)))
    assert not kinds & {LONE, PAIR}


def test_two_who_share_an_answer_are_connected_not_isolated():
    item = _choice("a", options=3)
    dataset = _dataset({"q.a": [0, 0, 0, 1, 1, 0]})
    pair = [m for m in find_moments(dataset, _questionnaire(item, audience="kids"), Random(1)) if m.kind == PAIR]
    assert len(pair) == 1
    assert "שניים מכם בחרו בתשובה 1 של a" in pair[0].text
    named = {name for name in NAMES if name in pair[0].text} | {pair[0].options[pair[0].correct]}
    assert named == {"יואב", "מאיה"}
    assert "יואב" in pair[0].explanation and "מאיה" in pair[0].explanation


def test_near_even_split_asks_which_side_won():
    item = _choice("a")
    dataset = _dataset({"q.a": [0, 0, 0, 1, 1, 1, 1]})
    split = [m for m in find_moments(dataset, _questionnaire(item), Random(1)) if m.kind == SPLIT]
    assert len(split) == 1
    assert "«שאלה a?»" in split[0].text
    assert split[0].options[split[0].correct] == "אלה שבחרו בתשובה 1 של a"


def test_scale_question_needs_one_clear_top_scorer():
    item = parse_item({"id": "s", "kind": "scale", "prompt": "?", "low": "a", "high": "b", "top_q": "מי הכי?"})
    clear = find_moments(_dataset({"q.s": [2, 5, 3, 1]}), _questionnaire(item), Random(1))
    assert [m.options[m.correct] for m in clear if m.kind == TOP] == ["עומר"]
    tied = find_moments(_dataset({"q.s": [5, 5, 3, 1]}), _questionnaire(item), Random(1))
    assert TOP not in _kinds(tied)


def test_free_text_becomes_a_who_wrote_this_question():
    item = parse_item({"id": "t", "kind": "text", "prompt": "?", "recap": "כישרון נסתר"})
    moments = find_moments(_dataset({"q.t": ["לשרוק", "לג׳נגל", None]}), _questionnaire(item), Random(1))
    assert _kinds(moments) == {AUTHOR}
    assert all("«" in m.text for m in moments)


def test_unanimity_hides_the_shared_answer_among_non_shared_ones():
    items = [_choice("a"), _choice("b"), _choice("c")]
    dataset = _dataset({"q.a": [0, 0, 0, 0], "q.b": [0, 1, 0, 1], "q.c": [1, 1, 0, 1]})
    unanimous = [m for m in find_moments(dataset, _questionnaire(*items), Random(1)) if m.kind == UNANIMITY]
    assert len(unanimous) == 1
    assert unanimous[0].options[unanimous[0].correct] == "בחרו בתשובה 0 של a"


# --- privacy -----------------------------------------------------------------------


def test_anonymous_items_never_produce_a_question_about_a_person():
    item = _choice("a", options=3, anonymous=True)
    for seed in range(30):
        rng = Random(seed)
        dataset = _dataset({"q.a": [rng.randrange(3) for _ in range(10)]})
        for moment in find_moments(dataset, _questionnaire(item), Random(seed)):
            assert moment.focus is None
            assert not any(name in moment.text + moment.explanation + "".join(moment.options) for name in NAMES)


def test_anonymous_numbers_need_a_crowd_on_both_sides():
    item = _choice("a", anonymous=True)
    small = _dataset({"q.a": [0, 1, 0, 1]})
    assert find_moments(small, _questionnaire(item), Random(1)) == []
    assert ANON_MIN_GROUP == 5
    one_sided = _dataset({"q.a": [0, 0, 0, 0, 0, 1]})  # the single "1" would be identifiable
    assert find_moments(one_sided, _questionnaire(item), Random(1)) == []
    everyone = _dataset({"q.a": [0] * 8})  # "all of you" reveals each answer
    assert find_moments(everyone, _questionnaire(item), Random(1)) == []
    safe = _dataset({"q.a": [0, 0, 0, 1, 1, 0]})
    assert _kinds(find_moments(safe, _questionnaire(item), Random(1))) <= {COUNT, SPLIT}
    assert find_moments(safe, _questionnaire(item), Random(1))


def test_summary_of_a_sensitive_topic_shows_only_safe_numbers():
    sensitive = _choice("a", anonymous=True)
    insight = Insight("a", 0, "{count} מתוך {total}, כמעט כולם.", "{count} מכם, לא לבד.")
    topic = Topic("t", "נושא", "c", "social", "serious", "b", frozenset(AUDIENCES), (sensitive,), (insight,), "מסר הסיום.")
    exposed = build_bank_game(_dataset({"q.a": [0] * 6}), _questionnaire(sensitive, topic=topic), count=3, seed=1)
    assert exposed.summary_lines == ()
    assert exposed.summary_closing == "מסר הסיום."  # the message stands even when no number may be shown
    some = build_bank_game(_dataset({"q.a": [0, 0, 0, 1, 1, 1]}), _questionnaire(sensitive, topic=topic), count=3, seed=1)
    assert some.summary_lines == ("3 מכם, לא לבד.",)
    many = build_bank_game(_dataset({"q.a": [0, 0, 0, 0, 1, 1]}), _questionnaire(sensitive, topic=topic), count=3, seed=1)
    assert many.summary_lines == ("4 מתוך 6, כמעט כולם.",)
    assert many.summary_title == "נושא"


def test_an_insight_must_be_a_real_sentence_with_a_number():
    raw = {"id": "t", "title": "t", "category": "c", "kind": "social", "tone": "light", "blurb": "b", "closing": "c",
           "items": [{"id": f"i{n}", "prompt": "?", "recap": "r", "options": [{"label": "a", "plural": "p"},
                                                                               {"label": "b", "plural": "q"}]}
                     for n in range(8)]}
    good = [{"item": f"i{n}", "option": 0, "many": "{count} מתוך {total}", "some": "{count} מכם"} for n in range(4)]
    assert len(parse_topic({**raw, "summary": good}).summary) == 4
    for broken in ({"many": "בלי מספר"}, {"some": "{count} {name}"}, {"option": 2}, {"item": "nope"}):
        with pytest.raises(BankDataError):
            parse_topic({**raw, "summary": [{**good[0], **broken}, *good[1:]]})
    with pytest.raises(BankDataError):
        parse_topic({**raw, "summary": good[:3]})


# --- whole games -------------------------------------------------------------------


def _play(audience, topic_id, players, count, seed=1):
    bank = load_bank()
    service = GameplayService(GameplayConfig(count, 20), bank=bank)
    game = Game(f"game-{seed}", GameConfig(question_count=count, language="he", audience=audience, topic_id=topic_id))
    questionnaire = service.questionnaire(game)
    rng = Random(seed)
    for index in range(players):
        player = Player(f"p{index}", NAMES[index])
        game.add_player(player)
        submitted = []
        for card in questionnaire.cards:
            if card.kind == "choice":
                submitted.append((card.field_key, rng.choices(range(len(card.options)), [3, 2, 1, 1][:len(card.options)])[0], True))
            elif card.kind == "scale":
                submitted.append((card.field_key, rng.randint(1, 5), True))
            elif card.kind == "text":
                submitted.append((card.field_key, f"תשובה מספר {index}", True))
        game.submit_initial_profile(player.player_id, build_questionnaire_profile(player.player_id, submitted, questionnaire))
        game.mark_player_ready(player.player_id)
    return service, game, questionnaire, service.start_game(game)


@pytest.mark.parametrize("audience,topic_id", [("friends", None), ("kids", None), ("teens", "exclusion"), ("work", "football")])
def test_a_full_game_is_well_formed(audience, topic_id):
    for seed in range(6):
        _, game, _, questions = _play(audience, topic_id, players=8, count=10, seed=seed)
        assert game.state is GameState.QUESTION_ACTIVE
        assert len(questions) == 10
        assert [q.index for q in questions] == list(range(10))
        assert all(q.total_questions == 10 and q.language == "he" for q in questions)
        assert len({q.question_id for q in questions}) == 10
        assert len({q.text for q in questions}) == 10
        for question in questions:
            assert 2 <= len(question.options) <= 4
            assert len({o.text for o in question.options}) == len(question.options)
        assert game.summary_closing
        if topic_id is not None:
            assert game.summary_lines
        banned = ("יוצא הדופן", "רק אחד מכם", "הכי פחות", "חוץ מאדם אחד", "היחיד/ה", "מי הודה")
        if audience in ("kids", "teens"):
            assert not any(phrase in q.text for q in questions for phrase in banned)


def test_a_topic_fills_most_of_the_game():
    _, _, questionnaire, questions = _play("friends", "football", players=9, count=10)
    topic_rules = [q for q in questions if q.source_rule_id.startswith("BANK_")]
    assert len(topic_rules) >= 8
    football_phrases = {str(o.plural) for i in questionnaire.topic.items for o in i.options}
    football_phrases |= {str(i.top_q) for i in questionnaire.topic.items} | {str(i.prompt) for i in questionnaire.topic.items}
    about_topic = [q for q in topic_rules if any(p and p in q.text + "".join(o.text for o in q.options) for p in football_phrases)]
    assert len(about_topic) >= 6


def test_a_serious_topic_never_names_a_player_on_a_sensitive_item():
    for seed in range(8):
        _, _, questionnaire, questions = _play("teens", "exclusion", players=10, count=12, seed=seed)
        sensitive = [i for i in questionnaire.items if i.anonymous]
        for question in questions:
            if not question.source_rule_id.startswith("BANK_"):
                continue
            names_a_player = any(o.text in NAMES for o in question.options)
            mentions_sensitive = any(
                str(o.plural) in question.text or str(i.prompt) in question.text for i in sensitive for o in i.options
            )
            assert not (names_a_player and mentions_sensitive), question.text


def test_same_room_generates_the_same_game():
    first = _play("friends", None, players=7, count=8, seed=4)[3]
    second = _play("friends", None, players=7, count=8, seed=4)[3]
    assert [(q.text, q.correct_option_id) for q in first] == [(q.text, q.correct_option_id) for q in second]


def test_classic_rooms_are_untouched():
    service = GameplayService(GameplayConfig(5, 20), bank=load_bank())
    assert service.questionnaire(Game("g", GameConfig(language="he"))) is None
    with pytest.raises(ValueError):
        GameConfig(topic_id="football")


def test_every_topic_plays_a_full_game_for_each_of_its_audiences():
    bank = load_bank()
    for topic in bank.topics.values():
        for audience in sorted(topic.audiences):
            _, game, questionnaire, questions = _play(audience, topic.topic_id, players=8, count=10, seed=3)
            assert len(questions) == 10, (topic.topic_id, audience)
            assert len({q.text for q in questions}) == 10, (topic.topic_id, audience)
            assert game.summary_closing and game.summary_title == topic.title
            assert all("{" not in line for line in game.summary_lines)
            if audience in ("kids", "teens") or topic.tone == "serious":
                assert not any(q.source_rule_id in ("BANK_LONE",) for q in questions), (topic.topic_id, audience)
