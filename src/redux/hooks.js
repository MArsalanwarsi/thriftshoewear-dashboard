"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { useDispatch, useSelector } from "react-redux"
import {
  buildQueryKey,
  createCategory,
  deleteCategory,
  deleteFeedback,
  fetchCategories,
  fetchDashboardSummary,
  fetchFeatures,
  fetchFeedbacks,
  fetchOrdersList,
  fetchProductsList,
  fetchRecentOrders,
  fetchSiteSettings,
  fetchUsersList,
  restoreCategory,
  updateCategory,
  updateFeatures,
  updateFeedback,
  updateSiteSettings,
} from "./services/dashboardDataService"

function useAsyncQuery(thunk, { bucket, keyed = false, versionKey } = {}, arg, options = {}) {
  const {
    skip = false,
    pollingInterval = 0,
    skipPollingIfUnfocused = false,
  } = options

  const dispatch = useDispatch()
  const argKey = keyed ? buildQueryKey(arg) : "__singleton__"
  const vKey = versionKey || bucket

  const entry = useSelector((state) => {
    const storeBucket = state.dashboardData?.[bucket]
    if (!keyed) return storeBucket
    return storeBucket?.[argKey]
  })
  const version = useSelector((state) => state.dashboardData?.versions?.[vKey] ?? 0)

  const argRef = useRef(arg)

  useEffect(() => {
    argRef.current = arg
  })

  const refetch = useCallback(() => {
    if (skip) return Promise.resolve()
    return dispatch(thunk(argRef.current))
  }, [dispatch, thunk, skip])

  useEffect(() => {
    if (skip) return undefined
    const promise = dispatch(thunk(argRef.current))
    return () => {
      if (typeof promise?.abort === "function") {
        promise.abort()
      }
    }
  }, [dispatch, thunk, skip, argKey, version])

  useEffect(() => {
    if (skip || !pollingInterval || pollingInterval <= 0) return undefined
    const id = window.setInterval(() => {
      if (
        skipPollingIfUnfocused &&
        typeof document !== "undefined" &&
        document.visibilityState === "hidden"
      ) {
        return
      }
      dispatch(thunk(argRef.current))
    }, pollingInterval)
    return () => window.clearInterval(id)
  }, [dispatch, thunk, skip, pollingInterval, skipPollingIfUnfocused])

  const isFetching = entry?.status === "loading"
  const isLoading = isFetching && entry?.data === undefined

  return {
    data: entry?.data,
    isLoading,
    isFetching,
    error: entry?.error || null,
    fulfilledTimeStamp: entry?.fulfilledTimeStamp,
    refetch,
  }
}

function useAsyncMutation(thunk) {
  const dispatch = useDispatch()
  const [state, setState] = useState({ isLoading: false, error: null })

  const trigger = useCallback(
    (arg) => {
      setState({ isLoading: true, error: null })
      const promise = dispatch(thunk(arg))
      Promise.resolve(promise)
        .then((res) => {
          if (res?.meta?.requestStatus === "rejected") {
            setState({ isLoading: false, error: res.error || { message: "Request failed" } })
          } else {
            setState({ isLoading: false, error: null })
          }
        })
        .catch((err) => {
          setState({ isLoading: false, error: err })
        })
      return promise
    },
    [dispatch, thunk],
  )

  return [trigger, state]
}

export function useGetDashboardQuery(arg, options) {
  return useAsyncQuery(fetchDashboardSummary, { bucket: "dashboard" }, arg, options)
}

export function useGetRecentOrdersQuery(arg, options) {
  return useAsyncQuery(
    fetchRecentOrders,
    { bucket: "recentOrders", keyed: true, versionKey: "orders" },
    arg,
    options,
  )
}

export function useGetSettingsQuery(arg, options) {
  return useAsyncQuery(fetchSiteSettings, { bucket: "settings" }, arg, options)
}

export function useUpdateSettingsMutation() {
  return useAsyncMutation(updateSiteSettings)
}

export function useGetFeaturesQuery(arg, options) {
  return useAsyncQuery(fetchFeatures, { bucket: "features" }, arg, options)
}

export function useUpdateFeaturesMutation() {
  return useAsyncMutation(updateFeatures)
}

export function useGetCategoriesQuery(arg, options) {
  return useAsyncQuery(
    fetchCategories,
    { bucket: "categories", keyed: true },
    arg,
    options,
  )
}

export function useCreateCategoryMutation() {
  return useAsyncMutation(createCategory)
}

export function useUpdateCategoryMutation() {
  return useAsyncMutation(updateCategory)
}

export function useDeleteCategoryMutation() {
  return useAsyncMutation(deleteCategory)
}

export function useRestoreCategoryMutation() {
  return useAsyncMutation(restoreCategory)
}

export function useGetProductsQuery(arg, options) {
  return useAsyncQuery(
    fetchProductsList,
    { bucket: "products", keyed: true },
    arg,
    options,
  )
}

export function useGetOrdersQuery(arg, options) {
  return useAsyncQuery(fetchOrdersList, { bucket: "orders", keyed: true }, arg, options)
}

export function useGetUsersQuery(arg, options) {
  return useAsyncQuery(fetchUsersList, { bucket: "users", keyed: true }, arg, options)
}

export function useGetFeedbacksQuery(arg, options) {
  return useAsyncQuery(
    fetchFeedbacks,
    { bucket: "feedbacks", keyed: true },
    arg,
    options,
  )
}

export function useUpdateFeedbackMutation() {
  return useAsyncMutation(updateFeedback)
}

export function useDeleteFeedbackMutation() {
  return useAsyncMutation(deleteFeedback)
}
