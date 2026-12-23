from rest_framework import status
from rest_framework.views import APIView
from rest_framework.response import Response

from rest_framework.permissions import (
    AllowAny,
    IsAuthenticated,
)

from rest_framework.throttling import ScopedRateThrottle

from rest_framework_simplejwt.views import (
    TokenObtainPairView,
    TokenRefreshView,
)

from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.exceptions import TokenError

from .serializers import (
    LoginSerializer,
    LogoutSerializer,
    UserSerializer,
)


# ==========================================
# LOGIN API
# ==========================================

class LoginView(TokenObtainPairView):

    serializer_class = LoginSerializer

    permission_classes = [AllowAny]

    throttle_classes = [ScopedRateThrottle]

    throttle_scope = "login"


# ==========================================
# REFRESH TOKEN API
# ==========================================

class RefreshTokenView(TokenRefreshView):

    permission_classes = [AllowAny]


# ==========================================
# LOGOUT API
# ==========================================

class LogoutView(APIView):

    permission_classes = [IsAuthenticated]

    def post(self, request):

        serializer = LogoutSerializer(
            data=request.data
        )

        serializer.is_valid(raise_exception=True)

        try:

            refresh_token = serializer.validated_data[
                "refresh"
            ]

            token = RefreshToken(refresh_token)

            if str(token.get("user_id")) != str(request.user.id):

                return Response(
                    {
                        "success": False,
                        "message": "Invalid refresh token",
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )

            token.blacklist()

            return Response(
                {
                    "success": True,
                    "message": "Logout successful",
                },
                status=status.HTTP_200_OK,
            )

        except TokenError:

            return Response(
                {
                    "success": False,
                    "message": "Invalid or expired refresh token",
                },
                status=status.HTTP_400_BAD_REQUEST,
            )


# ==========================================
# CURRENT USER PROFILE API
# ==========================================

class UserProfileView(APIView):

    permission_classes = [IsAuthenticated]

    def get(self, request):

        serializer = UserSerializer(request.user)

        return Response(
            {
                "success": True,
                "user": serializer.data,
            },
            status=status.HTTP_200_OK,
        )