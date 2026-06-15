import api from "./client";

export const barcodesApi = {
  list:     (params)        => api.get("/barcodes/", { params }),
  retrieve: (id)            => api.get(`/barcodes/${id}/`),
  remove:   (id)            => api.delete(`/barcodes/${id}/`),
  scan:     (data)          => api.post("/barcodes/scan/", data),
  validate: (barcode_value) => api.post("/barcodes/validate/", { barcode_value }),
  stats:    ()              => api.get("/barcodes/stats/"),
  catalog:  ()              => api.get("/barcodes/catalog/"),
};
