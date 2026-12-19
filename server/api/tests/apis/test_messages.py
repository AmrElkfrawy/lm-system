import pytest
from django.core.files.uploadedfile import SimpleUploadedFile
from rest_framework import status

from api.services.messaging import send_message
from api.tests.factories import StudentFactory
from api.tests.apis.test_chat_requests import _accept_conversation, _auth


@pytest.mark.django_db
def test_send_and_list_messages(api_client, student, teacher):
    conversation = _accept_conversation(student, teacher)
    _auth(api_client, student)
    resp = api_client.post(
        f"/api/conversations/{conversation.id}/messages/",
        {"text": "Hello"},
        format="json",
    )
    assert resp.status_code == status.HTTP_201_CREATED
    assert resp.data["sender"]["id"] == student.id

    list_resp = api_client.get(f"/api/conversations/{conversation.id}/messages/")
    assert list_resp.status_code == status.HTTP_200_OK
    assert list_resp.data["count"] == 1


@pytest.mark.django_db
def test_empty_message_rejected(api_client, student, teacher):
    conversation = _accept_conversation(student, teacher)
    _auth(api_client, student)
    resp = api_client.post(
        f"/api/conversations/{conversation.id}/messages/",
        {"text": "   "},
        format="json",
    )
    assert resp.status_code == status.HTTP_400_BAD_REQUEST


@pytest.mark.django_db
def test_reply_to_message(api_client, student, teacher):
    conversation = _accept_conversation(student, teacher)
    original = send_message(student, conversation.id, text="Original")
    _auth(api_client, teacher)
    resp = api_client.post(
        f"/api/conversations/{conversation.id}/messages/",
        {"text": "Reply", "reply_to": original.id},
        format="json",
    )
    assert resp.status_code == status.HTTP_201_CREATED
    assert resp.data["reply_to_preview"]["id"] == original.id


@pytest.mark.django_db
def test_soft_delete_message(api_client, student, teacher):
    conversation = _accept_conversation(student, teacher)
    message = send_message(student, conversation.id, text="Delete me")
    _auth(api_client, student)
    resp = api_client.delete(f"/api/messages/{message.id}/")
    assert resp.status_code == status.HTTP_204_NO_CONTENT
    message.refresh_from_db()
    assert message.is_deleted is True


@pytest.mark.django_db
def test_non_participant_cannot_send(api_client, student, teacher):
    conversation = _accept_conversation(student, teacher)
    outsider = StudentFactory(email="outsider@example.com", password="securepass")
    _auth(api_client, outsider)
    resp = api_client.post(
        f"/api/conversations/{conversation.id}/messages/",
        {"text": "Nope"},
        format="json",
    )
    assert resp.status_code == status.HTTP_404_NOT_FOUND


@pytest.mark.django_db
def test_pdf_attachment(api_client, student, teacher):
    conversation = _accept_conversation(student, teacher)
    _auth(api_client, student)
    pdf = SimpleUploadedFile(
        "doc.pdf", b"%PDF-1.4 test", content_type="application/pdf"
    )
    resp = api_client.post(
        f"/api/conversations/{conversation.id}/messages/",
        {"attachment": pdf},
        format="multipart",
    )
    assert resp.status_code == status.HTTP_201_CREATED
    assert resp.data["attachment_type"] == "pdf"


@pytest.mark.django_db
def test_mark_message_seen(api_client, student, teacher):
    conversation = _accept_conversation(student, teacher)
    message = send_message(student, conversation.id, text="Seen?")
    _auth(api_client, teacher)
    resp = api_client.post(f"/api/messages/{message.id}/seen/")
    assert resp.status_code == status.HTTP_200_OK
    assert resp.data["receipt_status"]["seen_at"] is not None


@pytest.mark.django_db
def test_messages_are_listed_newest_first(api_client, student, teacher):
    conversation = _accept_conversation(student, teacher)
    ids = [send_message(student, conversation.id, text="Hi").id for _ in range(3)]
    _auth(api_client, student)

    resp = api_client.get(f"/api/conversations/{conversation.id}/messages/?page_size=2")
    assert [m["id"] for m in resp.data["results"]] == [ids[2], ids[1]]
    assert resp.data["next"]
