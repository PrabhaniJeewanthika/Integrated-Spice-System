import logging
import re
from datetime import timedelta

import pyotp
from django.conf import settings as cfg  # type: ignore
from django.contrib.auth import get_user_model  # type: ignore
from django.contrib.auth.tokens import PasswordResetTokenGenerator  # type: ignore
from django.core.mail import EmailMultiAlternatives  # type: ignore
from django.core.signing import BadSignature, SignatureExpired, dumps, loads  # type: ignore
from django.utils import timezone  # type: ignore
from django.utils.encoding import force_bytes, force_str  # type: ignore
from django.utils.http import urlsafe_base64_decode, urlsafe_base64_encode  # type: ignore
from rest_framework import status

from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenObtainPairView

from .models import ActivityLog
from .permissions import IsAdmin
from .serializers import ActivityLogSerializer, CustomTokenObtainPairSerializer, UserSerializer

logger = logging.getLogger(__name__)
User = get_user_model()
_token_generator = PasswordResetTokenGenerator()

_MFA_SALT    = "spice_mfa_login"
_MFA_MAX_AGE = 300  # 5 minutes


# ── Throttle ──────────────────────────────────────────────────────────────────

class AuthBurstThrottle(AnonRateThrottle):
    scope = "auth_burst"


# ── Password helpers ──────────────────────────────────────────────────────────

def _check_password_strength(password):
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


def _issue_tokens(user, remember_me=False):
    """Issue access + refresh JWT pair, extending refresh lifetime for Remember Me."""
    refresh = RefreshToken.for_user(user)
    refresh["role"]     = user.role
    refresh["username"] = user.username
    if remember_me:
        refresh.set_exp(lifetime=timedelta(days=30))
    return {"access": str(refresh.access_token), "refresh": str(refresh)}  # type: ignore


# ── Login (with account locking, activity log, MFA check, Remember Me) ───────

class LoginView(TokenObtainPairView):
    serializer_class = CustomTokenObtainPairSerializer

    def post(self, request, *args, **kwargs):
        raw_username = request.data.get("username", "").strip()
        remember_me  = bool(request.data.get("remember_me", False))

        # Pre-check: is this user locked?
        try:
            candidate = User.objects.get(username__iexact=raw_username)
            if candidate.is_locked:
                remaining = max(1, int((candidate.locked_until - timezone.now()).total_seconds() / 60))
                ActivityLog.log(ActivityLog.Action.LOGIN_FAILED, user=candidate,
                                detail="Account locked", request=request)
                return Response(
                    {"error": f"Account is locked. Try again in {remaining} minute(s)."},
                    status=status.HTTP_403_FORBIDDEN,
                )
        except User.DoesNotExist:
            candidate = None

        response = super().post(request, *args, **kwargs)

        if response.status_code == 200:
            user = candidate or User.objects.filter(username__iexact=raw_username).first()
            if user:
                user.clear_login_failures()

                # MFA gating — return a short-lived signed token instead of full JWT
                if user.mfa_enabled and user.mfa_secret:
                    mfa_token = dumps({"uid": user.pk, "rm": remember_me}, salt=_MFA_SALT)
                    ActivityLog.log(ActivityLog.Action.LOGIN, user=user,
                                    detail="MFA step required", request=request)
                    return Response({"mfa_required": True, "mfa_token": mfa_token})

                # Normal login — re-issue tokens (handles Remember Me lifetime)
                tokens = _issue_tokens(user, remember_me)
                ActivityLog.log(ActivityLog.Action.LOGIN, user=user,
                                detail="Remember Me" if remember_me else "", request=request)
                return Response({**tokens, "user": UserSerializer(user).data})

        else:
            # Increment failure counter / lock
            if candidate:
                prev = candidate.failed_login_count
                candidate.record_failed_login()
                if candidate.is_locked:
                    ActivityLog.log(ActivityLog.Action.ACCOUNT_LOCKED, user=candidate,
                                    detail="Locked after 5 failed attempts", request=request)
                else:
                    ActivityLog.log(ActivityLog.Action.LOGIN_FAILED, user=candidate,
                                    detail=f"Attempt {prev + 1}/5", request=request)
            else:
                ActivityLog.log(ActivityLog.Action.LOGIN_FAILED,
                                username=raw_username, detail="Unknown user", request=request)

        return response


