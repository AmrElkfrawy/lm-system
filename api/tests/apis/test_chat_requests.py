import pytest
from rest_framework import status

from api.models import ChatRequestStatus, Conversation
from api.services.messaging import accept_chat_request, send_chat_request
from api.tests.conftest import _login


def _auth(client, user):
    _login(client, user.email, "securepass")


def _accept_conversation(sender, receiver):
    chat_request = send_chat_request(sender, receiver.id)
    _, conversation = accept_chat_request(receiver, chat_request.id)
    return conversation


@pytest.mark.django_db
def test_send_chat_request(api_client, student, teacher):
    _auth(api_client, student)
    resp = api_client.post(
        "/api/chat-requests/",
        {"receiver_id": teacher.id},
        format="json",
    )
    assert resp.status_code == status.HTTP_201_CREATED
    assert resp.data["status"] == ChatRequestStatus.PENDING


@pytest.mark.django_db
def test_cannot_request_self(api_client, student):
    _auth(api_client, student)
    resp = api_client.post(
        "/api/chat-requests/",
        {"receiver_id": student.id},
        format="json",
    )
    assert resp.status_code == status.HTTP_400_BAD_REQUEST


@pytest.mark.django_db
def test_duplicate_pending_request_rejected(api_client, student, teacher):
    _auth(api_client, student)
    api_client.post(
        "/api/chat-requests/",
        {"receiver_id": teacher.id},
        format="json",
    )
    resp = api_client.post(
        "/api/chat-requests/",
        {"receiver_id": teacher.id},
        format="json",
    )
    assert resp.status_code == status.HTTP_409_CONFLICT


@pytest.mark.django_db
def test_resend_after_reject(api_client, student, teacher):
    _auth(api_client, student)
    first = api_client.post(
        "/api/chat-requests/",
        {"receiver_id": teacher.id},
        format="json",
    )
    _auth(api_client, teacher)
    api_client.post(
        f"/api/chat-requests/{first.data['id']}/reject/",
        format="json",
    )
    _auth(api_client, student)
    resp = api_client.post(
        "/api/chat-requests/",
        {"receiver_id": teacher.id},
        format="json",
    )
    assert resp.status_code == status.HTTP_201_CREATED


@pytest.mark.django_db
def test_accept_creates_conversation(api_client, student, teacher):
    _auth(api_client, student)
    created = api_client.post(
        "/api/chat-requests/",
        {"receiver_id": teacher.id},
        format="json",
    )
    _auth(api_client, teacher)
    resp = api_client.post(
        f"/api/chat-requests/{created.data['id']}/accept/",
        format="json",
    )
    assert resp.status_code == status.HTTP_200_OK
    assert Conversation.objects.filter(
        pk=resp.data["conversation_id"]
    ).exists()


@pytest.mark.django_db
def test_list_pending_requests(api_client, student, teacher):
    send_chat_request(student, teacher.id)
    _auth(api_client, teacher)
    resp = api_client.get("/api/chat-requests/pending/")
    assert resp.status_code == status.HTTP_200_OK
    assert resp.data["results"][0]["sender"]["id"] == student.id


@pytest.mark.django_db
def test_non_receiver_cannot_accept(api_client, student, teacher):
    other = send_chat_request(student, teacher.id)
    _auth(api_client, student)
    resp = api_client.post(
        f"/api/chat-requests/{other.id}/accept/",
        format="json",
    )
    assert resp.status_code == status.HTTP_403_FORBIDDEN
