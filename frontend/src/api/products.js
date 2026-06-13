import api from "./client";

export const productsApi = {
  list: () => api.get("/products/"),
  create: (data) => api.post("/products/", data),
  update: (id, data) => api.patch(`/products/${id}/`, data),
  remove: (id) => api.delete(`/products/${id}/`),
  addRecipeItem: (id, data) => api.post(`/products/${id}/recipe/`, data),
  deleteRecipeItem: (id, itemId) => api.delete(`/products/${id}/recipe/${itemId}/`),
};
