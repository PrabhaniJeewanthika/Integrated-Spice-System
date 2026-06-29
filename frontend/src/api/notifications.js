import api from "./client";

export const notificationsApi = {
  list:             (params)  => api.get("/notifications/", { params }),
  unreadCount:      ()        => api.get("/notifications/unread-count/"),
  markRead:         (id)      => api.post(`/notifications/${id}/mark-read/`),
  markAllRead:      ()        => api.post("/notifications/mark-all-read/"),
  remove:           (id)      => api.delete(`/notifications/${id}/`),

  // System scanners
  scanLowStock:     ()        => api.post("/notifications/scan-low-stock/"),
  scanProduction:   ()        => api.post("/notifications/scan-production/"),
  scanSupplier:     ()        => api.post("/notifications/scan-supplier/"),
  scanPredictions:  ()        => api.post("/notifications/scan-predictions/"),

  // Center stats
  centerStats:      ()        => api.get("/notifications/center-stats/"),

  // SMS
  smsStats:         ()        => api.get("/notifications/sms-stats/"),
  sendSupplierSms:  (data)    => api.post("/notifications/send-supplier-sms/", data),
  sendInternalSms:  (data)    => api.post("/notifications/send-internal-sms/", data),
  sendSms: (materialId, requiredQty, phoneOverride) =>
    api.post("/notifications/send-sms/", {
      material_id:   materialId,
      required_qty:  requiredQty,
      ...(phoneOverride ? { phone_override: phoneOverride } : {}),
    }),

  // Email
  sendEmail:        (data)    => api.post("/notifications/send-email/", data),
};