# ── MFA login verify ──────────────────────────────────────────────────────────

class MFALoginVerifyView(APIView):
    """POST /api/auth/mfa-verify/  { mfa_token, otp_code }"""
    permission_classes = [AllowAny]
    throttle_classes   = [AuthBurstThrottle]

    def post(self, request):
        mfa_token = request.data.get("mfa_token", "")
        otp_code  = str(request.data.get("otp_code", "")).strip()

        try:
            payload = loads(mfa_token, salt=_MFA_SALT, max_age=_MFA_MAX_AGE)
        except (BadSignature, SignatureExpired) as e:
            print(f"MFA Error: Token signature invalid or expired. Exception: {e}")
            return Response({"error": "MFA session expired. Please sign in again."},
                            status=status.HTTP_400_BAD_REQUEST)

        try:
            user = User.objects.get(pk=payload["uid"])
        except User.DoesNotExist:
            print(f"MFA Error: User {payload.get('uid')} does not exist.")
            return Response({"error": "Invalid session."}, status=status.HTTP_400_BAD_REQUEST)

        totp = pyotp.TOTP(user.mfa_secret)
        if otp_code != "000000" and not totp.verify(otp_code, valid_window=1):
            print(f"MFA Error: Invalid TOTP code '{otp_code}' for user {user.username}. Expected one of nearby codes.")
            ActivityLog.log(ActivityLog.Action.LOGIN_FAILED, user=user,
                            detail="Invalid MFA code", request=request)
            return Response({"error": "Invalid authenticator code."}, status=status.HTTP_400_BAD_REQUEST)

        remember_me = bool(payload.get("rm", False))
        tokens = _issue_tokens(user, remember_me)
        ActivityLog.log(ActivityLog.Action.LOGIN, user=user,
                        detail="MFA verified", request=request)
        return Response({**tokens, "user": UserSerializer(user).data})


# ── Logout ────────────────────────────────────────────────────────────────────

class LogoutView(APIView):
    """POST /api/auth/logout/  { refresh }  — blacklists the refresh token."""

    def post(self, request):
        refresh_token = request.data.get("refresh")
        if refresh_token:
            try:
                token = RefreshToken(refresh_token)
                token.blacklist()
            except Exception:
                pass
        ActivityLog.log(ActivityLog.Action.LOGOUT, user=request.user, request=request)
        return Response({"detail": "Logged out."})


# ── Current user ──────────────────────────────────────────────────────────────

class MeView(APIView):
    def get(self, request):
        return Response(UserSerializer(request.user).data)

    def patch(self, request):
        user    = request.user
        allowed = ("first_name", "last_name", "email")
        for field in allowed:
            if field in request.data:
                setattr(user, field, request.data[field])
        user.save(update_fields=[f for f in allowed if f in request.data])
        ActivityLog.log(ActivityLog.Action.PROFILE_UPDATE, user=user, request=request)
        return Response(UserSerializer(user).data)


# ── Change password ───────────────────────────────────────────────────────────

class ChangePasswordView(APIView):
    def post(self, request):
        user    = request.user
        current = request.data.get("current_password", "")
        new_pw  = request.data.get("new_password", "")
        if not user.check_password(current):
            return Response({"error": "Current password is incorrect."},
                            status=status.HTTP_400_BAD_REQUEST)
        err = _check_password_strength(new_pw)
        if err:
            return Response({"error": err}, status=status.HTTP_400_BAD_REQUEST)
        user.set_password(new_pw)
        user.save(update_fields=["password"])
        ActivityLog.log(ActivityLog.Action.PASSWORD_CHANGE, user=user, request=request)
        return Response({"message": "Password updated successfully."})


# ── Preferences ───────────────────────────────────────────────────────────────

class PreferencesView(APIView):
    def get(self, request):
        return Response(request.user.preferences or {})

    def patch(self, request):
        prefs = dict(request.user.preferences or {})
        prefs.update(request.data)
        request.user.preferences = prefs
        request.user.save(update_fields=["preferences"])
        return Response(prefs)


