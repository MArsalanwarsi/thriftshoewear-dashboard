import { createAsyncThunk } from "@reduxjs/toolkit";
import { categoryApi } from "@/api/categoryApi";
import { feedbackApi } from "@/api/feedbackApi";
import { orderApi } from "@/api/orderApi";
import { productApi } from "@/api/productApi";
import { siteApi } from "@/api/siteApi";
import { userApi } from "@/api/userApi";

const tokenFromState = (getState) => getState()?.auth?.token;

export const buildQueryKey = (params = {}) => {
  if (!params || typeof params !== "object") return "{}";
  const entries = Object.entries(params)
    .filter(([, value]) => value !== undefined && value !== null && value !== "")
    .sort(([a], [b]) => a.localeCompare(b));
  return JSON.stringify(Object.fromEntries(entries));
};

export const fetchDashboardSummary = createAsyncThunk(
  "dashboardData/fetchDashboardSummary",
  async (_, { getState }) => siteApi.getDashboard(tokenFromState(getState)),
);

export const fetchRecentOrders = createAsyncThunk(
  "dashboardData/fetchRecentOrders",
  async (params = { sort: "-createdAt", limit: 5 }, { getState }) => {
    const resolvedParams = params || { sort: "-createdAt", limit: 5 };
    const response = await orderApi.getRecentOrders(resolvedParams, tokenFromState(getState));
    return { key: buildQueryKey(resolvedParams), data: response };
  },
);

export const fetchSiteSettings = createAsyncThunk(
  "dashboardData/fetchSiteSettings",
  async (_, { getState }) => siteApi.getSettings(tokenFromState(getState)),
);

export const updateSiteSettings = createAsyncThunk(
  "dashboardData/updateSiteSettings",
  async (body, { getState }) => siteApi.updateSettings(body, tokenFromState(getState)),
);

export const fetchFeatures = createAsyncThunk(
  "dashboardData/fetchFeatures",
  async (_, { getState }) => siteApi.getFeatures(tokenFromState(getState)),
);

export const updateFeatures = createAsyncThunk(
  "dashboardData/updateFeatures",
  async ({ password, key, active, features }, { getState }) =>
    siteApi.updateFeatures({ password, key, active, features }, tokenFromState(getState)),
);

export const fetchCategories = createAsyncThunk(
  "dashboardData/fetchCategories",
  async (params = {}, { getState }) => {
    const resolvedParams = params || {};
    const response = await categoryApi.getCategories(resolvedParams, tokenFromState(getState));
    return { key: buildQueryKey(resolvedParams), data: response };
  },
);

export const createCategory = createAsyncThunk(
  "dashboardData/createCategory",
  async (body, { getState }) => categoryApi.createCategory(body, tokenFromState(getState)),
);

export const updateCategory = createAsyncThunk(
  "dashboardData/updateCategory",
  async ({ id, body }, { getState }) =>
    categoryApi.updateCategory(id, body, tokenFromState(getState)),
);

export const deleteCategory = createAsyncThunk(
  "dashboardData/deleteCategory",
  async ({ id, force = false }, { getState }) => {
    const response = await categoryApi.deleteCategory(id, { force }, tokenFromState(getState));
    return { id, force, response };
  },
);

export const restoreCategory = createAsyncThunk(
  "dashboardData/restoreCategory",
  async (id, { getState }) => categoryApi.restoreCategory(id, tokenFromState(getState)),
);

export const fetchProductsList = createAsyncThunk(
  "dashboardData/fetchProductsList",
  async (params = {}, { getState }) => {
    const resolvedParams = params || {};
    const response = await productApi.getProducts(resolvedParams, tokenFromState(getState));
    return { key: buildQueryKey(resolvedParams), data: response };
  },
);

export const fetchOrdersList = createAsyncThunk(
  "dashboardData/fetchOrdersList",
  async (params = {}, { getState }) => {
    const resolvedParams = params || {};
    const response = await orderApi.getOrders(resolvedParams, tokenFromState(getState));
    return { key: buildQueryKey(resolvedParams), data: response };
  },
);

export const fetchUsersList = createAsyncThunk(
  "dashboardData/fetchUsersList",
  async (params = {}, { getState }) => {
    const resolvedParams = params || {};
    const response = await userApi.getUsers(resolvedParams, tokenFromState(getState));
    return { key: buildQueryKey(resolvedParams), data: response };
  },
);

export const fetchFeedbacks = createAsyncThunk(
  "dashboardData/fetchFeedbacks",
  async (params = {}, { getState }) => {
    const resolvedParams = params || {};
    const response = await feedbackApi.getFeedbacks(resolvedParams, tokenFromState(getState));
    return { key: buildQueryKey(resolvedParams), data: response };
  },
);

export const updateFeedback = createAsyncThunk(
  "dashboardData/updateFeedback",
  async ({ id, body }, { getState }) =>
    feedbackApi.updateFeedback(id, body, tokenFromState(getState)),
);

export const deleteFeedback = createAsyncThunk(
  "dashboardData/deleteFeedback",
  async (id, { getState }) => {
    const response = await feedbackApi.deleteFeedback(id, tokenFromState(getState));
    return { id, response };
  },
);
