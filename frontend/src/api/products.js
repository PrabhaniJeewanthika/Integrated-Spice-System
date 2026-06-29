import api from "./client";

const multipart = { headers: { "Content-Type": "multipart/form-data" } };

export const productsApi = {
  list:             ()            => api.get("/products/"),
  create:           (data)        => api.post("/products/", data, data instanceof FormData ? multipart : {}),
  update:           (id, data)    => api.patch(`/products/${id}/`, data, data instanceof FormData ? multipart : {}),
  remove:           (id)          => api.delete(`/products/${id}/`),
  forceRemove:      (id)          => api.delete(`/products/${id}/?force=true`),
  uploadImage:      (id, file)    => {
    const fd = new FormData();
    fd.append("image", file);
    return api.post(`/products/${id}/image/`, fd, multipart);
  },
  removeImage:      (id)          => api.delete(`/products/${id}/image/remove/`),
  addRecipeItem:    (id, data)    => api.post(`/products/${id}/recipe/`, data),
  deleteRecipeItem: (id, itemId)  => api.delete(`/products/${id}/recipe/${itemId}/`),
  adjustStock:      (id, data)    => api.post(`/products/${id}/adjust-stock/`, data),
  performance:      (days = 30)   => api.get(`/products/performance/?days=${days}`),
};
