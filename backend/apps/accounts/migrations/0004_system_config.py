from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("accounts", "0003_security_features"),
    ]

    operations = [
        migrations.CreateModel(
            name="SystemConfig",
            fields=[
                ("id",               models.BigAutoField(auto_created=True, primary_key=True, serialize=False)),
                # Company
                ("company_name",    models.CharField(default="Paradise Spices & Herbs (Pvt) Ltd", max_length=200)),
                ("company_address", models.TextField(blank=True)),
                ("company_phone",   models.CharField(blank=True, max_length=30)),
                ("company_email",   models.EmailField(blank=True, max_length=254)),
                ("company_website", models.URLField(blank=True)),
                ("company_reg_no",  models.CharField(blank=True, max_length=50)),
                ("company_tax_id",  models.CharField(blank=True, max_length=50)),
                # System
                ("timezone",         models.CharField(default="Asia/Colombo", max_length=60)),
                ("date_format",      models.CharField(
                    choices=[("DD/MM/YYYY","DD/MM/YYYY"),("MM/DD/YYYY","MM/DD/YYYY"),("YYYY-MM-DD","YYYY-MM-DD")],
                    default="DD/MM/YYYY", max_length=12)),
                ("currency",         models.CharField(default="LKR", max_length=5)),
                ("maintenance_mode", models.BooleanField(default=False)),
                # Password policy
                ("pw_min_length",        models.PositiveSmallIntegerField(default=8)),
                ("pw_require_uppercase", models.BooleanField(default=True)),
                ("pw_require_numbers",   models.BooleanField(default=True)),
                ("pw_require_symbols",   models.BooleanField(default=True)),
                ("pw_max_attempts",      models.PositiveSmallIntegerField(default=5)),
                ("pw_lockout_minutes",   models.PositiveSmallIntegerField(default=15)),
                ("pw_expiry_days",       models.PositiveSmallIntegerField(default=0)),
                # Session
                ("session_access_minutes", models.PositiveSmallIntegerField(default=60)),
                ("session_refresh_days",   models.PositiveSmallIntegerField(default=7)),
                ("session_idle_minutes",   models.PositiveSmallIntegerField(default=0)),
                # SMS
                ("sms_enabled",          models.BooleanField(default=False)),
                ("sms_provider",         models.CharField(default="notify", max_length=20)),
                ("sms_account_sid",      models.CharField(blank=True, max_length=100)),
                ("sms_auth_token",       models.CharField(blank=True, max_length=100)),
                ("sms_from_number",      models.CharField(blank=True, max_length=30)),
                ("sms_low_stock_alerts", models.BooleanField(default=True)),
                ("sms_order_alerts",     models.BooleanField(default=True)),
                # Email
                ("email_enabled",          models.BooleanField(default=False)),
                ("email_backend_type",     models.CharField(
                    choices=[("console","Console (Dev)"),("smtp","SMTP")],
                    default="console", max_length=10)),
                ("email_host",             models.CharField(default="smtp.gmail.com", max_length=200)),
                ("email_port",             models.PositiveSmallIntegerField(default=587)),
                ("email_use_tls",          models.BooleanField(default=True)),
                ("email_host_user",        models.CharField(blank=True, max_length=200)),
                ("email_host_password",    models.CharField(blank=True, max_length=200)),
                ("email_from",             models.EmailField(blank=True, max_length=254)),
                ("email_low_stock_alerts", models.BooleanField(default=True)),
                ("email_order_alerts",     models.BooleanField(default=True)),
                ("updated_at",             models.DateTimeField(auto_now=True)),
            ],
            options={"verbose_name": "System Configuration"},
        ),
    ]
