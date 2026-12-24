/**
 * Delivery Slip Generator — Reusable HTML Template Engine, Print & PDF Exporter.
 * Pure JS (no React/Next aliases) so it runs directly inside node --test suites.
 */

export const DEFAULT_SHIPPER_CONFIG = Object.freeze({
  shipperName: "ThriftShoeWear",
  shipperAddress: "C-401 RUFI GREEN CITY, GULISTAN-E-JOHAR, BLOCK 18, KARACHI",
  shipperContact: "0317 8204410",
  ecName: "SAIMA CLASSIC",
  ecCode: "975",
});

export const SLIP_PRESETS = Object.freeze([
  {
    key: "cod_return",
    label: "Standard COD (With Return Address)",
    shortLabel: "COD + Return",
    badge: "COD PARCEL",
    collectsCash: true,
    amountPrefix: "COD AMOUNT: RS.",
    prepaidBanner: "",
    includeReturnAddress: true,
    remarks: "Before paying cash the shipment CANNOT BE OPENED.",
    sheetTitle: "Standard COD (With Return Address)",
  },
  {
    key: "non_cod_return",
    label: "Non-COD / Prepaid (With Return Address)",
    shortLabel: "Non-COD + Return",
    badge: "NON-COD",
    collectsCash: false,
    amountPrefix: "",
    prepaidBanner: "PREPAID PARCEL — DO NOT COLLECT CASH",
    includeReturnAddress: true,
    remarks: "Prepaid order. Handle with care.",
    sheetTitle: "Non-COD / Prepaid (With Return Address)",
  },
  {
    key: "dc_only",
    label: "Delivery Charges Only (No Return Address)",
    shortLabel: "DC Only",
    badge: "DELIVERY CHARGES ONLY",
    collectsCash: true,
    amountPrefix: "DELIVERY CHARGES: RS.",
    prepaidBanner: "",
    includeReturnAddress: false,
    remarks: "Collect delivery charges only. Order is prepaid.",
    sheetTitle: "Delivery Charges Only (No Return Address)",
  },
  {
    key: "non_cod_no_return",
    label: "Non-COD / Prepaid (No Return Address)",
    shortLabel: "Non-COD (No Return)",
    badge: "NON-COD",
    collectsCash: false,
    amountPrefix: "",
    prepaidBanner: "PREPAID PARCEL — DO NOT COLLECT CASH",
    includeReturnAddress: false,
    remarks: "Prepaid order. Handle with care.",
    sheetTitle: "Non-COD / Prepaid (No Return Address)",
  },
  {
    key: "bykea",
    label: "Bykea Dispatch (Local Rider)",
    shortLabel: "Bykea",
    badge: "BYKEA PARCEL",
    collectsCash: true,
    amountPrefix: "COLLECT RS.",
    prepaidBanner: "PREPAID PARCEL — DO NOT COLLECT CASH",
    includeReturnAddress: false,
    remarks: "Bykea rider dispatch. Call recipient before arrival.",
    sheetTitle: "Bykea Dispatch",
  },
  {
    key: "custom",
    label: "Custom Parcel / Courier",
    shortLabel: "Custom",
    badge: "PARCEL",
    collectsCash: true,
    amountPrefix: "AMOUNT: RS.",
    prepaidBanner: "PREPAID PARCEL — DO NOT COLLECT CASH",
    includeReturnAddress: true,
    remarks: "Handle with care.",
    sheetTitle: "Custom Dispatch",
  },
]);

export const SLIP_PLACEHOLDERS = Object.freeze([
  {
    token: "{{badge}}",
    description: "Top-right black parcel badge (COD PARCEL, NON-COD, BYKEA PARCEL, etc.)",
  },
  { token: "{{amountLine}}", description: "Double-bordered amount or prepaid notice row" },
  {
    token: "{{amount}}",
    description: "Formatted cash amount to collect (empty when prepaid/blank)",
  },
  { token: "{{name}}", description: "Customer full name" },
  { token: "{{address}}", description: "Full shipping address" },
  { token: "{{contact}}", description: "Customer phone/contact number" },
  { token: "{{orderNumber}}", description: "Order reference number (e.g. TSW-1001)" },
  { token: "{{courier}}", description: "Courier / dispatch service name" },
  { token: "{{trackingNumber}}", description: "Tracking number if available" },
  {
    token: "{{shipperSection}}",
    description: "Full return address + EC section or compact shipper contact",
  },
  { token: "{{shipperName}}", description: "Store/shipper name" },
  { token: "{{shipperAddress}}", description: "Shipper return address" },
  { token: "{{shipperContact}}", description: "Shipper contact number" },
  { token: "{{ecName}}", description: "Express Center (EC) name" },
  { token: "{{ecCode}}", description: "Express Center (EC) code" },
  { token: "{{remarks}}", description: "Bottom remarks / handling line" },
  { token: "{{watermark}}", description: "Diagonal store watermark text" },
]);

