import json
import logging
import os

from asgiref.sync import async_to_sync
from channels.layers import get_channel_layer
from django.db import transaction
from django.utils import timezone
from django.utils.translation import gettext_lazy as _
from rest_framework.utils.encoders import JSONEncoder

from api.models import (
    ChatRequest,
    ChatRequestStatus,
    Conversation,
    ConversationParticipant,
    Message,
    MessageAttachmentType,
    MessageReceipt,
    User,
    normalize_pair,
)
from api.services.presence import (
    build_presence_info,
    connect_user,
    disconnect_user,
    get_last_seen,
    is_user_online,
)
from api.selectors.messaging import (
    get_chat_request_for_user,
    get_conversation_for_user,
    get_conversation_for_users,
    get_message_for_user,
    is_conversation_participant,
)

logger = logging.getLogger(__name__)

MAX_IMAGE_SIZE = 5 * 1024 * 1024
MAX_PDF_SIZE = 10 * 1024 * 1024
MAX_WORD_SIZE = 10 * 1024 * 1024

IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".gif", ".webp"}
PDF_EXTENSIONS = {".pdf"}
WORD_EXTENSIONS = {".doc", ".docx"}


class SelfChatRequestError(Exception):
    message = _("You cannot send a chat request to yourself.")


class DuplicatePendingRequestError(Exception):
    message = _("A pending chat request already exists.")


class ConversationExistsError(Exception):
    message = _("A conversation already exists with this user.")


class ResendNotAllowedError(Exception):
    message = _("You can only re-send after the previous request was rejected.")


class NotRequestRecipientError(Exception):
    message = _("Only the receiver can respond to this chat request.")


class InvalidChatRequestError(Exception):
    message = _("This chat request cannot be processed.")


class EmptyMessageError(Exception):
    message = _("Message must contain text or an attachment.")


class NotConversationParticipantError(Exception):
    message = _("You are not a participant in this conversation.")


class InvalidAttachmentError(Exception):
    message = _("Invalid attachment type or size.")


class InvalidReplyError(Exception):
    message = _("Invalid reply target.")


class NotMessageSenderError(Exception):
    message = _("You can only modify your own messages.")


class MessageDeletedError(Exception):
    message = _("This message has been deleted and cannot be modified.")


def _detect_attachment_type(filename):
    ext = os.path.splitext(filename)[1].lower()
    if ext in IMAGE_EXTENSIONS:
        return MessageAttachmentType.IMAGE
    if ext in PDF_EXTENSIONS:
        return MessageAttachmentType.PDF
    if ext in WORD_EXTENSIONS:
        return MessageAttachmentType.WORD
    return None


def _validate_attachment(file_obj):
    attachment_type = _detect_attachment_type(file_obj.name)
    if attachment_type is None:
        raise InvalidAttachmentError()
    size = file_obj.size
    if attachment_type == MessageAttachmentType.IMAGE and size > MAX_IMAGE_SIZE:
        raise InvalidAttachmentError()
    if attachment_type == MessageAttachmentType.PDF and size > MAX_PDF_SIZE:
        raise InvalidAttachmentError()
    if attachment_type == MessageAttachmentType.WORD and size > MAX_WORD_SIZE:
        raise InvalidAttachmentError()
    return attachment_type


def _validate_message_content(text, attachment):
    has_text = bool(text and text.strip())
    has_attachment = attachment is not None
    if not has_text and not has_attachment:
        raise EmptyMessageError()


def _get_recipient(conversation, sender):
    if conversation.user_a_id == sender.id:
        return conversation.user_b
    return conversation.user_a


def _broadcast(group, event_type, payload):
    channel_layer = get_channel_layer()
    if channel_layer is None:
        return
    async_to_sync(channel_layer.group_send)(
        group,
        {"type": event_type, "payload": payload},
    )


def broadcast_message_event(conversation_id, event_name, payload):
    # Serialized messages hold datetimes, which neither Redis nor the socket accept
    payload = json.loads(json.dumps(payload, cls=JSONEncoder))
    _broadcast(f"conversation_{conversation_id}", event_name, payload)


