import json
import logging

from channels.db import database_sync_to_async
from channels.generic.websocket import AsyncJsonWebsocketConsumer
from django.contrib.auth.models import AnonymousUser

from api.selectors.messaging import is_conversation_participant
from api.services.messaging import (
    get_conversation_ids_for_user,
    mark_message_delivered,
    set_user_online,
)

logger = logging.getLogger(__name__)


class ChatConsumer(AsyncJsonWebsocketConsumer):
    async def connect(self):
        user = self.scope.get("user")
        if not user or isinstance(user, AnonymousUser) or not user.is_authenticated:
            await self.close(code=4401)
            return

        self.user = user
        self.conversation_groups = []
        await self.channel_layer.group_add(f"user_{user.id}", self.channel_name)

        conversation_ids = await database_sync_to_async(get_conversation_ids_for_user)(
            user
        )
        for conv_id in conversation_ids:
            group = f"conversation_{conv_id}"
            await self.channel_layer.group_add(group, self.channel_name)
            self.conversation_groups.append(group)

        await self.accept()
        logger.info("Chat WS connected user=%s", user.id)

    async def disconnect(self, close_code):
        user = getattr(self, "user", None)
        if user and user.is_authenticated:
            await self.channel_layer.group_discard(f"user_{user.id}", self.channel_name)
            for group in getattr(self, "conversation_groups", []):
                await self.channel_layer.group_discard(group, self.channel_name)

    async def receive_json(self, content, **kwargs):
        action = content.get("action")
        if action == "delivered":
            message_id = content.get("message_id")
            if message_id:
                await database_sync_to_async(mark_message_delivered)(
                    self.user, message_id
                )
                await self.send_json(
                    {"event": "message.delivered", "message_id": message_id}
                )

    async def chat_message_new(self, event):
        await self.send_json({"event": "message.new", **event["payload"]})

    async def chat_message_edited(self, event):
        await self.send_json({"event": "message.edited", **event["payload"]})

    async def chat_message_deleted(self, event):
        await self.send_json({"event": "message.deleted", **event["payload"]})

    async def notification_new(self, event):
        await self.send_json({"event": "notification.new"})


class TypingConsumer(AsyncJsonWebsocketConsumer):
    async def connect(self):
        user = self.scope.get("user")
        if not user or isinstance(user, AnonymousUser) or not user.is_authenticated:
            await self.close(code=4401)
            return

        self.user = user
        self.conversation_id = int(self.scope["url_route"]["kwargs"]["conversation_id"])

        allowed = await database_sync_to_async(_is_participant)(
            user, self.conversation_id
        )
        if not allowed:
            await self.close(code=4403)
            return

        self.group_name = f"typing_{self.conversation_id}"
        await self.channel_layer.group_add(self.group_name, self.channel_name)
        await self.accept()

    async def disconnect(self, close_code):
        if hasattr(self, "group_name"):
            await self.channel_layer.group_discard(self.group_name, self.channel_name)

    async def receive_json(self, content, **kwargs):
        action = content.get("action")
        if action not in ("typing.start", "typing.stop"):
            return
        await self.channel_layer.group_send(
            self.group_name,
            {
                "type": "typing.event",
                "payload": {
                    "event": action,
                    "conversation_id": self.conversation_id,
                    "user_id": self.user.id,
                    "first_name": self.user.first_name,
                    "last_name": self.user.last_name,
                },
                "sender_channel": self.channel_name,
            },
        )

    async def typing_event(self, event):
        if event.get("sender_channel") == self.channel_name:
            return
        await self.send_json(event["payload"])


class PresenceConsumer(AsyncJsonWebsocketConsumer):
    async def connect(self):
        user = self.scope.get("user")
        if not user or isinstance(user, AnonymousUser) or not user.is_authenticated:
            await self.close(code=4401)
            return

        self.user = user
        self.presence_groups = []

        from api.models import Conversation

        conversation_ids = await database_sync_to_async(get_conversation_ids_for_user)(
            user
        )

        partner_ids = set()
        for conv_id in conversation_ids:
            conv = await database_sync_to_async(Conversation.objects.get)(pk=conv_id)
            other = await database_sync_to_async(conv.get_other_user)(user)
            partner_ids.add(other.id)
            group = f"presence_{other.id}"
            if group not in self.presence_groups:
                await self.channel_layer.group_add(group, self.channel_name)
                self.presence_groups.append(group)

        partners_group = f"presence_{user.id}"
        await self.channel_layer.group_add(partners_group, self.channel_name)
        self.presence_groups.append(partners_group)

        await database_sync_to_async(set_user_online)(user, True)
        await self.accept()

    async def disconnect(self, close_code):
        user = getattr(self, "user", None)
        if user and user.is_authenticated:
            await database_sync_to_async(set_user_online)(user, False)
            for group in getattr(self, "presence_groups", []):
                await self.channel_layer.group_discard(group, self.channel_name)

    async def presence_update(self, event):
        await self.send_json({"event": "presence.update", **event["payload"]})


def _is_participant(user, conversation_id):
    from api.models import Conversation

    try:
        conversation = Conversation.objects.get(pk=conversation_id)
    except Conversation.DoesNotExist:
        return False
    return is_conversation_participant(user, conversation)
