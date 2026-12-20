import pytest

from api.selectors.messaging import get_conversation_partner_ids
from api.tests.factories import ConversationFactory, StudentFactory, TeacherFactory


@pytest.mark.django_db
def test_partner_ids_come_from_one_query(django_assert_num_queries):
    teacher = TeacherFactory()
    students = [StudentFactory() for _ in range(3)]
    for student in students:
        # The teacher is user_a in some conversations and user_b in others
        ConversationFactory(user_a=student, user_b=teacher)
    ConversationFactory()  # someone else's

    with django_assert_num_queries(1):
        partner_ids = get_conversation_partner_ids(teacher)

    assert partner_ids == {student.id for student in students}
