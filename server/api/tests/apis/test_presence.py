import pytest
from django.utils import timezone
from rest_framework import status

from api.models import UserPresence
from api.services.messaging import set_user_online
from api.tests.apis.test_chat_requests import _accept_conversation, _auth


@pytest.mark.django_db
def test_online_users_limited_to_partners(api_client, student, teacher):
    _accept_conversation(student, teacher)
    set_user_online(teacher, True)
    _auth(api_client, student)
    resp = api_client.get("/api/presence/online/")
    assert resp.status_code == status.HTTP_200_OK
    assert len(resp.data["results"]) == 1
    assert resp.data["results"][0]["user"]["id"] == teacher.id
    assert resp.data["results"][0]["is_online"] is True


@pytest.mark.django_db
def test_last_seen_hidden_without_conversation(api_client, student, teacher):
    _auth(api_client, student)
    resp = api_client.get(f"/api/presence/users/{teacher.id}/last-seen/")
    assert resp.status_code == status.HTTP_404_NOT_FOUND


@pytest.mark.django_db
def test_last_seen_visible_with_conversation(api_client, student, teacher):
    _accept_conversation(student, teacher)
    UserPresence.objects.update_or_create(
        user=teacher, defaults={"last_seen": timezone.now()}
    )
    _auth(api_client, student)
    resp = api_client.get(f"/api/presence/users/{teacher.id}/last-seen/")
    assert resp.status_code == status.HTTP_200_OK
    assert resp.data["user"]["id"] == teacher.id
    assert resp.data["is_online"] is False
