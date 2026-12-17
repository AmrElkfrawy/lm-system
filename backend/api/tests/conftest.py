from types import SimpleNamespace

import pytest
import stripe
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


class FakeCheckouts:
    """Remembers the checkouts that Stripe would have opened."""

    def __init__(self):
        self.opened = []

    def create(self, params):
        number = len(self.opened) + 1
        checkout = SimpleNamespace(
            id=f"cs_test_{number}",
            url=f"https://checkout.stripe.com/{number}",
            status="open",
            payment_status="unpaid",
            params=params,
        )
        self.opened.append(checkout)
        return checkout

    def retrieve(self, checkout_id):
        for checkout in self.opened:
            if checkout.id == checkout_id:
                return checkout
        raise stripe.InvalidRequestError("No such checkout.session", "id")

    def expire(self, checkout_id):
        self.retrieve(checkout_id).status = "expired"


@pytest.fixture(autouse=True)
def checkouts(monkeypatch):
    # For every test: .env can hold a real key, and tests must not use that account
    fake = FakeCheckouts()
    monkeypatch.setattr("api.services.payment._checkouts", lambda: fake)
    return fake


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
