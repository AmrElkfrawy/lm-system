"""Links to uploaded files, and the view that answers them.

Anyone may load profile photos and course thumbnails. Lesson files and message
attachments need a signed link, which the API only gives to people with access.
"""

import posixpath
import re
import time
from urllib.parse import quote

from django.conf import settings
from django.core.files.storage import FileSystemStorage
from django.core.signing import Signer
from django.http import HttpResponse, HttpResponseForbidden
from django.utils.crypto import constant_time_compare
from django.views.static import serve

PUBLIC = ("avatars/", "course_thumbnails/", "default_avatar.png")
DAY = 24 * 60 * 60
PROTECTED_URL = "/protected-media/"


def _signature(name, expires):
    return Signer(salt="media").signature(f"{name}:{expires}")


class MediaStorage(FileSystemStorage):
    def url(self, name):
        url = super().url(name)
        if name.startswith(PUBLIC):
            return url
        # Links last one to two days. They stay the same until midnight UTC, so
        # reloading the API data doesn't restart a video that is playing.
        expires = (int(time.time()) // DAY + 2) * DAY
        return f"{url}?expires={expires}&signature={_signature(name, expires)}"


def media(request, path):
    # "avatars/../lesson_videos/a.mp4" must not count as public
    name = posixpath.normpath(path).lstrip("/")
    if not name.startswith(PUBLIC):
        expires = request.GET.get("expires", "")
        signature = request.GET.get("signature", "")
        if not constant_time_compare(signature, _signature(name, expires)):
            return HttpResponseForbidden("This link is not valid.")
        if int(expires) < time.time():
            return HttpResponseForbidden("This link has expired.")

    if settings.DEBUG:
        return serve_media(request, name, document_root=settings.MEDIA_ROOT)
    # In production nginx sends the file: see nginx/locations.conf
    response = HttpResponse(headers={"X-Accel-Redirect": PROTECTED_URL + quote(name)})
    # Otherwise nginx would send every file as text/html
    del response["Content-Type"]
    return response


# Under ASGI a synchronous file response is read into memory first, so each
# answer is kept small. Browsers ask again for the rest.
MAX_PART_SIZE = 2 * 1024 * 1024


def serve_media(request, path, document_root):
    """Django's own view always sends the whole file, so a video can't jump ahead."""
    response = serve(request, path, document_root=document_root)
    if response.status_code != 200:
        return response
    response["Accept-Ranges"] = "bytes"

    wanted = re.fullmatch(
        r"bytes=(\d{0,15})-(\d{0,15})", request.headers.get("Range", "")
    )
    if not wanted or not any(wanted.groups()):
        return response
    # The file changed since the browser got its first part: start over
    if request.headers.get("If-Range", response["Last-Modified"]) != (
        response["Last-Modified"]
    ):
        return response

    first, last = wanted.groups()
    size = int(response["Content-Length"])
    if not first:  # "bytes=-500" means the last 500 bytes
        start, end = max(size - int(last), 0), size - 1
    else:
        start, end = int(first), int(last or size - 1)
        if last and end < start:
            return response

    with response.file_to_stream as file:
        if start >= size:
            return HttpResponse(
                status=416, headers={"Content-Range": f"bytes */{size}"}
            )
        file.seek(start)
        part = file.read(min(end - start + 1, MAX_PART_SIZE))
    return HttpResponse(
        part,
        status=206,
        headers={
            "Accept-Ranges": "bytes",
            "Content-Length": len(part),
            "Content-Range": f"bytes {start}-{start + len(part) - 1}/{size}",
            "Content-Type": response["Content-Type"],
            "Last-Modified": response["Last-Modified"],
        },
    )
