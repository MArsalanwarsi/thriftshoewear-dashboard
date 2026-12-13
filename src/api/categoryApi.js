import { createApiClient, dedupedGet, encodeSegment } from "./client";

export const categoryClient = createApiClient("/categories");

export const categoryApi = {
  getCategories: (params = {}, token) => dedupedGet(categoryClient, "", { params, token }),
  createCategory: (body, token) => categoryClient.post("", body, { token }),
  updateCategory: (id, body, token) =>
    categoryClient.patch(`/${encodeSegment(id)}`, body, { token }),
  deleteCategory: (id, { force = false } = {}, token) =>
    categoryClient.delete(`/${encodeSegment(id)}`, {
      params: force ? { force: "true" } : undefined,
      token,
    }),
  restoreCategory: (id, token) =>
    categoryClient.patch(`/${encodeSegment(id)}/restore`, {}, { token }),
};

export default categoryApi;
