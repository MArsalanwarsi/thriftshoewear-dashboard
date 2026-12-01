import { configureStore } from "@reduxjs/toolkit"
import { setupListeners } from "@reduxjs/toolkit/query"
import authReducer from "./authSlice"
import adminReducer from "./adminSlice"
import themeReducer from "./themeSlice"
import { dashboardApi } from "./api/dashboardApi"

export const store = configureStore({
  reducer: {
    auth: authReducer,
    admin: adminReducer,
    theme: themeReducer,
    [dashboardApi.reducerPath]: dashboardApi.reducer,
  },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware().concat(dashboardApi.middleware),
})

setupListeners(store.dispatch)
