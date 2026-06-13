from rest_framework.routers import DefaultRouter
from .views import DemandPredictionViewSet

router = DefaultRouter()
router.register("", DemandPredictionViewSet, basename="prediction")

urlpatterns = router.urls
