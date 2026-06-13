import api from "./client";

export const notificationsApi = {
  list:         (params)  => api.get("/notifications/", { params }),
  unreadCount:  ()        => api.get("/notifications/unread-count/"),
  markRead:     (id)      => api.post(`/notifications/${id}/mark-read/`),
  markAllRead:  ()        => api.post("/notifications/mark-all-read/"),
  scanLowStock: ()        => api.post("/notifications/scan-low-stock/"),
  sendSms:      (materialId, requiredQty) =>
    api.post("/notifications/send-sms/", { material_id: materialId, required_qty: requiredQty }),
  remove:       (id)      => api.delete(`/notifications/${id}/`),
};
