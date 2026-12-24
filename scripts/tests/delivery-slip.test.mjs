import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  DEFAULT_SHIPPER_CONFIG,
  SLIP_PRESETS,
  buildPrintableSheetHtml,
  escapeHtml,
  orderToSlipItem,
  sanitizeSlipHtml,
  shipmentToSlipItem,
} from "../../src/lib/deliverySlip.js";

const projectRoot = fileURLToPath(new URL("../..", import.meta.url));

test("escapeHtml neutralizes HTML injection characters", () => {
  assert.equal(
    escapeHtml(`<script>alert("x" & 'y')</script>`),
    "&lt;script&gt;alert(&quot;x&quot; &amp; &#39;y&#39;)&lt;/script&gt;",
  );
});

test("sanitizeSlipHtml strips active scripts, iframes, handlers, and javascript URIs while keeping SVG/CSS", () => {
  const dirty = `
    <style>.tsw-slip { border: 2px solid #000; }</style>
    <div onclick="alert(1)">
      <svg viewBox="0 0 10 10"><path d="M0 0h10v10H0z" /></svg>
      <a href="javascript:evil()">bad</a>
      <script>fetch('https://evil.test')</script>
      <iframe src="https://evil.test"></iframe>
      {{name}}
    </div>
  `;
  const clean = sanitizeSlipHtml(dirty);
  assert.equal(/<script/i.test(clean), false);
  assert.equal(/<iframe/i.test(clean), false);
  assert.equal(/onclick=/i.test(clean), false);
  assert.equal(/javascript:/i.test(clean), false);
  assert.match(clean, /<style>\.tsw-slip/);
  assert.match(clean, /<svg viewBox="0 0 10 10">/);
  assert.match(clean, /\{\{name\}\}/);
});

test("orderToSlipItem and shipmentToSlipItem classify COD, prepaid, DC-only, and Bykea", () => {
  const cod = orderToSlipItem({
    _id: "o1",
    orderNumber: "TSW-101",
    payment: { method: "cod", status: "pending" },
    totals: { amountDue: 3850, shippingFee: 350 },
    shippingAddress: { fullName: "Ali", phone: "03001234567", addressLine1: "Block 5", city: "Karachi" },
  });
  assert.equal(cod.presetKey, "cod_return");
  assert.equal(cod.badge, "COD PARCEL");
  assert.equal(cod.amount, "3850");
  assert.equal(cod.includeReturnAddress, true);

  const dcOnly = orderToSlipItem({
    _id: "o2",
    orderNumber: "TSW-102",
    payment: { method: "advance_cod", status: "partial_paid" },
    totals: { amountDue: 350, shippingFee: 350 },
    shippingAddress: { fullName: "Sara", phone: "03111234567", addressLine1: "DHA", city: "Lahore" },
  });
  assert.equal(dcOnly.presetKey, "dc_only");
  assert.equal(dcOnly.badge, "DELIVERY CHARGES ONLY");
  assert.equal(dcOnly.includeReturnAddress, false);

  const prepaid = orderToSlipItem({
    _id: "o3",
    orderNumber: "TSW-103",
    payment: { method: "easypaisa", status: "paid" },
    totals: { amountDue: 0, shippingFee: 350 },
    shippingAddress: { fullName: "Zain", phone: "03211234567", addressLine1: "F-10", city: "Islamabad" },
  });
  assert.equal(prepaid.presetKey, "non_cod_return");
  assert.equal(prepaid.collectsCash, false);

  const bykea = shipmentToSlipItem({
    _id: "s1",
    shipmentNumber: "SHP-1",
    courierName: "bykea",
    cod: { isCOD: false, codAmount: 0 },
    shippingAddress: { fullName: "Hina", phone: "03331234567", addressLine1: "Gulshan", city: "Karachi" },
  });
  assert.equal(bykea.presetKey, "bykea");
  assert.equal(bykea.badge, "BYKEA PARCEL");
  assert.equal(bykea.collectsCash, false);
});

test("buildPrintableSheetHtml renders 4-up A4 landscape and single A6 sheets safely", () => {
  assert.ok(SLIP_PRESETS.length >= 6);
  const a4Html = buildPrintableSheetHtml({
    slips: [
      {
        presetKey: "cod_return",
        name: "<b>Ali</b>",
        address: "Johar, Karachi",
        contact: "03001234567",
        amount: "4200",
        collectsCash: true,
        includeReturnAddress: true,
      },
    ],
    layout: "a4_4up",
    shipperConfig: DEFAULT_SHIPPER_CONFIG,
  });
  assert.match(a4Html, /@page \{ size: A4 landscape;/);
  assert.match(a4Html, /Page 1 of 1/);
  assert.match(a4Html, /&lt;b&gt;Ali&lt;\/b&gt;/);
  assert.match(a4Html, /4,200/);
  assert.match(a4Html, /SAIMA CLASSIC/);
  assert.match(a4Html, /975/);

  const a6Html = buildPrintableSheetHtml({
    slips: [{ presetKey: "bykea", name: "Hina", address: "Clifton", contact: "0300", collectsCash: false }],
    layout: "thermal_a6",
  });
  assert.match(a6Html, /@page \{ size: 105mm 148mm;/);
  assert.match(a6Html, /BYKEA PARCEL/);
  assert.match(a6Html, /PREPAID PARCEL — DO NOT COLLECT CASH/);

  assert.ok(
    fs.existsSync(path.join(projectRoot, "src/app/(dashboard)/delivery-slips/page.jsx")),
    "/delivery-slips App Router page must exist",
  );
});