export const DEFAULT_SLIP_HTML_TEMPLATE = `<div class="tsw-slip">
  <div class="tsw-watermark">{{watermark}}</div>
  <div class="tsw-header">
    <div class="tsw-brand">
      <svg class="tsw-monogram" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <text x="8" y="47" font-family="Georgia, 'Times New Roman', serif" font-size="44" font-weight="400" fill="#000">T</text>
        <text x="23" y="51" font-family="Georgia, 'Times New Roman', serif" font-size="46" font-weight="400" fill="#000">S</text>
      </svg>
      <div class="tsw-wordmark">
        <div class="tsw-wordmark-top">THRIFT</div>
        <div class="tsw-wordmark-sub"><span></span>SHOE WEAR<span></span></div>
      </div>
    </div>
    <div class="tsw-badge">{{badge}}</div>
  </div>

  <div class="tsw-amount-bar">{{amountLine}}</div>

  <div class="tsw-section">
    <div class="tsw-section-title">DELIVERY INFORMATION</div>
    <div class="tsw-field">
      <span class="tsw-label">NAME:</span>
      <span class="tsw-line">{{name}}</span>
    </div>
    <div class="tsw-field tsw-field-address">
      <span class="tsw-label">ADDRESS:</span>
      <div class="tsw-address-lines">
        <span class="tsw-address-text">{{address}}</span>
        <div class="tsw-blank-line"></div>
        <div class="tsw-blank-line"></div>
        <div class="tsw-blank-line"></div>
      </div>
    </div>
    <div class="tsw-field tsw-field-contact">
      <span class="tsw-label">CONTACT:</span>
      <span class="tsw-line">{{contact}}</span>
    </div>
    {{metaLine}}
  </div>

  <div class="tsw-shipper">{{shipperSection}}</div>

  <div class="tsw-remarks">
    <strong>REMARKS:</strong> {{remarks}}
  </div>
</div>`;

