import pytest

from api.models import Conversation
from api.services.messaging import (
    ConversationExistsError,
    DuplicatePendingRequestError,
    SelfChatRequestError,
    accept_chat_request,
    reject_chat_request,
    send_chat_request,
)


@pytest.mark.django_db
def test_send_chat_request_success(student, teacher):
    req = send_chat_request(student, teacher.id)
    assert req.receiver_id == teacher.id


@pytest.mark.django_db
def test_self_request_raises(student):
    with pytest.raises(SelfChatRequestError):
        send_chat_request(student, student.id)


@pytest.mark.django_db
def test_accept_creates_single_conversation(student, teacher):
    req = send_chat_request(student, teacher.id)
    _, conversation = accept_chat_request(teacher, req.id)
    assert Conversation.objects.count() == 1
    assert conversation.participants.count() == 2


@pytest.mark.django_db
def test_conversation_exists_blocks_new_request(student, teacher):
    req = send_chat_request(student, teacher.id)
    accept_chat_request(teacher, req.id)
    with pytest.raises(ConversationExistsError):
        send_chat_request(student, teacher.id)


@pytest.mark.django_db
def test_resend_rules(student, teacher):
    req = send_chat_request(student, teacher.id)
    with pytest.raises(DuplicatePendingRequestError):
        send_chat_request(student, teacher.id)
    reject_chat_request(teacher, req.id)
    second = send_chat_request(student, teacher.id)
    with pytest.raises(DuplicatePendingRequestError):
        send_chat_request(student, teacher.id)
    accept_chat_request(teacher, second.id)
    with pytest.raises(ConversationExistsError):
        send_chat_request(student, teacher.id)
