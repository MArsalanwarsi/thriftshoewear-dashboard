import { createApiClient, dedupedGet } from "./client";

export const siteClient = createApiClient("/site");

export const siteApi = {
  getDashboard: (token) => dedupedGet(siteClient, "/dashboard", { token }),
  getSettings: (token) => dedupedGet(siteClient, "/settings", { token }),
  updateSettings: (body, token) => siteClient.patch("/settings", body, { token }),
  getFeatures: (token) => dedupedGet(siteClient, "/features", { token }),
  updateFeatures: ({ password, key, active, features }, token) =>
    siteClient.patch("/features", { password, key, active, features }, { token }),
  mintPreviewToken: (token) => siteClient.post("/preview-token", {}, { token }),
};

export default siteApi;
