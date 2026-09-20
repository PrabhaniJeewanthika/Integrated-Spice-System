import api from "./client";

export const predictionsApi = {
  list:                 ()                          => api.get("/predictions/"),
  run:                  (data)                      => api.post("/predictions/run/", data),
  remove:               (id)                        => api.delete(`/predictions/${id}/`),
  recordActual:         (id, qty)                   => api.patch(`/predictions/${id}/actual/`, { actual_qty: qty }),
  modelStatus:          ()                          => api.get("/predictions/model-status/"),
  ranking:              (year, month)               => api.get(`/predictions/ranking/?year=${year}&month=${month}`),
  weekly:               (productId, year, month)    => api.get(`/predictions/weekly/?product_id=${productId}&year=${year}&month=${month}`),
  accuracySummary:      ()                          => api.get("/predictions/accuracy-summary/"),
  seasonalAnalysis:     (productId)                 => api.get(`/predictions/seasonal-analysis/${productId ? `?product_id=${productId}` : ""}`),
  supplyPlan:           (year, month)               => api.get(`/predictions/supply-plan/?year=${year}&month=${month}`),
  materialAlerts:       ()                          => api.get("/predictions/material-alerts/"),
  productionFeasibility:()                          => api.get("/predictions/production-feasibility/"),
  currentWeather:       (lat, lon)                  => {
    let url = "/predictions/weather/";
    if (lat && lon) url += `?lat=${lat}&lon=${lon}`;
    return api.get(url);
  },
};
