import redis

from api.services import presence


class FakeRedis:
    def __init__(self, keys):
        self.keys = set(keys)

    def scan_iter(self, pattern):
        prefix = pattern.removesuffix("*")
        return [key for key in self.keys if key.startswith(prefix)]

    def delete(self, key):
        self.keys.discard(key)


def test_clear_connections_only_touches_presence(monkeypatch):
    client = FakeRedis(["presence:online:1", "presence:connections:1", "asgi:group"])
    monkeypatch.setattr(presence, "_redis_client", lambda: client)
    presence.clear_connections()
    assert client.keys == {"asgi:group"}


def test_server_still_starts_without_redis(monkeypatch):
    def unavailable():
        raise redis.ConnectionError

    monkeypatch.setattr(presence, "_redis_client", unavailable)
    presence.clear_connections()
