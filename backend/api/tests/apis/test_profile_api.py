import io

import pytest
from django.core.files.uploadedfile import SimpleUploadedFile
from PIL import Image
from rest_framework import status

from api.apis.auth import serializers
from api.tests.factories import InterestFactory, SkillFactory


def _auth(api_client, user, password="securepass"):
    resp = api_client.post(
        "/api/auth/login/",
        {"email": user.email, "password": password},
        format="json",
    )
    api_client.credentials(HTTP_AUTHORIZATION=f'Bearer {resp.data["tokens"]["access"]}')


def _image_file():
    buffer = io.BytesIO()
    Image.new("RGB", (10, 10), "blue").save(buffer, format="PNG")
    buffer.seek(0)
    return SimpleUploadedFile("avatar.png", buffer.read(), content_type="image/png")


@pytest.mark.django_db
def test_student_update_profile(api_client, student):
    _auth(api_client, student)
    interest = InterestFactory(name="Python")

    resp = api_client.patch(
        "/api/auth/me/",
        {"first_name": "Newname", "bio": "hello", "interests": [interest.id]},
        format="json",
    )

    assert resp.status_code == status.HTTP_200_OK
    student.refresh_from_db()
    assert student.first_name == "Newname"
    assert resp.data["user"]["profile"]["bio"] == "hello"
    assert resp.data["user"]["profile"]["interests"][0]["name"] == "Python"


@pytest.mark.django_db
def test_teacher_update_profile(api_client, teacher):
    _auth(api_client, teacher)
    skill = SkillFactory(name="Django")

    resp = api_client.patch(
        "/api/auth/me/",
        {"headline": "Expert", "years_of_experience": 5, "skills": [skill.id]},
        format="json",
    )

    assert resp.status_code == status.HTTP_200_OK
    assert resp.data["user"]["profile"]["headline"] == "Expert"
    assert resp.data["user"]["profile"]["years_of_experience"] == 5
    assert resp.data["user"]["profile"]["skills"][0]["name"] == "Django"


@pytest.mark.django_db
def test_me_returns_profile(api_client, student):
    _auth(api_client, student)
    resp = api_client.get("/api/auth/me/")
    assert resp.status_code == status.HTTP_200_OK
    assert "profile" in resp.data["user"]
    assert resp.data["user"]["profile"]["avatar"].endswith("default_avatar.png")


@pytest.mark.django_db
def test_avatar_upload_and_delete(api_client, student, settings, tmp_path):
    settings.MEDIA_ROOT = tmp_path
    _auth(api_client, student)

    upload = api_client.post(
        "/api/auth/me/avatar/",
        {"avatar": _image_file()},
        format="multipart",
    )
    assert upload.status_code == status.HTTP_200_OK
    assert "avatars/" in upload.data["avatar"]

    delete = api_client.delete("/api/auth/me/avatar/")
    assert delete.status_code == status.HTTP_200_OK
    assert delete.data["avatar"].endswith("default_avatar.png")


@pytest.mark.django_db
def test_replacing_an_avatar_changes_its_url_and_removes_the_old_file(
    api_client, student, tmp_path
):
    _auth(api_client, student)
    urls = {
        api_client.post(
            "/api/auth/me/avatar/", {"avatar": _image_file()}, format="multipart"
        ).data["avatar"]
        for _ in range(2)
    }
    assert len(urls) == 2
    assert len(list((tmp_path / "avatars").iterdir())) == 1


@pytest.mark.django_db
def test_avatar_too_large(api_client, student, monkeypatch):
    monkeypatch.setattr(serializers, "MAX_AVATAR_SIZE", 10)
    _auth(api_client, student)
    resp = api_client.post(
        "/api/auth/me/avatar/", {"avatar": _image_file()}, format="multipart"
    )
    assert resp.status_code == status.HTTP_400_BAD_REQUEST


@pytest.mark.django_db
def test_tag_lists_need_a_login(api_client, student):
    InterestFactory(name="Python")
    SkillFactory(name="Django")
    urls = ("/api/auth/interests/", "/api/auth/skills/")
    assert {api_client.get(url).status_code for url in urls} == {401}

    _auth(api_client, student)
    names = [[tag["name"] for tag in api_client.get(url).data] for url in urls]
    assert names == [["Python"], ["Django"]]
