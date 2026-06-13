import api from "./client";

export const predictionsApi = {
  list: () => api.get("/predictions/"),
  run: (data) => api.post("/predictions/run/", data),
  recordActual: (id, actual_qty) => api.patch(`/predictions/${id}/actual/`, { actual_qty }),
};
