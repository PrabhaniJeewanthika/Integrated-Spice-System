import api from "./client";

export const productionApi = {
  list: () => api.get("/production/"),
  create: (data) => api.post("/production/", data),
  advanceStage: (id, data) => api.post(`/production/${id}/advance-stage/`, data),
  cancel: (id) => api.post(`/production/${id}/cancel/`),
};
