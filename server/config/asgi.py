"""
ASGI config for config project.
"""

import os

from channels.routing import ProtocolTypeRouter, URLRouter
from django.core.asgi import get_asgi_application

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")

django_asgi_app = get_asgi_application()

from api.consumers.middleware import JWTAuthMiddlewareStack  # noqa: E402
from api.routing import websocket_urlpatterns  # noqa: E402
from api.services.presence import clear_connections  # noqa: E402

clear_connections()

application = ProtocolTypeRouter(
    {
        "http": django_asgi_app,
        "websocket": JWTAuthMiddlewareStack(URLRouter(websocket_urlpatterns)),
    }
)
