import pytest
from rest_framework import status

from api.models import Category


def _auth(api_client, user, password="securepass"):
    resp = api_client.post(
        "/api/auth/login/",
        {"email": user.email, "password": password},
        format="json",
    )
    api_client.credentials(
        HTTP_AUTHORIZATION=f'Bearer {resp.data["tokens"]["access"]}'
    )


@pytest.mark.django_db
def test_admin_create_category_generates_slug(api_client, admin):
    _auth(api_client, admin)
    resp = api_client.post(
        "/api/admin/categories/", {"name": "Web Development"}, format="json"
    )
    assert resp.status_code == status.HTTP_201_CREATED
    assert resp.data["slug"] == "web-development"
    assert Category.objects.filter(name="Web Development").exists()


@pytest.mark.django_db
def test_non_admin_cannot_manage_categories(api_client, teacher):
    _auth(api_client, teacher)
    resp = api_client.post(
        "/api/admin/categories/", {"name": "Nope"}, format="json"
    )
    assert resp.status_code == status.HTTP_403_FORBIDDEN


@pytest.mark.django_db
def test_admin_can_delete_category(api_client, admin):
    from api.tests.factories import CategoryFactory

    category = CategoryFactory(name="Temp")
    _auth(api_client, admin)
    resp = api_client.delete(f"/api/admin/categories/{category.id}/")
    assert resp.status_code == status.HTTP_204_NO_CONTENT
    assert not Category.objects.filter(id=category.id).exists()
