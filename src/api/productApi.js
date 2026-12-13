import { createApiClient, dedupedGet, encodeSegment } from "./client";

export const productClient = createApiClient("/products");

export const productApi = {
  getProducts: (params = {}, token) => dedupedGet(productClient, "", { params, token }),
  getProduct: (id, token) => dedupedGet(productClient, `/${encodeSegment(id)}`, { token }),
  createProduct: (body, token) => productClient.post("", body, { token }),
  updateProduct: (id, body, token) => productClient.patch(`/${encodeSegment(id)}`, body, { token }),
  updateFlags: (id, body, token) =>
    productClient.patch(`/${encodeSegment(id)}/flags`, body, { token }),
  getDeletionImpact: (id, token) =>
    dedupedGet(productClient, `/${encodeSegment(id)}/deletion-impact`, { token }),
  deleteProduct: (id, params = {}, token) =>
    productClient.delete(`/${encodeSegment(id)}`, { params, token }),
  restoreProduct: (id, token) =>
    productClient.patch(`/${encodeSegment(id)}/restore`, {}, { token }),
};

export default productApi;
