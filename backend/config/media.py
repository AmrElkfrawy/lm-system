"""Serves uploaded files in development.

Django's own view always sends the whole file, so a video can't jump ahead.
"""

import re

from django.http import HttpResponse
from django.views.static import serve

# Under ASGI a synchronous file response is read into memory first, so each
# answer is kept small. Browsers ask again for the rest.
MAX_PART_SIZE = 2 * 1024 * 1024


def serve_media(request, path, document_root):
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
