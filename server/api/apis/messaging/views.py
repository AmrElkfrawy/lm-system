import logging

from django.shortcuts import get_object_or_404
from django.utils.translation import gettext as _

from rest_framework import generics, status
from rest_framework.pagination import PageNumberPagination
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from api.apis.messaging.serializers import (
    ChatRequestCreateSerializer,
    ChatRequestSerializer,
    ConversationDetailSerializer,
    ConversationListSerializer,
    MessageCreateSerializer,
    MessageEditSerializer,
    MessageSerializer,
    UserPresenceSerializer,
)
from api.models import ChatRequest, Message, User
from api.permissions import (
    IsChatRequestReceiver,
    IsConversationParticipant,
    IsMessageSender,
)
from api.selectors.messaging import (
    get_conversation_for_user,
    get_conversations_for_user,
    get_messages_for_conversation,
    get_online_conversation_partners,
    get_pending_requests,
    get_unread_conversation_count,
    get_user_last_seen,
)
from api.services.messaging import (
    ConversationExistsError,
    DuplicatePendingRequestError,
    EmptyMessageError,
    InvalidAttachmentError,
    InvalidChatRequestError,
    InvalidReplyError,
    MessageDeletedError,
    NotConversationParticipantError,
    NotMessageSenderError,
    NotRequestRecipientError,
    ResendNotAllowedError,
    SelfChatRequestError,
    accept_chat_request,
    broadcast_message_event,
    edit_message,
    mark_conversation_read,
    mark_message_seen,
    reject_chat_request,
    send_chat_request,
    send_message,
    soft_delete_message,
)

logger = logging.getLogger(__name__)


class RequestLoggingMixin:
    def initial(self, request, *args, **kwargs):
        logger.info("%s %s", request.method, request.get_full_path())
        super().initial(request, *args, **kwargs)


class MessagePagination(PageNumberPagination):
    page_size = 30
    page_size_query_param = "page_size"
    max_page_size = 100


def _check_object_permission(view, request, permission_class, obj):
    permission = permission_class()
    if not permission.has_object_permission(request, view, obj):
        message = getattr(permission, "message", None)
        view.permission_denied(request, message=message)


def _service_error_response(exc):
    message = getattr(exc, "message", str(exc))
    if isinstance(exc, User.DoesNotExist):
        return Response(
            {"detail": _("User not found.")}, status=status.HTTP_404_NOT_FOUND
        )
    if isinstance(
        exc,
        (
            SelfChatRequestError,
            EmptyMessageError,
            InvalidAttachmentError,
            InvalidReplyError,
            InvalidChatRequestError,
            MessageDeletedError,
        ),
    ):
        return Response({"detail": message}, status=status.HTTP_400_BAD_REQUEST)
    if isinstance(
        exc,
        (
            DuplicatePendingRequestError,
            ConversationExistsError,
            ResendNotAllowedError,
        ),
    ):
        return Response({"detail": message}, status=status.HTTP_409_CONFLICT)
    if isinstance(
        exc,
        (
            NotRequestRecipientError,
            NotConversationParticipantError,
            NotMessageSenderError,
        ),
    ):
        return Response({"detail": message}, status=status.HTTP_403_FORBIDDEN)
    if isinstance(exc, ChatRequest.DoesNotExist):
        return Response({"detail": _("Not found.")}, status=status.HTTP_404_NOT_FOUND)
    if isinstance(exc, Message.DoesNotExist):
        return Response({"detail": _("Not found.")}, status=status.HTTP_404_NOT_FOUND)
    return Response({"detail": message}, status=status.HTTP_400_BAD_REQUEST)


# --- Chat requests -----------------------------------------------------------