def broadcast_presence_event(user_id, payload):
    _broadcast(f"presence_{user_id}", "presence.update", payload)


def broadcast_notification_event(user_id):
    _broadcast(f"user_{user_id}", "notification.new", {})


def send_chat_request(sender, receiver_id):
    if receiver_id == sender.id:
        raise SelfChatRequestError()

    try:
        receiver = User.objects.get(pk=receiver_id, is_active=True)
    except User.DoesNotExist:
        raise User.DoesNotExist()

    if get_conversation_for_users(sender, receiver):
        raise ConversationExistsError()

    if ChatRequest.objects.filter(
        sender=sender,
        receiver=receiver,
        status=ChatRequestStatus.PENDING,
    ).exists():
        raise DuplicatePendingRequestError()

    latest = (
        ChatRequest.objects.filter(sender=sender, receiver=receiver)
        .order_by("-created_at")
        .first()
    )
    if latest and latest.status != ChatRequestStatus.REJECTED:
        raise ResendNotAllowedError()

    return ChatRequest.objects.create(sender=sender, receiver=receiver)


def accept_chat_request(user, request_id):
    chat_request = get_chat_request_for_user(user, request_id)
    if chat_request is None:
        raise ChatRequest.DoesNotExist()
    if chat_request.receiver_id != user.id:
        raise NotRequestRecipientError()
    if chat_request.status != ChatRequestStatus.PENDING:
        raise InvalidChatRequestError()

    if get_conversation_for_users(chat_request.sender, chat_request.receiver):
        raise ConversationExistsError()

    with transaction.atomic():
        chat_request.status = ChatRequestStatus.ACCEPTED
        chat_request.save(update_fields=["status", "updated_at"])

        # Resolve any dangling pending request in the opposite direction so it
        # doesn't linger in the other user's pending list after they're already
        # connected via this conversation.
        ChatRequest.objects.filter(
            sender=chat_request.receiver,
            receiver=chat_request.sender,
            status=ChatRequestStatus.PENDING,
        ).update(status=ChatRequestStatus.ACCEPTED)

        user_a, user_b = normalize_pair(chat_request.sender, chat_request.receiver)
        conversation = Conversation.objects.create(user_a=user_a, user_b=user_b)
        ConversationParticipant.objects.create(conversation=conversation, user=user_a)
        ConversationParticipant.objects.create(conversation=conversation, user=user_b)

    logger.info(
        "Chat request %s accepted; conversation %s created",
        chat_request.id,
        conversation.id,
    )
    return chat_request, conversation


def reject_chat_request(user, request_id):
    chat_request = get_chat_request_for_user(user, request_id)
    if chat_request is None:
        raise ChatRequest.DoesNotExist()
    if chat_request.receiver_id != user.id:
        raise NotRequestRecipientError()
    if chat_request.status != ChatRequestStatus.PENDING:
        raise InvalidChatRequestError()

    chat_request.status = ChatRequestStatus.REJECTED
    chat_request.save(update_fields=["status", "updated_at"])
    return chat_request


def send_message(user, conversation_id, *, text="", attachment=None, reply_to=None):
    conversation = get_conversation_for_user(user, conversation_id)
    if conversation is None:
        raise NotConversationParticipantError()

    _validate_message_content(text, attachment)

    attachment_type = None
    if attachment is not None:
        attachment_type = _validate_attachment(attachment)

    if reply_to is not None:
        if reply_to.conversation_id != conversation.id:
            raise InvalidReplyError()
        if reply_to.is_deleted:
            raise InvalidReplyError()

    recipient = _get_recipient(conversation, user)
    now = timezone.now()

    with transaction.atomic():
        message = Message.objects.create(
            conversation=conversation,
            sender=user,
            text=text.strip() if text else "",
            attachment=attachment,
            attachment_type=attachment_type,
            reply_to=reply_to,
        )
        MessageReceipt.objects.create(message=message, recipient=recipient)
        conversation.last_message_at = now
        conversation.save(update_fields=["last_message_at", "updated_at"])

    logger.info(
        "Message %s sent in conversation %s by user %s",
        message.id,
        conversation.id,
        user.id,
    )
    return message


