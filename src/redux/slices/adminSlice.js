import { createSlice } from "@reduxjs/toolkit";
import {
  adminInitialState,
  bindAdminExtraReducers,
  clearMutationReducer,
} from "../reducers/adminReducer";
import {
  createRecord,
  deleteRecord,
  fetchDashboard,
  fetchResource,
  fetchSettings,
  runRecordAction,
  updateRecord,
  updateSettings,
} from "../services/adminService";
import { logout } from "./authSlice";

const adminSlice = createSlice({
  name: "admin",
  initialState: adminInitialState,
  reducers: {
    clearMutation: clearMutationReducer,
  },
  extraReducers: (builder) => bindAdminExtraReducers(builder, { logoutAction: logout }),
});

export const { clearMutation } = adminSlice.actions;
export {
  createRecord,
  deleteRecord,
  fetchDashboard,
  fetchResource,
  fetchSettings,
  runRecordAction,
  updateRecord,
  updateSettings,
};
export default adminSlice.reducer;