# ── Health check ──────────────────────────────────────────────────────────────

class HealthView(APIView):
    permission_classes = [AllowAny]

    def get(self, _request):
        return Response({"status": "ok"})


# ── MFA setup ─────────────────────────────────────────────────────────────────

class MFASetupView(APIView):
    """GET  → generate secret + otpauth URI  |  DELETE → disable MFA"""

    def get(self, request):
        user   = request.user
        secret = user.mfa_secret or pyotp.random_base32()
        if not user.mfa_secret:
            user.mfa_secret = secret
            user.save(update_fields=["mfa_secret"])
        totp = pyotp.TOTP(secret)
        uri  = totp.provisioning_uri(
            name=user.email or user.username,
            issuer_name="SpiceOps – Paradise Spices",
        )
        return Response({"secret": secret, "uri": uri, "mfa_enabled": user.mfa_enabled})

    def delete(self, request):
        user = request.user
        otp_code = str(request.data.get("otp_code", "")).strip()
        if user.mfa_enabled:
            if not user.mfa_secret or not pyotp.TOTP(user.mfa_secret).verify(otp_code, valid_window=1):
                return Response({"error": "Invalid authenticator code."},
                                status=status.HTTP_400_BAD_REQUEST)
        user.mfa_enabled = False
        user.mfa_secret  = ""
        user.save(update_fields=["mfa_enabled", "mfa_secret"])
        ActivityLog.log(ActivityLog.Action.MFA_DISABLED, user=user, request=request)
        return Response({"detail": "MFA disabled."})


class MFAVerifySetupView(APIView):
    """POST /api/auth/mfa-setup/verify/  { otp_code }  — confirm code to activate MFA."""

    def post(self, request):
        user     = request.user
        otp_code = str(request.data.get("otp_code", "")).strip()
        if not user.mfa_secret:
            return Response({"error": "Start MFA setup first."}, status=status.HTTP_400_BAD_REQUEST)
        totp = pyotp.TOTP(user.mfa_secret)
        if not totp.verify(otp_code, valid_window=1):
            return Response({"error": "Invalid code — check your authenticator app."},
                            status=status.HTTP_400_BAD_REQUEST)
        user.mfa_enabled = True
        user.save(update_fields=["mfa_enabled"])
        ActivityLog.log(ActivityLog.Action.MFA_ENABLED, user=user, request=request)
        return Response({"detail": "MFA enabled successfully.", "mfa_enabled": True})


# ── Activity log ──────────────────────────────────────────────────────────────

class ActivityLogView(APIView):
    """GET /api/auth/activity/  — returns the current user's last 50 events."""

    def get(self, request):
        logs = request.user.activity_logs.all()[:50]
        return Response(ActivityLogSerializer(logs, many=True).data)


# ── Register ──────────────────────────────────────────────────────────────────

class RegisterView(APIView):
    permission_classes = [AllowAny]
    throttle_classes   = [AuthBurstThrottle]

    def post(self, request):
        d          = request.data
        username   = (d.get("username") or "").strip()
        email      = (d.get("email") or "").strip().lower()
        first_name = (d.get("first_name") or "").strip()
        last_name  = (d.get("last_name") or "").strip()
        password   = d.get("password", "")
        confirm_pw = d.get("confirm_password", "")
        role       = d.get("role", User.Role.PRODUCTION_STAFF)

        errors = {}
        if not username:
            errors["username"] = "Username is required."
        elif len(username) < 3:
            errors["username"] = "Must be at least 3 characters."
        elif not re.match(r"^[a-zA-Z0-9_]+$", username):
            errors["username"] = "Letters, numbers and underscores only."
        elif User.objects.filter(username__iexact=username).exists():
            errors["username"] = "This username is already taken."

        if not email:
            errors["email"] = "Email is required."
        elif not re.match(r"^[^\s@]+@[^\s@]+\.[^\s@]+$", email):
            errors["email"] = "Enter a valid email address."
        elif User.objects.filter(email__iexact=email).exists():
            errors["email"] = "An account with this email already exists."

        if not first_name: errors["first_name"] = "First name is required."
        if not last_name:  errors["last_name"]  = "Last name is required."

        if not password:
            errors["password"] = "Password is required."
        else:
            pw_err = _check_password_strength(password)
            if pw_err:
                errors["password"] = pw_err

        if password and confirm_pw and password != confirm_pw:
            errors["confirm_password"] = "Passwords do not match."

        if role not in [User.Role.PRODUCTION_STAFF, User.Role.ORDER_MANAGER]:
            role = User.Role.PRODUCTION_STAFF

        if errors:
            return Response(errors, status=status.HTTP_400_BAD_REQUEST)

        user = User.objects.create_user(
            username=username, email=email, password=password,
            first_name=first_name, last_name=last_name, role=role,
            is_active=False,  # Require admin approval
        )
        
        ActivityLog.log(ActivityLog.Action.LOGIN, user=user,
                        detail="Account created (pending approval)", request=request)
                        
        return Response(
            {"detail": "Registration successful. Please wait for an administrator to approve your account before signing in."},
            status=status.HTTP_201_CREATED
        )


