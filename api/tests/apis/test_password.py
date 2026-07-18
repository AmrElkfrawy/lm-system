import re
import time

import pytest
from django.core import mail
from rest_framework import status


def _login(api_client, email, password="securepass"):
    return api_client.post(
        "/api/auth/login/",
        {"email": email, "password": password},
        format="json",
    )


@pytest.mark.django_db
def test_change_password_success_and_revokes_old_token(api_client, student):
    login = _login(api_client, student.email)
    access = login.data["tokens"]["access"]
    api_client.credentials(HTTP_AUTHORIZATION=f"Bearer {access}")

    # JWT `iat` has whole-second precision; ensure the password change lands in a
    # later second so the old token is unambiguously issued before the change.
    time.sleep(1.1)

    resp = api_client.post(
        "/api/auth/password/change/",
        {
            "old_password": "securepass",
            "new_password": "BrandNewPass1",
            "confirm_password": "BrandNewPass1",
        },
        format="json",
    )
    assert resp.status_code == status.HTTP_200_OK

    # The previously issued access token must now be rejected.
    me = api_client.get("/api/auth/me/")
    assert me.status_code == status.HTTP_401_UNAUTHORIZED

    # Clear the now-invalid bearer token; otherwise it would fail auth even on
    # the AllowAny login endpoint.
    api_client.credentials()

    # New password works.
    assert _login(api_client, student.email, "BrandNewPass1").status_code == 200


@pytest.mark.django_db
def test_change_password_wrong_old_password(api_client, student):
    _login(api_client, student.email)
    login = _login(api_client, student.email)
    api_client.credentials(
        HTTP_AUTHORIZATION=f'Bearer {login.data["tokens"]["access"]}'
    )
    resp = api_client.post(
        "/api/auth/password/change/",
        {
            "old_password": "wrongpass",
            "new_password": "BrandNewPass1",
            "confirm_password": "BrandNewPass1",
        },
        format="json",
    )
    assert resp.status_code == status.HTTP_400_BAD_REQUEST


@pytest.mark.django_db
def test_otp_reset_full_flow(api_client, student):
    forgot = api_client.post(
        "/api/auth/password/forgot/", {"email": student.email}, format="json"
    )
    assert forgot.status_code == status.HTTP_200_OK
    assert len(mail.outbox) == 1

    code = re.search(r"\b(\d{6})\b", mail.outbox[0].body).group(1)

    verify = api_client.post(
        "/api/auth/password/verify-code/",
        {"email": student.email, "code": code},
        format="json",
    )
    assert verify.status_code == status.HTTP_200_OK
    reset_token = verify.data["reset_token"]

    reset = api_client.post(
        "/api/auth/password/reset/",
        {
            "reset_token": reset_token,
            "new_password": "ResetPass123",
            "confirm_password": "ResetPass123",
        },
        format="json",
    )
    assert reset.status_code == status.HTTP_200_OK
    assert _login(api_client, student.email, "ResetPass123").status_code == 200


@pytest.mark.django_db
def test_otp_wrong_code_rejected(api_client, student):
    api_client.post(
        "/api/auth/password/forgot/", {"email": student.email}, format="json"
    )
    verify = api_client.post(
        "/api/auth/password/verify-code/",
        {"email": student.email, "code": "000000"},
        format="json",
    )
    assert verify.status_code == status.HTTP_400_BAD_REQUEST


@pytest.mark.django_db
def test_reset_token_single_use(api_client, student):
    api_client.post(
        "/api/auth/password/forgot/", {"email": student.email}, format="json"
    )
    code = re.search(r"\b(\d{6})\b", mail.outbox[0].body).group(1)
    verify = api_client.post(
        "/api/auth/password/verify-code/",
        {"email": student.email, "code": code},
        format="json",
    )
    reset_token = verify.data["reset_token"]
    payload = {
        "reset_token": reset_token,
        "new_password": "ResetPass123",
        "confirm_password": "ResetPass123",
    }
    first = api_client.post("/api/auth/password/reset/", payload, format="json")
    assert first.status_code == status.HTTP_200_OK

    second = api_client.post("/api/auth/password/reset/", payload, format="json")
    assert second.status_code == status.HTTP_400_BAD_REQUEST


@pytest.mark.django_db
def test_forgot_unknown_email_still_200(api_client):
    resp = api_client.post(
        "/api/auth/password/forgot/",
        {"email": "nobody@example.com"},
        format="json",
    )
    assert resp.status_code == status.HTTP_200_OK
    assert len(mail.outbox) == 0
