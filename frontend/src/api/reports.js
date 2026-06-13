import api from "./client";

export const reportsApi = {
  overview:            ()          => api.get("/reports/overview/"),
  revenueTrend:        (months=12) => api.get(`/reports/revenue-trend/?months=${months}`),
  salesTrend:          (months=12) => api.get(`/reports/sales-trend/?months=${months}`),
  inventoryStatus:     ()          => api.get("/reports/inventory-status/"),
  supplierPerformance: ()          => api.get("/reports/supplier-performance/"),
  predictionAccuracy:  ()          => api.get("/reports/prediction-accuracy/"),
};
