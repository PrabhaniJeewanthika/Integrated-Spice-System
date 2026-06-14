import re

from django.contrib.auth import get_user_model
from django.contrib.auth.tokens import PasswordResetTokenGenerator
from django.utils.encoding import force_bytes, force_str
from django.utils.http import urlsafe_base64_decode, urlsafe_base64_encode
from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenObtainPairView

from .serializers import CustomTokenObtainPairSerializer, UserSerializer

User = get_user_model()
_token_generator = PasswordResetTokenGenerator()


# ── Security helpers ─────────────────────────────────────────────────────────

class AuthBurstThrottle(AnonRateThrottle):
    """Max 5 requests/minute on public auth endpoints (register, reset)."""
    scope = "auth_burst"


def _check_password_strength(password):
    """Return the first unmet rule message, or None if all rules pass."""
    rules = [
        (r".{8,}",        "Password must be at least 8 characters."),
        (r"[A-Z]",        "Password must contain an uppercase letter."),
        (r"[a-z]",        "Password must contain a lowercase letter."),
        (r"\d",           "Password must contain a number."),
        (r"[^A-Za-z0-9]", "Password must contain a special character (!@#$%…)."),
    ]
    for pattern, msg in rules:
        if not re.search(pattern, password):
            return msg
    return None


# ── Existing views ────────────────────────────────────────────────────────────

class LoginView(TokenObtainPairView):
    """POST /api/auth/login/  →  { access, refresh, user }"""
    serializer_class = CustomTokenObtainPairSerializer


