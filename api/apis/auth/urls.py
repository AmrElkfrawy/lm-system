from django.urls import path

from api.apis.auth.views import (
    AvatarView,
    ChangePasswordView,
    DeactivateView,
    ForgotPasswordView,
    ResetPasswordView,
    TokenRefreshView,
    UserLoginView,
    UserMeView,
    UserRegisterView,
    VerifyResetCodeView,
)

urlpatterns = [
    path("register/", UserRegisterView.as_view(), name="user_register"),
    path("login/", UserLoginView.as_view(), name="user_login"),
    path("token/refresh/", TokenRefreshView.as_view(), name="token_refresh"),
    path("me/", UserMeView.as_view(), name="user_me"),
    path("me/avatar/", AvatarView.as_view(), name="user_avatar"),
    path("password/change/", ChangePasswordView.as_view(), name="password_change"),
    path("password/forgot/", ForgotPasswordView.as_view(), name="password_forgot"),
    path(
        "password/verify-code/",
        VerifyResetCodeView.as_view(),
        name="password_verify_code",
    ),
    path("password/reset/", ResetPasswordView.as_view(), name="password_reset"),
    path("deactivate/", DeactivateView.as_view(), name="user_deactivate"),
]
