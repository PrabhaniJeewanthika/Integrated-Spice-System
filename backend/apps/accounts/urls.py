from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView

from .views import (
    LoginView, MeView, ChangePasswordView, HealthView, PreferencesView,
    RegisterView, PasswordResetRequestView, PasswordResetConfirmView,
)

urlpatterns = [
    path("login/",                   LoginView.as_view(),                name="login"),
    path("refresh/",                 TokenRefreshView.as_view(),          name="token_refresh"),
    path("me/",                      MeView.as_view(),                    name="me"),
    path("change-password/",         ChangePasswordView.as_view(),        name="change_password"),
    path("preferences/",             PreferencesView.as_view(),           name="preferences"),
    path("health/",                  HealthView.as_view(),                name="health"),
    path("register/",                RegisterView.as_view(),              name="register"),
    path("password-reset/",          PasswordResetRequestView.as_view(),  name="password_reset"),
    path("password-reset/confirm/",  PasswordResetConfirmView.as_view(),  name="password_reset_confirm"),
]
