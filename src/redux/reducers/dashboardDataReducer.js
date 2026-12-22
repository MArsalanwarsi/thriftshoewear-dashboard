import {
  buildQueryKey,
  createCategory,
  deleteCategory,
  deleteFeedback,
  fetchCategories,
  fetchDashboardSummary,
  fetchFeatures,
  fetchFeedbacks,
  fetchOrdersList,
  fetchProductsList,
  fetchRecentOrders,
  fetchSiteSettings,
  fetchUsersList,
  restoreCategory,
  updateCategory,
  updateFeatures,
  updateFeedback,
  updateSiteSettings,
} from "../services/dashboardDataService";
import { fetchMe } from "../services/authService";

const createEmptyEntry = () => ({
  data: undefined,
  status: "idle",
  error: null,
  fulfilledTimeStamp: undefined,
});

const createInitialVersions = () => ({
  dashboard: 0,
  recentOrders: 0,
  settings: 0,
  features: 0,
  categories: 0,
  feedbacks: 0,
  products: 0,
  orders: 0,
  users: 0,
});

export const dashboardDataInitialState = {
  dashboard: createEmptyEntry(),
  settings: createEmptyEntry(),
  features: createEmptyEntry(),
  recentOrders: {},
  categories: {},
  feedbacks: {},
  feedbackSnapshots: {},
  products: {},
  orders: {},
  users: {},
  versions: createInitialVersions(),
};

const MAX_CACHE_ENTRIES = 30;

const pruneOldestCacheKey = (bucket) => {
  const keys = Object.keys(bucket);
  if (keys.length > MAX_CACHE_ENTRIES) {
    delete bucket[keys[0]];
  }
};

const bindKeyedQueryCases = (builder, thunk, bucketKey) => {
  builder
    .addCase(thunk.pending, (state, action) => {
      const key = buildQueryKey(action.meta.arg);
      const prev = state[bucketKey][key] || createEmptyEntry();
      state[bucketKey][key] = {
        ...prev,
        status: "loading",
        error: null,
      };
      pruneOldestCacheKey(state[bucketKey]);
    })
    .addCase(thunk.fulfilled, (state, action) => {
      const { key, data } = action.payload;
      state[bucketKey][key] = {
        data,
        status: "succeeded",
        error: null,
        fulfilledTimeStamp: Date.now(),
      };
      pruneOldestCacheKey(state[bucketKey]);
    })
    .addCase(thunk.rejected, (state, action) => {
      const key = buildQueryKey(action.meta.arg);
      const prev = state[bucketKey][key] || createEmptyEntry();
      state[bucketKey][key] = {
        ...prev,
        status: "failed",
        error: { message: action.error?.message || "Request failed" },
      };
    });
};

const bindSingletonQueryCases = (builder, thunk, entryKey) => {
  builder
    .addCase(thunk.pending, (state) => {
      state[entryKey] = {
        ...state[entryKey],
        status: "loading",
        error: null,
      };
    })
    .addCase(thunk.fulfilled, (state, action) => {
      state[entryKey] = {
        data: action.payload,
        status: "succeeded",
        error: null,
        fulfilledTimeStamp: Date.now(),
      };
    })
    .addCase(thunk.rejected, (state, action) => {
      state[entryKey] = {
        ...state[entryKey],
        status: "failed",
        error: { message: action.error?.message || "Request failed" },
      };
    });
};

const snapshotFeedbackEntries = (state, requestId) => {
  const snapshot = {};
  for (const [key, entry] of Object.entries(state.feedbacks)) {
    const list = entry?.data?.data?.feedbacks;
    if (Array.isArray(list)) {
      snapshot[key] = list.map((item) => ({ ...item }));
    }
  }
  state.feedbackSnapshots[requestId] = snapshot;
};

const restoreFeedbackSnapshot = (state, requestId) => {
  const snapshot = state.feedbackSnapshots[requestId];
  if (!snapshot) return;
  for (const [key, list] of Object.entries(snapshot)) {
    if (state.feedbacks[key]?.data?.data) {
      state.feedbacks[key].data.data.feedbacks = list;
    }
  }
  delete state.feedbackSnapshots[requestId];
};

