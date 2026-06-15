import api from "./client";

export const productionApi = {
  list:         ()            => api.get("/production/"),
  create:       (data)        => api.post("/production/", data),
  update:       (id, data)    => api.patch(`/production/${id}/`, data),
  remove:       (id)          => api.delete(`/production/${id}/`),
  advanceStage: (id, data)    => api.post(`/production/${id}/advance-stage/`, data),
  cancel:       (id)          => api.post(`/production/${id}/cancel/`),
  qualityCheck: (id, data)    => api.post(`/production/${id}/quality-check/`, data),
  stats:        ()            => api.get("/production/stats/"),
  schedule:     (year, month) => api.get(`/production/schedule/?year=${year}&month=${month}`),
  consumption:  (days = 30)   => api.get(`/production/consumption/?days=${days}`),
};
