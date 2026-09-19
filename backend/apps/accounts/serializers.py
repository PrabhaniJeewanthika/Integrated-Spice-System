from django.contrib.auth import get_user_model
from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

from .models import ActivityLog

User = get_user_model()


class UserSerializer(serializers.ModelSerializer):
    name = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ("id", "username", "email", "first_name", "last_name", "name",
                  "role", "is_active", "mfa_enabled",
                  "date_joined", "preferences", "failed_login_count", "locked_until")

    def get_name(self, obj):
        full = obj.get_full_name()
        return full or obj.username


class CustomTokenObtainPairSerializer(TokenObtainPairSerializer):
    remember_me = serializers.BooleanField(default=False, required=False, write_only=True)

    @classmethod
    def get_token(cls, user):
        token = super().get_token(user)
        token["role"]     = user.role
        token["username"] = user.username
        return token

    def validate(self, attrs):
        remember_me = attrs.pop("remember_me", False)
        data = super().validate(attrs)
        data["user"]        = UserSerializer(self.user).data
        data["remember_me"] = remember_me
        return data


class ActivityLogSerializer(serializers.ModelSerializer):
    class Meta:
        model  = ActivityLog
        fields = ("id", "action", "detail", "ip_address", "user_agent", "created_at")