class MeView(APIView):
    """GET/PATCH /api/auth/me/"""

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
        user    = request.user
        current = request.data.get("current_password", "")
        new_pw  = request.data.get("new_password", "")

        if not user.check_password(current):
            return Response(
                {"error": "Current password is incorrect."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        err = _check_password_strength(new_pw)
        if err:
            return Response({"error": err}, status=status.HTTP_400_BAD_REQUEST)

        user.set_password(new_pw)
        user.save(update_fields=["password"])
        return Response({"message": "Password updated successfully."})


class HealthView(APIView):
    """GET /api/auth/health/"""
    permission_classes = [AllowAny]

    def get(self, _request):
        return Response({"status": "ok"})


class PreferencesView(APIView):
    """GET/PATCH /api/auth/preferences/  — user UI preference store."""

    def get(self, request):
        return Response(request.user.preferences or {})

    def patch(self, request):
        prefs = dict(request.user.preferences or {})
        prefs.update(request.data)
        request.user.preferences = prefs
        request.user.save(update_fields=["preferences"])
        return Response(prefs)


# ── New views ─────────────────────────────────────────────────────────────────

class RegisterView(APIView):
    """
    POST /api/auth/register/
    Body: { username, email, first_name, last_name, password, confirm_password, role }
    Returns: { access, refresh, user }
    Security: throttled, server-side strength check, no Admin self-assign.
    """
    permission_classes = [AllowAny]
    throttle_classes   = [AuthBurstThrottle]

    def post(self, request):
        d = request.data
        username   = (d.get("username") or "").strip()
        email      = (d.get("email") or "").strip().lower()
        first_name = (d.get("first_name") or "").strip()
        last_name  = (d.get("last_name") or "").strip()
        password   = d.get("password", "")
        confirm_pw = d.get("confirm_password", "")
        role       = d.get("role", User.Role.PRODUCTION_STAFF)

        errors = {}

        # Username
        if not username:
            errors["username"] = "Username is required."
        elif len(username) < 3:
            errors["username"] = "Must be at least 3 characters."
        elif not re.match(r"^[a-zA-Z0-9_]+$", username):
            errors["username"] = "Letters, numbers and underscores only."
        elif User.objects.filter(username__iexact=username).exists():
            errors["username"] = "This username is already taken."

        # Email
        if not email:
            errors["email"] = "Email is required."
        elif not re.match(r"^[^\s@]+@[^\s@]+\.[^\s@]+$", email):
            errors["email"] = "Enter a valid email address."
        elif User.objects.filter(email__iexact=email).exists():
            errors["email"] = "An account with this email already exists."

        # Names
        if not first_name:
            errors["first_name"] = "First name is required."
        if not last_name:
            errors["last_name"] = "Last name is required."

        # Password strength
        if not password:
            errors["password"] = "Password is required."
        else:
            pw_err = _check_password_strength(password)
            if pw_err:
                errors["password"] = pw_err

        if password and confirm_pw and password != confirm_pw:
            errors["confirm_password"] = "Passwords do not match."

        # Prevent self-assigning Admin role
        allowed_roles = [User.Role.PRODUCTION_STAFF, User.Role.ORDER_MANAGER]
        if role not in allowed_roles:
            role = User.Role.PRODUCTION_STAFF

        if errors:
            return Response(errors, status=status.HTTP_400_BAD_REQUEST)

        user = User.objects.create_user(
            username=username, email=email, password=password,
            first_name=first_name, last_name=last_name, role=role,
        )

        # Issue JWT so frontend can auto-login
        refresh = RefreshToken.for_user(user)
        refresh["role"]     = user.role
        refresh["username"] = user.username

        return Response({
            "access":  str(refresh.access_token),
            "refresh": str(refresh),
            "user":    UserSerializer(user).data,
        }, status=status.HTTP_201_CREATED)


class PasswordResetRequestView(APIView):
    """
    POST /api/auth/password-reset/
    Body: { email }
    Always returns 200 (no user enumeration).
    In DEBUG mode, response also contains dev_link so testers can reset
    without an email server.
    """
    permission_classes = [AllowAny]
    throttle_classes   = [AuthBurstThrottle]

    def post(self, request):
        email = (request.data.get("email") or "").strip().lower()
        if not email:
            return Response(
                {"detail": "Email address is required."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        payload = {
            "detail": (
                "If an account with that email exists, a password reset "
                "link has been sent."
            )
        }

        try:
            user  = User.objects.get(email__iexact=email, is_active=True)
            uid   = urlsafe_base64_encode(force_bytes(user.pk))
            token = _token_generator.make_token(user)

            from django.conf import settings as cfg
            reset_url = f"http://localhost:3000/reset-password?uid={uid}&token={token}"

            if cfg.DEBUG:
                payload["dev_link"] = reset_url
                payload["uid"]      = uid
                payload["token"]    = token
        except User.DoesNotExist:
            pass  # no enumeration

        return Response(payload)


class PasswordResetConfirmView(APIView):
    """
    POST /api/auth/password-reset/confirm/
    Body: { uid, token, new_password, confirm_password }
    Token is one-time use: changing the password invalidates old tokens
    because Django's generator hashes the current password into the token.
    """
    permission_classes = [AllowAny]
    throttle_classes   = [AuthBurstThrottle]

    _INVALID = Response(
        {"detail": "This reset link is invalid or has expired. Please request a new one."},
        status=status.HTTP_400_BAD_REQUEST,
    )

    def post(self, request):
        uid      = (request.data.get("uid") or "").strip()
        token    = (request.data.get("token") or "").strip()
        new_pw   = request.data.get("new_password", "")
        confirm  = request.data.get("confirm_password", "")

        errors = {}
        if not new_pw:
            errors["new_password"] = "New password is required."
        else:
            pw_err = _check_password_strength(new_pw)
            if pw_err:
                errors["new_password"] = pw_err

        if new_pw and confirm and new_pw != confirm:
            errors["confirm_password"] = "Passwords do not match."

        if errors:
            return Response(errors, status=status.HTTP_400_BAD_REQUEST)

        try:
            user_pk = force_str(urlsafe_base64_decode(uid))
            user    = User.objects.get(pk=user_pk)
        except Exception:
            return self._INVALID

        if not _token_generator.check_token(user, token):
            return self._INVALID

        user.set_password(new_pw)
        user.save(update_fields=["password"])

        return Response({"detail": "Password reset successful. You can now sign in."})