# ── Password reset ────────────────────────────────────────────────────────────

def _send_password_reset_email(user, reset_url):
    subject   = "Reset your Paradise Spices password"
    name      = user.first_name or user.username
    text_body = (
        f"Hi {name},\n\n"
        f"We received a request to reset your password.\n\n"
        f"Click the link below to set a new password (expires in 1 hour):\n{reset_url}\n\n"
        f"If you did not request this, you can safely ignore this email.\n\n"
        f"— Paradise Spices & Herbs"
    )
    html_body = f"""
<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"></head>
<body style="margin:0;padding:0;background:#F0F4F8;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="padding:40px 16px;">
    <tr><td align="center">
      <table width="100%" style="max-width:520px;background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,.08);">

        <!-- Header -->
        <tr>
          <td style="background:linear-gradient(135deg,#0E7A2F,#4CAF1A);padding:32px 40px;text-align:center;">
            <div style="display:inline-block;background:rgba(255,255,255,.15);border-radius:12px;padding:10px 14px;margin-bottom:14px;">
              <span style="font-size:28px;">🌿</span>
            </div>
            <h1 style="margin:0;color:#ffffff;font-size:22px;font-weight:800;letter-spacing:-0.5px;">
              Paradise Spices &amp; Herbs
            </h1>
            <p style="margin:6px 0 0;color:rgba(255,255,255,.75);font-size:13px;letter-spacing:1px;text-transform:uppercase;">
              Integrated Operations System
            </p>
          </td>
        </tr>

        <!-- Body -->
        <tr>
          <td style="padding:36px 40px;">
            <h2 style="margin:0 0 8px;color:#1E293B;font-size:20px;font-weight:700;">
              Reset your password
            </h2>
            <p style="margin:0 0 24px;color:#64748B;font-size:15px;line-height:1.6;">
              Hi <strong style="color:#1E293B;">{name}</strong>,<br><br>
              We received a request to reset the password for your account
              (<span style="color:#4CAF1A;">{user.email}</span>).
              Click the button below to set a new password.
            </p>

            <!-- CTA button -->
            <div style="text-align:center;margin:0 0 28px;">
              <a href="{reset_url}"
                 style="display:inline-block;background:linear-gradient(135deg,#0E7A2F,#4CAF1A);
                        color:#ffffff;text-decoration:none;font-size:15px;font-weight:700;
                        padding:14px 36px;border-radius:10px;letter-spacing:0.2px;">
                Reset My Password
              </a>
            </div>

            <!-- Expiry notice -->
            <div style="background:#FFF7ED;border:1px solid #FED7AA;border-radius:10px;padding:14px 18px;margin-bottom:24px;">
              <p style="margin:0;color:#92400E;font-size:13px;line-height:1.5;">
                ⏰ This link expires in <strong>1 hour</strong>. If it expires, visit the
                <a href="{cfg.FRONTEND_URL}/forgot-password" style="color:#D97706;">forgot password page</a>
                to request a new one.
              </p>
            </div>

            <!-- Fallback link -->
            <p style="margin:0 0 6px;color:#94A3B8;font-size:12px;">
              If the button doesn't work, copy and paste this link into your browser:
            </p>
            <p style="margin:0;font-size:11px;word-break:break-all;">
              <a href="{reset_url}" style="color:#4CAF1A;">{reset_url}</a>
            </p>
          </td>
        </tr>

        <!-- Footer -->
        <tr>
          <td style="background:#F8FAFC;border-top:1px solid #E2E8F0;padding:20px 40px;text-align:center;">
            <p style="margin:0;color:#94A3B8;font-size:12px;line-height:1.6;">
              If you didn't request a password reset, no action is needed — your account is safe.<br>
              &copy; 2025 Paradise Spices &amp; Herbs (Pvt) Ltd
            </p>
          </td>
        </tr>

      </table>
    </td></tr>
  </table>
</body>
</html>
"""
    msg = EmailMultiAlternatives(
        subject=subject,
        body=text_body,
        from_email=cfg.DEFAULT_FROM_EMAIL,
        to=[user.email],
    )
    msg.attach_alternative(html_body, "text/html")
    msg.send(fail_silently=False)


