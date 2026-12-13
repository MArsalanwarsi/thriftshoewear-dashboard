import { createSlice } from "@reduxjs/toolkit";
import {
  authInitialState,
  bindAuthExtraReducers,
  clearAuthErrorReducer,
  hydrateAuthReducer,
  logoutReducer,
} from "../reducers/authReducer";
import {
  fetchMe,
  forgotPassword,
  loginUser,
  logoutRemote,
  registerDashboardUser,
  resetPassword,
  verifyEmail,
} from "../services/authService";

const authSlice = createSlice({
  name: "auth",
  initialState: authInitialState,
  reducers: {
    hydrateAuth: hydrateAuthReducer,
    logout: logoutReducer,
    clearAuthError: clearAuthErrorReducer,
  },
  extraReducers: bindAuthExtraReducers,
});

export const { hydrateAuth, logout, clearAuthError } = authSlice.actions;
export {
  fetchMe,
  forgotPassword,
  loginUser,
  logoutRemote,
  registerDashboardUser,
  resetPassword,
  verifyEmail,
};
export default authSlice.reducer;
