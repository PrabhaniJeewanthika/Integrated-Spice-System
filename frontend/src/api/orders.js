import api from "./client";

export const ordersApi = {
  list:           (params)     => api.get("/orders/", { params }),
  kanban:         ()           => api.get("/orders/kanban/"),
  summary:        ()           => api.get("/orders/summary/"),
  create:         (data)       => api.post("/orders/", data),
  update:         (id, data)   => api.patch(`/orders/${id}/`, data),
  updateStatus:   (id, status) => api.patch(`/orders/${id}/status/`, { status }),
  remove:         (id)         => api.delete(`/orders/${id}/`),
  analytics:      (days = 30)  => api.get(`/orders/analytics/?days=${days}`),
  export:         (params)     => api.get("/orders/", { params: { ...params, page_size: 2000, page: 1 } }),
  monthlySummary: ()           => api.get("/orders/monthly-summary/"),
};
