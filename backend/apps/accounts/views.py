from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.views import TokenObtainPairView

from .serializers import CustomTokenObtainPairSerializer, UserSerializer


class LoginView(TokenObtainPairView):
    """
    POST /api/auth/login/
    Body: { "username": "...", "password": "..." }
    Returns: { access, refresh, user: { id, username, name, role, ... } }
    """

    serializer_class = CustomTokenObtainPairSerializer


class MeView(APIView):
    """
    GET /api/auth/me/
    Returns the currently authenticated user's profile.
    Used by the frontend to restore the session on page reload.
    """

    def get(self, request):
        return Response(UserSerializer(request.user).data)


class HealthView(APIView):
    """GET /api/auth/health/ — simple public check that the API is up."""

    permission_classes = [AllowAny]

    def get(self, request):
        return Response({"status": "ok"}, status=status.HTTP_200_OK)
