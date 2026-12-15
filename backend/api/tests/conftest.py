import pytest
from django.core.cache import cache
from rest_framework.test import APIClient

from api.tests.factories import AdminFactory, StudentFactory, TeacherFactory


@pytest.fixture(autouse=True)
def clear_throttle_cache():
    cache.clear()
    yield
    cache.clear()


@pytest.fixture(autouse=True)
def reset_presence_backend():
    from api.services.presence import reset_memory_backend

    reset_memory_backend()
    yield
    reset_memory_backend()


@pytest.fixture(autouse=True)
def temp_media_root(settings, tmp_path):
    # CI bind-mounts the project, so the container user cannot write to media/.
    settings.MEDIA_ROOT = tmp_path


@pytest.fixture
def api_client():
    return APIClient()


@pytest.fixture
def student(db):
    return StudentFactory(
        email="student@example.com",
        first_name="Sam",
        last_name="Student",
        password="securepass",
    )


@pytest.fixture
def teacher(db):
    return TeacherFactory(
        email="teacher@example.com",
        first_name="Tara",
        last_name="Teacher",
        password="securepass",
    )


@pytest.fixture
def admin(db):
    return AdminFactory(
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
