from api.services.enrollment import AlreadyEnrolledError, enroll_student
from api.services.payment import (
    AlreadyPaidError,
    handle_stripe_event,
    start_checkout,
)
from api.services.profile import (
    remove_avatar,
    serialize_profile,
    set_avatar,
    update_student_profile,
    update_teacher_profile,
    verify_teacher,
)
from api.services.progress import mark_lesson_complete, mark_lesson_incomplete
from api.services.messaging import (
    accept_chat_request,
    reject_chat_request,
    send_chat_request,
    send_message,
)
from api.services.user import (
    build_auth_response,
    change_password,
    deactivate_user,
    get_google_user,
    get_refreshed_tokens,
    get_tokens_for_user,
    get_user_info,
    log_in,
    reactivate_user,
    reset_password_with_token,
    send_password_reset_code,
    user_register,
    verify_password_reset_code,
)

__all__ = [
    "AlreadyEnrolledError",
    "AlreadyPaidError",
    "accept_chat_request",
    "build_auth_response",
    "change_password",
    "deactivate_user",
    "enroll_student",
    "get_google_user",
    "get_refreshed_tokens",
    "get_tokens_for_user",
    "get_user_info",
    "handle_stripe_event",
    "log_in",
    "mark_lesson_complete",
    "mark_lesson_incomplete",
    "reactivate_user",
    "reject_chat_request",
    "remove_avatar",
    "reset_password_with_token",
    "send_chat_request",
    "send_message",
    "send_password_reset_code",
    "serialize_profile",
    "set_avatar",
    "start_checkout",
    "update_student_profile",
    "update_teacher_profile",
    "user_register",
    "verify_password_reset_code",
    "verify_teacher",
]
