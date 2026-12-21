"""The API answers in the language the website sends in Accept-Language."""

import re

import pytest
from django.core import mail
from rest_framework import status

ARABIC = re.compile("[\u0600-\u06ff]")


def _bad_login(api_client, **headers):
    return api_client.post(
        "/api/auth/login/",
        {"email": "student@example.com", "password": "wrong"},
        format="json",
        **headers,
    )


@pytest.mark.django_db
def test_messages_stay_english_by_default(api_client, student):
    response = _bad_login(api_client)

    assert response.data["error"] == ["Invalid email or password."]


@pytest.mark.django_db
def test_our_messages_in_arabic(api_client, student):
    response = _bad_login(api_client, HTTP_ACCEPT_LANGUAGE="ar")

    assert response.data["error"] == ["البريد الإلكتروني أو كلمة المرور غير صحيحة."]


@pytest.mark.django_db
def test_django_messages_in_arabic(api_client):
    # Django's own password checks come with their Arabic texts
    response = api_client.post(
        "/api/auth/register/",
        {
            "email": "new@example.com",
            "password": "short",
            "confirm_password": "short",
            "first_name": "Nour",
            "last_name": "Adel",
        },
        format="json",
        HTTP_ACCEPT_LANGUAGE="ar",
    )

    assert response.status_code == status.HTTP_400_BAD_REQUEST
    assert ARABIC.search(str(response.data["password"]))


@pytest.mark.django_db
def test_class_messages_follow_each_request(api_client, student):
    # Error classes keep their message from import time, so it must be looked up late
    api_client.force_authenticate(student)
    request = {"receiver_id": student.id}

    arabic = api_client.post(
        "/api/chat-requests/", request, format="json", HTTP_ACCEPT_LANGUAGE="ar"
    )
    english = api_client.post("/api/chat-requests/", request, format="json")

    # The JSON the website gets: .data would look the lazy text up again, after the request
    assert arabic.json()["detail"] == "لا يمكنك إرسال طلب مراسلة إلى نفسك."
    assert english.json()["detail"] == "You cannot send a chat request to yourself."


@pytest.mark.django_db
def test_reset_email_in_the_request_language(api_client, student):
    api_client.post(
        "/api/auth/password/forgot/",
        {"email": student.email},
        format="json",
        HTTP_ACCEPT_LANGUAGE="ar",
    )

    assert mail.outbox[0].subject == "رمز إعادة تعيين كلمة المرور"
    assert re.search(r"\b\d{6}\b", mail.outbox[0].body)
    assert ARABIC.search(mail.outbox[0].body)
