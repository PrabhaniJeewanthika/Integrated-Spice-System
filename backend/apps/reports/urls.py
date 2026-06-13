from django.urls import path
from . import views

urlpatterns = [
    path("overview/",            views.OverviewView.as_view()),
    path("revenue-trend/",       views.RevenueTrendView.as_view()),
    path("sales-trend/",         views.SalesTrendView.as_view()),
    path("inventory-status/",    views.InventoryStatusView.as_view()),
    path("supplier-performance/",views.SupplierPerformanceView.as_view()),
    path("prediction-accuracy/", views.PredictionAccuracyView.as_view()),
]
