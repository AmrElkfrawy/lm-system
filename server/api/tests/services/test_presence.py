import pytest

from api.models import UserPresence
from api.services.presence import (
    connect_user,
    disconnect_user,
    is_user_online,
    reset_memory_backend,
)
from api.tests.factories import StudentFactory


@pytest.fixture(autouse=True)
def _reset_presence():
    reset_memory_backend()
    yield
    reset_memory_backend()


@pytest.mark.django_db
def test_connect_marks_user_online():
    user = StudentFactory()
    became_online = connect_user(user.id)
    assert became_online is True
    assert is_user_online(user.id) is True


@pytest.mark.django_db
def test_ref_count_stays_online_with_multiple_connections():
    user = StudentFactory()
    connect_user(user.id)
    second = connect_user(user.id)
    assert second is False
    assert is_user_online(user.id) is True

    still_online = disconnect_user(user.id)
    assert still_online is False
    assert is_user_online(user.id) is True


@pytest.mark.django_db
def test_disconnect_persists_last_seen():
    user = StudentFactory()
    connect_user(user.id)
    went_offline = disconnect_user(user.id)
    assert went_offline is True
    assert is_user_online(user.id) is False
    presence = UserPresence.objects.get(user=user)
    assert presence.last_seen is not None
