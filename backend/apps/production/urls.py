from rest_framework.routers import DefaultRouter
from .views import ProductionBatchViewSet

router = DefaultRouter()
router.register("", ProductionBatchViewSet, basename="production-batch")

urlpatterns = router.urls
