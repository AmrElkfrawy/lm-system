from django.urls import re_path

from api.consumers.chat import ChatConsumer, PresenceConsumer, TypingConsumer

websocket_urlpatterns = [
    re_path(r"ws/chat/$", ChatConsumer.as_asgi()),
    re_path(r"ws/typing/(?P<conversation_id>\d+)/$", TypingConsumer.as_asgi()),
    re_path(r"ws/presence/$", PresenceConsumer.as_asgi()),
]
