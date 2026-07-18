from django.urls import path

from api.apis.messaging.views import (
    ChatRequestAcceptView,
    ChatRequestCreateView,
    ChatRequestPendingListView,
    ChatRequestRejectView,
    ConversationDetailView,
    ConversationListView,
    ConversationMarkReadView,
    ConversationMessagesView,
    ConversationUnreadCountView,
    MessageDetailView,
    MessageMarkSeenView,
    OnlineUsersView,
    UserLastSeenView,
)

urlpatterns = [
    path("chat-requests/", ChatRequestCreateView.as_view(), name="chat-request-create"),
    path(
        "chat-requests/pending/",
        ChatRequestPendingListView.as_view(),
        name="chat-request-pending",
    ),
    path(
        "chat-requests/<int:pk>/accept/",
        ChatRequestAcceptView.as_view(),
        name="chat-request-accept",
    ),
    path(
        "chat-requests/<int:pk>/reject/",
        ChatRequestRejectView.as_view(),
        name="chat-request-reject",
    ),
    path("conversations/", ConversationListView.as_view(), name="conversation-list"),
    path(
        "conversations/unread-count/",
        ConversationUnreadCountView.as_view(),
        name="conversation-unread-count",
    ),
    path(
        "conversations/<int:pk>/",
        ConversationDetailView.as_view(),
        name="conversation-detail",
    ),
    path(
        "conversations/<int:pk>/read/",
        ConversationMarkReadView.as_view(),
        name="conversation-mark-read",
    ),
    path(
        "conversations/<int:pk>/messages/",
        ConversationMessagesView.as_view(),
        name="conversation-messages",
    ),
    path(
        "messages/<int:pk>/seen/",
        MessageMarkSeenView.as_view(),
        name="message-mark-seen",
    ),
    path("messages/<int:pk>/", MessageDetailView.as_view(), name="message-detail"),
    path("presence/online/", OnlineUsersView.as_view(), name="presence-online"),
    path(
        "presence/users/<int:pk>/last-seen/",
        UserLastSeenView.as_view(),
        name="presence-last-seen",
    ),
]
