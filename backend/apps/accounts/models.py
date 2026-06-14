from django.contrib.auth.models import AbstractUser
from django.db import models
from django.utils import timezone


class User(AbstractUser):
    class Role(models.TextChoices):
        ADMIN            = "Admin",            "Admin"
        PRODUCTION_STAFF = "Production Staff", "Production Staff"
        ORDER_MANAGER    = "Order Manager",    "Order Manager"

    role = models.CharField(
        max_length=32, choices=Role.choices, default=Role.PRODUCTION_STAFF,
        help_text="Determines which system functions the user can access.",
    )
    mfa_enabled         = models.BooleanField(default=False)
    mfa_secret          = models.CharField(max_length=64, blank=True, default="")
    preferences         = models.JSONField(default=dict, blank=True)
    failed_login_count  = models.PositiveSmallIntegerField(default=0)
    locked_until        = models.DateTimeField(null=True, blank=True)

    def __str__(self):
        return f"{self.username} ({self.role})"

    @property
    def is_admin(self):
        return self.role == self.Role.ADMIN

    @property
    def is_locked(self):
        return bool(self.locked_until and self.locked_until > timezone.now())

    def record_failed_login(self):
        self.failed_login_count += 1
        if self.failed_login_count >= 5:
            from datetime import timedelta
            self.locked_until = timezone.now() + timedelta(minutes=15)
        self.save(update_fields=["failed_login_count", "locked_until"])

    def clear_login_failures(self):
        if self.failed_login_count or self.locked_until:
            self.failed_login_count = 0
            self.locked_until = None
            self.save(update_fields=["failed_login_count", "locked_until"])


class ActivityLog(models.Model):
    class Action(models.TextChoices):
        LOGIN           = "LOGIN",           "Login"
        LOGIN_FAILED    = "LOGIN_FAILED",    "Failed Login"
        LOGOUT          = "LOGOUT",          "Logout"
        PASSWORD_CHANGE = "PASSWORD_CHANGE", "Password Changed"
        PROFILE_UPDATE  = "PROFILE_UPDATE",  "Profile Updated"
        MFA_ENABLED     = "MFA_ENABLED",     "MFA Enabled"
        MFA_DISABLED    = "MFA_DISABLED",    "MFA Disabled"
        ACCOUNT_LOCKED  = "ACCOUNT_LOCKED",  "Account Locked"
        PASSWORD_RESET  = "PASSWORD_RESET",  "Password Reset"

    user       = models.ForeignKey(User, on_delete=models.CASCADE, related_name="activity_logs", null=True, blank=True)
    username   = models.CharField(max_length=150, blank=True)
    action     = models.CharField(max_length=32, choices=Action.choices)
    detail     = models.CharField(max_length=256, blank=True)
    ip_address = models.GenericIPAddressField(null=True, blank=True)
    user_agent = models.CharField(max_length=256, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    @classmethod
    def log(cls, action, *, user=None, username="", detail="", request=None):
        ip = ua = ""
        if request:
            x_fwd = request.META.get("HTTP_X_FORWARDED_FOR", "")
            ip = (x_fwd.split(",")[0].strip() if x_fwd else request.META.get("REMOTE_ADDR", "")) or ""
            ua = request.META.get("HTTP_USER_AGENT", "")[:256]
        cls.objects.create(
            user=user,
            username=username or (user.username if user else ""),
            action=action,
            detail=detail,
            ip_address=ip or None,
            user_agent=ua,
        )
