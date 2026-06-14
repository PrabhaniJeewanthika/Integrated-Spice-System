import api from "./client";

export const purchasesApi = {
  list:           ()             => api.get("/purchases/"),
  create:         (data)         => api.post("/purchases/", data),
  update:         (id, data)     => api.patch(`/purchases/${id}/`, data),
  remove:         (id)           => api.delete(`/purchases/${id}/`),
  addItem:        (id, data)     => api.post(`/purchases/${id}/add-item/`, data),
  removeItem:     (id, itemId)   => api.delete(`/purchases/${id}/remove-item/${itemId}/`),
  markSent:       (id)           => api.post(`/purchases/${id}/mark-sent/`),
  markReceived:   (id, items)    => api.post(`/purchases/${id}/mark-received/`, { items }),
  cancel:         (id)           => api.post(`/purchases/${id}/cancel/`),
  fromSupplyPlan: (data)         => api.post("/purchases/from-supply-plan/", data),
};
