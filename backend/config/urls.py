"""
URL configuration for config project.
"""

from django.conf import settings
from django.contrib import admin
from django.contrib.staticfiles.urls import staticfiles_urlpatterns
from django.urls import include, path

from config.media import media

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/auth/", include("api.apis.auth.urls")),
    path("api/admin/", include("api.apis.admin.urls")),
    path("api/", include("api.apis.courses.urls")),
    path("api/", include("api.apis.messaging.urls")),
    path("api/", include("api.apis.notifications.urls")),
    path("api/", include("api.apis.payments.urls")),
    path("media/<path:path>", media),
]

if settings.DEBUG:
    urlpatterns += staticfiles_urlpatterns()
