import time
from types import SimpleNamespace

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import rsa
from django.contrib.auth import get_user_model

from api.models import Role
from api.services import user as user_service
from api.tests.factories import UserFactory

User = get_user_model()

CLIENT_ID = "test-client.apps.googleusercontent.com"
GOOGLE_KEY = rsa.generate_private_key(public_exponent=65537, key_size=2048)


@pytest.fixture(autouse=True)
def google(settings, monkeypatch):
    """Stands in for downloading Google's public keys."""
    settings.GOOGLE_CLIENT_ID = CLIENT_ID
    monkeypatch.setattr(
        user_service._google_keys,
        "get_signing_key_from_jwt",
        lambda token: SimpleNamespace(key=GOOGLE_KEY.public_key()),
    )


def google_token(key=GOOGLE_KEY, **claims):
    now = int(time.time())
    payload = {
        "iss": "https://accounts.google.com",
        "aud": CLIENT_ID,
        "sub": "1234567890",
        "email": "sam@gmail.com",
        "email_verified": True,
        "given_name": "Sam",
        "family_name": "Google",
        "iat": now,
        "exp": now + 3600,
        **claims,
    }
    return jwt.encode(payload, key, algorithm="RS256")


def sign_in(api_client, token=None, **data):
    return api_client.post(
        "/api/auth/google/",
        {"credential": token or google_token(), **data},
        format="json",
    )


@pytest.mark.django_db
@pytest.mark.parametrize("role", [Role.STUDENT, Role.TEACHER])
def test_sign_up_with_google_uses_the_chosen_role(api_client, role):
    response = sign_in(api_client, role=role)

    assert response.status_code == 200
    assert response.data["user"]["role"] == role
    assert "refresh" not in response.data["tokens"]
    assert response.cookies["refresh_token"]["httponly"]
    user = User.objects.get(email="sam@gmail.com")
    assert (user.role, user.first_name, user.last_name) == (role, "Sam", "Google")
    assert not user.has_usable_password()


@pytest.mark.django_db
def test_google_logs_in_the_account_with_that_email(api_client):
    user = UserFactory(email="sam@gmail.com", role=Role.STUDENT)

    response = sign_in(api_client, role=Role.TEACHER)

    assert response.status_code == 200
    assert response.data["user"]["id"] == user.id
    # The role is only for new accounts
    assert response.data["user"]["role"] == Role.STUDENT


@pytest.mark.django_db
def test_google_login_without_an_account_asks_to_sign_up(api_client):
    response = sign_in(api_client)

    assert response.status_code == 400
    assert "Create one first" in response.data["error"]
    assert not User.objects.exists()


@pytest.mark.django_db
@pytest.mark.parametrize(
    "claims, accepted",
    [
        ({"email": "sam@school.edu", "hd": "school.edu"}, True),
        ({"email": "sam@yahoo.com"}, False),
        (
            {"email": "sam@school.edu", "hd": "school.edu", "email_verified": False},
            False,
        ),
    ],
    ids=["workspace", "other-address", "unverified"],
)
def test_google_only_counts_for_gmail_and_workspace(api_client, claims, accepted):
    response = sign_in(api_client, google_token(**claims), role=Role.STUDENT)

    assert (response.status_code == 200) is accepted
    assert User.objects.exists() is accepted


@pytest.mark.django_db
@pytest.mark.parametrize(
    "make_token",
    [
        lambda: google_token(aud="another-app"),
        lambda: google_token(iss="https://accounts.example.com"),
        lambda: google_token(exp=int(time.time()) - 60),
        lambda: google_token(
            key=rsa.generate_private_key(public_exponent=65537, key_size=2048)
        ),
        lambda: "not-a-token",
    ],
    ids=["other-app", "other-issuer", "expired", "other-key", "garbage"],
)
def test_google_refuses_tokens_not_made_for_this_site(api_client, make_token):
    response = sign_in(api_client, make_token(), role=Role.STUDENT)

    assert response.status_code == 400
    assert not User.objects.exists()


@pytest.mark.django_db
def test_google_follows_the_rules_for_turned_off_accounts(api_client):
    user = UserFactory(email="sam@gmail.com", is_active=False)
    assert sign_in(api_client).status_code == 400

    user.self_deactivated = True
    user.save()
    assert sign_in(api_client).status_code == 200
    user.refresh_from_db()
    assert user.is_active


@pytest.mark.django_db
def test_admins_cannot_use_google(api_client):
    UserFactory(email="sam@gmail.com", role=Role.ADMIN)

    response = sign_in(api_client)

    assert response.status_code == 400
    assert "Django admin" in response.data["error"]
