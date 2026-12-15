import pytest
from rest_framework import status

from api.services.messaging import send_message
from api.tests.factories import StudentFactory
from api.tests.apis.test_chat_requests import _accept_conversation, _auth


@pytest.mark.django_db
def test_list_conversations(api_client, student, teacher):
    conversation = _accept_conversation(student, teacher)
    send_message(student, conversation.id, text="Hi teacher")
    _auth(api_client, student)
    resp = api_client.get("/api/conversations/")
    assert resp.status_code == status.HTTP_200_OK
    assert len(resp.data["results"]) == 1
    item = resp.data["results"][0]
    assert item["other_participant"]["id"] == teacher.id
    assert item["latest_message"]["text"] == "Hi teacher"
    assert item["unread_count"] == 0


@pytest.mark.django_db
def test_unread_count(api_client, student, teacher):
    conversation = _accept_conversation(student, teacher)
    send_message(student, conversation.id, text="Unread hello")
    _auth(api_client, teacher)
    resp = api_client.get("/api/conversations/")
    assert resp.data["results"][0]["unread_count"] == 1
    count_resp = api_client.get("/api/conversations/unread-count/")
    assert count_resp.data["unread_conversations"] == 1


@pytest.mark.django_db
def test_mark_conversation_read(api_client, student, teacher):
    conversation = _accept_conversation(student, teacher)
    send_message(student, conversation.id, text="Please read")
    _auth(api_client, teacher)
    resp = api_client.post(f"/api/conversations/{conversation.id}/read/")
    assert resp.status_code == status.HTTP_200_OK
    list_resp = api_client.get("/api/conversations/")
    assert list_resp.data["results"][0]["unread_count"] == 0


@pytest.mark.django_db
def test_non_participant_cannot_view_conversation(api_client, student, teacher):
    conversation = _accept_conversation(student, teacher)
    other = StudentFactory(email="other@example.com", password="securepass")
    _auth(api_client, other)
    resp = api_client.get(f"/api/conversations/{conversation.id}/")
    assert resp.status_code == status.HTTP_404_NOT_FOUND
