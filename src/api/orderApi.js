import { createApiClient, dedupedGet, encodeSegment } from "./client";

export const orderClient = createApiClient("/orders");

export const orderApi = {
  getOrders: (params = {}, token) => dedupedGet(orderClient, "", { params, token }),
  getRecentOrders: (params = { sort: "-createdAt", limit: 5 }, token) =>
    dedupedGet(orderClient, "", { params, token }),
  getOrder: (id, token) => dedupedGet(orderClient, `/${encodeSegment(id)}`, { token }),
  updateOrderStatus: (id, body, token) =>
    orderClient.patch(`/${encodeSegment(id)}/status`, body, { token }),
};

export default orderApi;
