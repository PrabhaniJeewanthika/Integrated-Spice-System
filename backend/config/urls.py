"""
Root URL configuration.

All API endpoints are namespaced under /api/.
  /api/auth/           — authentication (accounts app)
  /api/raw-materials/  — raw material inventory
  /api/products/       — finished products & recipes
  /api/production/     — production batches & stage tracking
"""
from django.contrib import admin
from django.urls import path, include

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/auth/", include("apps.accounts.urls")),
    path("api/raw-materials/", include("apps.raw_materials.urls")),
    path("api/products/", include("apps.products.urls")),
    path("api/production/", include("apps.production.urls")),
    path("api/suppliers/", include("apps.suppliers.urls")),
    path("api/orders/", include("apps.orders.urls")),
    path("api/predictions/", include("apps.predictions.urls")),
]
