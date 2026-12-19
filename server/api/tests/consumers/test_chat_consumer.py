import pytest
from channels.db import database_sync_to_async
from channels.routing import URLRouter
from channels.testing import WebsocketCommunicator
from rest_framework.test import APIClient

from api.routing import websocket_urlpatterns
from api.services.messaging import accept_chat_request, send_chat_request
from api.tests.factories import CourseFactory


@database_sync_to_async
def _create_conversation(sender, receiver):
    chat_request = send_chat_request(sender, receiver.id)
    _, conversation = accept_chat_request(receiver, chat_request.id)
    return conversation


@database_sync_to_async
def _create_outsider(reference_user):
    return reference_user.__class__.objects.create(
        email="ws-outsider@example.com",
        first_name="W",
        last_name="S",
        role=reference_user.role,
    )


def _typing_communicator(conversation_id, user):
    communicator = WebsocketCommunicator(
        URLRouter(websocket_urlpatterns),
        f"/ws/typing/{conversation_id}/",
    )
    communicator.scope["user"] = user
    return communicator


@pytest.mark.django_db(transaction=True)
@pytest.mark.asyncio
async def test_typing_ws_requires_participant(student, teacher):
    conversation = await _create_conversation(student, teacher)

    communicator = _typing_communicator(conversation.id, student)
    connected, _ = await communicator.connect()
    assert connected is True
    await communicator.disconnect()


@pytest.mark.django_db(transaction=True)
@pytest.mark.asyncio
async def test_typing_ws_rejects_non_participant(student, teacher):
    conversation = await _create_conversation(student, teacher)
    outsider = await _create_outsider(teacher)

    communicator = _typing_communicator(conversation.id, outsider)
    connected, _ = await communicator.connect()
    assert connected is False


def _communicator(path, user):
    communicator = WebsocketCommunicator(URLRouter(websocket_urlpatterns), path)
    communicator.scope["user"] = user
    return communicator


@database_sync_to_async
def _request(method, user, url, data=None):
    client = APIClient()
    client.force_authenticate(user)
    return getattr(client, method)(url, data, format="json").data


@pytest.mark.django_db(transaction=True)
@pytest.mark.asyncio
async def test_message_events_name_their_conversation(student, teacher):
    conversation = await _create_conversation(student, teacher)
    socket = _communicator("/ws/chat/", teacher)
    await socket.connect()

    url = f"/api/conversations/{conversation.id}/messages/"
    message = await _request("post", student, url, {"text": "Hello"})
    event = await socket.receive_json_from()
    assert event["event"] == "message.new"
    assert event["conversation_id"] == conversation.id

    await _request("patch", student, f"/api/messages/{message['id']}/", {"text": "Hi"})
    event = await socket.receive_json_from()
    assert event["event"] == "message.edited"
    assert event["conversation_id"] == conversation.id
    await socket.disconnect()


@pytest.mark.django_db(transaction=True)
@pytest.mark.asyncio
async def test_a_new_notification_reaches_someone_without_conversations(
    student, teacher
):
    course = await database_sync_to_async(CourseFactory)(teacher=teacher)
    socket = _communicator("/ws/chat/", teacher)
    await socket.connect()

    await _request("post", student, f"/api/courses/{course.id}/enroll/")
    assert await socket.receive_json_from() == {"event": "notification.new"}
    assert await socket.receive_nothing()
    await socket.disconnect()


@pytest.mark.django_db(transaction=True)
@pytest.mark.asyncio
async def test_closing_one_of_two_tabs_keeps_the_user_online(student, teacher):
    await _create_conversation(student, teacher)
    watcher = _communicator("/ws/presence/", teacher)
    await watcher.connect()
    await watcher.receive_json_from()  # the watcher coming online

    async def student_is_online():
        event = await watcher.receive_json_from()
        assert event["user_id"] == student.id
        return event["is_online"]

    tabs = [_communicator("/ws/presence/", student) for _ in range(2)]
    for tab in tabs:
        await tab.connect()
        assert await student_is_online()
    await tabs[0].disconnect()
    assert await student_is_online()
    await tabs[1].disconnect()
    assert not await student_is_online()
    await watcher.disconnect()


@pytest.mark.django_db(transaction=True)
@pytest.mark.asyncio
async def test_typing_and_messages_do_not_close_the_other_socket(student, teacher):
    conversation = await _create_conversation(student, teacher)
    chat = _communicator("/ws/chat/", teacher)
    typing = _typing_communicator(conversation.id, teacher)
    student_typing = _typing_communicator(conversation.id, student)
    for socket in (chat, typing, student_typing):
        await socket.connect()

    url = f"/api/conversations/{conversation.id}/messages/"
    for _ in range(2):
        await student_typing.send_json_to({"action": "typing.start"})
        assert (await typing.receive_json_from())["event"] == "typing.start"
        await _request("post", student, url, {"text": "Hello"})
        assert (await chat.receive_json_from())["event"] == "message.new"

    assert await chat.receive_nothing()
    assert await typing.receive_nothing()
    for socket in (chat, typing, student_typing):
        await socket.disconnect()
