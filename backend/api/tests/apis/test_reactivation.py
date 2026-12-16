import pytest

from django.contrib import admin as django_admin

from api.admin import UserAdmin
from api.models import User


def _login(api_client, user, password="securepass"):
    return api_client.post(
        "/api/auth/login/", {"email": user.email, "password": password}, format="json"
    )


def _deactivate_self(api_client, user):
    api_client.force_authenticate(user)
    response = api_client.post(
        "/api/auth/deactivate/", {"password": "securepass"}, format="json"
    )
    assert response.status_code == 200
    api_client.force_authenticate(None)


@pytest.mark.django_db
def test_login_turns_your_own_account_back_on(api_client, student):
    _deactivate_self(api_client, student)
    student.refresh_from_db()
    assert student.is_active is False

    assert _login(api_client, student, "wrong-password").status_code == 400
    student.refresh_from_db()
    assert student.is_active is False

    response = _login(api_client, student)
    assert response.status_code == 200
    student.refresh_from_db()
    assert student.is_active is True
    assert student.self_deactivated is False

    token = response.data["tokens"]["access"]
    api_client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")
    assert api_client.get("/api/auth/me/").status_code == 200


@pytest.mark.django_db
@pytest.mark.parametrize("self_first", [False, True])
@pytest.mark.parametrize("how", ["action", "patch"])
def test_login_cannot_undo_an_admin(api_client, admin, student, how, self_first):
    if self_first:
        _deactivate_self(api_client, student)

    api_client.force_authenticate(admin)
    url = f"/api/admin/users/{student.id}/"
    if how == "action":
        response = api_client.post(f"{url}deactivate/")
    else:
        response = api_client.patch(url, {"is_active": False}, format="json")
    assert response.status_code == 200
    api_client.force_authenticate(None)

    assert _login(api_client, student).status_code == 400
    student.refresh_from_db()
    assert student.is_active is False


@pytest.mark.django_db
def test_django_admin_change_cannot_be_undone(rf, api_client, admin, student):
    _deactivate_self(api_client, student)
    request = rf.post("/")
    request.user = admin
    user_admin = UserAdmin(User, django_admin.site)

    for is_active in (True, False):
        user = User.objects.get(pk=student.pk)
        form_class = user_admin.get_form(request, user, change=True)
        data = {
            "email": user.email,
            "first_name": user.first_name,
            "last_name": user.last_name,
            "role": user.role,
            "self_deactivated": user.self_deactivated,
            "is_active": is_active,
        }
        form = form_class(data, instance=user)
        assert form.is_valid(), form.errors
        user_admin.save_model(request, form.save(commit=False), form, change=True)

    assert _login(api_client, student).status_code == 400
