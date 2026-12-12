// Site settings. Edit these values. Don't put secrets here: this file is public.
window.SITE_CONFIG = {
  // Paste your Apps Script web app URL here after deploying (ends in /exec).
  APPS_SCRIPT_URL: "https://script.google.com/macros/s/AKfycbws1d3IdlgmB0-obExWAK8Ge6_d0EM_M3jrovwAIOciHBI2QTglghVQME3uPpYseyoV/exec",

  // Shown in the footer "Contact" link. Leave empty to hide it.
  CONTACT_EMAIL: "",

  // Delivery area: Bergen postcodes. Pick-up orders skip this check.
  // Must match the same setting in apps-script/Code.gs.
  POSTCODE_MIN: 5003,
  POSTCODE_MAX: 5299,

  // Prices (NOK). "price" applies when the order has at least BULK_MIN glasses
  // in total (both kinds count together); smaller orders cost SMALL_PRICE per glass. Must match apps-script/Code.gs.
  BULK_MIN: 7,
  SMALL_PRICE: 299,
  // Delivery fee in Bergen (NOK). Pick-up is free.
  DELIVERY_FEE: 299,
  // Deposit (pant) per glass in NOK, refunded when the glass is returned.
  DEPOSIT: 49,

  // Products shown on the order page.
  PRODUCTS: [
    { id: "glass-180", name: "L. reuteri yoghurt", price: 99, note: "" },
    { id: "glass-180-flote", name: "L. reuteri yoghurt m/fløte", price: 119, note: "Tykkere, med mer fløtesmak." },
  ],
};
