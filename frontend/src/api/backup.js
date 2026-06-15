import api from "./client";

export const backupApi = {
  create:          (data)      => api.post("/backup/create/", data),
  list:            (params)    => api.get("/backup/list/", { params }),
  detail:          (id)        => api.get(`/backup/${id}/`),
  remove:          (id)        => api.delete(`/backup/${id}/`),
  restore:         (id, data)  => api.post(`/backup/${id}/restore/`, data),
  download:        (id, filename) => api.get(`/backup/${id}/download/`, { responseType: "blob" })
    .then(r => {
      const url = URL.createObjectURL(r.data);
      const a   = Object.assign(document.createElement("a"), { href: url, download: filename || `backup_${id}.zip` });
      a.click();
      URL.revokeObjectURL(url);
    }),
  getSchedule:     ()          => api.get("/backup/schedule/"),
  updateSchedule:  (data)      => api.put("/backup/schedule/", data),
  storageStats:    ()          => api.get("/backup/storage/"),
  cloudTest:       ()          => api.post("/backup/cloud-test/"),
  disasterRecover: (formData)  => api.post("/backup/disaster-recovery/", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  }),
};
