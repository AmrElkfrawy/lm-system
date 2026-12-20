"""Hybrid presence: online state in Redis, last_seen durable in PostgreSQL."""

from __future__ import annotations

import logging
import sys
from functools import cache
from dataclasses import dataclass
from datetime import datetime

import redis
from django.conf import settings
from django.contrib.auth import get_user_model
from django.utils import timezone

from api.models import UserPresence

logger = logging.getLogger(__name__)

User = get_user_model()

TESTING = any("pytest" in arg for arg in sys.argv)

_memory_connections: dict[int, int] = {}
_memory_online: set[int] = set()


@dataclass
class PresenceInfo:
    user: User
    is_online: bool
    last_seen: datetime | None


def _prefix() -> str:
    return getattr(settings, "PRESENCE_REDIS_PREFIX", "presence")


def _online_ttl() -> int:
    return getattr(settings, "PRESENCE_ONLINE_TTL_SECONDS", 86400)


def _online_key(user_id: int) -> str:
    return f"{_prefix()}:online:{user_id}"


def _connections_key(user_id: int) -> str:
    return f"{_prefix()}:connections:{user_id}"


# One client for the process: it keeps a pool of connections and is safe across threads
@cache
def _redis_client():
    return redis.from_url(settings.REDIS_URL, decode_responses=True)


def reset_memory_backend():
    """Clear in-memory presence state (for tests)."""
    _memory_connections.clear()
    _memory_online.clear()


def _memory_connect(user_id: int) -> bool:
    count = _memory_connections.get(user_id, 0) + 1
    _memory_connections[user_id] = count
    if count == 1:
        _memory_online.add(user_id)
        return True
    return False


def _memory_disconnect(user_id: int) -> bool:
    count = _memory_connections.get(user_id, 0) - 1
    if count <= 0:
        _memory_connections.pop(user_id, None)
        _memory_online.discard(user_id)
        return True
    _memory_connections[user_id] = count
    return False


def _memory_is_online(user_id: int) -> bool:
    return user_id in _memory_online


def _memory_online_ids(user_ids: list[int]) -> set[int]:
    return {uid for uid in user_ids if uid in _memory_online}


def _redis_connect(user_id: int) -> bool:
    client = _redis_client()
    count = client.incr(_connections_key(user_id))
    if count == 1:
        client.set(_online_key(user_id), timezone.now().isoformat(), ex=_online_ttl())
        return True
    client.expire(_connections_key(user_id), _online_ttl())
    return False


def _redis_disconnect(user_id: int) -> bool:
    client = _redis_client()
    count = client.decr(_connections_key(user_id))
    if count <= 0:
        client.delete(_connections_key(user_id))
        client.delete(_online_key(user_id))
        return True
    return False


def _redis_is_online(user_id: int) -> bool:
    return bool(_redis_client().exists(_online_key(user_id)))


def _redis_online_ids(user_ids: list[int]) -> set[int]:
    if not user_ids:
        return set()
    client = _redis_client()
    pipe = client.pipeline()
    for uid in user_ids:
        pipe.exists(_online_key(uid))
    results = pipe.execute()
    return {uid for uid, online in zip(user_ids, results) if online}


def connect_user(user_id: int) -> bool:
    """Register a WebSocket connection. Returns True if user became online."""
    if TESTING:
        return _memory_connect(user_id)
    return _redis_connect(user_id)


def disconnect_user(user_id: int) -> bool:
    """Remove a WebSocket connection. Returns True if user went fully offline."""
    if TESTING:
        went_offline = _memory_disconnect(user_id)
    else:
        went_offline = _redis_disconnect(user_id)
    if went_offline:
        _persist_last_seen(user_id)
    return went_offline


def clear_connections():
    """Forget every connection. A server that stops can't count them down itself.

    shortcut: this assumes one server process, because it also clears the
    connections of any other. Give each process its own count when adding more.
    """
    try:
        client = _redis_client()
        for key in client.scan_iter(f"{_prefix()}:*"):
            client.delete(key)
    except redis.RedisError:
        logger.warning("Could not clear old presence data", exc_info=True)


def is_user_online(user_id: int) -> bool:
    if TESTING:
        return _memory_is_online(user_id)
    return _redis_is_online(user_id)


def get_online_user_ids(user_ids: list[int]) -> set[int]:
    if not user_ids:
        return set()
    if TESTING:
        return _memory_online_ids(user_ids)
    return _redis_online_ids(user_ids)


def _persist_last_seen(user_id: int) -> datetime:
    now = timezone.now()
    UserPresence.objects.update_or_create(user_id=user_id, defaults={"last_seen": now})
    return now


def get_last_seen(user_id: int) -> datetime | None:
    try:
        return UserPresence.objects.get(user_id=user_id).last_seen
    except UserPresence.DoesNotExist:
        return None


def build_presence_info(user: User) -> PresenceInfo:
    return PresenceInfo(
        user=user,
        is_online=is_user_online(user.id),
        last_seen=get_last_seen(user.id),
    )
