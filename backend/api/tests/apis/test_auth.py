import pytest
from django.contrib.auth import get_user_model
from rest_framework import status

from api.models import Role
from api.tests.factories import UserFactory

User = get_user_model()


@pytest.mark.django_db
def test_register_student_success(api_client):
    payload = {
        "email": "student@example.com",
        "password": "securepass",
        "confirm_password": "securepass",
        "first_name": "John",
        "last_name": "Doe",
    }

    response = api_client.post("/api/auth/register/", payload, format="json")

    assert response.status_code == status.HTTP_201_CREATED
    assert "tokens" in response.data
    assert "user" in response.data
    assert "access" in response.data["tokens"]
    assert "refresh" in response.data["tokens"]
    assert response.data["user"]["role"] == Role.STUDENT
    assert response.data["user"]["email"] == "student@example.com"

    user = User.objects.get(email="student@example.com")
    assert user.role == Role.STUDENT


@pytest.mark.django_db
def test_register_teacher_success(api_client):
    payload = {
        "email": "teacher@example.com",
        "password": "securepass",
        "confirm_password": "securepass",
        "first_name": "Tara",
        "last_name": "Teacher",
        "role": "teacher",
    }

    response = api_client.post("/api/auth/register/", payload, format="json")

    assert response.status_code == status.HTTP_201_CREATED
    assert response.data["user"]["role"] == Role.TEACHER


@pytest.mark.django_db
def test_register_cannot_self_assign_admin(api_client):
    payload = {
        "email": "sneaky@example.com",
        "password": "securepass",
        "confirm_password": "securepass",
        "first_name": "Sneaky",
        "last_name": "User",
        "role": "admin",
    }

    response = api_client.post("/api/auth/register/", payload, format="json")

    assert response.status_code == status.HTTP_400_BAD_REQUEST
    assert not User.objects.filter(email="sneaky@example.com").exists()


@pytest.mark.django_db
def test_register_password_mismatch(api_client):
    payload = {
        "email": "student@example.com",
        "password": "securepass",
        "confirm_password": "different",
        "first_name": "John",
        "last_name": "Doe",
    }

    response = api_client.post("/api/auth/register/", payload, format="json")

    assert response.status_code == status.HTTP_400_BAD_REQUEST
    assert not User.objects.filter(email="student@example.com").exists()


@pytest.mark.django_db
def test_register_short_password(api_client):
    payload = {
        "email": "student@example.com",
        "password": "short",
        "confirm_password": "short",
        "first_name": "John",
        "last_name": "Doe",
    }

    response = api_client.post("/api/auth/register/", payload, format="json")

    assert response.status_code == status.HTTP_400_BAD_REQUEST


@pytest.mark.django_db
def test_register_duplicate_email(api_client):
    UserFactory(email="existing@example.com")
    payload = {
        "email": "existing@example.com",
        "password": "securepass",
        "confirm_password": "securepass",
        "first_name": "John",
        "last_name": "Doe",
    }

    response = api_client.post("/api/auth/register/", payload, format="json")

    assert response.status_code == status.HTTP_400_BAD_REQUEST


@pytest.mark.django_db
def test_login_success(api_client, student):
    response = api_client.post(
        "/api/auth/login/",
        {"email": student.email, "password": "securepass"},
        format="json",
    )

    assert response.status_code == status.HTTP_200_OK
    assert "tokens" in response.data
    assert "user" in response.data
    assert "access" in response.data["tokens"]
    assert "refresh" in response.data["tokens"]
    assert response.data["user"]["email"] == student.email
    assert response.data["user"]["role"] == Role.STUDENT


@pytest.mark.django_db
def test_login_invalid_credentials(api_client):
    response = api_client.post(
        "/api/auth/login/",
        {"email": "missing@example.com", "password": "wrongpass"},
        format="json",
    )

    assert response.status_code == status.HTTP_400_BAD_REQUEST


@pytest.mark.django_db
def test_token_refresh_success(api_client, student):
    login_response = api_client.post(
        "/api/auth/login/",
        {"email": student.email, "password": "securepass"},
        format="json",
    )
    refresh_token = login_response.data["tokens"]["refresh"]

    response = api_client.post(
        "/api/auth/token/refresh/",
        {"refresh": refresh_token},
        format="json",
    )

    assert response.status_code == status.HTTP_200_OK
    assert "tokens" in response.data
    assert "access" in response.data["tokens"]
    assert response.data["tokens"]["refresh"] == refresh_token


@pytest.mark.django_db
def test_token_refresh_invalid_token(api_client):
    response = api_client.post(
        "/api/auth/token/refresh/",
        {"refresh": "invalid-token"},
        format="json",
    )

    assert response.status_code == status.HTTP_400_BAD_REQUEST


@pytest.mark.django_db
def test_user_me_authenticated(api_client, teacher):
    login_response = api_client.post(
        "/api/auth/login/",
        {"email": teacher.email, "password": "securepass"},
        format="json",
    )
    access_token = login_response.data["tokens"]["access"]
    api_client.credentials(HTTP_AUTHORIZATION=f"Bearer {access_token}")

    response = api_client.get("/api/auth/me/")

    assert response.status_code == status.HTTP_200_OK
    assert response.data["user"]["email"] == teacher.email
    assert response.data["user"]["role"] == Role.TEACHER


@pytest.mark.django_db
def test_user_me_unauthenticated(api_client):
    response = api_client.get("/api/auth/me/")

    assert response.status_code == status.HTTP_401_UNAUTHORIZED


@pytest.mark.django_db
def test_email_ignores_capitals(api_client):
    UserFactory(email="Sam@example.com", password="securepass")

    login = api_client.post(
        "/api/auth/login/",
        {"email": "sam@example.com", "password": "securepass"},
        format="json",
    )
    assert login.status_code == status.HTTP_200_OK

    register = api_client.post(
        "/api/auth/register/",
        {
            "email": "SAM@example.com",
            "password": "securepass",
            "confirm_password": "securepass",
            "first_name": "Sam",
            "last_name": "Two",
        },
        format="json",
    )
    assert register.status_code == status.HTTP_400_BAD_REQUEST
    assert "email" in register.data


@pytest.mark.django_db
@pytest.mark.parametrize("email", ["sam@example.com", "Sam@example.com"])
def test_accounts_that_differ_only_by_case_still_log_in(api_client, email):
    UserFactory(email="sam@example.com", password="securepass")
    UserFactory(email="Sam@example.com", password="securepass")

    response = api_client.post(
        "/api/auth/login/",
        {"email": email, "password": "securepass"},
        format="json",
    )
    assert response.data["user"]["email"] == email
