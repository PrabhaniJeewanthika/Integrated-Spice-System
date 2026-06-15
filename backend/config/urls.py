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
from django.conf import settings
from django.conf.urls.static import static

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/auth/", include("apps.accounts.urls")),
    path("api/raw-materials/", include("apps.raw_materials.urls")),
    path("api/products/", include("apps.products.urls")),
    path("api/production/", include("apps.production.urls")),
    path("api/suppliers/", include("apps.suppliers.urls")),
    path("api/orders/", include("apps.orders.urls")),
    path("api/purchases/",     include("apps.purchases.urls")),
    path("api/predictions/",   include("apps.predictions.urls")),
    path("api/reports/",       include("apps.reports.urls")),
    path("api/notifications/", include("apps.notifications.urls")),
    path("api/barcodes/",      include("apps.barcodes.urls")),
    path("api/backup/",        include("apps.backup.urls")),
] + static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
