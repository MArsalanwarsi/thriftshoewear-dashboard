import { createApiClient, dedupedGet, encodeSegment } from "./client";

export const feedbackClient = createApiClient("/feedback");

export const feedbackApi = {
  getFeedbacks: (params = {}, token) => dedupedGet(feedbackClient, "", { params, token }),
  updateFeedback: (id, body, token) =>
    feedbackClient.patch(`/${encodeSegment(id)}`, body, { token }),
  deleteFeedback: (id, token) => feedbackClient.delete(`/${encodeSegment(id)}`, { token }),
};

export default feedbackApi;
