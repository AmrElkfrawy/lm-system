import pytest
from django.contrib.auth import get_user_model
from rest_framework.exceptions import ValidationError

from api.models import Role
from api.services import (
    build_auth_response,
    get_refreshed_tokens,
    get_tokens_for_user,
    get_user_info,
    user_register,
)

User = get_user_model()


@pytest.mark.django_db
def test_get_tokens_for_user_returns_access_and_refresh():
    user = User.objects.create_user(
        email="student@example.com",
        first_name="John",
        last_name="Doe",
        password="securepass",
        role=Role.STUDENT,
    )

    tokens = get_tokens_for_user(user)

    assert "access" in tokens
    assert "refresh" in tokens
    assert "email" not in tokens


@pytest.mark.django_db
def test_get_user_info_returns_user_fields(teacher):
    info = get_user_info(teacher)

    assert info["email"] == teacher.email
    assert info["role"] == Role.TEACHER
    assert info["first_name"] == teacher.first_name
    assert info["last_name"] == teacher.last_name


@pytest.mark.django_db
def test_build_auth_response_returns_tokens_and_user():
    user = User.objects.create_user(
        email="student@example.com",
        first_name="John",
        last_name="Doe",
        password="securepass",
        role=Role.STUDENT,
    )

    response = build_auth_response(user)

    assert "tokens" in response
    assert "user" in response
    assert "access" in response["tokens"]
    assert "refresh" in response["tokens"]
    assert response["user"]["email"] == "student@example.com"
    assert response["user"]["role"] == Role.STUDENT


@pytest.mark.django_db
def test_user_register_creates_user_and_returns_auth_response():
    response = user_register(
        email="new@example.com",
        password="securepass",
        first_name="New",
        last_name="User",
    )

    assert "tokens" in response
    assert response["user"]["email"] == "new@example.com"
    assert response["user"]["role"] == Role.STUDENT

    user = User.objects.get(email="new@example.com")
    assert user.check_password("securepass")


@pytest.mark.django_db
def test_user_register_with_teacher_role():
    response = user_register(
        email="prof@example.com",
        password="securepass",
        first_name="Prof",
        last_name="X",
        role=Role.TEACHER,
    )

    assert response["user"]["role"] == Role.TEACHER


@pytest.mark.django_db
def test_get_refreshed_tokens_returns_new_access_token():
    user = User.objects.create_user(
        email="student@example.com",
        first_name="John",
        last_name="Doe",
        password="securepass",
    )
    tokens = get_tokens_for_user(user)

    refreshed = get_refreshed_tokens(tokens["refresh"])

    assert refreshed["access"]
    assert refreshed["refresh"] == tokens["refresh"]


@pytest.mark.django_db
def test_get_refreshed_tokens_invalid_token_raises_validation_error():
    with pytest.raises(ValidationError) as exc_info:
        get_refreshed_tokens("invalid-token")

    assert "refresh" in exc_info.value.detail