class ChatRequestCreateView(RequestLoggingMixin, APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        serializer = ChatRequestCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            chat_request = send_chat_request(
                request.user, serializer.validated_data["receiver_id"]
            )
        except Exception as exc:
            return _service_error_response(exc)
        data = ChatRequestSerializer(chat_request).data
        return Response(data, status=status.HTTP_201_CREATED)


class ChatRequestPendingListView(RequestLoggingMixin, APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        qs = get_pending_requests(request.user)
        data = ChatRequestSerializer(qs, many=True).data
        return Response({"results": data})


class ChatRequestAcceptView(RequestLoggingMixin, APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        chat_request = get_object_or_404(ChatRequest, pk=pk)
        _check_object_permission(self, request, IsChatRequestReceiver, chat_request)
        try:
            chat_request, conversation = accept_chat_request(request.user, pk)
        except Exception as exc:
            return _service_error_response(exc)
        return Response(
            {
                "chat_request": ChatRequestSerializer(chat_request).data,
                "conversation_id": conversation.id,
            },
            status=status.HTTP_200_OK,
        )


class ChatRequestRejectView(RequestLoggingMixin, APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        chat_request = get_object_or_404(ChatRequest, pk=pk)
        _check_object_permission(self, request, IsChatRequestReceiver, chat_request)
        try:
            chat_request = reject_chat_request(request.user, pk)
        except Exception as exc:
            return _service_error_response(exc)
        return Response(ChatRequestSerializer(chat_request).data)


# --- Conversations -----------------------------------------------------------


class ConversationListView(RequestLoggingMixin, APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        conversations = get_conversations_for_user(request.user)
        data = ConversationListSerializer(
            conversations, many=True, context={"request": request}
        ).data
        return Response({"results": data})


class ConversationUnreadCountView(RequestLoggingMixin, APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        count = get_unread_conversation_count(request.user)
        return Response({"unread_conversations": count})


class ConversationDetailView(RequestLoggingMixin, APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, pk):
        conversation = get_conversation_for_user(request.user, pk)
        if conversation is None:
            return Response(
                {"detail": _("Not found.")}, status=status.HTTP_404_NOT_FOUND
            )
        data = ConversationDetailSerializer(
            conversation, context={"request": request}
        ).data
        data["created_at"] = conversation.created_at
        return Response(data)


class ConversationMarkReadView(RequestLoggingMixin, APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        try:
            mark_conversation_read(request.user, pk)
        except NotConversationParticipantError as exc:
            return _service_error_response(exc)
        return Response({"detail": _("Conversation marked as read.")})


# --- Messages ---------------------------------------------------------------


class ConversationMessagesView(RequestLoggingMixin, generics.ListAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = MessageSerializer
    pagination_class = MessagePagination
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def get_queryset(self):
        conversation = get_conversation_for_user(self.request.user, self.kwargs["pk"])
        if conversation is None:
            return Message.objects.none()
        self._conversation = conversation
        return get_messages_for_conversation(conversation)

    def list(self, request, *args, **kwargs):
        conversation = get_conversation_for_user(request.user, kwargs["pk"])
        if conversation is None:
            return Response(
                {"detail": _("Not found.")}, status=status.HTTP_404_NOT_FOUND
            )
        return super().list(request, *args, **kwargs)

    def post(self, request, pk):
        conversation = get_conversation_for_user(request.user, pk)
        if conversation is None:
            return Response(
                {"detail": _("Not found.")}, status=status.HTTP_404_NOT_FOUND
            )

        serializer = MessageCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        reply_to = serializer.validated_data.get("reply_to")
        try:
            message = send_message(
                request.user,
                pk,
                text=serializer.validated_data.get("text", ""),
                attachment=serializer.validated_data.get("attachment"),
                reply_to=reply_to,
            )
        except Exception as exc:
            return _service_error_response(exc)

        msg_data = MessageSerializer(message, context={"request": request}).data
        broadcast_message_event(
            pk,
            "chat.message.new",
            {"message": msg_data, "conversation_id": pk},
        )
        return Response(msg_data, status=status.HTTP_201_CREATED)


class MessageMarkSeenView(RequestLoggingMixin, APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        try:
            message = mark_message_seen(request.user, pk)
        except Message.DoesNotExist:
            return Response(
                {"detail": _("Not found.")}, status=status.HTTP_404_NOT_FOUND
            )
        data = MessageSerializer(message, context={"request": request}).data
        return Response(data)


class MessageDetailView(RequestLoggingMixin, APIView):
    permission_classes = [IsAuthenticated]

    def patch(self, request, pk):
        message = get_object_or_404(Message, pk=pk)
        _check_object_permission(self, request, IsMessageSender, message)
        _check_object_permission(self, request, IsConversationParticipant, message)
        serializer = MessageEditSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            message = edit_message(request.user, pk, serializer.validated_data["text"])
        except Exception as exc:
            return _service_error_response(exc)

        msg_data = MessageSerializer(message, context={"request": request}).data
        broadcast_message_event(
            message.conversation_id,
            "chat.message.edited",
            {"message": msg_data, "conversation_id": message.conversation_id},
        )
        return Response(msg_data)

    def delete(self, request, pk):
        message = get_object_or_404(Message, pk=pk)
        _check_object_permission(self, request, IsMessageSender, message)
        _check_object_permission(self, request, IsConversationParticipant, message)
        try:
            message = soft_delete_message(request.user, pk)
        except Exception as exc:
            return _service_error_response(exc)

        broadcast_message_event(
            message.conversation_id,
            "chat.message.deleted",
            {"message_id": message.id, "conversation_id": message.conversation_id},
        )
        return Response(status=status.HTTP_204_NO_CONTENT)


# --- Presence ---------------------------------------------------------------


class OnlineUsersView(RequestLoggingMixin, APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        presences = get_online_conversation_partners(request.user)
        data = UserPresenceSerializer(presences, many=True).data
        return Response({"results": data})


class UserLastSeenView(RequestLoggingMixin, APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, pk):
        presence = get_user_last_seen(request.user, pk)
        if presence is None:
            return Response(
                {"detail": _("Not found.")}, status=status.HTTP_404_NOT_FOUND
            )
        data = UserPresenceSerializer(presence).data
        return Response(data)
