import { createSlice } from "@reduxjs/toolkit";
import {
  bindDashboardDataExtraReducers,
  dashboardDataInitialState,
  resetDashboardDataReducer,
} from "../reducers/dashboardDataReducer";
import { logout } from "./authSlice";

const dashboardDataSlice = createSlice({
  name: "dashboardData",
  initialState: dashboardDataInitialState,
  reducers: {
    resetDashboardData: resetDashboardDataReducer,
  },
  extraReducers: (builder) => bindDashboardDataExtraReducers(builder, { logoutAction: logout }),
});

export const { resetDashboardData } = dashboardDataSlice.actions;
export default dashboardDataSlice.reducer;
