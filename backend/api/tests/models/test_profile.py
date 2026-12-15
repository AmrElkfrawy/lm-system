import pytest

from api.models import StudentProfile, TeacherProfile
from api.tests.factories import AdminFactory, StudentFactory, TeacherFactory


@pytest.mark.django_db
def test_student_profile_created_on_user_create():
    user = StudentFactory()
    assert StudentProfile.objects.filter(user=user).exists()
    assert not TeacherProfile.objects.filter(user=user).exists()


@pytest.mark.django_db
def test_teacher_profile_created_on_user_create():
    user = TeacherFactory()
    assert TeacherProfile.objects.filter(user=user).exists()
    assert not StudentProfile.objects.filter(user=user).exists()


@pytest.mark.django_db
def test_admin_gets_no_profile():
    user = AdminFactory()
    assert not StudentProfile.objects.filter(user=user).exists()
    assert not TeacherProfile.objects.filter(user=user).exists()
