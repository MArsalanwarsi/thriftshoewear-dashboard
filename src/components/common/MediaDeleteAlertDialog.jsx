"use client"

import * as React from "react"
import { Trash2 } from "lucide-react"
import { toast } from "sonner"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Spinner } from "@/components/ui/spinner"
import { deleteMedia, fetchMediaUsage } from "@/api/uploadApi"
import { MediaUsageNotice } from "./MediaUsageNotice"

function MediaDeleteDialogBody({
  keyOrUrl,
  target,
  onOpenChange,
  onDeleted,
  checkUsage,
  title,
  confirmLabel,
  extraDescription,
  extraFooter,
}) {
  const [lookup, setLookup] = React.useState({ resolvedFor: "", usages: [], error: "" })
  const [deleting, setDeleting] = React.useState(false)

  const checking = Boolean(keyOrUrl) && lookup.resolvedFor !== keyOrUrl

  React.useEffect(() => {
    if (!keyOrUrl) return undefined
    let cancelled = false

    checkUsage(keyOrUrl)
      .then((res) => {
        if (!cancelled) {
          setLookup({ resolvedFor: keyOrUrl, usages: res.usages || [], error: "" })
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setLookup({
            resolvedFor: keyOrUrl,
            usages: [],
            error: err.message || "Unable to verify references",
          })
        }
      })

    return () => {
      cancelled = true
    }
  }, [keyOrUrl, checkUsage])

  const handleConfirm = async (e) => {
    e.preventDefault()
    if (!keyOrUrl || lookup.usages.length > 0) return
    setDeleting(true)
    try {
      await deleteMedia(keyOrUrl)
      toast.success("Image permanently removed from Cloudflare R2")
      onDeleted?.(target)
      onOpenChange?.(false)
    } catch (err) {
      if (Array.isArray(err.usages) && err.usages.length > 0) {
        setLookup((prev) => ({ ...prev, usages: err.usages }))
      }
      toast.error(err.message || "Failed to delete image from cloud")
    } finally {
      setDeleting(false)
    }
  }

  return (
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle className="flex items-center gap-2 text-destructive">
          <Trash2 className="size-5" />
          {title}
        </AlertDialogTitle>
        <AlertDialogDescription asChild>
          <div className="space-y-3 text-xs text-muted-foreground">
            <p>
              This action permanently deletes the object from Cloudflare R2 storage if it is not
              referenced elsewhere.
            </p>
            <MediaUsageNotice
              checking={checking}
              usages={lookup.usages}
              error={lookup.error}
            />
            {extraDescription}
          </div>
        </AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter className="flex-col gap-2 sm:flex-row">
        <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
        {extraFooter}
        <AlertDialogAction
          onClick={handleConfirm}
          disabled={deleting || checking || Boolean(lookup.error) || lookup.usages.length > 0}
          className="bg-destructive text-destructive-foreground hover:bg-destructive/90 text-xs"
        >
          {deleting ? (
            <>
              <Spinner className="mr-1.5 size-3.5" /> Deleting...
            </>
          ) : (
            confirmLabel
          )}
        </AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  )
}

/**
 * MediaDeleteAlertDialog verifies Cloudflare R2 entity references and executes safe permanent deletion.
 */
export function MediaDeleteAlertDialog({
  open,
  target,
  onOpenChange,
  onDeleted,
  checkUsage = fetchMediaUsage,
  title = "Permanently Delete Image from Cloudflare R2?",
  confirmLabel = "Delete from R2",
  extraDescription,
  extraFooter,
}) {
  const keyOrUrl = typeof target === "string" ? target : target?.key || target?.url || ""

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      {open && (
        <MediaDeleteDialogBody
          key={keyOrUrl}
          keyOrUrl={keyOrUrl}
          target={target}
          onOpenChange={onOpenChange}
          onDeleted={onDeleted}
          checkUsage={checkUsage}
          title={title}
          confirmLabel={confirmLabel}
          extraDescription={extraDescription}
          extraFooter={extraFooter}
        />
      )}
    </AlertDialog>
  )
}

export default MediaDeleteAlertDialog
