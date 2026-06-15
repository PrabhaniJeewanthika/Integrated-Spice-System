import api from "./client";

export const suppliersApi = {
  list:               ()                    => api.get("/suppliers/"),
  create:             (data)                => api.post("/suppliers/", data),
  update:             (id, data)            => api.patch(`/suppliers/${id}/`, data),
  remove:             (id)                  => api.delete(`/suppliers/${id}/`),
  toggleActive:       (id)                  => api.post(`/suppliers/${id}/toggle-active/`),
  getPrices:          (id)                  => api.get(`/suppliers/${id}/prices/`),
  addPrice:           (id, data)            => api.post(`/suppliers/${id}/prices/`, data),
  updatePrice:        (id, priceId, data)   => api.patch(`/suppliers/${id}/prices/${priceId}/`, data),
  deletePrice:        (id, priceId)         => api.delete(`/suppliers/${id}/prices/${priceId}/`),
  purchaseHistory:    (id)                  => api.get(`/suppliers/${id}/purchase-history/`),
  performance:        (id)                  => api.get(`/suppliers/${id}/performance/`),
  performanceOverview:()                    => api.get("/suppliers/performance-overview/"),
  ranking:            (materialId, weights) =>
    weights
      ? api.post(`/suppliers/ranking/?material_id=${materialId}`, weights)
      : api.get(`/suppliers/ranking/?material_id=${materialId}`),
  sendSms:            (id, data)            => api.post(`/suppliers/${id}/send-sms/`, data),
  smsLogs:            ()                    => api.get("/suppliers/sms-logs/"),
};
