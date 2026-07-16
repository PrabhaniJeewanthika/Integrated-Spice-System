"""
Django settings for the Integrated Spice Operations System.

Sprint 2: project setup, custom user model, JWT auth, role-based access.
# Values are read from environment variables (.env) so secrets are not hard-coded.
"""

from datetime import timedelta
from pathlib import Path
import os

from dotenv import load_dotenv

try:
    import dj_database_url  # pyright: ignore[reportMissingImports]
    _HAS_DJ_DB_URL = True
except ImportError:
    _HAS_DJ_DB_URL = False
    dj_database_url = None

# ---------------------------------------------------------------------------
# Paths & environment
# ---------------------------------------------------------------------------
BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")


def env_bool(key, default="False"):
    return os.getenv(key, default).lower() in ("1", "true", "yes", "on")


def env_list(key, default=""):
    raw = os.getenv(key, default)
    return [item.strip() for item in raw.split(",") if item.strip()]


# ---------------------------------------------------------------------------
# Core security
# ---------------------------------------------------------------------------
SECRET_KEY = os.getenv("SECRET_KEY", "dev-insecure-secret-key-change-me")
DEBUG = env_bool("DEBUG", "True")
ALLOWED_HOSTS = env_list("ALLOWED_HOSTS", "localhost,127.0.0.1")

# ---------------------------------------------------------------------------
# Applications
# ---------------------------------------------------------------------------
INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    # Third-party
    "rest_framework",
    "corsheaders",
    "rest_framework_simplejwt.token_blacklist",
    # Local apps
    "apps.accounts",
    "apps.raw_materials",
    "apps.products",
    "apps.production",
    "apps.suppliers",
    "apps.orders",
    "apps.purchases",
    "apps.predictions",
    "apps.reports",
    "apps.notifications",
    "apps.barcodes",
]

MIDDLEWARE = [
    "corsheaders.middleware.CorsMiddleware",
    "django.middleware.security.SecurityMiddleware",
    "whitenoise.middleware.WhiteNoiseMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "config.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.debug",
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

WSGI_APPLICATION = "config.wsgi.application"
ASGI_APPLICATION = "config.asgi.application"

# ---------------------------------------------------------------------------
# Database
# Uses PostgreSQL by default, falls back to SQLite if DB_NAME is left blank/not set.
# ---------------------------------------------------------------------------
# Railway / any PaaS supplies DATABASE_URL; individual DB_* vars used locally.
_DATABASE_URL = os.getenv("DATABASE_URL")
_DB_NAME = (os.getenv("DB_NAME") or "").strip()

if _DATABASE_URL and _HAS_DJ_DB_URL:
    DATABASES = {"default": dj_database_url.parse(_DATABASE_URL, conn_max_age=600)}  # type: ignore
elif not _DB_NAME:
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.sqlite3",
            "NAME": BASE_DIR / "db.sqlite3",
        }
    }
else:
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.postgresql",
            "NAME": _DB_NAME,
            "USER": os.getenv("DB_USER", "postgres"),
            "PASSWORD": os.getenv("DB_PASSWORD", "your_postgres_password_here"),
            "HOST": os.getenv("DB_HOST", "localhost"),
            "PORT": os.getenv("DB_PORT", "5432"),
        }
    }

# ---------------------------------------------------------------------------
# Authentication
# ---------------------------------------------------------------------------
AUTH_USER_MODEL = "accounts.User"

# bcrypt as primary hasher — existing PBKDF2 hashes auto-upgrade on next login
PASSWORD_HASHERS = [
    "django.contrib.auth.hashers.BCryptSHA256PasswordHasher",
    "django.contrib.auth.hashers.PBKDF2PasswordHasher",
]

AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator", "OPTIONS": {"min_length": 8}},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]

# Password reset token valid for 1 hour
PASSWORD_RESET_TIMEOUT = 3600

# ---------------------------------------------------------------------------
# Django REST Framework + JWT
# ---------------------------------------------------------------------------
REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": (
        "rest_framework_simplejwt.authentication.JWTAuthentication",
    ),
    "DEFAULT_PERMISSION_CLASSES": (
        "rest_framework.permissions.IsAuthenticated",
    ),
    "DEFAULT_THROTTLE_CLASSES": [
        "rest_framework.throttling.AnonRateThrottle",
        "rest_framework.throttling.UserRateThrottle",
    ],
    "DEFAULT_THROTTLE_RATES": {
        "anon":       "60/minute",
        "user":       "300/minute",
        "auth_burst": "5/minute",
    },
}

SIMPLE_JWT = {
    "ACCESS_TOKEN_LIFETIME":  timedelta(minutes=60),
    "REFRESH_TOKEN_LIFETIME": timedelta(days=7),
    "AUTH_HEADER_TYPES":      ("Bearer",),
    "ROTATE_REFRESH_TOKENS":    True,   # new refresh token on every use
    "BLACKLIST_AFTER_ROTATION": True,   # invalidate old refresh token immediately
}

# ---------------------------------------------------------------------------
# HTTPS / Security headers (active in production; harmless in dev)
# ---------------------------------------------------------------------------
if not DEBUG:
    SECURE_SSL_REDIRECT              = True
    SECURE_PROXY_SSL_HEADER          = ("HTTP_X_FORWARDED_PROTO", "https")
    SECURE_HSTS_SECONDS              = 31_536_000   # 1 year
    SECURE_HSTS_INCLUDE_SUBDOMAINS   = True
    SECURE_HSTS_PRELOAD              = True
    SESSION_COOKIE_SECURE            = True
    CSRF_COOKIE_SECURE               = True