const DEFAULT_SHEET_CSS = `
  * { box-sizing: border-box; }
  html, body {
    margin: 0;
    padding: 0;
    background: #ffffff;
    color: #000000;
    font-family: Arial, Helvetica, sans-serif;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  .slip-page {
    background: #ffffff;
    page-break-after: always;
    break-after: page;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }
  .slip-page:last-child {
    page-break-after: auto;
    break-after: auto;
  }
  .slip-page.layout-a4-4up {
    width: 297mm;
    height: 210mm;
    padding: 7mm 8mm 6mm;
  }
  .slip-grid-4up {
    display: grid;
    grid-template-columns: 1fr 1fr;
    grid-template-rows: 1fr 1fr;
    gap: 5mm;
    flex: 1;
    min-height: 0;
  }
  .slip-cell {
    border: 1px dashed #8a8a8a;
    padding: 2.5mm;
    display: flex;
    min-height: 0;
    min-width: 0;
  }
  .slip-page.layout-a6 {
    width: 105mm;
    height: 148mm;
    padding: 4mm;
  }
  .slip-page.layout-a6 .slip-cell {
    border: none;
    padding: 0;
    flex: 1;
  }
  .sheet-footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 7.5pt;
    color: #333333;
    padding-top: 2.5mm;
  }
  .tsw-slip {
    position: relative;
    width: 100%;
    height: 100%;
    border: 1.8px solid #000000;
    display: flex;
    flex-direction: column;
    overflow: hidden;
    background: #ffffff;
  }
  .tsw-watermark {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    transform: rotate(-16deg) translateY(3mm);
    font-family: Georgia, 'Times New Roman', serif;
    font-size: 26pt;
    font-weight: 700;
    color: rgba(0, 0, 0, 0.055);
    letter-spacing: 0.02em;
    pointer-events: none;
    white-space: nowrap;
    z-index: 0;
  }
  .tsw-header, .tsw-amount-bar, .tsw-section, .tsw-shipper, .tsw-remarks {
    position: relative;
    z-index: 1;
  }
  .tsw-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 2.2mm 3.5mm 1.8mm;
    border-bottom: 1.5px solid #000000;
  }
  .tsw-brand {
    display: flex;
    align-items: center;
    gap: 2mm;
  }
  .tsw-monogram {
    width: 9mm;
    height: 9mm;
    flex-shrink: 0;
  }
  .tsw-wordmark {
    display: flex;
    flex-direction: column;
    align-items: center;
    line-height: 1;
  }
  .tsw-wordmark-top {
    font-family: Georgia, 'Times New Roman', serif;
    font-size: 14pt;
    letter-spacing: 0.14em;
    color: #000000;
  }
  .tsw-wordmark-sub {
    display: flex;
    align-items: center;
    gap: 1.5mm;
    font-size: 5.5pt;
    letter-spacing: 0.14em;
    margin-top: 0.8mm;
    font-weight: 600;
  }
  .tsw-wordmark-sub span {
    display: inline-block;
    width: 5mm;
    height: 0.5px;
    background: #000000;
  }
  .tsw-badge {
    background: #000000;
    color: #ffffff;
    font-size: 7.5pt;
    font-weight: 800;
    letter-spacing: 0.06em;
    padding: 1.2mm 3mm;
    text-transform: uppercase;
    white-space: nowrap;
  }
  .tsw-amount-bar {
    border-bottom: 1.5px solid #000000;
    padding: 2mm 3.5mm;
    font-size: 8.8pt;
    font-weight: 800;
    letter-spacing: 0.05em;
    display: flex;
    align-items: flex-end;
    gap: 2mm;
    min-height: 8.5mm;
  }
  .tsw-amount-bar.prepaid {
    justify-content: center;
    align-items: center;
    letter-spacing: 0.08em;
  }
  .tsw-amount-value {
    flex: 1;
    border-bottom: 1.2px solid #000000;
    min-height: 4.5mm;
    font-size: 10pt;
    font-weight: 800;
    padding: 0 1mm;
    line-height: 1.1;
  }
  .tsw-section {
    flex: 1;
    display: flex;
    flex-direction: column;
    padding: 2mm 3.5mm 2mm;
    border-bottom: 1.5px solid #000000;
    min-height: 0;
  }
  .tsw-section-title {
    font-size: 7.5pt;
    font-weight: 800;
    letter-spacing: 0.06em;
    border-bottom: 1.2px solid #000000;
    padding-bottom: 1mm;
    margin-bottom: 2.2mm;
    text-transform: uppercase;
  }
  .tsw-field {
    display: flex;
    align-items: flex-end;
    gap: 2mm;
    margin-bottom: 2.5mm;
  }
  .tsw-field-address {
    align-items: flex-start;
    flex: 1;
  }
  .tsw-field-contact {
    margin-bottom: 1mm;
  }
  .tsw-label {
    font-size: 7.2pt;
    font-weight: 800;
    letter-spacing: 0.04em;
    min-width: 15mm;
    flex-shrink: 0;
    padding-top: 0.6mm;
  }
  .tsw-line {
    flex: 1;
    border-bottom: 0.9px solid #000000;
    min-height: 4.4mm;
    font-size: 8.6pt;
    font-weight: 700;
    padding: 0 1mm 0.4mm;
    line-height: 1.2;
    word-break: break-word;
  }
  .tsw-address-lines {
    position: relative;
    flex: 1;
    min-height: 16mm;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }
  .tsw-address-text {
    position: absolute;
    inset: 0;
    font-size: 8.1pt;
    font-weight: 600;
    line-height: 5.2mm;
    padding: 0 1mm;
    word-break: break-word;
    z-index: 2;
  }
  .tsw-blank-line {
    border-bottom: 0.9px solid #000000;
    height: 5.2mm;
    width: 100%;
  }
  .tsw-meta-line {
    margin-top: 1.2mm;
    font-size: 6.5pt;
    font-weight: 700;
    letter-spacing: 0.04em;
    color: #222222;
    display: flex;
    justify-content: space-between;
    gap: 2mm;
  }
  .tsw-shipper {
    padding: 2mm 3.5mm;
    border-bottom: 1.5px solid #000000;
    font-size: 7pt;
    line-height: 1.38;
  }
  .tsw-shipper-title {
    font-size: 7.2pt;
    font-weight: 800;
    letter-spacing: 0.05em;
    border-bottom: 1.2px solid #000000;
    padding-bottom: 0.8mm;
    margin-bottom: 1.4mm;
    text-transform: uppercase;
  }
  .tsw-shipper-row {
    font-size: 7pt;
  }
  .tsw-shipper-row strong {
    font-weight: 800;
  }
  .tsw-ec-row {
    display: flex;
    justify-content: space-between;
    gap: 3mm;
    margin-top: 0.8mm;
  }
  .tsw-remarks {
    padding: 1.8mm 3.5mm;
    font-size: 6.9pt;
    line-height: 1.3;
  }
  .layout-a6 .tsw-wordmark-top { font-size: 12pt; }
  .layout-a6 .tsw-watermark { font-size: 20pt; }
  .layout-a6 .tsw-address-lines { min-height: 22mm; }
  .layout-a6 .tsw-label { min-width: 14mm; font-size: 6.8pt; }
`;