def edit_message(user, message_id, text):
    message = get_message_for_user(user, message_id)
    if message is None:
        raise Message.DoesNotExist()
    if message.sender_id != user.id:
        raise NotMessageSenderError()
    if message.is_deleted:
        raise MessageDeletedError()
    if not text or not text.strip():
        raise EmptyMessageError()

    message.text = text.strip()
    message.is_edited = True
    message.save(update_fields=["text", "is_edited", "updated_at"])
    return message


def soft_delete_message(user, message_id):
    message = get_message_for_user(user, message_id)
    if message is None:
        raise Message.DoesNotExist()
    if message.sender_id != user.id:
        raise NotMessageSenderError()

    message.is_deleted = True
    message.save(update_fields=["is_deleted", "updated_at"])
    return message


def mark_message_delivered(recipient, message_id):
    message = get_message_for_user(recipient, message_id)
    if message is None:
        raise Message.DoesNotExist()
    if message.sender_id == recipient.id:
        return message

    receipt, _ = MessageReceipt.objects.get_or_create(
        message=message, recipient=recipient
    )
    if receipt.delivered_at is None:
        receipt.delivered_at = timezone.now()
        receipt.save(update_fields=["delivered_at"])
    return message


def mark_message_seen(user, message_id):
    message = get_message_for_user(user, message_id)
    if message is None:
        raise Message.DoesNotExist()
    if message.sender_id == user.id:
        return message

    now = timezone.now()
    receipt, _ = MessageReceipt.objects.get_or_create(message=message, recipient=user)
    updates = []
    if receipt.delivered_at is None:
        receipt.delivered_at = now
        updates.append("delivered_at")
    if receipt.seen_at is None:
        receipt.seen_at = now
        updates.append("seen_at")
    if updates:
        receipt.save(update_fields=updates)
    return message


def mark_conversation_read(user, conversation_id):
    conversation = get_conversation_for_user(user, conversation_id)
    if conversation is None:
        raise NotConversationParticipantError()

    latest = (
        Message.objects.filter(conversation=conversation)
        .order_by("-created_at", "-id")
        .first()
    )
    if latest is None:
        return conversation

    now = timezone.now()
    participant, _ = ConversationParticipant.objects.get_or_create(
        conversation=conversation, user=user
    )
    participant.last_read_message = latest
    participant.last_read_at = now
    participant.save(update_fields=["last_read_message", "last_read_at", "updated_at"])

    base_receipts = MessageReceipt.objects.filter(
        message__conversation=conversation,
        recipient=user,
    ).exclude(message__sender=user)
    # Preserve original delivered timestamps; only backfill where missing.
    base_receipts.filter(delivered_at__isnull=True).update(delivered_at=now)
    base_receipts.filter(seen_at__isnull=True).update(seen_at=now)

    return conversation


def set_user_online(user, online):
    """Update presence and broadcast to conversation partners."""
    if online:
        connect_user(user.id)
    else:
        disconnect_user(user.id)

    last_seen = get_last_seen(user.id)
    payload = {
        "user_id": user.id,
        # Closing one of several tabs doesn't make the user offline
        "is_online": is_user_online(user.id),
        "last_seen": last_seen.isoformat() if last_seen else None,
    }
    # Partners subscribe to this user's own presence group (presence_{user.id}),
    # so a single broadcast reaches every conversation partner listening for
    # this user's status. Broadcasting to each partner's group instead would
    # target the wrong subscribers.
    broadcast_presence_event(user.id, payload)

    return build_presence_info(user)


def get_conversation_ids_for_user(user):
    return list(
        ConversationParticipant.objects.filter(user=user).values_list(
            "conversation_id", flat=True
        )
    )
