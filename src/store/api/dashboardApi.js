import { createApi } from "@reduxjs/toolkit/query/react"
import { apiRequest } from "../../lib/api.js"
import { encodeSegment } from "../../lib/url.js"

const encodeQuerySegment = encodeSegment

const apiRequestBaseQuery = async ({ url, method = "GET", body, params } = {}, { getState }) => {
  try {
    const token = getState()?.auth?.token
    const data = await apiRequest(url, { method, body, params, token })
    return { data }
  } catch (err) {
    return {
      error: {
        status: err?.status || 500,
        data: err?.payload || { message: err?.message || "Request failed" },
        message: err?.message || "Request failed",
        code: err?.code,
      },
    }
  }
}

export const dashboardApi = createApi({
  reducerPath: "dashboardApi",
  baseQuery: apiRequestBaseQuery,
  keepUnusedDataFor: 120,
  refetchOnFocus: false,
  refetchOnReconnect: true,
  tagTypes: [
    "Dashboard",
    "Settings",
    "Features",
    "Categories",
    "Products",
    "Orders",
    "Users",
    "Coupons",
    "Payments",
    "Shipments",
    "Reviews",
    "Feedback",
    "SiteAssets",
    "Logs",
    "Media",
  ],
  endpoints: (builder) => ({
    getDashboard: builder.query({
      query: () => ({ url: "/site/dashboard" }),
      providesTags: ["Dashboard"],
    }),
    getRecentOrders: builder.query({
      query: (params = { sort: "-createdAt", limit: 5 }) => ({
        url: "/orders",
        params,
      }),
      providesTags: ["Orders"],
    }),
    getSettings: builder.query({
      query: () => ({ url: "/site/settings" }),
      providesTags: ["Settings"],
    }),
    updateSettings: builder.mutation({
      query: (body) => ({
        url: "/site/settings",
        method: "PATCH",
        body,
      }),
      invalidatesTags: ["Settings", "Features"],
    }),
    getFeatures: builder.query({
      query: () => ({ url: "/site/features" }),
      providesTags: ["Features"],
    }),
    updateFeatures: builder.mutation({
      query: ({ password, key, active, features }) => ({
        url: "/site/features",
        method: "PATCH",
        body: { password, key, active, features },
      }),
      invalidatesTags: ["Features", "Settings"],
    }),
    getCategories: builder.query({
      query: (params = {}) => ({
        url: "/categories",
        params,
      }),
      providesTags: ["Categories"],
    }),
    createCategory: builder.mutation({
      query: (body) => ({
        url: "/categories",
        method: "POST",
        body,
      }),
      invalidatesTags: ["Categories", "Dashboard"],
    }),
    updateCategory: builder.mutation({
      query: ({ id, body }) => ({
        url: `/categories/${encodeQuerySegment(id)}`,
        method: "PATCH",
        body,
      }),
      invalidatesTags: ["Categories"],
    }),
    deleteCategory: builder.mutation({
      query: ({ id, force = false }) => ({
        url: `/categories/${encodeQuerySegment(id)}`,
        method: "DELETE",
        params: force ? { force: "true" } : undefined,
      }),
      invalidatesTags: ["Categories", "Dashboard"],
    }),
    restoreCategory: builder.mutation({
      query: (id) => ({
        url: `/categories/${encodeQuerySegment(id)}/restore`,
        method: "PATCH",
        body: {},
      }),
      invalidatesTags: ["Categories", "Dashboard"],
    }),
    getProducts: builder.query({
      query: (params = {}) => ({ url: "/products", params }),
      providesTags: ["Products"],
    }),
    getOrders: builder.query({
      query: (params = {}) => ({ url: "/orders", params }),
      providesTags: ["Orders"],
    }),
    getUsers: builder.query({
      query: (params = {}) => ({ url: "/users", params }),
      providesTags: ["Users"],
    }),
    getFeedbacks: builder.query({
      query: (params = {}) => ({ url: "/feedback", params }),
      providesTags: ["Feedback"],
    }),
    updateFeedback: builder.mutation({
      query: ({ id, body }) => ({
        url: `/feedback/${encodeQuerySegment(id)}`,
        method: "PATCH",
        body,
      }),
      async onQueryStarted({ id, body }, { dispatch, getState, queryFulfilled }) {
        const entries = dashboardApi.util.selectInvalidatedBy(getState(), ["Feedback"])
        const patches = entries
          .filter((e) => e.endpointName === "getFeedbacks")
          .map((e) =>
            dispatch(
              dashboardApi.util.updateQueryData("getFeedbacks", e.originalArgs, (draft) => {
                const list = draft?.data?.feedbacks
                if (!Array.isArray(list)) return
                const row = list.find((item) => item?._id === id)
                if (row) Object.assign(row, body)
              })
            )
          )
        try {
          await queryFulfilled
        } catch {
          patches.forEach((p) => p.undo())
        }
      },
      invalidatesTags: ["Feedback"],
    }),
    deleteFeedback: builder.mutation({
      query: (id) => ({
        url: `/feedback/${encodeQuerySegment(id)}`,
        method: "DELETE",
      }),
      async onQueryStarted(id, { dispatch, getState, queryFulfilled }) {
        const entries = dashboardApi.util.selectInvalidatedBy(getState(), ["Feedback"])
        const patches = entries
          .filter((e) => e.endpointName === "getFeedbacks")
          .map((e) =>
            dispatch(
              dashboardApi.util.updateQueryData("getFeedbacks", e.originalArgs, (draft) => {
                if (Array.isArray(draft?.data?.feedbacks)) {
                  draft.data.feedbacks = draft.data.feedbacks.filter((item) => item?._id !== id)
                }
              })
            )
          )
        try {
          await queryFulfilled
        } catch {
          patches.forEach((p) => p.undo())
        }
      },
      invalidatesTags: ["Feedback"],
    }),
  }),
})

export const {
  useGetDashboardQuery,
  useGetRecentOrdersQuery,
  useGetSettingsQuery,
  useUpdateSettingsMutation,
  useGetFeaturesQuery,
  useUpdateFeaturesMutation,
  useGetCategoriesQuery,
  useCreateCategoryMutation,
  useUpdateCategoryMutation,
  useDeleteCategoryMutation,
  useRestoreCategoryMutation,
  useGetProductsQuery,
  useGetOrdersQuery,
  useGetUsersQuery,
  useGetFeedbacksQuery,
  useUpdateFeedbackMutation,
  useDeleteFeedbackMutation,
} = dashboardApi