SECURE_CONTENT_TYPE_NOSNIFF  = True
X_FRAME_OPTIONS              = "DENY"
SECURE_REFERRER_POLICY       = "strict-origin-when-cross-origin"

if DEBUG:
    SILENCED_SYSTEM_CHECKS = [
        "security.W004",   # HSTS (prod-only — set above in if not DEBUG)
        "security.W008",   # SSL redirect (prod-only)
        "security.W012",   # SESSION_COOKIE_SECURE (prod-only)
        "security.W016",   # CSRF_COOKIE_SECURE (prod-only)
        "security.W018",   # DEBUG=True (intentional in dev)
    ]

# ---------------------------------------------------------------------------
# CORS
# In DEBUG (dev) we allow all origins so phones/tablets on the LAN work.
# In production restrict to explicit origins via CORS_ALLOWED_ORIGINS env var.
# ---------------------------------------------------------------------------
if DEBUG:
    CORS_ALLOW_ALL_ORIGINS = True
else:
    CORS_ALLOWED_ORIGINS = env_list("CORS_ALLOWED_ORIGINS", "http://localhost:3000")

from corsheaders.defaults import default_headers
CORS_ALLOW_HEADERS = list(default_headers) + [
    "bypass-tunnel-reminder",
]

# ---------------------------------------------------------------------------
# Internationalization
# ---------------------------------------------------------------------------
LANGUAGE_CODE = "en-us"
TIME_ZONE = os.getenv("TIME_ZONE", "Asia/Colombo")
USE_I18N = True
USE_TZ = True

# ---------------------------------------------------------------------------
# Static files
# ---------------------------------------------------------------------------
STATIC_URL = "static/"
STATIC_ROOT = BASE_DIR / "staticfiles"
STATICFILES_STORAGE = "whitenoise.storage.CompressedManifestStaticFilesStorage"

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

# ---------------------------------------------------------------------------
# Media files (uploaded product images, etc.)
# ---------------------------------------------------------------------------
MEDIA_URL = "/media/"
MEDIA_ROOT = BASE_DIR / "media"
DATA_UPLOAD_MAX_MEMORY_SIZE = 5 * 1024 * 1024  # 5 MB per upload

# ---------------------------------------------------------------------------
# AI Demand Forecasting — Google Gemini 1.5 Flash (free tier)
# Get API key: https://aistudio.google.com  (no credit card required)
# Leave blank to run in EWMA-only mode.
# ---------------------------------------------------------------------------
GEMINI_API_KEY  = os.getenv("GEMINI_API_KEY", "")
WEATHER_API_KEY = os.getenv("WEATHER_API_KEY", "")

# ---------------------------------------------------------------------------
# Celery (background tasks: SMS, predictions, report generation)
# Requires Redis. Falls back gracefully when Redis is unavailable.
# ---------------------------------------------------------------------------
_redis_url = os.getenv("CELERY_BROKER_URL") or os.getenv("REDIS_URL", "redis://localhost:6379/0")
CELERY_BROKER_URL = _redis_url
CELERY_RESULT_BACKEND = os.getenv("CELERY_RESULT_BACKEND") or os.getenv("REDIS_URL", _redis_url)
CELERY_TASK_ALWAYS_EAGER = env_bool("CELERY_ALWAYS_EAGER", "True")  # sync in dev
CELERY_TASK_SERIALIZER = "json"
CELERY_ACCEPT_CONTENT = ["json"]

# ---------------------------------------------------------------------------
# SMS — Dialog IdeaMart (leave blank to use console/simulation mode)
# ---------------------------------------------------------------------------
IDEAMART_APP_ID     = os.getenv("IDEAMART_APP_ID", "")
IDEAMART_PASSWORD   = os.getenv("IDEAMART_PASSWORD", "")
IDEAMART_SERVER_URL = os.getenv("IDEAMART_SERVER_URL", "https://api.ideamart.io/sms/send")

# ---------------------------------------------------------------------------
# Email — Gmail SMTP (set credentials in .env; falls back to console in dev)
# ---------------------------------------------------------------------------
EMAIL_BACKEND       = os.getenv("EMAIL_BACKEND", "django.core.mail.backends.console.EmailBackend").strip()
EMAIL_FILE_PATH     = os.getenv("EMAIL_FILE_PATH", os.path.join(BASE_DIR, "emails")).strip()
EMAIL_HOST          = os.getenv("EMAIL_HOST", "smtp.gmail.com").strip()
EMAIL_PORT          = int(os.getenv("EMAIL_PORT", "587").strip())
EMAIL_USE_TLS       = env_bool("EMAIL_USE_TLS", "True")
EMAIL_HOST_USER     = os.getenv("EMAIL_HOST_USER", "").strip()
EMAIL_HOST_PASSWORD = os.getenv("EMAIL_HOST_PASSWORD", "").strip()
DEFAULT_FROM_EMAIL  = os.getenv("DEFAULT_FROM_EMAIL", "Paradise Spices <noreply@paradisespices.lk>").strip()

# Frontend base URL — used to build password-reset links in emails
FRONTEND_URL = os.getenv("FRONTEND_URL", "http://localhost:3000").strip()

