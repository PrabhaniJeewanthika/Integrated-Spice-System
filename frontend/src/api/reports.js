import api from "./client";

export const reportsApi = {
  // Existing
  overview:              ()          => api.get("/reports/overview/"),
  revenueTrend:          (months=12) => api.get(`/reports/revenue-trend/?months=${months}`),
  salesTrend:            (months=12) => api.get(`/reports/sales-trend/?months=${months}`),
  inventoryStatus:       ()          => api.get("/reports/inventory-status/"),
  supplierPerformance:   ()          => api.get("/reports/supplier-performance/"),
  predictionAccuracy:    ()          => api.get("/reports/prediction-accuracy/"),

  // Inventory reports
  stockMovement:         (months=6)  => api.get(`/reports/stock-movement/?months=${months}`),
  lowStockReport:        ()          => api.get("/reports/low-stock-report/"),
  materialUsage:         ()          => api.get("/reports/material-usage/"),

  // Production reports
  productionSummary:     (months=6)  => api.get(`/reports/production-summary/?months=${months}`),
  productionEfficiency:  ()          => api.get("/reports/production-efficiency/"),
  batchReport:           (stage="")  => api.get(`/reports/batch-report/?stage=${stage}`),

  // Supplier reports
  supplierRanking:       ()          => api.get("/reports/supplier-ranking/"),

  // Prediction reports
  demandPredictions:     ()          => api.get("/reports/demand-predictions/"),
  supplyPredictions:     ()          => api.get("/reports/supply-predictions/"),

  // Sales reports
  productSales:          (months=12) => api.get(`/reports/product-sales/?months=${months}`),

  // Analytics (Module 15)
  analyticsKpi:          ()          => api.get("/reports/analytics/kpi/"),
  analyticsTrends:       (months=12) => api.get(`/reports/analytics/trends/?months=${months}`),
  analyticsDistribution: (months=12) => api.get(`/reports/analytics/distribution/?months=${months}`),
  analyticsHeatmap:      (months=6)  => api.get(`/reports/analytics/heatmap/?months=${months}`),
};
