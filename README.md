# Ferment Bergen

Static website (GitHub Pages) + Google Apps Script backend (orders and reviews go into a Google Sheet).

## Files

| File | What it is |
|---|---|
| `index.html` | All page text. Search for `TODO` (highlighted yellow on the page) to find what to fill in |
| `config.js` | Apps Script URL, contact email, products and prices, delivery postcodes |
| `content.js` | Studies and YouTube videos for the Science page |
| `styles.css`, `app.js` | Look and behaviour |
| `apps-script/Code.gs` | Backend: copy into Apps Script (not served by the website) |

## 1. Backend: Google Sheet + Apps Script

1. Create a new Google Sheet, e.g. "Ferment Bergen orders".
2. In the Sheet: **Extensions → Apps Script**. Delete what's there and paste in all of `apps-script/Code.gs`.
3. Edit the settings at the top (email, products). Save.
4. In the function dropdown pick **setup**, click **Run**, and approve the permissions (Google warns that the app isn't verified: click *Advanced → Go to project*). This creates the *Bestillinger* (orders) and *Omtaler* (reviews) tabs.
5. **Deploy → New deployment → type: Web app**
   - Execute as: **Me**
   - Who has access: **Anyone**
6. Copy the web app URL (ends in `/exec`) into `APPS_SCRIPT_URL` in `config.js`.

When you change `Code.gs` later: **Deploy → Manage deployments → edit (pencil) → Version: New version → Deploy**. That keeps the same URL.

## 2. Website: GitHub Pages

1. Create a **public** repository on GitHub (free Pages needs public).
2. Upload everything in this folder.
3. Repository **Settings → Pages → Source: Deploy from a branch → `main` / root**.
4. The site appears at `https://<username>.github.io/<repo>/` after a minute.

## Daily use

- **Orders**: you get an email per order, and a row in *Bestillinger*. Use the *Status* column (Ny / Bekreftet / Levert) however you like.
- **Reviews**: new reviews land in *Omtaler* unticked. Tick **Godkjent** to show one on the site. Reviewer emails are never shown publicly.

The site is in Norwegian (bokmål). Study titles stay in English, as published.

## Adding a new species later

1. In `index.html`, copy the whole `<section data-species="reuteri">…</section>` block, change `reuteri` to the new id (e.g. `kefir`) and rewrite the text.
2. Add a tab link in the header: `<a href="#kefir/yoghurt" data-species-tab="kefir">…</a>`.
3. Add a `kefir: { studies: [], videos: [] }` entry in `content.js`.

(When there are two species, the study/video lists need unique element ids per species: ask Claude to do that step.)

## Before you start selling

- Check whether you need to register with **Mattilsynet** as a food business, and fill in the footer TODO.
- Keep health claims off the order page. The Science page is information, with links to the studies.
