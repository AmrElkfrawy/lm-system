import pytest
from django.test import RequestFactory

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
