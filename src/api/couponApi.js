import { createApiClient, dedupedGet, encodeSegment } from "./client"

export const couponClient = createApiClient("/coupons")

export const couponApi = {
  getCoupons: (params = {}, token) => dedupedGet(couponClient, "", { params, token }),
  createCoupon: (body, token) => couponClient.post("", body, { token }),
  updateCoupon: (id, body, token) => couponClient.patch(`/${encodeSegment(id)}`, body, { token }),
  deleteCoupon: (id, token) => couponClient.delete(`/${encodeSegment(id)}`, { token }),
  restoreCoupon: (id, token) => couponClient.patch(`/${encodeSegment(id)}/restore`, {}, { token }),
  getCouponUsages: (params = {}, token) =>
    dedupedGet(couponClient, "/usages", { params, token }),
}

export default couponApi
