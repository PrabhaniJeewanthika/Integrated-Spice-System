from rest_framework.permissions import BasePermission

from .models import User


class IsAdmin(BasePermission):
    """Allow access only to Admin users."""

    message = "Only Admin users can perform this action."

    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and request.user.role == User.Role.ADMIN
        )


class HasRole(BasePermission):
    """
    Generic role check. Set `allowed_roles` on the view, e.g.:

        class MyView(APIView):
            permission_classes = [HasRole]
            allowed_roles = ["Admin", "Order Manager"]
    """

    message = "You do not have the required role for this action."

    def has_permission(self, request, view):
        allowed = getattr(view, "allowed_roles", [])
        return bool(
            request.user
            and request.user.is_authenticated
            and request.user.role in allowed
        )
