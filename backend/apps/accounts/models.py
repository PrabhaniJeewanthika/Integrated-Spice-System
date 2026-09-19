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
        self.failed_login_count += 1  # type: ignore
        if self.failed_login_count >= 5:  # type: ignore
            from datetime import timedelta
            self.locked_until = timezone.now() + timedelta(minutes=15)  # type: ignore
        self.save(update_fields=["failed_login_count", "locked_until"])

    def clear_login_failures(self):
        if self.failed_login_count or self.locked_until:  # type: ignore
            self.failed_login_count = 0  # type: ignore
            self.locked_until = None  # type: ignore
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


class SystemConfig(models.Model):
    """Singleton (pk=1) — system-wide configuration stored in DB."""

    # Company
    company_name    = models.CharField(max_length=200, default="Paradise Spices & Herbs (Pvt) Ltd")
    company_address = models.TextField(blank=True)
    company_phone   = models.CharField(max_length=30, blank=True)
    company_email   = models.EmailField(blank=True)
    company_website = models.URLField(blank=True)
    company_reg_no  = models.CharField(max_length=50, blank=True)
    company_tax_id  = models.CharField(max_length=50, blank=True)

    # System
    timezone         = models.CharField(max_length=60, default="Asia/Colombo")
    date_format      = models.CharField(max_length=12, default="DD/MM/YYYY",
                           choices=[("DD/MM/YYYY","DD/MM/YYYY"),("MM/DD/YYYY","MM/DD/YYYY"),("YYYY-MM-DD","YYYY-MM-DD")])
    currency         = models.CharField(max_length=5, default="LKR")
    maintenance_mode = models.BooleanField(default=False)

    # Password policy
    pw_min_length        = models.PositiveSmallIntegerField(default=8)
    pw_require_uppercase = models.BooleanField(default=True)
    pw_require_numbers   = models.BooleanField(default=True)
    pw_require_symbols   = models.BooleanField(default=True)
    pw_max_attempts      = models.PositiveSmallIntegerField(default=5)
    pw_lockout_minutes   = models.PositiveSmallIntegerField(default=15)
    pw_expiry_days       = models.PositiveSmallIntegerField(default=0)

    # Session
    session_access_minutes = models.PositiveSmallIntegerField(default=60)
    session_refresh_days   = models.PositiveSmallIntegerField(default=7)
    session_idle_minutes   = models.PositiveSmallIntegerField(default=0)

    # SMS
    sms_enabled          = models.BooleanField(default=False)
    sms_provider         = models.CharField(max_length=20, default="notify")
    sms_account_sid      = models.CharField(max_length=100, blank=True)
    sms_auth_token       = models.CharField(max_length=100, blank=True)
    sms_from_number      = models.CharField(max_length=30, blank=True)
    sms_low_stock_alerts = models.BooleanField(default=True)
    sms_order_alerts     = models.BooleanField(default=True)

    # Email
    email_enabled          = models.BooleanField(default=False)
    email_backend_type     = models.CharField(max_length=10, default="console",
                                choices=[("console","Console (Dev)"),("smtp","SMTP")])
    email_host             = models.CharField(max_length=200, default="smtp.gmail.com")
    email_port             = models.PositiveSmallIntegerField(default=587)
    email_use_tls          = models.BooleanField(default=True)
    email_host_user        = models.CharField(max_length=200, blank=True)
    email_host_password    = models.CharField(max_length=200, blank=True)
    email_from             = models.EmailField(blank=True)
    email_low_stock_alerts = models.BooleanField(default=True)
    email_order_alerts     = models.BooleanField(default=True)

    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "System Configuration"