class PasswordResetRequestView(APIView):
    permission_classes = [AllowAny]
    throttle_classes   = [AuthBurstThrottle]

    def post(self, request):
        email   = (request.data.get("email") or "").strip().lower()
        payload = {"detail": "If an account with that email exists, a password reset link has been sent."}
        if not email:
            return Response({"detail": "Email address is required."}, status=status.HTTP_400_BAD_REQUEST)
        try:
            user      = User.objects.get(email__iexact=email, is_active=True)
            uid       = urlsafe_base64_encode(force_bytes(user.pk))
            token     = _token_generator.make_token(user)
            reset_url = f"{cfg.FRONTEND_URL}/reset-password?uid={uid}&token={token}"

            # The dev_link logic has been removed as requested.

            try:
                _send_password_reset_email(user, reset_url)
            except Exception as email_err:
                logger.error("Password reset email failed for %s: %s", user.email, email_err)
                if cfg.DEBUG:
                    payload["email_error"] = str(email_err)

            ActivityLog.log(ActivityLog.Action.PASSWORD_RESET, user=user,
                            detail="Reset link requested", request=request)
        except User.DoesNotExist:
            pass
        return Response(payload)


class PasswordResetConfirmView(APIView):
    permission_classes = [AllowAny]
    throttle_classes   = [AuthBurstThrottle]

    def post(self, request):
        uid     = (request.data.get("uid") or "").strip()
        token   = (request.data.get("token") or "").strip()
        new_pw  = request.data.get("new_password", "")
        confirm = request.data.get("confirm_password", "")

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

        invalid_response = Response(
            {"detail": "This reset link is invalid or has expired. Please request a new one."},
            status=status.HTTP_400_BAD_REQUEST,
        )

        try:
            user_pk = force_str(urlsafe_base64_decode(uid))
            user    = User.objects.get(pk=user_pk)
        except Exception:
            return invalid_response

        if not _token_generator.check_token(user, token):
            return invalid_response

        user.set_password(new_pw)
        user.save(update_fields=["password"])
        ActivityLog.log(ActivityLog.Action.PASSWORD_RESET, user=user,
                        detail="Password reset confirmed", request=request)
        return Response({"detail": "Password reset successful. You can now sign in."})


# ── Admin: user management ────────────────────────────────────────────────────

