"""
URL configuration for config project.
"""

from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.contrib.staticfiles.urls import staticfiles_urlpatterns
from django.urls import include, path

from config.media import serve_media

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/auth/", include("api.apis.auth.urls")),
    path("api/admin/", include("api.apis.admin.urls")),
    path("api/", include("api.apis.courses.urls")),
    path("api/", include("api.apis.messaging.urls")),
]

if settings.DEBUG:
    urlpatterns += staticfiles_urlpatterns()
    urlpatterns += static(
        settings.MEDIA_URL, view=serve_media, document_root=settings.MEDIA_ROOT
    )
