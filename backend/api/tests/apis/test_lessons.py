import pytest
from django.core.files.uploadedfile import SimpleUploadedFile
from rest_framework import status

from api.models import Lesson, LessonContentType
from api.tests.factories import (
    CourseFactory,
    EnrollmentFactory,
    LessonFactory,
    SectionFactory,
    TeacherFactory,
)


def _auth(api_client, user, password="securepass"):
    resp = api_client.post(
        "/api/auth/login/",
        {"email": user.email, "password": password},
        format="json",
    )
    api_client.credentials(HTTP_AUTHORIZATION=f'Bearer {resp.data["tokens"]["access"]}')


@pytest.mark.django_db
def test_free_lesson_accessible_to_anyone(api_client, teacher):
    section = SectionFactory(course=CourseFactory(teacher=teacher))
    lesson = LessonFactory(section=section, is_free=True)

    resp = api_client.get(f"/api/lessons/{lesson.id}/")
    assert resp.status_code == status.HTTP_200_OK
    assert resp.data["is_locked"] is False


@pytest.mark.django_db
def test_paid_lesson_denied_to_unenrolled_student(api_client, teacher, student):
    section = SectionFactory(course=CourseFactory(teacher=teacher))
    lesson = LessonFactory(section=section, is_free=False)
    _auth(api_client, student)

    resp = api_client.get(f"/api/lessons/{lesson.id}/")
    assert resp.status_code == status.HTTP_403_FORBIDDEN


@pytest.mark.django_db
def test_paid_lesson_accessible_to_enrolled_student(api_client, teacher, student):
    course = CourseFactory(teacher=teacher)
    section = SectionFactory(course=course)
    lesson = LessonFactory(section=section, is_free=False)
    EnrollmentFactory(student=student, course=course)
    _auth(api_client, student)

    resp = api_client.get(f"/api/lessons/{lesson.id}/")
    assert resp.status_code == status.HTTP_200_OK
    assert resp.data["is_locked"] is False


@pytest.mark.django_db
def test_paid_lesson_accessible_to_owner(api_client, teacher):
    course = CourseFactory(teacher=teacher)
    section = SectionFactory(course=course)
    lesson = LessonFactory(section=section, is_free=False)
    _auth(api_client, teacher)

    resp = api_client.get(f"/api/lessons/{lesson.id}/")
    assert resp.status_code == status.HTTP_200_OK


@pytest.mark.django_db
def test_owner_can_create_pdf_lesson(api_client, teacher):
    course = CourseFactory(teacher=teacher)
    section = SectionFactory(course=course)
    _auth(api_client, teacher)

    pdf = SimpleUploadedFile(
        "notes.pdf", b"%PDF-1.4 test", content_type="application/pdf"
    )
    resp = api_client.post(
        f"/api/sections/{section.id}/lessons/",
        {
            "title": "PDF Lesson",
            "content_type": "pdf",
            "pdf": pdf,
        },
        format="multipart",
    )
    assert resp.status_code == status.HTTP_201_CREATED
    lesson = Lesson.objects.get(id=resp.data["id"])
    assert lesson.content_type == LessonContentType.PDF
    assert lesson.section_id == section.id


@pytest.mark.django_db
def test_video_lesson_requires_file(api_client, teacher):
    course = CourseFactory(teacher=teacher)
    section = SectionFactory(course=course)
    _auth(api_client, teacher)

    resp = api_client.post(
        f"/api/sections/{section.id}/lessons/",
        {"title": "No file", "content_type": "video"},
        format="multipart",
    )
    assert resp.status_code == status.HTTP_400_BAD_REQUEST
    assert "video" in resp.data


@pytest.mark.django_db
def test_non_owner_cannot_create_lesson(api_client, teacher):
    other = TeacherFactory(email="other3@example.com", password="securepass")
    section = SectionFactory(course=CourseFactory(teacher=other))
    _auth(api_client, teacher)

    resp = api_client.post(
        f"/api/sections/{section.id}/lessons/",
        {"title": "L", "content_type": "pdf"},
        format="multipart",
    )
    assert resp.status_code == status.HTTP_403_FORBIDDEN


