from rest_framework.routers import DefaultRouter
from .views import BarcodeViewSet

router = DefaultRouter()
router.register("", BarcodeViewSet, basename="barcode")

urlpatterns = router.urls
