import { createAsyncThunk } from "@reduxjs/toolkit";
import { userApi } from "@/api/userApi";
import { broadcastAuthEvent, purgeLegacyAuthStorage, setInMemoryCsrfToken } from "@/api/client";

const assertAdmin = (user) => {
  if (user?.role !== "admin" && user?.role !== "superAdmin") {
    throw new Error("Only admin and super admin accounts can access this dashboard");
  }
};

export const loginUser = createAsyncThunk("auth/login", async (credentials) => {
  const response = await userApi.login(credentials);

  const user = response.data?.user || response.user;
  assertAdmin(user);

  if (response.data?.csrfToken) {
    setInMemoryCsrfToken(response.data.csrfToken);
  }

  return {
    token: response.data?.token || response.token || "cookie-session",
    user,
  };
});

export const fetchMe = createAsyncThunk("auth/me", async (_, { getState }) => {
  const currentToken = getState().auth.token;
  const token = currentToken && currentToken !== "cookie-session" ? currentToken : undefined;
  const response = await userApi.getMe(token);
  const user = response.data?.user || response.user;
  assertAdmin(user);
  return {
    user,
    token: currentToken || "cookie-session",
  };
});

export const logoutRemote = createAsyncThunk("auth/logoutRemote", async () => {
  try {
    await userApi.logout();
  } catch {
    // Clear local in-memory state even if offline
  } finally {
    purgeLegacyAuthStorage();
    setInMemoryCsrfToken("");
    broadcastAuthEvent("logout");
  }
  return null;
});

export const registerDashboardUser = createAsyncThunk("auth/dashboardRegister", async (payload) =>
  userApi.registerDashboardUser(payload),
);

export const forgotPassword = createAsyncThunk("auth/forgotPassword", async (payload) =>
  userApi.forgotPassword(payload),
);

export const resetPassword = createAsyncThunk("auth/resetPassword", async ({ token, password }) =>
  userApi.resetPassword({ token, password }),
);

export const verifyEmail = createAsyncThunk("auth/verifyEmail", async (token) =>
  userApi.verifyEmail(token),
);
