import pytest
from rest_framework import status

from api.models import Interest


def _auth(api_client, user, password="securepass"):
    resp = api_client.post(
        "/api/auth/login/",
        {"email": user.email, "password": password},
        format="json",
    )
    api_client.credentials(HTTP_AUTHORIZATION=f'Bearer {resp.data["tokens"]["access"]}')


@pytest.mark.django_db
def test_admin_can_list_users(api_client, admin, student, teacher):
    _auth(api_client, admin)
    resp = api_client.get("/api/admin/users/")
    assert resp.status_code == status.HTTP_200_OK
    emails = [u["email"] for u in resp.data]
    assert student.email in emails
    assert teacher.email in emails


@pytest.mark.django_db
def test_admin_can_filter_users_by_role(api_client, admin, student, teacher):
    _auth(api_client, admin)
    resp = api_client.get("/api/admin/users/?role=teacher")
    assert resp.status_code == status.HTTP_200_OK
    roles = {u["role"] for u in resp.data}
    assert roles == {"teacher"}


@pytest.mark.django_db
def test_admin_api_does_not_create_users(api_client, admin):
    _auth(api_client, admin)
    resp = api_client.post(
        "/api/admin/users/", {"first_name": "A", "last_name": "B"}, format="json"
    )
    assert resp.status_code == status.HTTP_405_METHOD_NOT_ALLOWED


@pytest.mark.django_db
def test_non_admin_cannot_access_admin_api(api_client, student):
    _auth(api_client, student)
    resp = api_client.get("/api/admin/users/")
    assert resp.status_code == status.HTTP_403_FORBIDDEN


@pytest.mark.django_db
def test_admin_deactivate_and_activate_user(api_client, admin, student):
    _auth(api_client, admin)

    deactivate = api_client.post(f"/api/admin/users/{student.id}/deactivate/")
    assert deactivate.status_code == status.HTTP_200_OK
    student.refresh_from_db()
    assert student.is_active is False

    activate = api_client.post(f"/api/admin/users/{student.id}/activate/")
    assert activate.status_code == status.HTTP_200_OK
    student.refresh_from_db()
    assert student.is_active is True


@pytest.mark.django_db
def test_admin_verify_teacher(api_client, admin, teacher):
    _auth(api_client, admin)
    resp = api_client.post(f"/api/admin/users/{teacher.id}/verify/")
    assert resp.status_code == status.HTTP_200_OK
    teacher.teacher_profile.refresh_from_db()
    assert teacher.teacher_profile.is_verified is True


@pytest.mark.django_db
def test_admin_verify_non_teacher_fails(api_client, admin, student):
    _auth(api_client, admin)
    resp = api_client.post(f"/api/admin/users/{student.id}/verify/")
    assert resp.status_code == status.HTTP_400_BAD_REQUEST


@pytest.mark.django_db
def test_admin_create_interest_generates_slug(api_client, admin):
    _auth(api_client, admin)
    resp = api_client.post(
        "/api/admin/interests/", {"name": "Data Science"}, format="json"
    )
    assert resp.status_code == status.HTTP_201_CREATED
    assert resp.data["slug"] == "data-science"
    assert Interest.objects.filter(name="Data Science").exists()


@pytest.mark.django_db
def test_admin_update_user_role(api_client, admin, student):
    _auth(api_client, admin)
    resp = api_client.patch(
        f"/api/admin/users/{student.id}/",
        {"role": "teacher"},
        format="json",
    )
    assert resp.status_code == status.HTTP_200_OK
    student.refresh_from_db()
    assert student.role == "teacher"
