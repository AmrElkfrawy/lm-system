from django.db.models import OuterRef, Prefetch, Q, Subquery

from api.models import (
    ChatRequest,
    ChatRequestStatus,
    Conversation,
    ConversationParticipant,
    Message,
    User,
    normalize_pair,
)


def get_conversation_for_users(user1, user2):
    user_a, user_b = normalize_pair(user1, user2)
    return Conversation.objects.filter(user_a=user_a, user_b=user_b).first()


def users_share_conversation(user_a, user_b):
    return get_conversation_for_users(user_a, user_b) is not None


def is_conversation_participant(user, conversation):
    if not user or not user.is_authenticated:
        return False
    return ConversationParticipant.objects.filter(
        conversation=conversation, user=user
    ).exists()


def get_pending_requests(user):
    return (
        ChatRequest.objects.filter(receiver=user, status=ChatRequestStatus.PENDING)
        .select_related("sender")
        .order_by("-created_at")
    )


def get_conversations_for_user(user):
    latest_message = Message.objects.filter(conversation=OuterRef("pk")).order_by(
        "-created_at", "-id"
    )

    conversations = (
        Conversation.objects.filter(participants__user=user)
        .distinct()
        .select_related("user_a", "user_b")
        .annotate(
            latest_message_id=Subquery(latest_message.values("id")[:1]),
        )
        .order_by("-last_message_at", "-id")
    )

    latest_ids = [c.latest_message_id for c in conversations if c.latest_message_id]
    latest_messages = {
        m.id: m
        for m in Message.objects.filter(id__in=latest_ids).select_related("sender")
    }

    participant_map = {
        p.conversation_id: p
        for p in ConversationParticipant.objects.filter(
            user=user, conversation__in=conversations
        ).select_related("last_read_message")
    }

    for conv in conversations:
        conv._cached_latest_message = latest_messages.get(conv.latest_message_id)
        conv._cached_participant = participant_map.get(conv.id)
        conv._cached_other_user = conv.get_other_user(user)
        conv._cached_unread_count = _count_unread_for_conversation(
            conv, user, participant_map.get(conv.id)
        )

    return conversations


def _count_unread_for_conversation(conversation, user, participant):
    qs = Message.objects.filter(conversation=conversation).exclude(sender=user)
    qs = qs.exclude(is_deleted=True)
    if participant and participant.last_read_message_id:
        qs = qs.filter(id__gt=participant.last_read_message_id)
    return qs.count()


def get_conversation_for_user(user, pk):
    try:
        conversation = (
            Conversation.objects.select_related("user_a", "user_b")
            .prefetch_related(
                Prefetch(
                    "participants",
                    queryset=ConversationParticipant.objects.select_related(
                        "user", "last_read_message"
                    ),
                )
            )
            .get(pk=pk)
        )
    except Conversation.DoesNotExist:
        return None
    if not is_conversation_participant(user, conversation):
        return None
    conversation._cached_other_user = conversation.get_other_user(user)
    conversation._cached_participant = ConversationParticipant.objects.filter(
        conversation=conversation, user=user
    ).first()
    conversation._cached_unread_count = _count_unread_for_conversation(
        conversation, user, conversation._cached_participant
    )
    latest = (
        Message.objects.filter(conversation=conversation)
        .select_related("sender")
        .order_by("-created_at", "-id")
        .first()
    )
    conversation._cached_latest_message = latest
    return conversation


def get_messages_for_conversation(conversation):
    """Newest first, so the first page is the one to show when a chat opens."""
    return (
        Message.objects.filter(conversation=conversation)
        .select_related("sender", "reply_to", "reply_to__sender")
        .prefetch_related("receipts")
        .order_by("-created_at", "-id")
    )


def get_unread_conversation_count(user):
    count = 0
    participants = ConversationParticipant.objects.filter(user=user).select_related(
        "conversation", "last_read_message"
    )
    for participant in participants:
        if (
            _count_unread_for_conversation(participant.conversation, user, participant)
            > 0
        ):
            count += 1
    return count


def get_conversation_partner_ids(user):
    """Everyone this user has a conversation with, in one query."""
    pairs = Conversation.objects.filter(Q(user_a=user) | Q(user_b=user)).values_list(
        "user_a_id", "user_b_id"
    )
    return {a if b == user.id else b for a, b in pairs}


def get_online_conversation_partners(user):
    partner_ids = set()
    partners = {}
    conversations = Conversation.objects.filter(participants__user=user).distinct()
    for conv in conversations.select_related("user_a", "user_b"):
        other = conv.get_other_user(user)
        partner_ids.add(other.id)
        partners[other.id] = other

    from api.services.presence import build_presence_info, get_online_user_ids

    online_ids = get_online_user_ids(list(partner_ids))
    results = []
    for uid in sorted(online_ids):
        partner = partners[uid]
        results.append(build_presence_info(partner))
    results.sort(key=lambda p: (p.user.first_name, p.user.last_name))
    return results


def get_user_last_seen(viewer, target_id):
    try:
        target = User.objects.get(pk=target_id, is_active=True)
    except User.DoesNotExist:
        return None
    if not users_share_conversation(viewer, target):
        return None
    from api.services.presence import build_presence_info

    return build_presence_info(target)


def get_chat_request_for_user(user, pk):
    try:
        return ChatRequest.objects.select_related("sender", "receiver").get(pk=pk)
    except ChatRequest.DoesNotExist:
        return None


def get_message_for_user(user, message_id):
    try:
        message = (
            Message.objects.select_related(
                "conversation", "sender", "reply_to", "reply_to__sender"
            )
            .prefetch_related("receipts")
            .get(pk=message_id)
        )
    except Message.DoesNotExist:
        return None
    if not is_conversation_participant(user, message.conversation):
        return None
    return message