export function escapeHtml(raw = "") {
  return String(raw ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Strip active HTML content while preserving layout markup, <style>, and inline <svg>.
 */
export function sanitizeSlipHtml(raw = "") {
  if (typeof raw !== "string") return "";
  return raw
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(
      /<\/?(?:script|iframe|frame|frameset|object|embed|applet|base|form|meta|link)\b[^>]*>/gi,
      "",
    )
    .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(
      /(href|src|xlink:href|action|formaction)\s*=\s*(?:"\s*(?:javascript|vbscript|data\s*:\s*text\/html)[^"]*"|'\s*(?:javascript|vbscript|data\s*:\s*text\/html)[^']*'|(?:javascript|vbscript|data\s*:\s*text\/html)[^\s>]*)/gi,
      '$1=""',
    )
    .trim();
}

export function getSlipPreset(key = "cod_return") {
  return SLIP_PRESETS.find((p) => p.key === key) || SLIP_PRESETS[0];
}

export function formatSlipAmount(rawAmount) {
  const num = Number(rawAmount);
  if (!Number.isFinite(num) || num <= 0) return "";
  return new Intl.NumberFormat("en-PK", { maximumFractionDigits: 0 }).format(Math.round(num));
}

export function formatAddressSnapshot(addr = {}) {
  if (!addr || typeof addr !== "object") return "";
  return [
    addr.addressLine1,
    addr.addressLine2,
    addr.area,
    addr.landmark ? `Near ${addr.landmark}` : "",
    [addr.city, addr.province].filter(Boolean).join(", "),
    addr.postalCode,
  ]
    .map((part) => String(part || "").trim())
    .filter(Boolean)
    .join(", ");
}

export function orderToSlipItem(order = {}) {
  const addr = order.shippingAddress || {};
  const customer = order.customerSnapshot || order.user || {};
  const paymentMethod = String(order.payment?.method || "").toLowerCase();
  const courierRaw = String(order.shipping?.courierName || "").toLowerCase();
  const amountDue = Number(order.totals?.amountDue ?? 0);
  const shippingFee = Number(order.totals?.shippingFee ?? 0);
  const isPaid = String(order.payment?.status || "").toLowerCase() === "paid" || amountDue <= 0;

  let presetKey = "non_cod_return";
  let amount = "";

  if (courierRaw === "bykea") {
    presetKey = "bykea";
    amount = !isPaid && amountDue > 0 ? String(Math.round(amountDue)) : "";
  } else if (paymentMethod === "cod" && !isPaid) {
    presetKey = "cod_return";
    amount = amountDue > 0 ? String(Math.round(amountDue)) : "";
  } else if (paymentMethod === "advance_cod" && !isPaid) {
    if (shippingFee > 0 && Math.round(amountDue) === Math.round(shippingFee)) {
      presetKey = "dc_only";
    } else {
      presetKey = "cod_return";
    }
    amount = amountDue > 0 ? String(Math.round(amountDue)) : "";
  } else if (isPaid) {
    presetKey = "non_cod_return";
    amount = "";
  }

  const preset = getSlipPreset(presetKey);
  return {
    id: `order-${order._id || Date.now()}`,
    presetKey,
    badge: preset.badge,
    name: String(addr.fullName || customer.fullName || customer.displayName || "").trim(),
    address: formatAddressSnapshot(addr),
    contact: String(addr.phone || customer.phone || customer.primaryPhone || "").trim(),
    amount,
    collectsCash: preset.collectsCash && (presetKey !== "bykea" || Boolean(amount)),
    includeReturnAddress: preset.includeReturnAddress,
    remarks: preset.remarks,
    orderNumber: String(order.orderNumber || "").trim(),
    courier: String(
      order.shipping?.courierName || (courierRaw === "bykea" ? "bykea" : ""),
    ).toUpperCase(),
    trackingNumber: String(order.shipping?.trackingNumber || "").trim(),
  };
}

export function shipmentToSlipItem(shipment = {}) {
  const addr = shipment.shippingAddress || {};
  const courierRaw = String(shipment.courierName || "").toLowerCase();
  const isCod = Boolean(shipment.cod?.isCOD) && Number(shipment.cod?.codAmount || 0) > 0;
  const codAmount = Number(shipment.cod?.codAmount || 0);
  const deliveryCharge = Number(shipment.cost?.deliveryChargeToCustomer || 0);

  let presetKey = isCod ? "cod_return" : "non_cod_return";
  if (courierRaw === "bykea") {
    presetKey = "bykea";
  } else if (isCod && deliveryCharge > 0 && Math.round(codAmount) === Math.round(deliveryCharge)) {
    presetKey = "dc_only";
  }

  const preset = getSlipPreset(presetKey);
  return {
    id: `ship-${shipment._id || Date.now()}`,
    presetKey,
    badge: preset.badge,
    name: String(addr.fullName || "").trim(),
    address: formatAddressSnapshot(addr),
    contact: String(addr.phone || "").trim(),
    amount: isCod ? String(Math.round(codAmount)) : "",
    collectsCash: isCod,
    includeReturnAddress: preset.includeReturnAddress,
    remarks: preset.remarks,
    orderNumber: String(shipment.order?.orderNumber || shipment.shipmentNumber || "").trim(),
    courier: String(shipment.courierName || "").toUpperCase(),
    trackingNumber: String(shipment.trackingNumber || "").trim(),
  };
}

function buildAmountBarHtml(slip, preset) {
  const formatted = formatSlipAmount(slip.amount);
  const isPrepaid = !slip.collectsCash || (preset.key === "bykea" && !formatted);
  if (isPrepaid) {
    const label = preset.prepaidBanner || "PREPAID PARCEL — DO NOT COLLECT CASH";
    return escapeHtml(label);
  }
  const prefix = preset.key === "custom" ? "AMOUNT: RS." : preset.amountPrefix || "COD AMOUNT: RS.";
  return `${escapeHtml(prefix)} <span class="tsw-amount-value">${escapeHtml(formatted)}</span>`;
}

function buildShipperSectionHtml(includeReturnAddress, shipperConfig) {
  const cfg = { ...DEFAULT_SHIPPER_CONFIG, ...(shipperConfig || {}) };
  if (includeReturnAddress) {
    return [
      `<div class="tsw-shipper-title">SHIPPER / RETURN INFORMATION</div>`,
      `<div class="tsw-shipper-row"><strong>SHIPPER:</strong> ${escapeHtml(cfg.shipperName)}</div>`,
      `<div class="tsw-shipper-row"><strong>ADDRESS:</strong> ${escapeHtml(cfg.shipperAddress)}</div>`,
      `<div class="tsw-shipper-row"><strong>CONTACT:</strong> ${escapeHtml(cfg.shipperContact)}</div>`,
      cfg.ecName || cfg.ecCode
        ? `<div class="tsw-ec-row"><span><strong>EC NAME:</strong> ${escapeHtml(cfg.ecName)}</span><span><strong>EC CODE:</strong> ${escapeHtml(cfg.ecCode)}</span></div>`
        : "",
    ].join("");
  }
  return [
    `<div class="tsw-shipper-title">SHIPPER CONTACT</div>`,
    `<div class="tsw-shipper-row"><strong>SHIPPER:</strong> ${escapeHtml(cfg.shipperName)}</div>`,
    `<div class="tsw-shipper-row"><strong>CONTACT:</strong> ${escapeHtml(cfg.shipperContact)}</div>`,
  ].join("");
}

export function renderSingleSlipHtml(slip = {}, { templateHtml = "", shipperConfig = {} } = {}) {
  const cfg = { ...DEFAULT_SHIPPER_CONFIG, ...(shipperConfig || {}) };
  const preset = getSlipPreset(slip.presetKey);
  const safeTemplate =
    templateHtml && String(templateHtml).trim()
      ? sanitizeSlipHtml(templateHtml)
      : DEFAULT_SLIP_HTML_TEMPLATE;

  const badgeText = String(slip.badge || preset.badge || "PARCEL").trim();
  const amountLineHtml = buildAmountBarHtml(slip, preset);
  const shipperSectionHtml = buildShipperSectionHtml(
    slip.includeReturnAddress ?? preset.includeReturnAddress,
    cfg,
  );
  const metaParts = [
    slip.orderNumber ? `ORDER: ${escapeHtml(slip.orderNumber)}` : "",
    slip.courier ? `COURIER: ${escapeHtml(slip.courier)}` : "",
    slip.trackingNumber ? `TRK: ${escapeHtml(slip.trackingNumber)}` : "",
  ].filter(Boolean);
  const metaLineHtml = metaParts.length
    ? `<div class="tsw-meta-line">${metaParts.map((p) => `<span>${p}</span>`).join("")}</div>`
    : "";

  const replacements = {
    "{{badge}}": escapeHtml(badgeText),
    "{{amountLine}}": amountLineHtml,
    "{{amount}}": escapeHtml(formatSlipAmount(slip.amount)),
    "{{name}}": escapeHtml(slip.name || ""),
    "{{address}}": escapeHtml(slip.address || ""),
    "{{contact}}": escapeHtml(slip.contact || ""),
    "{{orderNumber}}": escapeHtml(slip.orderNumber || ""),
    "{{courier}}": escapeHtml(slip.courier || ""),
    "{{trackingNumber}}": escapeHtml(slip.trackingNumber || ""),
    "{{metaLine}}": metaLineHtml,
    "{{shipperSection}}": shipperSectionHtml,
    "{{shipperName}}": escapeHtml(cfg.shipperName),
    "{{shipperAddress}}": escapeHtml(cfg.shipperAddress),
    "{{shipperContact}}": escapeHtml(cfg.shipperContact),
    "{{ecName}}": escapeHtml(cfg.ecName),
    "{{ecCode}}": escapeHtml(cfg.ecCode),
    "{{remarks}}": escapeHtml(slip.remarks ?? preset.remarks ?? ""),
    "{{watermark}}": escapeHtml(cfg.shipperName || "ThriftShoeWear"),
  };

  let output = safeTemplate;
  for (const [token, value] of Object.entries(replacements)) {
    output = output.split(token).join(value);
  }
  if (
    amountLineHtml &&
    !safeTemplate.includes("prepaid") &&
    (!slip.collectsCash || (preset.key === "bykea" && !formatSlipAmount(slip.amount)))
  ) {
    output = output.replace('class="tsw-amount-bar"', 'class="tsw-amount-bar prepaid"');
  }
  return output;
}

export function buildPrintableSheetHtml({
  slips = [],
  layout = "a4_4up",
  customHtmlTemplate = "",
  shipperConfig = {},
  sheetTitle = "",
} = {}) {
  const safeSlips =
    Array.isArray(slips) && slips.length > 0 ? slips : [{ presetKey: "cod_return" }];
  const cfg = { ...DEFAULT_SHIPPER_CONFIG, ...(shipperConfig || {}) };
  const isA6 = layout === "thermal_a6";
  const pageSizeCss = isA6 ? "105mm 148mm" : "A4 landscape";
  const firstPreset = getSlipPreset(safeSlips[0]?.presetKey);
  const resolvedTitle = sheetTitle || firstPreset.sheetTitle || "Delivery Slips";

  const pages = [];
  if (isA6) {
    for (const slip of safeSlips) {
      pages.push([slip]);
    }
  } else {
    for (let i = 0; i < safeSlips.length; i += 4) {
      const chunk = safeSlips.slice(i, i + 4);
      while (chunk.length < 4) {
        chunk.push({
          ...chunk[0],
          name: "",
          address: "",
          contact: "",
          orderNumber: "",
          trackingNumber: "",
        });
      }
      pages.push(chunk);
    }
  }

  const totalPages = pages.length;
  const pagesHtml = pages
    .map((group, idx) => {
      const cells = group
        .map(
          (slip) =>
            `<div class="slip-cell">${renderSingleSlipHtml(slip, {
              templateHtml: customHtmlTemplate,
              shipperConfig: cfg,
            })}</div>`,
        )
        .join("");

      if (isA6) {
        return `<div class="slip-page layout-a6">${cells}</div>`;
      }
      return `<div class="slip-page layout-a4-4up">
        <div class="slip-grid-4up">${cells}</div>
        <div class="sheet-footer">
          <span>${escapeHtml(cfg.shipperName)} &mdash; ${escapeHtml(resolvedTitle)}</span>
          <span>Page ${idx + 1} of ${totalPages}</span>
        </div>
      </div>`;
    })
    .join("");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(cfg.shipperName)} — ${escapeHtml(resolvedTitle)}</title>
  <style>
    @page { size: ${pageSizeCss}; margin: 0; }
    ${DEFAULT_SHEET_CSS}
  </style>
</head>
<body>${pagesHtml}</body>
</html>`;
}

export function printSlipDocument(html) {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  const iframe = document.createElement("iframe");
  iframe.setAttribute("aria-hidden", "true");
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  iframe.srcdoc = html;

  const cleanup = () => {
    setTimeout(() => {
      if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
    }, 500);
  };

  iframe.onload = () => {
    try {
      const win = iframe.contentWindow;
      if (!win) return cleanup();
      win.focus();
      win.onafterprint = cleanup;
      setTimeout(() => {
        win.print();
        setTimeout(cleanup, 3000);
      }, 150);
    } catch {
      cleanup();
    }
  };

  document.body.appendChild(iframe);
}

export async function downloadSlipPdf({
  slips = [],
  layout = "a4_4up",
  customHtmlTemplate = "",
  shipperConfig = {},
  filename = "thriftshoewear-delivery-slips.pdf",
  sheetTitle = "",
} = {}) {
  const [{ jsPDF }, { default: html2canvas }] = await Promise.all([
    import("jspdf"),
    import("html2canvas-pro"),
  ]);

  const isA6 = layout === "thermal_a6";
  const html = buildPrintableSheetHtml({
    slips,
    layout,
    customHtmlTemplate,
    shipperConfig,
    sheetTitle,
  });

  const iframe = document.createElement("iframe");
  iframe.setAttribute("aria-hidden", "true");
  iframe.style.position = "fixed";
  iframe.style.left = "-10000px";
  iframe.style.top = "0";
  iframe.style.width = isA6 ? "105mm" : "297mm";
  iframe.style.height = isA6 ? "148mm" : "210mm";
  iframe.style.border = "0";
  iframe.srcdoc = html;
  document.body.appendChild(iframe);

  try {
    await new Promise((resolve) => {
      iframe.onload = () => setTimeout(resolve, 180);
    });
    const doc = iframe.contentDocument;
    const pageEls = Array.from(doc?.querySelectorAll(".slip-page") || []);
    if (pageEls.length === 0) {
      throw new Error("No slip pages rendered for PDF export.");
    }

    const pdf = new jsPDF({
      orientation: isA6 ? "portrait" : "landscape",
      unit: "mm",
      format: isA6 ? [105, 148] : "a4",
      compress: true,
    });
    const pageWidth = isA6 ? 105 : 297;
    const pageHeight = isA6 ? 148 : 210;

    for (let i = 0; i < pageEls.length; i++) {
      const canvas = await html2canvas(pageEls[i], {
        scale: 2,
        backgroundColor: "#ffffff",
        useCORS: true,
        logging: false,
      });
      const imgData = canvas.toDataURL("image/png");
      if (i > 0) pdf.addPage(isA6 ? [105, 148] : "a4", isA6 ? "portrait" : "landscape");
      pdf.addImage(imgData, "PNG", 0, 0, pageWidth, pageHeight, undefined, "FAST");
    }

    pdf.save(filename);
  } finally {
    if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
  }
}