@pytest.mark.django_db
def test_flat_lesson_create_not_available(api_client, teacher):
    section = SectionFactory(course=CourseFactory(teacher=teacher))
    _auth(api_client, teacher)
    resp = api_client.post(
        "/api/lessons/",
        {"title": "L", "content_type": "pdf"},
        format="multipart",
    )
    assert resp.status_code == status.HTTP_404_NOT_FOUND


@pytest.mark.django_db
def test_list_lessons_nested(api_client, teacher, student):
    course = CourseFactory(teacher=teacher)
    section = SectionFactory(course=course)
    LessonFactory(section=section, is_free=True, title="L1")
    LessonFactory(section=section, is_free=False, title="L2")

    resp = api_client.get(f"/api/sections/{section.id}/lessons/")
    assert resp.status_code == status.HTTP_200_OK
    assert len(resp.data) == 2
    locked = {lsn["title"]: lsn["is_locked"] for lsn in resp.data}
    assert locked["L1"] is False
    assert locked["L2"] is True


@pytest.mark.django_db
def test_lesson_progress_and_course_percent(api_client, teacher, student):
    course = CourseFactory(teacher=teacher)
    section = SectionFactory(course=course)
    lesson1 = LessonFactory(section=section, is_free=True)
    lesson2 = LessonFactory(section=section, is_free=True)
    EnrollmentFactory(student=student, course=course)
    _auth(api_client, student)

    complete = api_client.post(f"/api/lessons/{lesson1.id}/complete/")
    assert complete.status_code == status.HTTP_200_OK
    assert complete.data["is_completed"] is True

    progress = api_client.get(f"/api/courses/{course.id}/progress/")
    assert progress.status_code == status.HTTP_200_OK
    assert progress.data["total_lessons"] == 2
    assert progress.data["completed_lessons"] == 1
    assert progress.data["percent_complete"] == 50.0
    assert lesson1.id in progress.data["completed_lesson_ids"]

    api_client.post(f"/api/lessons/{lesson2.id}/complete/")
    incomplete = api_client.post(f"/api/lessons/{lesson1.id}/incomplete/")
    assert incomplete.data["is_completed"] is False

    progress2 = api_client.get(f"/api/courses/{course.id}/progress/")
    assert progress2.data["completed_lessons"] == 1
    assert progress2.data["percent_complete"] == 50.0


@pytest.mark.django_db
def test_progress_denied_when_not_enrolled(api_client, teacher, student):
    course = CourseFactory(teacher=teacher)
    _auth(api_client, student)
    resp = api_client.get(f"/api/courses/{course.id}/progress/")
    assert resp.status_code == status.HTTP_403_FORBIDDEN


@pytest.mark.django_db
def test_lesson_without_order_goes_last(api_client, teacher):
    section = SectionFactory(course=CourseFactory(teacher=teacher))
    LessonFactory(section=section, order=4)
    LessonFactory(section=SectionFactory(course=section.course), order=50)
    _auth(api_client, teacher)

    pdf = SimpleUploadedFile("notes.pdf", b"%PDF-1.4 test")
    resp = api_client.post(
        f"/api/sections/{section.id}/lessons/",
        {"title": "Notes", "content_type": "pdf", "pdf": pdf},
        format="multipart",
    )
    assert resp.status_code == status.HTTP_201_CREATED
    assert resp.data["order"] == 5


@pytest.mark.django_db
def test_lessons_with_the_same_order_show_the_last_modified_first(api_client, teacher):
    section = SectionFactory(course=CourseFactory(teacher=teacher))
    first, second = LessonFactory.create_batch(
        2, section=section, order=1, is_free=True
    )
    last = LessonFactory(section=section, order=2)

    def listed():
        data = api_client.get(f"/api/sections/{section.id}/lessons/").data
        return [lesson["id"] for lesson in data]

    assert listed() == [second.id, first.id, last.id]
    first.save()
    assert listed() == [first.id, second.id, last.id]
