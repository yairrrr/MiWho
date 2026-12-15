"""REST surface of audience/topic rooms."""

from fastapi.testclient import TestClient

from app.main import create_app
from app.infrastructure.settings import Settings


def _app():
    return create_app(Settings(database_url='sqlite+pysqlite:///:memory:'))


def test_topic_catalog_lists_topics_with_known_categories():
    with TestClient(_app()) as client:
        catalog = client.get('/api/v1/topics').json()
        categories = {c['category_id'] for c in catalog['categories']}
        ids = {t['topic_id'] for t in catalog['topics']}
        assert {'exclusion', 'football'} <= ids
        assert all(t['category'] in categories and t['audiences'] for t in catalog['topics'])


def test_audience_room_serves_a_card_questionnaire_and_classic_room_does_not():
    with TestClient(_app()) as client:
        body = client.post('/api/v1/rooms', json={'language': 'he', 'audience': 'teens', 'topic_id': 'exclusion'})
        assert body.status_code == 201
        assert body.json()['config']['audience'] == 'teens' and body.json()['config']['topic_id'] == 'exclusion'
        questionnaire = client.get(f"/api/v1/rooms/{body.json()['room_code']}/questionnaire").json()
        assert questionnaire['topic_title'] == 'חרמות'
        assert len(questionnaire['cards']) >= 15 and questionnaire['min_answers'] == 5
        assert all(c['kind'] != 'text' or c['max_length'] for c in questionnaire['cards'])

        classic = client.post('/api/v1/rooms', json={'language': 'he'}).json()
        assert client.get(f"/api/v1/rooms/{classic['room_code']}/questionnaire").json()['cards'] == []
        assert client.get('/api/v1/rooms/NOPE99/questionnaire').status_code == 404


def test_invalid_audience_topic_combinations_are_rejected():
    with TestClient(_app()) as client:
        for body in (
            {'language': 'he', 'topic_id': 'football'},                       # topic without audience
            {'language': 'he', 'audience': 'work', 'topic_id': 'exclusion'},  # topic not written for this audience
            {'language': 'he', 'audience': 'teens', 'topic_id': 'nope'},      # unknown topic
            {'language': 'en', 'audience': 'teens'},                          # the bank is Hebrew only
        ):
            assert client.post('/api/v1/rooms', json=body).status_code == 400, body
        assert client.post('/api/v1/rooms', json={'language': 'he', 'audience': 'adults'}).status_code in (400, 422)


def test_a_topic_game_plays_over_websockets_and_ends_with_the_group_summary():
    import contextlib

    from tests.fixtures.live import create_room, envelope, host_ws, join, player_ws, receive_until

    with TestClient(_app()) as client:
        room = create_room(client, {'question_count': 3, 'language': 'he', 'audience': 'friends', 'topic_id': 'football'})
        cards = client.get(f'/api/v1/rooms/{room.room_code}/questionnaire').json()['cards']
        players = [join(client, room.room_code, name) for name in ('דנה', 'עומר', 'נועה', 'יואב')]
        with contextlib.ExitStack() as stack:
            host = stack.enter_context(host_ws(client, room))
            sockets = [stack.enter_context(player_ws(client, room.room_code, p)) for p in players]
            for index, (player, ws) in enumerate(zip(players, sockets)):
                fields = [
                    {'field_key': c['field_key'], 'allow_question_usage': True,
                     'value': (index + position) % len(c['options']) if c['kind'] == 'choice' else 1 + (index + position) % 5}
                    for position, c in enumerate(cards) if c['kind'] in ('choice', 'scale')
                ]
                ws.send_json(envelope('player.profile_submit', {'player_id': player.player_id, 'fields': fields}, room.game_id))
                ws.send_json(envelope('player.ready', {}, room.game_id))
            host.send_json(envelope('game.start', {}, room.game_id))
            for _ in range(3):
                question = receive_until(host, 'question.started')['payload']
                assert question['language'] == 'he'
                for player, ws in zip(players, sockets):
                    ws.send_json(envelope('answer.submit', {'question_id': question['question_id'], 'option_id': question['options'][0]['option_id']}, room.game_id))
                receive_until(host, 'question.ended')
                host.send_json(envelope('game.next', {}, room.game_id))
                receive_until(host, 'leaderboard.updated')
                host.send_json(envelope('game.next', {}, room.game_id))
            finished = receive_until(host, 'game.finished')['payload']
            assert finished['summary']['title'] == 'כדורגל'
            assert finished['summary']['lines'] and all('מכם' in line for line in finished['summary']['lines'])
            assert 'מסי ורונאלדו' in finished['summary']['closing']
            player_finished = receive_until(sockets[0], 'game.finished')['payload']
            assert player_finished['summary'] == finished['summary']
