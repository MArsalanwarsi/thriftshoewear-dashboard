import { configureStore } from "@reduxjs/toolkit";
import adminReducer from "./slices/adminSlice";
import authReducer from "./slices/authSlice";
import dashboardDataReducer from "./slices/dashboardDataSlice";
import themeReducer from "./slices/themeSlice";

export const store = configureStore({
  reducer: {
    auth: authReducer,
    admin: adminReducer,
    theme: themeReducer,
    dashboardData: dashboardDataReducer,
  },
});

export default store;
