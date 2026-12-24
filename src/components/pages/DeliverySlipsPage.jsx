"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { useSelector } from "react-redux";
import {
  Copy,
  Download,
  FileCode2,
  Loader2,
  Plus,
  Printer,
  RotateCcw,
  Save,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";

import { apiRequest } from "@/api/client";
import { orderApi } from "@/api/orderApi";
import { siteApi } from "@/api/siteApi";
import { hasModuleAccess } from "@/config/modules";
import {
  DEFAULT_SHIPPER_CONFIG,
  DEFAULT_SLIP_HTML_TEMPLATE,
  SLIP_PLACEHOLDERS,
  SLIP_PRESETS,
  buildPrintableSheetHtml,
  downloadSlipPdf,
  getSlipPreset,
  orderToSlipItem,
  printSlipDocument,
  shipmentToSlipItem,
} from "@/lib/deliverySlip";
import { AdminPageHeader } from "@/components/common/AdminPageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";

function createBlankSlip(presetKey = "cod_return") {
  const preset = getSlipPreset(presetKey);
  return {
    id: `slip-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    presetKey: preset.key,
    badge: preset.badge,
    name: "",
    address: "",
    contact: "",
    amount: "",
    collectsCash: preset.collectsCash,
    includeReturnAddress: preset.includeReturnAddress,
    remarks: preset.remarks,
    orderNumber: "",
    courier: "",
    trackingNumber: "",
  };
}

export default function DeliverySlipsPage() {
  const searchParams = useSearchParams();
  const token = useSelector((state) => state.auth?.token);
  const user = useSelector((state) => state.auth?.user);
  const canEditTemplate = hasModuleAccess(user, "settings");
  const canReadOrders = hasModuleAccess(user, "orders");

  const [layout, setLayout] = React.useState("a4_4up");
  const [draft, setDraft] = React.useState(() => createBlankSlip("cod_return"));
  const [queue, setQueue] = React.useState([]);

  // Template & Shipper state (synced with MongoDB SiteSettings)
  const [templateHtml, setTemplateHtml] = React.useState(DEFAULT_SLIP_HTML_TEMPLATE);
  const [savedCustomTemplate, setSavedCustomTemplate] = React.useState("");
  const [shipperConfig, setShipperConfig] = React.useState({ ...DEFAULT_SHIPPER_CONFIG });
  const [savingTemplate, setSavingTemplate] = React.useState(false);
  const [loadingTemplate, setLoadingTemplate] = React.useState(false);

  // Order picker state
  const [orders, setOrders] = React.useState([]);
  const [loadingOrders, setLoadingOrders] = React.useState(false);
  const [downloadingPdf, setDownloadingPdf] = React.useState(false);
  const handledQueryRef = React.useRef("");

  // Load saved HTML template & shipper config from backend
  React.useEffect(() => {
    if (!token) return;
    let active = true;
    Promise.resolve()
      .then(() => {
        if (active) setLoadingTemplate(true);
        return siteApi.getDeliverySlipTemplate(token);
      })
      .then((res) => {
        if (!active) return;
        const tpl = res?.data?.deliverySlipTemplate;
        if (!tpl) return;
        setShipperConfig({
          shipperName: tpl.shipperName || DEFAULT_SHIPPER_CONFIG.shipperName,
          shipperAddress: tpl.shipperAddress ?? DEFAULT_SHIPPER_CONFIG.shipperAddress,
          shipperContact: tpl.shipperContact ?? DEFAULT_SHIPPER_CONFIG.shipperContact,
          ecName: tpl.ecName ?? DEFAULT_SHIPPER_CONFIG.ecName,
          ecCode: tpl.ecCode ?? DEFAULT_SHIPPER_CONFIG.ecCode,
        });
        if (tpl.htmlTemplate && String(tpl.htmlTemplate).trim()) {
          setSavedCustomTemplate(tpl.htmlTemplate);
          setTemplateHtml(tpl.htmlTemplate);
        }
      })
      .catch(() => {
        // Keep defaults if offline or endpoint not reachable yet
      })
      .finally(() => {
        if (active) setLoadingTemplate(false);
      });
    return () => {
      active = false;
    };
  }, [token]);

  // Load recent orders for quick import
  React.useEffect(() => {
    if (!token || !canReadOrders) return;
    let active = true;
    Promise.resolve()
      .then(() => {
        if (active) setLoadingOrders(true);
        return orderApi.listOrders({ page: 1, limit: 30, sort: "-createdAt" }, token);
      })
      .then((res) => {
        if (!active) return;
        const list = res?.data?.orders || res?.orders || [];
        setOrders(Array.isArray(list) ? list : []);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingOrders(false);
      });
    return () => {
      active = false;
    };
  }, [token, canReadOrders]);

  // Auto-load ?orderId= or ?shipmentId= query params
  React.useEffect(() => {
    const orderId = searchParams?.get("orderId") || "";
    const shipmentId = searchParams?.get("shipmentId") || "";
    const key = `${orderId}|${shipmentId}`;
    if (!token || (!orderId && !shipmentId) || handledQueryRef.current === key) return;
    handledQueryRef.current = key;

    if (orderId) {
      orderApi
        .getOrder(orderId, token)
        .then((res) => {
          const order = res?.data?.order || res?.data || res?.order;
          if (!order) return;
          const item = orderToSlipItem(order);
          setDraft(item);
          setQueue([item]);
          toast.success(`Loaded slip for ${order.orderNumber || "order"}`);
        })
        .catch((err) => toast.error(err?.message || "Could not load order for slip"));
      return;
    }

    if (shipmentId) {
      apiRequest(`/shipments/${encodeURIComponent(shipmentId)}`, { token })
        .then((res) => {
          const shipment = res?.data?.shipment || res?.data || res?.shipment;
          if (!shipment) return;
          const item = shipmentToSlipItem(shipment);
          setDraft(item);
          setQueue([item]);
          toast.success(`Loaded slip for ${shipment.shipmentNumber || "shipment"}`);
        })
        .catch((err) => toast.error(err?.message || "Could not load shipment for slip"));
    }
  }, [searchParams, token]);

  const activeSlips = React.useMemo(() => {
    return queue.length > 0 ? queue : [draft];
  }, [queue, draft]);

  const effectiveCustomTemplate = React.useMemo(() => {
    const trimmed = String(templateHtml || "").trim();
    if (!trimmed) return "";
    return trimmed;
  }, [templateHtml]);

  const previewHtml = React.useMemo(() => {
    return buildPrintableSheetHtml({
      slips: activeSlips,
      layout,
      customHtmlTemplate: effectiveCustomTemplate,
      shipperConfig,
    });
  }, [activeSlips, layout, effectiveCustomTemplate, shipperConfig]);

  const handlePresetChange = (presetKey) => {
    const preset = getSlipPreset(presetKey);
    setDraft((prev) => ({
      ...prev,
      presetKey: preset.key,
      badge: preset.badge,
      collectsCash: preset.collectsCash,
      includeReturnAddress: preset.includeReturnAddress,
      remarks: preset.remarks,
    }));
  };

  const handleOrderSelect = (orderId) => {
    const found = orders.find((o) => String(o._id) === String(orderId));
    if (!found) return;
    const item = orderToSlipItem(found);
    setDraft(item);
    toast.success(`Imported ${found.orderNumber || "order"} details`);
  };

  const handleAddToQueue = () => {
    setQueue((prev) => [
      ...prev,
      { ...draft, id: `slip-${Date.now()}-${Math.random().toString(36).slice(2, 6)}` },
    ]);
    toast.success("Slip added to print sheet");
  };

  const handleFillFourCopies = () => {
    const copies = Array.from({ length: 4 }, (_, i) => ({
      ...draft,
      id: `copy-${Date.now()}-${i}`,
    }));
    setQueue(copies);
    toast.success("Sheet filled with 4 copies");
  };

  const handleAddFourBlanks = () => {
    const preset = getSlipPreset(draft.presetKey);
    const blanks = Array.from({ length: 4 }, (_, i) => ({
      ...createBlankSlip(preset.key),
      id: `blank-${Date.now()}-${i}`,
    }));
    setQueue(blanks);
    toast.success("Sheet filled with 4 blank slips");
  };

  const handleRemoveQueued = (id) => {
    setQueue((prev) => prev.filter((item) => item.id !== id));
  };

  const handleDuplicateQueued = (item) => {
    setQueue((prev) => [
      ...prev,
      { ...item, id: `dup-${Date.now()}-${Math.random().toString(36).slice(2, 6)}` },
    ]);
  };

  const handleSaveTemplate = async () => {
    if (!canEditTemplate) {
      toast.error("Settings permission is required to save the global template.");
      return;
    }
    try {
      setSavingTemplate(true);
      const isDefault = templateHtml.trim() === DEFAULT_SLIP_HTML_TEMPLATE.trim();
      const res = await siteApi.updateDeliverySlipTemplate(
        {
          htmlTemplate: isDefault ? null : templateHtml,
          ...shipperConfig,
        },
        token,
      );
      const saved = res?.data?.deliverySlipTemplate;
      if (saved?.htmlTemplate) {
        setSavedCustomTemplate(saved.htmlTemplate);
        setTemplateHtml(saved.htmlTemplate);
      } else {
        setSavedCustomTemplate("");
      }
      toast.success("Delivery slip template saved to server");
    } catch (err) {
      toast.error(err?.message || "Failed to save template");
    } finally {
      setSavingTemplate(false);
    }
  };

  const handleResetTemplate = () => {
    setTemplateHtml(DEFAULT_SLIP_HTML_TEMPLATE);
    toast.info("Template editor reset to default (click Save to persist)");
  };

  const handleInsertPlaceholder = (tokenStr) => {
    setTemplateHtml(
      (prev) => `${prev}${prev.endsWith(" ") || prev.endsWith("\n") ? "" : " "}${tokenStr}`,
    );
  };

  const handlePrint = () => {
    printSlipDocument(previewHtml);
  };

  const handleDownloadPdf = async () => {
    try {
      setDownloadingPdf(true);
      const firstOrder = activeSlips[0]?.orderNumber;
      const filename = firstOrder
        ? `slip-${firstOrder.replace(/[^a-zA-Z0-9_-]/g, "")}.pdf`
        : `thriftshoewear-slips-${layout}.pdf`;
      await downloadSlipPdf({
        slips: activeSlips,
        layout,
        customHtmlTemplate: effectiveCustomTemplate,
        shipperConfig,
        filename,
      });
      toast.success("PDF downloaded");
    } catch (err) {
      toast.error(err?.message || "Failed to generate PDF");
    } finally {
      setDownloadingPdf(false);
    }
  };

  const pagesCount =
    layout === "thermal_a6" ? activeSlips.length : Math.ceil(activeSlips.length / 4);

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Delivery Slips"
        description="Generate 4-up A4 landscape or single A6/4×6 parcel slips for COD, Non-COD, DC-only, and Bykea dispatches."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Select value={layout} onValueChange={setLayout}>
              <SelectTrigger className="h-9 w-[190px] rounded-none text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="rounded-none">
                <SelectItem value="a4_4up">4-up A4 Landscape</SelectItem>
                <SelectItem value="thermal_a6">Single Slip (A6 / 4×6)</SelectItem>
              </SelectContent>
            </Select>
            <Button
              variant="outline"
              size="sm"
              className="h-9 rounded-none text-xs"
              onClick={handlePrint}
            >
              <Printer className="mr-1.5 size-3.5" />
              Print / Save PDF
            </Button>
            <Button
              size="sm"
              className="h-9 rounded-none text-xs"
              onClick={handleDownloadPdf}
              disabled={downloadingPdf}
            >
              {downloadingPdf ? (
                <Loader2 className="mr-1.5 size-3.5 animate-spin" />
              ) : (
                <Download className="mr-1.5 size-3.5" />
              )}
              Download .PDF
            </Button>
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Left: Builder & HTML Template Editor */}
        <div className="xl:col-span-5">
          <Tabs defaultValue="builder" className="w-full">
            <TabsList className="grid w-full grid-cols-2 rounded-none">
              <TabsTrigger value="builder" className="rounded-none text-xs">
                Slip Builder
              </TabsTrigger>
              <TabsTrigger value="template" className="rounded-none text-xs">
                <FileCode2 className="mr-1.5 size-3.5" />
                HTML Template
              </TabsTrigger>
            </TabsList>

            <TabsContent value="builder" className="mt-4 space-y-4">
              <Card className="rounded-none">
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-semibold">Slip Details</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {canReadOrders && (
                    <div className="space-y-1.5">
                      <Label className="text-xs font-medium">Import from Order (Optional)</Label>
                      <Select onValueChange={handleOrderSelect}>
                        <SelectTrigger className="h-9 rounded-none text-xs">
                          <SelectValue
                            placeholder={loadingOrders ? "Loading orders..." : "Select an order..."}
                          />
                        </SelectTrigger>
                        <SelectContent className="max-h-72 rounded-none">
                          {orders.map((order) => (
                            <SelectItem key={order._id} value={order._id} className="text-xs">
                              {order.orderNumber} —{" "}
                              {order.customerSnapshot?.fullName ||
                                order.shippingAddress?.fullName ||
                                "Customer"}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <Label className="text-xs font-medium">Parcel Type Preset</Label>
                    <Select value={draft.presetKey} onValueChange={handlePresetChange}>
                      <SelectTrigger className="h-9 rounded-none text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent className="rounded-none">
                        {SLIP_PRESETS.map((preset) => (
                          <SelectItem key={preset.key} value={preset.key} className="text-xs">
                            {preset.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label className="text-xs font-medium">Badge Text</Label>
                      <Input
                        value={draft.badge}
                        onChange={(e) => setDraft((p) => ({ ...p, badge: e.target.value }))}
                        placeholder="COD PARCEL"
                        className="h-9 rounded-none text-xs"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs font-medium">Amount to Collect (PKR)</Label>
                      <Input
                        type="number"
                        min="0"
                        value={draft.amount}
                        disabled={!draft.collectsCash}
                        onChange={(e) => setDraft((p) => ({ ...p, amount: e.target.value }))}
                        placeholder={draft.collectsCash ? "e.g. 3850" : "Prepaid (0)"}
                        className="h-9 rounded-none text-xs font-mono"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-4 border border-border px-3 py-2">
                    <Label htmlFor="slip-collect-cash" className="text-xs font-medium">
                      Collect cash on delivery
                    </Label>
                    <Switch
                      id="slip-collect-cash"
                      checked={Boolean(draft.collectsCash)}
                      onCheckedChange={(checked) =>
                        setDraft((p) => ({
                          ...p,
                          collectsCash: checked,
                          amount: checked ? p.amount : "",
                        }))
                      }
                    />
                  </div>

                  <div className="flex items-center justify-between gap-4 border border-border px-3 py-2">
                    <Label htmlFor="slip-return-address" className="text-xs font-medium">
                      Include return address &amp; EC code
                    </Label>
                    <Switch
                      id="slip-return-address"
                      checked={Boolean(draft.includeReturnAddress)}
                      onCheckedChange={(checked) =>
                        setDraft((p) => ({ ...p, includeReturnAddress: checked }))
                      }
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs font-medium">Customer Name</Label>
                    <Input
                      value={draft.name}
                      onChange={(e) => setDraft((p) => ({ ...p, name: e.target.value }))}
                      placeholder="Leave blank for handwritten slip"
                      className="h-9 rounded-none text-xs"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs font-medium">Delivery Address</Label>
                    <Textarea
                      rows={3}
                      value={draft.address}
                      onChange={(e) => setDraft((p) => ({ ...p, address: e.target.value }))}
                      placeholder="House/Flat, Street, Area, City, Province"
                      className="rounded-none text-xs"
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label className="text-xs font-medium">Contact Number</Label>
                      <Input
                        value={draft.contact}
                        onChange={(e) => setDraft((p) => ({ ...p, contact: e.target.value }))}
                        placeholder="03XX XXXXXXX"
                        className="h-9 rounded-none text-xs font-mono"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs font-medium">Order # (Optional)</Label>
                      <Input
                        value={draft.orderNumber}
                        onChange={(e) => setDraft((p) => ({ ...p, orderNumber: e.target.value }))}
                        placeholder="TSW-1001"
                        className="h-9 rounded-none text-xs font-mono"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label className="text-xs font-medium">Courier (Optional)</Label>
                      <Input
                        value={draft.courier}
                        onChange={(e) => setDraft((p) => ({ ...p, courier: e.target.value }))}
                        placeholder="TCS / Leopards / Bykea"
                        className="h-9 rounded-none text-xs"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs font-medium">Tracking # (Optional)</Label>
                      <Input
                        value={draft.trackingNumber}
                        onChange={(e) =>
                          setDraft((p) => ({ ...p, trackingNumber: e.target.value }))
                        }
                        placeholder="Optional tracking ID"
                        className="h-9 rounded-none text-xs font-mono"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs font-medium">Remarks</Label>
                    <Input
                      value={draft.remarks}
                      onChange={(e) => setDraft((p) => ({ ...p, remarks: e.target.value }))}
                      placeholder="Handling or open-parcel notice"
                      className="h-9 rounded-none text-xs"
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-3">
                    <Button
                      type="button"
                      size="sm"
                      className="h-9 rounded-none text-xs"
                      onClick={handleAddToQueue}
                    >
                      <Plus className="mr-1 size-3.5" />
                      Add to Sheet
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-9 rounded-none text-xs"
                      onClick={handleFillFourCopies}
                    >
                      <Copy className="mr-1 size-3.5" />
                      Fill 4× Copies
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-9 rounded-none text-xs"
                      onClick={handleAddFourBlanks}
                    >
                      4 Blank Slips
                    </Button>
                  </div>
                </CardContent>
              </Card>

              <Card className="rounded-none">
                <CardHeader className="flex flex-row items-center justify-between pb-3">
                  <CardTitle className="text-sm font-semibold">
                    Print Queue ({queue.length})
                  </CardTitle>
                  {queue.length > 0 && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 rounded-none text-xs text-destructive"
                      onClick={() => setQueue([])}
                    >
                      Clear
                    </Button>
                  )}
                </CardHeader>
                <CardContent className="space-y-2">
                  {queue.length === 0 ? (
                    <p className="text-xs text-muted-foreground">
                      Queue is empty. Preview shows the current slip draft (4-up repeats it to fill
                      the A4 sheet).
                    </p>
                  ) : (
                    queue.map((item, idx) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-2 border border-border px-3 py-2 text-xs"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="truncate font-semibold">
                            #{idx + 1} · {item.name || "Blank Slip"} ({item.badge})
                          </div>
                          <div className="truncate font-mono text-[11px] text-muted-foreground">
                            {item.orderNumber ? `${item.orderNumber} · ` : ""}
                            {item.collectsCash && item.amount ? `Rs. ${item.amount}` : "Prepaid"}
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 rounded-none"
                            aria-label="Duplicate slip"
                            onClick={() => handleDuplicateQueued(item)}
                          >
                            <Copy className="size-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 rounded-none text-destructive"
                            aria-label="Remove slip"
                            onClick={() => handleRemoveQueued(item.id)}
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        </div>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="template" className="mt-4 space-y-4">
              <Card className="rounded-none">
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-semibold">
                    Shipper &amp; Return Defaults
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <Label className="text-xs">Shipper Name</Label>
                      <Input
                        value={shipperConfig.shipperName}
                        onChange={(e) =>
                          setShipperConfig((p) => ({ ...p, shipperName: e.target.value }))
                        }
                        className="h-9 rounded-none text-xs"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Shipper Contact</Label>
                      <Input
                        value={shipperConfig.shipperContact}
                        onChange={(e) =>
                          setShipperConfig((p) => ({ ...p, shipperContact: e.target.value }))
                        }
                        className="h-9 rounded-none text-xs font-mono"
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Return Address</Label>
                    <Input
                      value={shipperConfig.shipperAddress}
                      onChange={(e) =>
                        setShipperConfig((p) => ({ ...p, shipperAddress: e.target.value }))
                      }
                      className="h-9 rounded-none text-xs"
                    />
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <Label className="text-xs">EC Name</Label>
                      <Input
                        value={shipperConfig.ecName}
                        onChange={(e) =>
                          setShipperConfig((p) => ({ ...p, ecName: e.target.value }))
                        }
                        className="h-9 rounded-none text-xs"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">EC Code</Label>
                      <Input
                        value={shipperConfig.ecCode}
                        onChange={(e) =>
                          setShipperConfig((p) => ({ ...p, ecCode: e.target.value }))
                        }
                        className="h-9 rounded-none text-xs font-mono"
                      />
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card className="rounded-none">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between gap-2">
                    <CardTitle className="text-sm font-semibold">Custom HTML Template</CardTitle>
                    {savedCustomTemplate ? (
                      <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                        Custom Saved
                      </span>
                    ) : (
                      <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                        {loadingTemplate ? "Loading..." : "Built-in Default"}
                      </span>
                    )}
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <p className="text-xs text-muted-foreground">
                    Edit or paste your own HTML + inline CSS template below. Scripts, iframes, and
                    event handlers are automatically stripped for security.
                  </p>

                  <Textarea
                    rows={14}
                    value={templateHtml}
                    onChange={(e) => setTemplateHtml(e.target.value)}
                    spellCheck={false}
                    className="rounded-none font-mono text-[11px] leading-relaxed"
                  />

                  <div className="space-y-1.5">
                    <Label className="text-[11px] uppercase tracking-wider text-muted-foreground">
                      Available Placeholders (click to append)
                    </Label>
                    <div className="flex flex-wrap gap-1.5">
                      {SLIP_PLACEHOLDERS.map((ph) => (
                        <button
                          key={ph.token}
                          type="button"
                          title={ph.description}
                          onClick={() => handleInsertPlaceholder(ph.token)}
                          className="cursor-pointer border border-border bg-muted/40 px-2 py-1 font-mono text-[10px] hover:bg-muted"
                        >
                          {ph.token}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-2">
                    <Button
                      type="button"
                      size="sm"
                      className="h-9 rounded-none text-xs"
                      onClick={handleSaveTemplate}
                      disabled={savingTemplate || !canEditTemplate}
                    >
                      {savingTemplate ? (
                        <Loader2 className="mr-1.5 size-3.5 animate-spin" />
                      ) : (
                        <Save className="mr-1.5 size-3.5" />
                      )}
                      Save Template to Server
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-9 rounded-none text-xs"
                      onClick={handleResetTemplate}
                    >
                      <RotateCcw className="mr-1.5 size-3.5" />
                      Reset to Default
                    </Button>
                  </div>
                  {!canEditTemplate && (
                    <p className="text-[11px] text-muted-foreground">
                      You can preview custom HTML locally. Settings permission is required to save
                      it for all staff.
                    </p>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </div>

        {/* Right: Live Sandboxed Preview */}
        <div className="xl:col-span-7">
          <Card className="rounded-none">
            <CardHeader className="flex flex-row items-center justify-between pb-3">
              <CardTitle className="text-sm font-semibold">Live Sheet Preview</CardTitle>
              <span className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground tabular-nums">
                {layout === "thermal_a6" ? "A6 / 4×6" : "A4 Landscape (4-up)"} · {pagesCount}{" "}
                {pagesCount === 1 ? "Page" : "Pages"}
              </span>
            </CardHeader>
            <CardContent className="p-0">
              <div className="border-t border-border bg-neutral-200 p-4 dark:bg-neutral-900">
                <iframe
                  title="Delivery Slip Preview"
                  sandbox=""
                  srcDoc={previewHtml}
                  className={`mx-auto block w-full border border-neutral-400 bg-white ${
                    layout === "thermal_a6" ? "h-[620px] max-w-[440px]" : "h-[680px]"
                  }`}
                />
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
