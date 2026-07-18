import logging

from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from api.apis.auth.serializers import (
    LoginSerializer,
    RegisterSerializer,
    TokenRefreshSerializer,
)
from api.services import (
    build_auth_response,
    get_refreshed_tokens,
    get_user_info,
    user_register,
)

logger = logging.getLogger(__name__)


class UserRegisterView(APIView):
    permission_classes = [AllowAny]

    def post(self, request, *args, **kwargs):
        logger.info("User registration request from %s", request.data.get("email"))
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        auth_response = user_register(**serializer.validated_data)
        logger.info("User registered successfully: %s", request.data.get("email"))
        return Response(auth_response, status=status.HTTP_201_CREATED)


class UserLoginView(APIView):
    permission_classes = [AllowAny]

    def post(self, request, *args, **kwargs):
        logger.info("User login request from %s", request.data.get("email"))
        serializer = LoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        auth_response = build_auth_response(serializer.validated_data["user"])
        logger.info("User logged in successfully: %s", request.data.get("email"))
        return Response(auth_response, status=status.HTTP_200_OK)


class TokenRefreshView(APIView):
    permission_classes = [AllowAny]

    def post(self, request, *args, **kwargs):
        serializer = TokenRefreshSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        tokens = get_refreshed_tokens(serializer.validated_data["refresh"])
        return Response({"tokens": tokens}, status=status.HTTP_200_OK)


class UserMeView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, *args, **kwargs):
        return Response(
            {"user": get_user_info(request.user)}, status=status.HTTP_200_OK
        )
