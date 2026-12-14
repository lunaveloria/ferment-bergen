/**
 * Små Venner backend: Google Apps Script bound to a Google Sheet.
 *
 * - POST {type:"order", ...}  -> new row in "Orders" + email to you
 * - POST {type:"review", ...} -> new row in "Reviews" (hidden until you tick "Approved")
 * - GET  ?action=reviews      -> approved reviews as JSON (no emails included)
 *
 * Setup: see README.md. Run setup() once from the editor.
 */

// ===== Settings =====
const NOTIFY_EMAIL = "";          // where order emails go; empty = the Google account that owns the script
const SEND_CUSTOMER_CONFIRMATION = true;
const BRAND = "Små Venner";
const POSTCODE_MIN = 5003;        // keep in sync with config.js
const POSTCODE_MAX = 5299;
const PRODUCTS = {                // keep ids in sync with config.js
  "glass-180": "Syrnet melk med L. reuteri",
  "glass-180-flote": "Syrnet melk med L. reuteri m/fløte",
};
// Prices in NOK, keep in sync with config.js. PRICES apply from BULK_MIN glasses.
const PRICES = { "glass-180": 99, "glass-180-flote": 119 };
const BULK_MIN = 7;
const SMALL_PRICE = 299;
const DELIVERY_FEE = 299;         // NOK, delivery in Bergen. Pick-up is free.
const DEPOSIT = 49;               // NOK pant per glass, refunded when returned

const ORDERS = "Bestillinger";
const REVIEWS = "Omtaler";
const ORDER_HEADERS = ["Mottatt", "Status", "Navn", "Telefon", "E-post", "Produkt", "Antall",
  "Sum (kr)", "Levering", "Adresse", "Postnummer", "Ønsket tid", "Melding"];
const REVIEW_HEADERS = ["Mottatt", "Godkjent", "Navn", "Vurdering", "Omtale", "E-post"];

// ===== One-time setup: creates the two tabs with headers =====
function setup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  makeSheet_(ss, ORDERS, ORDER_HEADERS);
  const reviews = makeSheet_(ss, REVIEWS, REVIEW_HEADERS);
  reviews.getRange("B2:B1000").insertCheckboxes();
}

function makeSheet_(ss, name, headers) {
  const sheet = ss.getSheetByName(name) || ss.insertSheet(name);
  sheet.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight("bold");
  sheet.setFrozenRows(1);
  return sheet;
}

// ===== GET: public, approved reviews only =====
function doGet(e) {
  if (e && e.parameter && e.parameter.action === "reviews") {
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(REVIEWS);
    const rows = sheet.getLastRow() > 1
      ? sheet.getRange(2, 1, sheet.getLastRow() - 1, REVIEW_HEADERS.length).getValues()
      : [];
    const reviews = rows
      .filter((r) => r[1] === true && r[4])
      .map((r) => ({ date: r[0], name: String(r[2]), rating: Number(r[3]), text: String(r[4]) }))
      .reverse(); // newest first
    return json_({ ok: true, reviews: reviews });
  }
  return json_({ ok: true });
}

// ===== POST: orders and reviews =====
function doPost(e) {
  let data;
  try {
    data = JSON.parse(e.postData.contents);
  } catch (err) {
    return json_({ ok: false, error: "bad-request" });
  }

  // Spam trap: bots fill hidden fields. Pretend success, store nothing.
  if (data.website) return json_({ ok: true });

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    if (data.type === "order") return handleOrder_(data);
    if (data.type === "review") return handleReview_(data);
    return json_({ ok: false, error: "unknown-type" });
  } catch (err) {
    console.error(err);
    return json_({ ok: false, error: "server-error" });
  } finally {
    lock.releaseLock();
  }
}

