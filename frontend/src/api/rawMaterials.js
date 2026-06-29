import api from "./client";

export const rawMaterialsApi = {
  list:         ()         => api.get("/raw-materials/"),
  lowStock:     ()         => api.get("/raw-materials/low-stock/"),
  create:       (data)     => api.post("/raw-materials/", data),
  update:       (id, data) => api.patch(`/raw-materials/${id}/`, data),
  remove:       (id)       => api.delete(`/raw-materials/${id}/`),
  movements:    (id)       => api.get(`/raw-materials/${id}/movements/`),
  addMovement:  (id, data) => api.post(`/raw-materials/${id}/add-movement/`, data),
  allMovements: ()         => api.get("/raw-materials/all-movements/"),
};
