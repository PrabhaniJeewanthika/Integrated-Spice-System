from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView

from .views import (
    LoginView, LogoutView, MeView, ChangePasswordView,
    HealthView, PreferencesView, ActivityLogView,
    MFASetupView, MFAVerifySetupView, MFALoginVerifyView,
    RegisterView, PasswordResetRequestView, PasswordResetConfirmView,
    AdminUserListView, AdminUserDetailView,
)

urlpatterns = [
    # ── Core auth ──────────────────────────────────────────────────────────────
    path("login/",                   LoginView.as_view(),                name="login"),
    path("logout/",                  LogoutView.as_view(),               name="logout"),
    path("refresh/",                 TokenRefreshView.as_view(),         name="token_refresh"),
    path("me/",                      MeView.as_view(),                   name="me"),
    path("change-password/",         ChangePasswordView.as_view(),       name="change_password"),
    path("preferences/",             PreferencesView.as_view(),          name="preferences"),
    path("health/",                  HealthView.as_view(),               name="health"),

    # ── MFA ────────────────────────────────────────────────────────────────────
    path("mfa-setup/",               MFASetupView.as_view(),             name="mfa_setup"),
    path("mfa-setup/verify/",        MFAVerifySetupView.as_view(),       name="mfa_verify_setup"),
    path("mfa-verify/",              MFALoginVerifyView.as_view(),       name="mfa_login_verify"),

    # ── Activity log ───────────────────────────────────────────────────────────
    path("activity/",                ActivityLogView.as_view(),          name="activity_log"),

    # ── Register / password reset ──────────────────────────────────────────────
    path("register/",                RegisterView.as_view(),             name="register"),
    path("password-reset/",          PasswordResetRequestView.as_view(), name="password_reset"),
    path("password-reset/confirm/",  PasswordResetConfirmView.as_view(), name="password_reset_confirm"),

    # ── Admin: user management (Admin role only) ───────────────────────────────
    path("users/",                   AdminUserListView.as_view(),        name="admin_user_list"),
    path("users/<int:pk>/",          AdminUserDetailView.as_view(),      name="admin_user_detail"),

]