function handleOrder_(d) {
  const name = clean_(d.name, 80);
  const phone = clean_(d.phone, 20);
  const email = clean_(d.email, 120);
  // items: { productId: quantity }. Unknown ids are ignored, each quantity is clamped to 0–99.
  const raw = d.items && typeof d.items === "object" ? d.items : {};
  const items = Object.keys(PRODUCTS)
    .map((id) => ({ id, qty: Math.max(0, Math.min(99, parseInt(raw[id], 10) || 0)) }))
    .filter((x) => x.qty > 0);
  const qty = items.reduce((n, x) => n + x.qty, 0);
  const delivery = d.delivery === "delivery" ? "delivery" : "pickup";
  const address = delivery === "delivery" ? clean_(d.address, 120) : "";
  const postcode = delivery === "delivery" ? clean_(d.postcode, 4) : "";

  if (!name || !phone || !isEmail_(email) || !qty) return json_({ ok: false, error: "missing-fields" });
  if (delivery === "delivery") {
    const pc = parseInt(postcode, 10);
    if (!address || !(pc >= POSTCODE_MIN && pc <= POSTCODE_MAX)) return json_({ ok: false, error: "outside-area" });
  }

  const bulk = qty >= BULK_MIN;
  const priced = items.map((x) => ({ ...x, each: bulk ? PRICES[x.id] : SMALL_PRICE }));
  const fee = delivery === "delivery" ? DELIVERY_FEE : 0;
  const pant = qty * DEPOSIT;
  const total = priced.reduce((n, x) => n + x.qty * x.each, 0) + pant + fee;
  const productText = priced.map((x) => `${x.qty} × ${PRODUCTS[x.id]}`).join("; ");

  const row = [new Date(), "Ny", name, phone, email, productText, qty, total,
    delivery === "delivery" ? "Levering" : "Henting", address, postcode,
    clean_(d.when, 80), clean_(d.message, 600)];
  SpreadsheetApp.getActiveSpreadsheet().getSheetByName(ORDERS).appendRow(row.map(safeCell_));

  const summary =
    priced.map((x) => `${x.qty} × ${PRODUCTS[x.id]} à ${x.each} kr\n`).join("") +
    `Pant: ${qty} × ${DEPOSIT} kr = ${pant} kr (tilbakebetales når glassene leveres)\n` +
    (fee ? `Levering i Bergen: ${fee} kr\n` : "") +
    `Totalt: ${total} kr\n` +
    (delivery === "delivery" ? `Levering til: ${address}, ${postcode}\n` : "Henting\n") +
    (d.message ? `Melding: ${clean_(d.message, 600)}\n` : "");

  MailApp.sendEmail({
    to: NOTIFY_EMAIL || Session.getEffectiveUser().getEmail(),
    replyTo: email,
    subject: `Ny bestilling: ${name} (${qty} glass, ${total} kr)`,
    body: `${name}\n${phone}\n${email}\n\n${summary}`,
  });

  if (SEND_CUSTOMER_CONFIRMATION) {
    const itemsText = priced.map((x) => `${x.qty} × ${PRODUCTS[x.id]}`).join(", ");
    const customerBody =
      `Hei ${name},\n` +
      `Takk for bestillingen.\n\n` +
      `Jeg venter på flere glass og en ny maskin.\n` +
      `Du står nå i kø og jeg tar kontakt for betaling så snart utstyret er på plass.\n\n` +
      `---\n` +
      (d.message ? `Melding: ${clean_(d.message, 600)}\n` : "") +
      (delivery === "delivery"
        ? `Leveres til ${address}, ${postcode}: ${itemsText}\n\n`
        : `Hentes ved Mulen Snuplass: ${itemsText}\n\n`) +
      `Pris:\n` +
      priced.map((x) => `${x.qty} × ${PRODUCTS[x.id]} à ${x.each} kr\n`).join("") +
      `Pant: ${qty} × ${DEPOSIT} kr = ${pant} kr (tilbakebetales når glassene leveres)\n` +
      (fee ? `Levering i Bergen: ${fee} kr\n` : "") +
      `Totalt: ${total} kr\n` +
      `---\n\n` +
      `Hilsen Luna fra ${BRAND}`;
    MailApp.sendEmail({
      to: email,
      name: BRAND,
      subject: `${BRAND}: vi har mottatt bestillingen din`,
      body: customerBody,
    });
  }
  return json_({ ok: true });
}

function handleReview_(d) {
  const name = clean_(d.name, 40);
  const text = clean_(d.text, 800);
  const email = clean_(d.email, 120);
  const rating = Math.max(1, Math.min(5, parseInt(d.rating, 10) || 5));
  if (!name || !text || !isEmail_(email)) return json_({ ok: false, error: "missing-fields" });

  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(REVIEWS);
  sheet.appendRow([new Date(), false, name, rating, text, email].map(safeCell_));
  sheet.getRange(sheet.getLastRow(), 2).insertCheckboxes();
  return json_({ ok: true });
}

// ===== Helpers =====
function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
function clean_(v, max) {
  return String(v == null ? "" : v).replace(/[\u0000-\u001f]/g, " ").trim().slice(0, max);
}
function isEmail_(s) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
}
// Stop text starting with = + - @ from being run as a spreadsheet formula
function safeCell_(v) {
  return typeof v === "string" && /^[=+\-@]/.test(v) ? "'" + v : v;
}
