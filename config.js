// Site settings. Edit these values. Don't put secrets here: this file is public.
window.SITE_CONFIG = {
  // Paste your Apps Script web app URL here after deploying (ends in /exec).
  APPS_SCRIPT_URL: "",

  // Shown in the footer "Contact" link. Leave empty to hide it.
  CONTACT_EMAIL: "",

  // Delivery area: Bergen postcodes. Pick-up orders skip this check.
  // Must match the same setting in apps-script/Code.gs.
  POSTCODE_MIN: 5003,
  POSTCODE_MAX: 5299,

  // Products shown on the order page. Edit names and prices (NOK).
  PRODUCTS: [
    { id: "glass-180", name: "36-timers yoghurt, 180 ml", price: 0, note: "TODO: sett pris" },
    { id: "glass-180-flote", name: "36-timers yoghurt med fløte, 180 ml", price: 0, note: "Kremere, med mer fløtesmak. TODO: sett pris" },
  ],
};
