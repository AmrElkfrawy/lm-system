import pytest
from channels.db import database_sync_to_async
from channels.routing import URLRouter
from channels.testing import WebsocketCommunicator

from api.routing import websocket_urlpatterns
from api.services.messaging import accept_chat_request, send_chat_request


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
