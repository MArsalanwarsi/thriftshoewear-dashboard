import { createAsyncThunk } from "@reduxjs/toolkit";
import { apiRequest, encodeSegment } from "@/api/client";
import { siteApi } from "@/api/siteApi";
import { RESOURCE_CONFIG } from "@/config/resources";

const tokenFromState = (getState) => getState().auth.token;

export const fetchDashboard = createAsyncThunk("admin/fetchDashboard", async (_, { getState }) =>
  siteApi.getDashboard(tokenFromState(getState)),
);

export const fetchResource = createAsyncThunk(
  "admin/fetchResource",
  async ({ resource, params = {} }, { getState }) => {
    const config = RESOURCE_CONFIG[resource];
    const response = await apiRequest(config.endpoint, {
      token: tokenFromState(getState),
      params,
    });

    return {
      resource,
      items: response.data?.[config.dataKey] || [],
      data: response.data || {},
      meta: response.meta || null,
    };
  },
);

export const createRecord = createAsyncThunk(
  "admin/createRecord",
  async ({ resource, body }, { getState }) => {
    const config = RESOURCE_CONFIG[resource];
    const response = await apiRequest(config.endpoint, {
      method: "POST",
      body,
      token: tokenFromState(getState),
    });

    return { resource, response };
  },
);

export const updateRecord = createAsyncThunk(
  "admin/updateRecord",
  async ({ resource, id, body }, { getState }) => {
    const config = RESOURCE_CONFIG[resource];
    const response = await apiRequest(`${config.endpoint}/${encodeSegment(id)}`, {
      method: "PATCH",
      body,
      token: tokenFromState(getState),
    });

    return { resource, response };
  },
);

export const deleteRecord = createAsyncThunk(
  "admin/deleteRecord",
  async ({ resource, id }, { getState }) => {
    const config = RESOURCE_CONFIG[resource];
    await apiRequest(`${config.endpoint}/${encodeSegment(id)}`, {
      method: "DELETE",
      token: tokenFromState(getState),
    });

    return { resource, id };
  },
);

export const runRecordAction = createAsyncThunk(
  "admin/runRecordAction",
  async ({ resource, endpoint, method = "PATCH", body = {} }, { getState }) => {
    const response = await apiRequest(endpoint, {
      method,
      body,
      token: tokenFromState(getState),
    });

    return { resource, response };
  },
);

export const fetchSettings = createAsyncThunk("admin/fetchSettings", async (_, { getState }) =>
  siteApi.getSettings(tokenFromState(getState)),
);

export const updateSettings = createAsyncThunk("admin/updateSettings", async (body, { getState }) =>
  siteApi.updateSettings(body, tokenFromState(getState)),
);