export const resetDashboardDataReducer = (state) => {
  state.dashboard = createEmptyEntry();
  state.settings = createEmptyEntry();
  state.features = createEmptyEntry();
  state.recentOrders = {};
  state.categories = {};
  state.feedbacks = {};
  state.feedbackSnapshots = {};
  state.products = {};
  state.orders = {};
  state.users = {};
  state.versions = createInitialVersions();
};

export const bindDashboardDataExtraReducers = (builder, { logoutAction }) => {
  bindSingletonQueryCases(builder, fetchDashboardSummary, "dashboard");
  bindSingletonQueryCases(builder, fetchSiteSettings, "settings");
  bindSingletonQueryCases(builder, fetchFeatures, "features");
  bindKeyedQueryCases(builder, fetchRecentOrders, "recentOrders");
  bindKeyedQueryCases(builder, fetchCategories, "categories");
  bindKeyedQueryCases(builder, fetchFeedbacks, "feedbacks");
  bindKeyedQueryCases(builder, fetchProductsList, "products");
  bindKeyedQueryCases(builder, fetchOrdersList, "orders");
  bindKeyedQueryCases(builder, fetchUsersList, "users");

  builder
    .addCase(updateSiteSettings.fulfilled, (state, action) => {
      state.settings = {
        data: action.payload,
        status: "succeeded",
        error: null,
        fulfilledTimeStamp: Date.now(),
      };
      state.versions.settings += 1;
      state.versions.features += 1;
    })
    .addCase(updateFeatures.fulfilled, (state, action) => {
      state.features = {
        data: action.payload,
        status: "succeeded",
        error: null,
        fulfilledTimeStamp: Date.now(),
      };
      state.versions.features += 1;
      state.versions.settings += 1;
    })
    .addCase(createCategory.fulfilled, (state) => {
      state.versions.categories += 1;
      state.versions.dashboard += 1;
    })
    .addCase(updateCategory.fulfilled, (state) => {
      state.versions.categories += 1;
    })
    .addCase(deleteCategory.fulfilled, (state) => {
      state.versions.categories += 1;
      state.versions.dashboard += 1;
    })
    .addCase(restoreCategory.fulfilled, (state) => {
      state.versions.categories += 1;
      state.versions.dashboard += 1;
    })
    .addCase(updateFeedback.pending, (state, action) => {
      const { id, body } = action.meta.arg || {};
      snapshotFeedbackEntries(state, action.meta.requestId);
      for (const entry of Object.values(state.feedbacks)) {
        const list = entry?.data?.data?.feedbacks;
        if (!Array.isArray(list)) continue;
        const row = list.find((item) => item?._id === id);
        if (row && body) Object.assign(row, body);
      }
    })
    .addCase(updateFeedback.fulfilled, (state, action) => {
      delete state.feedbackSnapshots[action.meta.requestId];
      state.versions.feedbacks += 1;
    })
    .addCase(updateFeedback.rejected, (state, action) => {
      restoreFeedbackSnapshot(state, action.meta.requestId);
    })
    .addCase(deleteFeedback.pending, (state, action) => {
      const id = action.meta.arg;
      snapshotFeedbackEntries(state, action.meta.requestId);
      for (const entry of Object.values(state.feedbacks)) {
        if (Array.isArray(entry?.data?.data?.feedbacks)) {
          entry.data.data.feedbacks = entry.data.data.feedbacks.filter((item) => item?._id !== id);
        }
      }
    })
    .addCase(deleteFeedback.fulfilled, (state, action) => {
      delete state.feedbackSnapshots[action.meta.requestId];
      state.versions.feedbacks += 1;
    })
    .addCase(deleteFeedback.rejected, (state, action) => {
      restoreFeedbackSnapshot(state, action.meta.requestId);
    })
    .addCase(logoutAction, (state) => {
      resetDashboardDataReducer(state);
    })
    .addCase(fetchMe.rejected, (state) => {
      resetDashboardDataReducer(state);
    });
};
