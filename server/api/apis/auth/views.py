import logging

from django.conf import settings
from django.utils.translation import get_language, gettext as _
from rest_framework import generics, status
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from api.apis.admin.serializers import InterestSerializer, SkillSerializer
from api.apis.auth.serializers import (
    AvatarSerializer,
    ChangePasswordSerializer,
    DeactivateSerializer,
    ForgotPasswordSerializer,
    GoogleLoginSerializer,
    LoginSerializer,
    RegisterSerializer,
    ResetPasswordSerializer,
    StudentProfileUpdateSerializer,
    TeacherProfileUpdateSerializer,
    VerifyCodeSerializer,
)
from api.models import Interest, Role, Skill
from api.selectors import get_profile_for_user
from api.services import (
    change_password,
    deactivate_user,
    get_google_user,
    get_refreshed_tokens,
    get_user_info,
    log_in,
    log_out,
    remove_avatar,
    reset_password_with_token,
    set_avatar,
    update_student_profile,
    update_teacher_profile,
    user_register,
    verify_password_reset_code,
)
from api.services.profile import get_avatar_url
from api.tasks import send_password_reset_email

logger = logging.getLogger(__name__)

REFRESH_COOKIE = "refresh_token"
REFRESH_COOKIE_PATH = "/api/auth/"


def _login_response(auth_response, status):
    """Move the refresh token into a cookie that scripts on the page can't read."""
    refresh = auth_response["tokens"].pop("refresh")
    response = Response(auth_response, status=status)
    response.set_cookie(
        REFRESH_COOKIE,
        refresh,
        max_age=settings.SIMPLE_JWT["REFRESH_TOKEN_LIFETIME"],
        path=REFRESH_COOKIE_PATH,
        httponly=True,
        samesite="Strict",
    )
    return response


class UserRegisterView(APIView):
    permission_classes = [AllowAny]

    def post(self, request, *args, **kwargs):
        logger.info("User registration request from %s", request.data.get("email"))
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        auth_response = user_register(request=request, **serializer.validated_data)
        logger.info("User registered successfully: %s", request.data.get("email"))
        return _login_response(auth_response, status.HTTP_201_CREATED)


class UserLoginView(APIView):
    permission_classes = [AllowAny]

    def post(self, request, *args, **kwargs):
        logger.info("User login request from %s", request.data.get("email"))
        serializer = LoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        auth_response = log_in(serializer.validated_data["user"], request)
        logger.info("User logged in successfully: %s", request.data.get("email"))
        return _login_response(auth_response, status.HTTP_200_OK)


class GoogleLoginView(APIView):
    """Log in, or with a role sign up, with the token Google's button gives the page."""

    permission_classes = [AllowAny]

    def post(self, request, *args, **kwargs):
        serializer = GoogleLoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = get_google_user(**serializer.validated_data)
        auth_response = log_in(user, request)
        logger.info("User %s logged in with Google", user.id)
        return _login_response(auth_response, status.HTTP_200_OK)


class TokenRefreshView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request, *args, **kwargs):
        tokens = get_refreshed_tokens(request.COOKIES.get(REFRESH_COOKIE, ""))
        return Response(
            {"tokens": {"access": tokens["access"]}}, status=status.HTTP_200_OK
        )


class LogoutView(APIView):
    """End the login. Works with an expired access token too."""

    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request, *args, **kwargs):
        log_out(request.COOKIES.get(REFRESH_COOKIE, ""))
        response = Response(status=status.HTTP_204_NO_CONTENT)
        response.delete_cookie(
            REFRESH_COOKIE, path=REFRESH_COOKIE_PATH, samesite="Strict"
        )
        return response


class UserMeView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, *args, **kwargs):
        return Response(
            {"user": get_user_info(request.user, request)},
            status=status.HTTP_200_OK,
        )

    def patch(self, request, *args, **kwargs):
        user = request.user
        if user.role == Role.STUDENT:
            serializer = StudentProfileUpdateSerializer(data=request.data, partial=True)
            serializer.is_valid(raise_exception=True)
            update_student_profile(user, serializer.validated_data)
        elif user.role == Role.TEACHER:
            serializer = TeacherProfileUpdateSerializer(data=request.data, partial=True)
            serializer.is_valid(raise_exception=True)
            update_teacher_profile(user, serializer.validated_data)
        else:
            return Response(
                {"detail": _("This account type has no editable profile.")},
                status=status.HTTP_400_BAD_REQUEST,
            )

        user.refresh_from_db()
        return Response(
            {"user": get_user_info(user, request)}, status=status.HTTP_200_OK
        )


class AvatarView(APIView):
    permission_classes = [IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser]

    def post(self, request, *args, **kwargs):
        profile = get_profile_for_user(request.user)
        if profile is None:
            return Response(
                {"detail": _("This account type has no avatar.")},
                status=status.HTTP_400_BAD_REQUEST,
            )
        serializer = AvatarSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        set_avatar(profile, serializer.validated_data["avatar"])
        return Response(
            {"avatar": get_avatar_url(profile, request)}, status=status.HTTP_200_OK
        )

    def delete(self, request, *args, **kwargs):
        profile = get_profile_for_user(request.user)
        if profile is None:
            return Response(
                {"detail": _("This account type has no avatar.")},
                status=status.HTTP_400_BAD_REQUEST,
            )
        remove_avatar(profile)
        return Response(
            {"avatar": get_avatar_url(profile, request)}, status=status.HTTP_200_OK
        )


class InterestListView(generics.ListAPIView):
    """Interests a student can pick. Admins edit them elsewhere."""

    queryset = Interest.objects.all()
    serializer_class = InterestSerializer


class SkillListView(generics.ListAPIView):
    """Skills a teacher can pick. Admins edit them elsewhere."""

    queryset = Skill.objects.all()
    serializer_class = SkillSerializer


class ChangePasswordView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, *args, **kwargs):
        serializer = ChangePasswordSerializer(
            data=request.data, context={"request": request}
        )
        serializer.is_valid(raise_exception=True)
        change_password(request.user, serializer.validated_data["new_password"])
        return Response(
            {"detail": _("Password changed successfully. Please log in again.")},
            status=status.HTTP_200_OK,
        )


class DeactivateView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, *args, **kwargs):
        serializer = DeactivateSerializer(
            data=request.data, context={"request": request}
        )
        serializer.is_valid(raise_exception=True)
        deactivate_user(request.user, by_self=True)
        return Response(
            {"detail": _("Account deactivated.")}, status=status.HTTP_200_OK
        )


class ForgotPasswordView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "password_forgot"

    def post(self, request, *args, **kwargs):
        serializer = ForgotPasswordSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        # The email is written in the language of this request
        send_password_reset_email.delay(
            serializer.validated_data["email"], get_language()
        )
        return Response(
            {"detail": _("If an account exists, a reset code has been sent.")},
            status=status.HTTP_200_OK,
        )


class VerifyResetCodeView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "password_verify"

    def post(self, request, *args, **kwargs):
        serializer = VerifyCodeSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        reset_token = verify_password_reset_code(
            serializer.validated_data["email"], serializer.validated_data["code"]
        )
        return Response({"reset_token": reset_token}, status=status.HTTP_200_OK)


class ResetPasswordView(APIView):
    permission_classes = [AllowAny]

    def post(self, request, *args, **kwargs):
        serializer = ResetPasswordSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        reset_password_with_token(
            serializer.validated_data["reset_token"],
            serializer.validated_data["new_password"],
        )
        return Response(
            {"detail": _("Password has been reset. Please log in.")},
            status=status.HTTP_200_OK,
        )
