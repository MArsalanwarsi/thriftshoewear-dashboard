import { createApiClient, dedupedGet, encodeSegment } from "./client";

export const authClient = createApiClient("/auth");
export const usersClient = createApiClient("/users");

export const userApi = {
  // Dashboard Auth
  login: (credentials) => authClient.post("/login", credentials),
  getMe: (token) => dedupedGet(authClient, "/me", { token }),
  logout: () => authClient.post("/logout"),
  getSessions: (token) => authClient.get("/sessions", { token }),
  revokeSession: (sessionId, token) =>
    authClient.delete(`/sessions/${encodeSegment(sessionId)}`, { token }),
  revokeOtherSessions: (token) => authClient.post("/sessions/revoke-others", {}, { token }),
  registerDashboardUser: (payload) => authClient.post("/dashboard-register", payload),
  forgotPassword: (payload) => authClient.post("/forgot-password", payload),
  resetPassword: ({ token, password }) =>
    authClient.patch(`/reset-password/${encodeSegment(token)}`, { password }),
  verifyEmail: (token) => dedupedGet(authClient, `/verify-email/${encodeSegment(token)}`),

  // Admin User Management
  getUsers: (params = {}, token) => dedupedGet(usersClient, "", { params, token }),
  updateUser: (id, body, token) => usersClient.patch(`/${encodeSegment(id)}`, body, { token }),
  deleteUser: (id, { permanent = false } = {}, token) =>
    usersClient.delete(`/${encodeSegment(id)}`, {
      params: permanent ? { permanent: "true" } : undefined,
      token,
    }),
  restoreUser: (id, token) => usersClient.patch(`/${encodeSegment(id)}/restore`, {}, { token }),
  approveDashboardAccess: (id, body, token) =>
    usersClient.patch(`/${encodeSegment(id)}/approve-dashboard-access`, body, { token }),
  rejectDashboardAccess: (id, body, token) =>
    usersClient.patch(`/${encodeSegment(id)}/reject-dashboard-access`, body, { token }),
};

export default userApi;
