from urllib.parse import parse_qs

from channels.auth import AuthMiddlewareStack
from channels.db import database_sync_to_async
from channels.middleware import BaseMiddleware
from django.contrib.auth.models import AnonymousUser
from rest_framework_simplejwt.exceptions import InvalidToken, TokenError
from rest_framework_simplejwt.tokens import AccessToken

from api.authentication import VersionedJWTAuthentication
from api.models import User


@database_sync_to_async
def _get_user_from_token(raw_token):
    if not raw_token:
        return AnonymousUser()
    try:
        validated = AccessToken(raw_token)
        auth = VersionedJWTAuthentication()
        user = auth.get_user(validated)
        if not user.is_active:
            return AnonymousUser()
        return user
    except (InvalidToken, TokenError, User.DoesNotExist):
        return AnonymousUser()


class JWTAuthMiddleware(BaseMiddleware):
    async def __call__(self, scope, receive, send):
        query = parse_qs(scope.get("query_string", b"").decode())
        token = query.get("token", [None])[0]

        if not token:
            headers = dict(scope.get("headers", []))
            protocol = headers.get(b"sec-websocket-protocol")
            if protocol:
                token = protocol.decode()

        scope["user"] = await _get_user_from_token(token)
        return await super().__call__(scope, receive, send)


def JWTAuthMiddlewareStack(inner):
    return JWTAuthMiddleware(AuthMiddlewareStack(inner))
