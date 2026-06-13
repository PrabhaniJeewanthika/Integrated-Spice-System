import api from "./client";

export const ordersApi = {
  list: () => api.get("/orders/"),
  create: (data) => api.post("/orders/", data),
  update: (id, data) => api.patch(`/orders/${id}/`, data),
  updateStatus: (id, status) => api.patch(`/orders/${id}/status/`, { status }),
  remove: (id) => api.delete(`/orders/${id}/`),
  monthlySummary: () => api.get("/orders/monthly-summary/"),
};
