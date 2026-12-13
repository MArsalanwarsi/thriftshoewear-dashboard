import { broadcastAuthEvent, purgeLegacyAuthStorage, setInMemoryCsrfToken } from "@/api/client";
import {
  fetchMe,
  forgotPassword,
  loginUser,
  logoutRemote,
  registerDashboardUser,
  resetPassword,
  verifyEmail,
} from "../services/authService";

export const authInitialState = {
  token: null,
  user: null,
  hydrated: false,
  status: "idle",
  error: null,
  message: null,
};

export const hydrateAuthReducer = () => {
  purgeLegacyAuthStorage();
};

export const logoutReducer = (state) => {
  state.token = null;
  state.user = null;
  state.hydrated = true;
  state.status = "idle";
  state.error = null;
  state.message = null;
  purgeLegacyAuthStorage();
  setInMemoryCsrfToken("");
  broadcastAuthEvent("logout");
};

export const clearAuthErrorReducer = (state) => {
  state.status = "idle";
  state.error = null;
  state.message = null;
};

const pendingMessageActions = [
  registerDashboardUser.pending.type,
  forgotPassword.pending.type,
  resetPassword.pending.type,
  verifyEmail.pending.type,
];

const fulfilledMessageActions = [
  registerDashboardUser.fulfilled.type,
  forgotPassword.fulfilled.type,
  resetPassword.fulfilled.type,
  verifyEmail.fulfilled.type,
];

const rejectedMessageActions = [
  registerDashboardUser.rejected.type,
  forgotPassword.rejected.type,
  resetPassword.rejected.type,
  verifyEmail.rejected.type,
];

export const bindAuthExtraReducers = (builder) => {
  builder
    .addCase(loginUser.pending, (state) => {
      state.status = "loading";
      state.error = null;
      state.message = null;
    })
    .addCase(loginUser.fulfilled, (state, action) => {
      state.status = "succeeded";
      state.hydrated = true;
      state.token = action.payload.token;
      state.user = action.payload.user;
      purgeLegacyAuthStorage();
      broadcastAuthEvent("login");
    })
    .addCase(loginUser.rejected, (state, action) => {
      state.status = "failed";
      state.error = action.error.message;
    })
    .addCase(fetchMe.fulfilled, (state, action) => {
      state.hydrated = true;
      state.token = action.payload.token;
      state.user = action.payload.user;
    })
    .addCase(fetchMe.rejected, (state) => {
      state.hydrated = true;
      state.token = null;
      state.user = null;
      purgeLegacyAuthStorage();
    })
    .addCase(logoutRemote.fulfilled, (state) => {
      state.token = null;
      state.user = null;
      state.hydrated = true;
      state.status = "idle";
      state.error = null;
      state.message = null;
    })
    .addMatcher(
      (action) => pendingMessageActions.includes(action.type),
      (state) => {
        state.status = "loading";
        state.error = null;
        state.message = null;
      },
    )
    .addMatcher(
      (action) => fulfilledMessageActions.includes(action.type),
      (state, action) => {
        state.status = "succeeded";
        state.message = action.payload.message;
      },
    )
    .addMatcher(
      (action) => rejectedMessageActions.includes(action.type),
      (state, action) => {
        state.status = "failed";
        state.error = action.error.message;
      },
    );
};
