"""Room REST endpoints (MASTER_SPEC.md §13).

``async`` handlers on purpose: they run on the event loop, like the
WebSocket handlers, so every room mutation goes through the ``GameHub`` on a
single thread and joins are broadcast to connected clients immediately.
"""

from typing import Annotated

from fastapi import APIRouter, Depends, Request

from app.api.errors import error_response
from app.domain.game.config import GameConfig
from app.api.schemas import (
    CreateRoomResponse,
    CreateRoomRequest,
    GameConfigSchema,
    JoinRoomRequest,
    JoinRoomResponse,
    PlayerSchema,
    QuestionnaireCardSchema,
    QuestionnaireSchema,
    TopicCatalogSchema,
    TopicCategorySchema,
    TopicSchema,
)
from app.application.join_player import (
    InvalidDisplayNameError,
    NameTakenError,
    RoomFullError,
    RoomNotJoinableError,
)
from app.infrastructure.rooms import RoomNotFoundError, RoomRegistry
from app.realtime.errors import ErrorCode
from app.realtime.hub import GameHub, RoomLimitError

router = APIRouter()


def get_room_registry(request: Request) -> RoomRegistry:
    return request.app.state.room_registry


def get_game_hub(request: Request) -> GameHub:
    return request.app.state.game_hub


@router.post("/rooms", status_code=201)
async def create_room(
    request: Request,
    hub: Annotated[GameHub, Depends(get_game_hub)],
    body: CreateRoomRequest | None = None,
):
    # Reject AI mode early (§12.7): a deployment without MIZEMI_AI_ENABLED is
    # not permitted to accept AI-mode rooms, even if the client asks for them.
    if body is not None and body.question_source == "ai" and not hub.ai_available:
        return error_response(
            400, ErrorCode.VALIDATION_ERROR,
            "AI question mode is not available on this server.",
        )
    if body is not None and body.audience is not None:
        bank = hub.gameplay.bank
        topic = bank.topic(body.topic_id) if bank is not None else None
        if bank is None or body.language != "he":
            return error_response(
                400, ErrorCode.VALIDATION_ERROR, "Audience and topic games are available in Hebrew only."
            )
        if body.topic_id is not None and (topic is None or body.audience not in topic.audiences):
            return error_response(400, ErrorCode.VALIDATION_ERROR, "That topic is not available for this audience.")
    elif body is not None and body.topic_id is not None:
        return error_response(400, ErrorCode.VALIDATION_ERROR, "Choose an audience before choosing a topic.")
    try:
        hosted = hub.create_room(GameConfig(**body.model_dump()) if body is not None else None)
    except RoomLimitError:
        return error_response(503, ErrorCode.ROOM_FULL, "The server has too many rooms. Please try again later.")
    return CreateRoomResponse(
        room_code=hosted.room.room_code,
        game_id=hosted.room.game.game_id,
        host_token=hosted.host_token,
        config=GameConfigSchema.from_domain(hosted.room.game.config),
    )


@router.post("/rooms/{room_code}/players", status_code=201, response_model=JoinRoomResponse)
async def join_room(
    room_code: str,
    body: JoinRoomRequest,
    hub: Annotated[GameHub, Depends(get_game_hub)],
):
    try:
        result = hub.join(room_code, body.display_name, body.avatar or "")
    except RoomNotFoundError:
        return error_response(
            404, ErrorCode.ROOM_NOT_FOUND, "No room exists with that code."
        )
    except RoomNotJoinableError:
        return error_response(
            409, ErrorCode.ROOM_NOT_JOINABLE, "The game can no longer be joined."
        )
    except RoomFullError:
        return error_response(409, ErrorCode.ROOM_FULL, "This room is full.")
    except NameTakenError:
        return error_response(
            409, ErrorCode.NAME_TAKEN, "That display name is already taken in this room."
        )
    except InvalidDisplayNameError:
        return error_response(
            400,
            ErrorCode.VALIDATION_ERROR,
            "display_name must be 1-20 characters after trimming.",
        )
    assert result.player_token is not None  # the hub always issues credentials
    # score=0: the approved initial score for a newly joined player (§9.1).
    return JoinRoomResponse(
        game_id=result.game_id,
        player=PlayerSchema.from_domain(result.player, score=0),
        player_token=result.player_token,
    )


@router.get("/topics", response_model=TopicCatalogSchema)
async def list_topics(hub: Annotated[GameHub, Depends(get_game_hub)]):
    """Every topic a host can pick; static content, no room or player data."""
    bank = hub.gameplay.bank
    if bank is None:
        return TopicCatalogSchema(categories=[], topics=[])
    return TopicCatalogSchema(
        categories=[TopicCategorySchema(category_id=c, title=t) for c, t in bank.categories],
        topics=[
            TopicSchema(
                topic_id=t.topic_id, title=t.title, category=t.category, kind=t.kind, tone=t.tone,
                blurb=t.blurb, audiences=sorted(t.audiences),
            )
            for t in bank.topics.values()
        ],
    )


@router.get("/rooms/{room_code}/questionnaire", response_model=QuestionnaireSchema)
async def get_questionnaire(
    room_code: str,
    registry: Annotated[RoomRegistry, Depends(get_room_registry)],
    hub: Annotated[GameHub, Depends(get_game_hub)],
):
    """The cards this room asks its players; holds no player data."""
    try:
        room = registry.get(room_code)
    except RoomNotFoundError:
        return error_response(404, ErrorCode.ROOM_NOT_FOUND, "No room exists with that code.")
    questionnaire = hub.gameplay.questionnaire(room.game)
    if questionnaire is None:
        return QuestionnaireSchema(cards=[], min_answers=0)
    return QuestionnaireSchema(
        cards=[
            QuestionnaireCardSchema(
                field_key=c.field_key, kind=c.kind, prompt=c.prompt, options=list(c.options),
                low=c.low, high=c.high, max_length=c.max_length,
            )
            for c in questionnaire.cards
        ],
        min_answers=questionnaire.min_answers,
        topic_title=questionnaire.topic.title if questionnaire.topic is not None else "",
    )
