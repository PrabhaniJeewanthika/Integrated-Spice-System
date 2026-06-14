import api from "./client";

export const ordersApi = {
  list:         (params) => api.get("/orders/", { params }),
  create:       (data)   => api.post("/orders/", data),
  update:       (id, data) => api.patch(`/orders/${id}/`, data),
  updateStatus: (id, status) => api.patch(`/orders/${id}/status/`, { status }),
  remove:       (id)     => api.delete(`/orders/${id}/`),
  analytics:    (days = 30) => api.get(`/orders/analytics/?days=${days}`),
  monthlySummary: ()     => api.get("/orders/monthly-summary/"),
};
