import api from "./client";

export const purchasesApi = {
  // List all purchase orders (supports ?status=DRAFT|SENT|CONFIRMED|RECEIVED|CANCELLED)
  list:            (params)         => api.get("/purchases/", { params }),

  // Get single purchase order with items
  retrieve:        (id)             => api.get(`/purchases/${id}/`),

  // Create a new draft purchase order
  create:          (data)           => api.post("/purchases/", data),

  // Update purchase order fields (status, dates, notes)
  update:          (id, data)       => api.patch(`/purchases/${id}/`, data),

  // Delete a purchase order
  remove:          (id)             => api.delete(`/purchases/${id}/`),

  // Add a line item to an existing PO
  addItem:         (id, data)       => api.post(`/purchases/${id}/add-item/`, data),

  // Remove a line item from a PO
  removeItem:      (id, itemId)     => api.delete(`/purchases/${id}/remove-item/${itemId}/`),

  // Mark PO as SENT (move from DRAFT → SENT)
  markSent:        (id)             => api.post(`/purchases/${id}/mark-sent/`),

  // Mark PO as RECEIVED — updates raw material stock automatically
  markReceived:    (id, data)       => api.post(`/purchases/${id}/mark-received/`, data),

  // Cancel a purchase order
  cancel:          (id)             => api.post(`/purchases/${id}/cancel/`),

  // Auto-create draft POs from supply plan shortfalls (one PO per supplier)
  fromSupplyPlan:  (data)           => api.post("/purchases/from-supply-plan/", data),
};
