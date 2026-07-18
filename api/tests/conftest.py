import pytest
from django.contrib.auth import get_user_model
from rest_framework.test import APIClient

from api.models import Role

User = get_user_model()


@pytest.fixture
def api_client():
    return APIClient()


@pytest.fixture
def student(db):
    return User.objects.create_user(
        email="student@example.com",
        first_name="Sam",
        last_name="Student",
        password="securepass",
        role=Role.STUDENT,
    )


@pytest.fixture
def teacher(db):
    return User.objects.create_user(
        email="teacher@example.com",
        first_name="Tara",
        last_name="Teacher",
        password="securepass",
        role=Role.TEACHER,
    )


@pytest.fixture
def admin(db):
    return User.objects.create_superuser(
        email="admin@example.com",
        first_name="Alex",
        last_name="Admin",
        password="securepass",
    )


def _login(api_client, email, password="securepass"):
    response = api_client.post(
        "/api/auth/login/",
        {"email": email, "password": password},
        format="json",
    )
    api_client.credentials(
        HTTP_AUTHORIZATION=f'Bearer {response.data["tokens"]["access"]}'
    )
    return response