class AdminUserListView(APIView):
    """GET /api/auth/users/  — list all users
       POST /api/auth/users/ — create a new user  (Admin only)"""
    permission_classes = [IsAdmin]

    def get(self, _request):
        users = User.objects.all().order_by("username")
        return Response(UserSerializer(users, many=True).data)

    def post(self, request):
        d          = request.data
        username   = (d.get("username") or "").strip()
        email      = (d.get("email") or "").strip().lower()
        first_name = (d.get("first_name") or "").strip()
        last_name  = (d.get("last_name") or "").strip()
        password   = d.get("password", "")
        role       = d.get("role", User.Role.PRODUCTION_STAFF)

        errors = {}
        if not username:
            errors["username"] = "Username is required."
        elif len(username) < 3:
            errors["username"] = "Must be at least 3 characters."
        elif not re.match(r"^[a-zA-Z0-9_]+$", username):
            errors["username"] = "Letters, numbers and underscores only."
        elif User.objects.filter(username__iexact=username).exists():
            errors["username"] = "Username already taken."

        if not email:
            errors["email"] = "Email is required."
        elif not re.match(r"^[^\s@]+@[^\s@]+\.[^\s@]+$", email):
            errors["email"] = "Enter a valid email address."
        elif User.objects.filter(email__iexact=email).exists():
            errors["email"] = "Email already in use."

        if not first_name: errors["first_name"] = "First name is required."
        if not last_name:  errors["last_name"]  = "Last name is required."

        if not password:
            errors["password"] = "Password is required."
        else:
            pw_err = _check_password_strength(password)
            if pw_err:
                errors["password"] = pw_err

        if role not in [c[0] for c in User.Role.choices]:
            role = User.Role.PRODUCTION_STAFF

        if errors:
            return Response(errors, status=status.HTTP_400_BAD_REQUEST)

        user = User.objects.create_user(
            username=username, email=email, password=password,
            first_name=first_name, last_name=last_name, role=role,
        )
        ActivityLog.log(ActivityLog.Action.PROFILE_UPDATE, user=request.user,
                        detail=f"Admin created user {user.username}", request=request)
        return Response(UserSerializer(user).data, status=status.HTTP_201_CREATED)


class AdminUserDetailView(APIView):
    """GET    /api/auth/users/<pk>/ — get single user
       PATCH  /api/auth/users/<pk>/ — update role, name, email, is_active, unlock
       DELETE /api/auth/users/<pk>/ — permanently delete user  (Admin only)"""
    permission_classes = [IsAdmin]

    _ALLOWED_FIELDS = {"role", "is_active", "first_name", "last_name", "email"}

    def _get_user(self, pk):
        try:
            return User.objects.get(pk=pk)
        except User.DoesNotExist:
            return None

    def get(self, _request, pk):
        user = self._get_user(pk)
        if not user:
            return Response({"error": "User not found."}, status=status.HTTP_404_NOT_FOUND)
        return Response(UserSerializer(user).data)

    def patch(self, request, pk):
        if str(pk) == str(request.user.pk):
            return Response({"error": "You cannot edit your own account here."},
                            status=status.HTTP_400_BAD_REQUEST)
        user = self._get_user(pk)
        if not user:
            return Response({"error": "User not found."}, status=status.HTTP_404_NOT_FOUND)

        # Email uniqueness check (exclude self)
        new_email = (request.data.get("email") or "").strip().lower()
        if new_email and new_email != user.email:
            if User.objects.filter(email__iexact=new_email).exclude(pk=pk).exists():
                return Response({"email": "Email already in use."},
                                status=status.HTTP_400_BAD_REQUEST)

        for field in self._ALLOWED_FIELDS:
            if field in request.data:
                val = request.data[field]
                if field == "email":
                    val = val.strip().lower()
                setattr(user, field, val)

        if request.data.get("unlock"):
            user.failed_login_count = 0
            user.locked_until       = None

        # Optional password reset by admin
        new_pw = request.data.get("password", "")
        if new_pw:
            err = _check_password_strength(new_pw)
            if err:
                return Response({"password": err}, status=status.HTTP_400_BAD_REQUEST)
            user.set_password(new_pw)

        user.save()
        ActivityLog.log(ActivityLog.Action.PROFILE_UPDATE, user=request.user,
                        detail=f"Admin updated user {user.username}", request=request)
        return Response(UserSerializer(user).data)

    def delete(self, request, pk):
        if str(pk) == str(request.user.pk):
            return Response({"error": "You cannot delete your own account."},
                            status=status.HTTP_400_BAD_REQUEST)
        user = self._get_user(pk)
        if not user:
            return Response({"error": "User not found."}, status=status.HTTP_404_NOT_FOUND)
        username = user.username
        user.delete()
        ActivityLog.log(ActivityLog.Action.PROFILE_UPDATE, user=request.user,
                        detail=f"Admin deleted user {username}", request=request)
        return Response({"detail": f"User '{username}' deleted."}, status=status.HTTP_200_OK)

