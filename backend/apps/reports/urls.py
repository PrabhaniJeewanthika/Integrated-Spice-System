from django.urls import path
from . import views
from . import new_views
from . import analytics_views

urlpatterns = [
    # Existing
    path("overview/",             views.OverviewView.as_view()),
    path("revenue-trend/",        views.RevenueTrendView.as_view()),
    path("sales-trend/",          views.SalesTrendView.as_view()),
    path("inventory-status/",     views.InventoryStatusView.as_view()),
    path("supplier-performance/", views.SupplierPerformanceView.as_view()),
    path("prediction-accuracy/",  views.PredictionAccuracyView.as_view()),

    # Inventory reports
    path("stock-movement/",       new_views.StockMovementView.as_view()),
    path("low-stock-report/",     new_views.LowStockReportView.as_view()),
    path("material-usage/",       new_views.MaterialUsageView.as_view()),

    # Production reports
    path("production-summary/",   new_views.ProductionSummaryView.as_view()),
    path("production-efficiency/",new_views.ProductionEfficiencyView.as_view()),
    path("batch-report/",         new_views.BatchReportView.as_view()),

    # Supplier reports
    path("supplier-ranking/",     new_views.SupplierRankingView.as_view()),

    # Prediction reports
    path("demand-predictions/",   new_views.DemandPredictionReportView.as_view()),
    path("supply-predictions/",   new_views.SupplyPredictionReportView.as_view()),

    # Sales reports
    path("product-sales/",        new_views.ProductSalesReportView.as_view()),

    # Analytics (Module 15)
    path("analytics/kpi/",          analytics_views.AnalyticsKPIView.as_view()),
    path("analytics/trends/",       analytics_views.AnalyticsTrendsView.as_view()),
    path("analytics/distribution/", analytics_views.AnalyticsDistributionView.as_view()),
    path("analytics/heatmap/",      analytics_views.AnalyticsHeatmapView.as_view()),
]
