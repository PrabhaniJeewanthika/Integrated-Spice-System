from django.contrib.auth import get_user_model
from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.views import TokenObtainPairView

from .serializers import CustomTokenObtainPairSerializer, UserSerializer

User = get_user_model()


class LoginView(TokenObtainPairView):
    """
    POST /api/auth/login/
    Body: { "username": "...", "password": "..." }
    Returns: { access, refresh, user: { id, username, name, role, ... } }
    """

    serializer_class = CustomTokenObtainPairSerializer


class MeView(APIView):
    """
    GET  /api/auth/me/    — return current user profile
    PATCH /api/auth/me/   — update first_name, last_name, email
    """

    def get(self, request):
        return Response(UserSerializer(request.user).data)

    def patch(self, request):
        user = request.user
        allowed = ("first_name", "last_name", "email")
        for field in allowed:
            if field in request.data:
                setattr(user, field, request.data[field])
        user.save(update_fields=[f for f in allowed if f in request.data])
        return Response(UserSerializer(user).data)


class ChangePasswordView(APIView):
    """POST /api/auth/change-password/  { current_password, new_password }"""

    def post(self, request):
        user = request.user
        current = request.data.get("current_password", "")
        new_pw  = request.data.get("new_password", "")

        if not user.check_password(current):
            return Response(
                {"error": "Current password is incorrect."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if len(new_pw) < 8:
            return Response(
                {"error": "New password must be at least 8 characters."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        user.set_password(new_pw)
        user.save(update_fields=["password"])
        return Response({"message": "Password updated successfully."})


class HealthView(APIView):
    """GET /api/auth/health/ — simple public check that the API is up."""

    permission_classes = [AllowAny]

    def get(self, request):
        return Response({"status": "ok"}, status=status.HTTP_200_OK)
