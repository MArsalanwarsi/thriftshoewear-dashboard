"use client";

import * as React from "react";
import { useSelector } from "react-redux";
import { toast } from "sonner";
import {
  CheckCircle2,
  Eye,
  Inbox,
  MoreHorizontal,
  RefreshCw,
  Search,
  SmilePlus,
  Trash2,
} from "lucide-react";

import {
  useDeleteFeedbackMutation,
  useGetFeedbacksQuery,
  useUpdateFeedbackMutation,
} from "@/redux/hooks";
import { formatDate } from "@/lib/format";
import { sanitizePlainText } from "@/lib/sanitize";
import { AdminPageHeader } from "@/components/common/AdminPageHeader";
import { AdminEmptyState, TableSkeleton } from "@/components/common/TableStates";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { useVirtualRows } from "@/hooks/useVirtualRows";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

const SENTIMENT_META = {
  good: { label: "Happy", emoji: "😊", badgeVariant: "success" },
  neutral: { label: "Neutral", emoji: "😳", badgeVariant: "secondary" },
  bad: { label: "Unhappy", emoji: "😞", badgeVariant: "destructive" },
};

const STATUS_BADGE = {
  new: "warning",
  reviewed: "secondary",
  resolved: "success",
};

export default function FeedbackPage() {
  const token = useSelector((state) => state.auth?.token);

  const [page, setPage] = React.useState(1);
  const [search, setSearch] = React.useState("");
  const [debouncedSearch, setDebouncedSearch] = React.useState("");
  const [sentimentFilter, setSentimentFilter] = React.useState("__all");
  const [statusFilter, setStatusFilter] = React.useState("__all");

  const [selectedItem, setSelectedItem] = React.useState(null);
  const [nextStatus, setNextStatus] = React.useState("reviewed");
  const [adminNote, setAdminNote] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [busyId, setBusyId] = React.useState("");
  const [deleteTarget, setDeleteTarget] = React.useState(null);

  React.useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  const queryParams = React.useMemo(() => {
    const params = { page, limit: 20 };
    const cleanSearch = sanitizePlainText(debouncedSearch, { maxLength: 100 });
    if (cleanSearch) params.search = cleanSearch;
    if (sentimentFilter !== "__all") params.sentiment = sentimentFilter;
    if (statusFilter !== "__all") params.status = statusFilter;
    return params;
  }, [page, debouncedSearch, sentimentFilter, statusFilter]);

  const {
    data: feedbackRes,
    isLoading,
    isFetching,
    refetch,
  } = useGetFeedbacksQuery(queryParams, { skip: !token });

  const [updateFeedbackMutation] = useUpdateFeedbackMutation();
  const [deleteFeedbackMutation] = useDeleteFeedbackMutation();

  const feedbacks = React.useMemo(() => feedbackRes?.data?.feedbacks || [], [feedbackRes]);
  const summary = feedbackRes?.data?.summary || {
    total: 0,
    good: 0,
    neutral: 0,
    bad: 0,
    newCount: 0,
  };
  const pagination = feedbackRes?.meta || { total: feedbacks.length, page: 1, pages: 1 };
  const virtual = useVirtualRows({
    items: feedbacks,
    rowHeight: 68,
    containerHeight: 560,
    virtualizeAbove: 40,
  });

  const openDetailModal = (item) => {
    setSelectedItem(item);
    setNextStatus(item.status || "reviewed");
    setAdminNote(item.adminNote || "");
  };

  const handleSaveUpdate = async () => {
    if (!selectedItem) return;
    setSaving(true);
    try {
      await updateFeedbackMutation({
        id: selectedItem._id,
        body: {
          status: nextStatus,
          adminNote: sanitizePlainText(adminNote, { multiline: true, maxLength: 500 }),
        },
      }).unwrap();
      toast.success("Feedback updated");
      setSelectedItem(null);
    } catch (err) {
      toast.error(err.message || "Failed to update feedback");
    } finally {
      setSaving(false);
    }
  };

  const handleQuickResolve = async (item) => {
    if (!item?._id || busyId) return;
    setBusyId(item._id);
    try {
      await updateFeedbackMutation({
        id: item._id,
        body: { status: "resolved" },
      }).unwrap();
      toast.success("Marked feedback as resolved");
    } catch (err) {
      toast.error(err.message || "Failed to resolve feedback");
    } finally {
      setBusyId("");
    }
  };

  const handleConfirmDelete = async (e) => {
    e?.preventDefault?.();
    if (!deleteTarget?._id || busyId) return;
    setBusyId(deleteTarget._id);
    try {
      await deleteFeedbackMutation(deleteTarget._id).unwrap();
      toast.success("Feedback archived");
      setDeleteTarget(null);
    } catch (err) {
      toast.error(err.message || "Failed to delete feedback");
    } finally {
      setBusyId("");
    }
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        icon={SmilePlus}
        title="Customer Feedback"
        description="Quick experience ratings and improvement notes submitted from the storefront side tab."
        actions={
          <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}>
            <RefreshCw className={`mr-2 size-4 ${isFetching ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        }
      />

      {/* Summary KPI Row */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <Card className="p-4">
          <p className="text-xs text-muted-foreground">Total Submissions</p>
          <p className="mt-1 text-2xl font-bold">{summary.total || 0}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-muted-foreground">Happy (😊)</p>
          <p className="mt-1 text-2xl font-bold text-emerald-600">{summary.good || 0}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-muted-foreground">Neutral (😳)</p>
          <p className="mt-1 text-2xl font-bold text-amber-600">{summary.neutral || 0}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-muted-foreground">Unhappy (😞)</p>
          <p className="mt-1 text-2xl font-bold text-rose-600">{summary.bad || 0}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-muted-foreground">New / Unread</p>
          <p className="mt-1 text-2xl font-bold text-primary">{summary.newCount || 0}</p>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Submissions Inbox</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search message, contact phone/email, or page path..."
                className="pl-9"
              />
            </div>
            <Select
              value={sentimentFilter}
              onValueChange={(v) => {
                setSentimentFilter(v);
                setPage(1);
              }}
            >
              <SelectTrigger className="w-full sm:w-44">
                <SelectValue placeholder="Mood" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__all">All Moods</SelectItem>
                <SelectItem value="good">😊 Happy</SelectItem>
                <SelectItem value="neutral">😳 Neutral</SelectItem>
                <SelectItem value="bad">😞 Unhappy</SelectItem>
              </SelectContent>
            </Select>
            <Select
              value={statusFilter}
              onValueChange={(v) => {
                setStatusFilter(v);
                setPage(1);
              }}
            >
              <SelectTrigger className="w-full sm:w-44">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__all">All Statuses</SelectItem>
                <SelectItem value="new">New</SelectItem>
                <SelectItem value="reviewed">Reviewed</SelectItem>
                <SelectItem value="resolved">Resolved</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {isLoading ? (
            <div className="overflow-x-auto rounded-md border">
              <Table>
                <TableBody>
                  <TableSkeleton rows={6} columns={7} />
                </TableBody>
              </Table>
            </div>
          ) : feedbacks.length === 0 ? (
            <AdminEmptyState
              icon={Inbox}
              title="No feedback submissions yet"
              description="Customer experience ratings from the storefront side drawer will appear here."
            />
          ) : (
            <div className="overflow-x-auto rounded-md border" {...virtual.containerProps}>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Feedback</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead className="w-[70px] text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {virtual.paddingTop > 0 && (
                    <TableRow aria-hidden="true">
                      <TableCell
                        colSpan={4}
                        style={{ height: `${virtual.paddingTop}px`, padding: 0 }}
                      />
                    </TableRow>
                  )}
                  {virtual.visibleItems.map((item) => {
                    const meta = SENTIMENT_META[item.sentiment] || SENTIMENT_META.neutral;
                    return (
                      <TableRow key={item._id}>
                        <TableCell className="max-w-md">
                          <div className="flex items-start gap-2.5">
                            <span
                              className="text-base leading-none mt-0.5 shrink-0"
                              title={meta.label}
                              aria-label={meta.label}
                            >
                              {meta.emoji}
                            </span>
                            <div className="min-w-0">
                              <button
                                type="button"
                                onClick={() => openDetailModal(item)}
                                className="text-left text-sm font-medium text-foreground line-clamp-2 hover:underline cursor-pointer"
                              >
                                {item.comment || "No written comment provided"}
                              </button>
                              <span className="mt-0.5 block text-xs text-muted-foreground truncate">
                                {item.contact || "Anonymous"} ·{" "}
                                <span className="font-mono">{item.pageUrl || "/"}</span>
                              </span>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={STATUS_BADGE[item.status] || "secondary"}
                            className="capitalize"
                          >
                            {item.status || "new"}
                          </Badge>
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                          {formatDate(item.createdAt)}
                        </TableCell>
                        <TableCell className="text-right">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon" className="size-8">
                                <MoreHorizontal className="size-4" />
                                <span className="sr-only">Open actions</span>
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-44">
                              <DropdownMenuLabel>Actions</DropdownMenuLabel>
                              <DropdownMenuItem onClick={() => openDetailModal(item)}>
                                <Eye className="mr-2 size-4" /> Inspect Details
                              </DropdownMenuItem>
                              {item.status !== "resolved" && (
                                <DropdownMenuItem
                                  disabled={Boolean(busyId)}
                                  onClick={() => handleQuickResolve(item)}
                                >
                                  <CheckCircle2 className="mr-2 size-4 text-emerald-600" /> Mark
                                  Resolved
                                </DropdownMenuItem>
                              )}
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                disabled={Boolean(busyId)}
                                className="text-destructive focus:text-destructive"
                                onClick={() => setDeleteTarget(item)}
                              >
                                <Trash2 className="mr-2 size-4" /> Archive Feedback
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                  {virtual.paddingBottom > 0 && (
                    <TableRow aria-hidden="true">
                      <TableCell
                        colSpan={4}
                        style={{ height: `${virtual.paddingBottom}px`, padding: 0 }}
                      />
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          )}

          {pagination.pages > 1 && (
            <div className="flex items-center justify-between pt-2 text-xs text-muted-foreground">
              <span>
                Page {pagination.page} of {pagination.pages} ({pagination.total} total)
              </span>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= pagination.pages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={Boolean(selectedItem)} onOpenChange={(open) => !open && setSelectedItem(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <span>
                {(SENTIMENT_META[selectedItem?.sentiment] || SENTIMENT_META.neutral).emoji}
              </span>
              <span>Customer Experience Feedback</span>
            </DialogTitle>
            <DialogDescription>
              Submitted on {selectedItem?.createdAt ? formatDate(selectedItem.createdAt) : "—"} from{" "}
              <span className="font-mono">{selectedItem?.pageUrl || "/"}</span>
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="rounded-lg border bg-muted/30 p-3 text-sm">
              {selectedItem?.comment || "No written message included."}
            </div>

            {selectedItem?.contact && (
              <div className="text-xs">
                <strong>Reply Contact:</strong> {selectedItem.contact}
              </div>
            )}

            {(selectedItem?.location?.city || selectedItem?.location?.country) && (
              <div className="text-xs text-muted-foreground">
                Location:{" "}
                {[selectedItem.location.city, selectedItem.location.country]
                  .filter(Boolean)
                  .join(", ")}
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="feedback-status">Status</Label>
              <Select value={nextStatus} onValueChange={setNextStatus}>
                <SelectTrigger id="feedback-status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="new">New</SelectItem>
                  <SelectItem value="reviewed">Reviewed</SelectItem>
                  <SelectItem value="resolved">Resolved</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="feedback-note">Internal Admin Note</Label>
              <Textarea
                id="feedback-note"
                rows={3}
                value={adminNote}
                onChange={(e) => setAdminNote(e.target.value)}
                placeholder="Add follow-up action or reply status..."
                maxLength={500}
              />
            </div>
          </div>

          <DialogFooter className="flex-wrap gap-2 sm:justify-between border-t pt-4">
            <div className="flex flex-wrap items-center gap-2">
              {selectedItem && (
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  disabled={saving || Boolean(busyId)}
                  onClick={() => {
                    const target = selectedItem;
                    setSelectedItem(null);
                    setDeleteTarget(target);
                  }}
                >
                  <Trash2 className="mr-1.5 size-3.5" /> Archive
                </Button>
              )}
              {selectedItem && selectedItem.status !== "resolved" && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={saving || Boolean(busyId)}
                  onClick={async () => {
                    const target = selectedItem;
                    await handleQuickResolve(target);
                    setSelectedItem(null);
                  }}
                >
                  <CheckCircle2 className="mr-1.5 size-3.5 text-emerald-600" /> Quick Resolve
                </Button>
              )}
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" onClick={() => setSelectedItem(null)} disabled={saving}>
                Cancel
              </Button>
              <Button onClick={handleSaveUpdate} disabled={saving}>
                {saving ? "Saving..." : "Save Update"}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open && !busyId) setDeleteTarget(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Archive Feedback</AlertDialogTitle>
            <AlertDialogDescription>
              Archive this customer feedback entry? It will be hidden from the active queue.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={Boolean(busyId)}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmDelete}
              disabled={Boolean(busyId)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {busyId ? "Archiving..." : "Archive"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
