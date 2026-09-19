from django.conf import settings
from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):

    dependencies = [
        ("accounts", "0002_user_preferences"),
    ]

    operations = [
        # ── New User security fields ───────────────────────────────────────────
        migrations.AddField(
            model_name="user",
            name="mfa_secret",
            field=models.CharField(blank=True, default="", max_length=64),
        ),
        migrations.AddField(
            model_name="user",
            name="failed_login_count",
            field=models.PositiveSmallIntegerField(default=0),
        ),
        migrations.AddField(
            model_name="user",
            name="locked_until",
            field=models.DateTimeField(blank=True, null=True),
        ),
        # ── ActivityLog model ─────────────────────────────────────────────────
        migrations.CreateModel(
            name="ActivityLog",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("username",   models.CharField(blank=True, max_length=150)),
                ("action",     models.CharField(
                    choices=[
                        ("LOGIN",           "Login"),
                        ("LOGIN_FAILED",    "Failed Login"),
                        ("LOGOUT",          "Logout"),
                        ("PASSWORD_CHANGE", "Password Changed"),
                        ("PROFILE_UPDATE",  "Profile Updated"),
                        ("MFA_ENABLED",     "MFA Enabled"),
                        ("MFA_DISABLED",    "MFA Disabled"),
                        ("ACCOUNT_LOCKED",  "Account Locked"),
                        ("PASSWORD_RESET",  "Password Reset"),
                    ],
                    max_length=32,
                )),
                ("detail",     models.CharField(blank=True, max_length=256)),
                ("ip_address", models.GenericIPAddressField(blank=True, null=True)),
                ("user_agent", models.CharField(blank=True, max_length=256)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("user", models.ForeignKey(
                    blank=True, null=True,
                    on_delete=django.db.models.deletion.CASCADE,
                    related_name="activity_logs",
                    to=settings.AUTH_USER_MODEL,
                )),
            ],
            options={"ordering": ["-created_at"]},
        ),
    ]
