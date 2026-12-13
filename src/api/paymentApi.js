import { createApiClient, dedupedGet, encodeSegment } from "./client";

export const paymentClient = createApiClient("/payments");

export const paymentApi = {
  getPayments: (params = {}, token) => dedupedGet(paymentClient, "", { params, token }),
  markPaid: (id, body, token) => paymentClient.patch(`/${encodeSegment(id)}/paid`, body, { token }),
  rejectPayment: (id, body, token) =>
    paymentClient.patch(`/${encodeSegment(id)}/reject`, body, { token }),
  verifyPayment: (id, body, token) =>
    paymentClient.patch(`/${encodeSegment(id)}/verify`, body, { token }),
  attachProof: (id, body, token) =>
    paymentClient.post(`/${encodeSegment(id)}/proofs`, body, { token }),
};

export default paymentApi;
