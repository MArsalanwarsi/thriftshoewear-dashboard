import { createApiClient, dedupedGet, encodeSegment } from "./client";

export const logClient = createApiClient("/logs");

export const logApi = {
  getLogs: (params = {}, token) => dedupedGet(logClient, "", { params, token }),
  resolveLog: (id, body = {}, token) =>
    logClient.patch(`/${encodeSegment(id)}/resolve`, body, { token }),
  deleteLog: (id, body = {}, token) =>
    logClient.delete(`/${encodeSegment(id)}`, { data: body, token }),
  clearLogs: (body = {}, token) => logClient.delete("", { data: body, token }),
  reportClientLog: (payload, config = {}) => logClient.post("/client", payload, config),
};

export default logApi;
