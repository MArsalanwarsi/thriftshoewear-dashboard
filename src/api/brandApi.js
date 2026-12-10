import { createApiClient, dedupedGet, encodeSegment } from "./client"

export const brandClient = createApiClient("/brands")

export const brandApi = {
  getBrands: (params = {}, token) => dedupedGet(brandClient, "", { params, token }),
  createBrand: (body, token) => brandClient.post("", body, { token }),
  updateBrand: (id, body, token) =>
    brandClient.patch(`/${encodeSegment(id)}`, body, { token }),
  deleteBrand: (id, token) => brandClient.delete(`/${encodeSegment(id)}`, { token }),
  restoreBrand: (id, token) =>
    brandClient.patch(`/${encodeSegment(id)}/restore`, {}, { token }),
}

export default brandApi
