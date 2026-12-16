import time
from urllib.parse import unquote

import pytest
from django.core.files.storage import default_storage
from django.test import RequestFactory
from rest_framework.test import APIClient

from api.models import CourseStatus
from api.tests.factories import EnrollmentFactory, LessonFactory
from config import media

CONTENT = b"0123456789"


def _get(root, **headers):
    (root / "clip.mp4").write_bytes(CONTENT)
    request = RequestFactory().get("/media/clip.mp4", headers=headers)
    return media.serve_media(request, "clip.mp4", document_root=root)


def test_without_a_range_sends_the_whole_file(tmp_path):
    resp = _get(tmp_path)
    assert resp.status_code == 200
    assert resp["Accept-Ranges"] == "bytes"
    assert b"".join(resp.streaming_content) == CONTENT


@pytest.mark.parametrize(
    "wanted, body, content_range",
    [
        ("bytes=0-1", b"01", "bytes 0-1/10"),
        ("bytes=7-", b"789", "bytes 7-9/10"),
        ("bytes=7-99", b"789", "bytes 7-9/10"),
        ("bytes=-3", b"789", "bytes 7-9/10"),
        ("bytes=-99", CONTENT, "bytes 0-9/10"),
    ],
)
def test_sends_the_requested_part(tmp_path, wanted, body, content_range):
    resp = _get(tmp_path, range=wanted)
    assert resp.status_code == 206
    assert resp.content == body
    assert resp["Content-Range"] == content_range
    assert resp["Content-Type"] == "video/mp4"


def test_large_parts_are_cut_short(tmp_path, monkeypatch):
    monkeypatch.setattr(media, "MAX_PART_SIZE", 4)
    resp = _get(tmp_path, range="bytes=2-")
    assert resp.content == b"2345"
    assert resp["Content-Range"] == "bytes 2-5/10"


def test_a_part_past_the_end_is_refused(tmp_path):
    resp = _get(tmp_path, range="bytes=10-")
    assert resp.status_code == 416
    assert resp["Content-Range"] == "bytes */10"


@pytest.mark.parametrize("wanted", ["bytes=-", "bytes=5-2", "bytes=0-1,4-5", "junk"])
def test_unsupported_ranges_send_the_whole_file(tmp_path, wanted):
    assert _get(tmp_path, range=wanted).status_code == 200


def test_a_changed_file_is_sent_again_in_full(tmp_path):
    headers = {"range": "bytes=2-", "if-range": "Mon, 01 Jan 2001 00:00:00 GMT"}
    assert _get(tmp_path, **headers).status_code == 200


PRIVATE = [
    "lesson_videos/a.mp4",
    "lesson_pdfs/a.pdf",
    "message_attachments/a b.png",
]


@pytest.mark.parametrize("name", PRIVATE)
def test_private_files_need_a_signed_link(client, name):
    signed = default_storage.url(name)
    resp = client.get(signed)
    assert resp.status_code == 200
    assert unquote(resp["X-Accel-Redirect"]) == "/protected-media/" + name
    assert "Content-Type" not in resp

    url, query = signed.split("?")
    other = default_storage.url("lesson_videos/other.mp4").split("?")[1]
    later = query.replace("expires=", "expires=9")
    for bad in [url, f"{url}?{other}", f"{url}?{later}", f"{url}?expires=x"]:
        assert client.get(bad).status_code == 403


def test_signed_links_expire(client, monkeypatch):
    url = default_storage.url(PRIVATE[0])
    now = time.time()
    monkeypatch.setattr(media.time, "time", lambda: now + media.DAY - 1)
    assert client.get(url).status_code == 200
    monkeypatch.setattr(media.time, "time", lambda: now + 2 * media.DAY + 1)
    assert client.get(url).status_code == 403


@pytest.mark.parametrize(
    "name", ["avatars/a.png", "course_thumbnails/a.png", "default_avatar.png"]
)
def test_public_files_need_no_signature(client, name):
    assert default_storage.url(name) == "/media/" + name
    assert client.get("/media/" + name).status_code == 200


@pytest.mark.parametrize(
    "path",
    [
        "avatars/../lesson_videos/a.mp4",
        "avatars/%2e%2e/lesson_videos/a.mp4",
        "/lesson_videos/a.mp4",
        "avatars/../../config/settings.py",
    ],
)
def test_paths_cannot_sneak_past_the_check(client, path):
    assert client.get("/media/" + path).status_code == 403


@pytest.mark.django_db
def test_only_people_with_access_get_the_lesson_link():
    lesson = LessonFactory(is_free=False, video="lesson_videos/a.mp4", pdf=None)
    course = lesson.section.course
    course.status = CourseStatus.PUBLISHED
    course.save()
    url = f"/api/courses/{course.id}/"
    visitor, student = APIClient(), APIClient()
    student.force_authenticate(EnrollmentFactory(course=course).student)

    def link(client):
        return client.get(url).json()["sections"][0]["lessons"][0]["content_url"]

    assert link(visitor) is None
    assert student.get(link(student)).status_code == 200
