from django.contrib.auth import get_user_model
from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

User = get_user_model()


class UserSerializer(serializers.ModelSerializer):
    """Public representation of a user (no password)."""

    name = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ("id", "username", "email", "name", "role", "mfa_enabled", "date_joined", "preferences")

    def get_name(self, obj):
        full = obj.get_full_name()
        return full or obj.username


class CustomTokenObtainPairSerializer(TokenObtainPairSerializer):
    """
    JWT login serializer that embeds the user's role in the token and also
    returns the full user object alongside the access/refresh tokens, so the
    React frontend can store role info immediately after sign-in.
    """

    @classmethod
    def get_token(cls, user):
        token = super().get_token(user)
        token["role"] = user.role
        token["username"] = user.username
        return token

    def validate(self, attrs):
        data = super().validate(attrs)
        data["user"] = UserSerializer(self.user).data
        return data
