(function () {
  "use strict";

  const CFG = window.SITE_CONFIG || {};
  const CONTENT = window.SITE_CONTENT || {};
  const DEFAULT_ROUTE = "reuteri/yoghurt";

  // ---------- Small helpers ----------
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const esc = (s) =>
    String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // ---------- Tabs (routing via #species/page) ----------
  function route() {
    let [species, page, anchor] = (location.hash.slice(1) || DEFAULT_ROUTE).split("/");
    // In-page anchors like #order or #reviews belong to the yoghurt page
    if (["order", "reviews"].includes(species)) {
      const anchor = species;
      species = "reuteri"; page = "yoghurt";
      showPage(species, page);
      document.getElementById(anchor)?.scrollIntoView();
      return;
    }
    const section = $(`[data-species="${species}"]`);
    if (!section) { location.hash = DEFAULT_ROUTE; return; }
    if (!$(`[data-page="${page}"]`, section)) page = "yoghurt";
    showPage(species, page);
    const target = anchor && document.getElementById(anchor);
    if (target) target.scrollIntoView({ behavior: "smooth" });
    else window.scrollTo(0, 0);
  }

  function showPage(species, page) {
    $$("[data-species]").forEach((s) => (s.hidden = s.dataset.species !== species));
    $$("[data-species-tab]").forEach((a) => a.classList.toggle("active", a.dataset.speciesTab === species));
    const section = $(`[data-species="${species}"]`);
    $$("[data-page]", section).forEach((p) => (p.hidden = p.dataset.page !== page));
    $$("[data-page-tab]", section).forEach((a) => {
      const on = a.dataset.pageTab === page;
      a.classList.toggle("active", on);
      if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
    });
  }

  // ---------- Backend calls (Google Apps Script) ----------
  // text/plain avoids the browser's CORS preflight, which Apps Script can't answer.
  async function postToBackend(payload) {
    if (!CFG.APPS_SCRIPT_URL) throw new Error("not-configured");
    const res = await fetch(CFG.APPS_SCRIPT_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!data.ok) throw new Error(data.error || "unknown");
    return data;
  }

  // ---------- Products + order form ----------
  function renderProducts() {
    const box = $("#qty-inputs");
    const products = CFG.PRODUCTS || [];
    const prices = products.map((p) => p.price);
    const per = Math.min(...prices) === Math.max(...prices)
      ? `${prices[0]} kr per glass`
      : `${Math.min(...prices)}–${Math.max(...prices)} kr per glass`;
    const pkgs = [
      { n: 28, title: "28 glass", sub: "Ett glass om dagen i 4 uker, slik Dr. William Davis anbefaler", price: per, rec: true },
      { n: 7, title: "7 glass", sub: "Ett glass om dagen i en uke", price: per },
      { n: 1, title: "1 glass", sub: "Smaksprøve eller startkultur", price: `${CFG.SMALL_PRICE} kr` },
    ];
    box.innerHTML =
      `<fieldset class="pkg-choice"><legend>Velg pakke</legend>` +
      pkgs.map((k) => `
        <label class="pkg${k.rec ? " pkg-rec" : ""}">
          ${k.rec ? `<span class="pkg-badge">★ Anbefalt</span>` : ""}
          <input type="radio" name="pkg" value="${k.n}"${k.n === 28 ? " checked" : ""}>
          <strong>${k.title}</strong>
          <span class="pkg-sub">${k.sub}</span>
          <span class="pkg-price">${k.price}</span>
        </label>`).join("") +
      `</fieldset>` +
      `<fieldset class="pkg-choice pkg-type"><legend>Velg yoghurt</legend>` +
      products.map((p, i) => `
        <label class="pkg">
          <input type="radio" name="variant" value="${esc(p.id)}"${i === 0 ? " checked" : ""}>
          <strong>${esc(p.name)}</strong>
          <span class="pkg-sub">${p.note ? esc(p.note) : "Ca. 1,6 dl per glass"}</span>
          <span class="pkg-price">${esc(p.price)} kr per glass</span>
        </label>`).join("") +
      `</fieldset>`;
  }

  function setupOrderForm() {
    const form = $("#order-form");
    const deliveryFields = $(".delivery-fields", form);
    const status = $(".form-status", form);

    const totalEl = $(".order-total", form);
    function readItems() {
      const qty = [1, 7, 28].includes(+form.pkg.value) ? +form.pkg.value : 0;
      const p = (CFG.PRODUCTS || []).find((x) => x.id === form.variant.value);
      return p && qty ? [{ p, qty }] : [];
    }
    function updateTotal() {
      const small = +form.pkg.value < CFG.BULK_MIN;
      (CFG.PRODUCTS || []).forEach((p) => {
        const el = form.querySelector(`input[name=variant][value="${p.id}"]`)?.closest(".pkg")?.querySelector(".pkg-price");
        if (el) el.textContent = `${small ? CFG.SMALL_PRICE : p.price} kr per glass`;
      });
      const items = readItems();
      const count = items.reduce((n, x) => n + x.qty, 0);
      if (!count) { totalEl.innerHTML = `<span class="muted">Velg en pakke.</span>`; return; }
      const bulk = count >= CFG.BULK_MIN;
      const kr = (n) => n.toLocaleString("nb-NO") + " kr";
      const row = (label, detail, amount) =>
        `<div class="r-row"><span>${label}${detail ? `<small>${detail}</small>` : ""}</span><span>${kr(amount)}</span></div>`;
      const rows = items.map(({ p, qty }) => {
        const each = bulk ? p.price : CFG.SMALL_PRICE;
        return row(esc(p.name), `${qty} × ${each} kr`, qty * each);
      });
      const total = items.reduce((n, { p, qty }) => n + qty * (bulk ? p.price : CFG.SMALL_PRICE), 0);
      const fee = form.delivery.value === "delivery" ? CFG.DELIVERY_FEE : 0;
      const pant = count * CFG.DEPOSIT;
      if (fee) rows.push(row("Levering i Bergen", "", fee));
      rows.push(`<div class="r-row r-main"><span>Totalt uten pant</span><span>${kr(total + fee)}</span></div>`);
      totalEl.innerHTML = rows.join("") +
        `<div class="r-pant">` +
        `<div class="r-row r-pantrow"><span>+ Pant<small>${count} × ${CFG.DEPOSIT} kr</small></span><span>${kr(pant)}</span></div>` +
        `<p class="r-back">↩ ${kr(pant)} får du tilbake når du leverer glassene etter bruk</p>` +
        `<div class="r-row r-withpant"><span>Totalt med pant</span><span>${kr(total + pant + fee)}</span></div>` +
        `</div>` +
        (count === 1 ? `<p class="r-tip">🥄 Spiser du smaksprøven hjemme hos meg får du den gratis.</p>` : "");
    }
    form.addEventListener("click", (e) => {
      const b = e.target.closest(".qty-btn");
      if (!b) return;
      const input = form[b.dataset.for];
      input.value = Math.max(0, Math.min(99, (parseInt(input.value, 10) || 0) + Number(b.dataset.step)));
      updateTotal();
    });
    form.addEventListener("input", updateTotal);
    form.addEventListener("reset", () => setTimeout(updateTotal));
    updateTotal();

    form.addEventListener("change", (e) => {
      if (e.target.name === "delivery") {
        const isDelivery = form.delivery.value === "delivery";
        deliveryFields.hidden = !isDelivery;
        $(".pickup-note", form).hidden = isDelivery;
        form.address.required = isDelivery;
        form.postcode.required = isDelivery;
      }
    });

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      setStatus(status, "", "");
      if (!form.reportValidity()) return;

      const data = Object.fromEntries(new FormData(form));
      const items = readItems();
      if (!items.length) {
        setStatus(status, "err", "Velg en pakke.");
        return;
      }
      delete data.pkg; delete data.variant;
      data.items = Object.fromEntries(items.map(({ p, qty }) => [p.id, qty]));
      if (data.delivery === "delivery") {
        const pc = parseInt(data.postcode, 10);
        if (!(pc >= CFG.POSTCODE_MIN && pc <= CFG.POSTCODE_MAX)) {
          setStatus(status, "err", "Beklager, jeg leverer bare i Bergen. Du kan gjerne velge henting i stedet.");
          return;
        }
      }
      await submit(form, status, { type: "order", ...data },
        "Takk! Bestillingen er sendt. Jeg tar kontakt snart for å bekrefte.");
    });
  }

  // ---------- Reviews ----------
  async function loadReviews() {
    const box = $("#review-list");
    if (!CFG.APPS_SCRIPT_URL) {
      box.innerHTML = `<p class="muted">Omtaler vises her når nettsiden er koblet til.</p>`;
      return;
    }
    try {
      const res = await fetch(CFG.APPS_SCRIPT_URL + "?action=reviews");
      const data = await res.json();
      const reviews = data.reviews || [];
      if (!reviews.length) {
        box.innerHTML = `<p class="muted">Ingen omtaler ennå. Bli den første!</p>`;
        return;
      }
      box.innerHTML = reviews
        .map((r) => {
          const n = Math.max(1, Math.min(5, Number(r.rating) || 5));
          const date = r.date ? new Date(r.date).toLocaleDateString("nb-NO", { month: "long", year: "numeric" }) : "";
          return `
          <div class="review">
            <div class="stars" aria-label="${n} av 5 stjerner">${"★".repeat(n)}${"☆".repeat(5 - n)}</div>
            <blockquote>${esc(r.text)}</blockquote>
            <div class="who">${esc(r.name)}${date ? " · " + esc(date) : ""}</div>
          </div>`;
        })
        .join("");
    } catch {
      box.innerHTML = `<p class="muted">Klarte ikke å laste omtaler akkurat nå.</p>`;
    }
  }

  function setupReviewForm() {
    const form = $("#review-form");
    const status = $(".form-status", form);
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      setStatus(status, "", "");
      if (!form.reportValidity()) return;
      const data = Object.fromEntries(new FormData(form));
      await submit(form, status, { type: "review", ...data },
        "Tusen takk! Omtalen din vises når jeg har sett gjennom den.");
    });
  }

  // ---------- Shared submit ----------
  async function submit(form, status, payload, okMsg) {
    const btn = $("button[type=submit]", form);
    btn.disabled = true;
    setStatus(status, "", "Sender …");
    try {
      await postToBackend(payload);
      form.reset();
      // Back to the default "pick up": hide and un-require the address fields
      $(".delivery-fields", form)?.setAttribute("hidden", "");
      $(".pickup-note", form)?.removeAttribute("hidden");
      if (form.address) form.address.required = false;
      if (form.postcode) form.postcode.required = false;
      setStatus(status, "ok", okMsg);
    } catch (err) {
      const msg = err.message === "not-configured"
        ? "Skjemaet er ikke koblet til ennå."
        : err.message === "outside-area"
          ? "Beklager, jeg leverer bare i Bergen."
          : "Noe gikk galt. Prøv igjen, eller kontakt meg direkte.";
      setStatus(status, "err", msg);
    } finally {
      btn.disabled = false;
    }
  }

  function setStatus(el, cls, text) {
    el.className = "form-status" + (cls ? " " + cls : "");
    el.textContent = text;
  }

  // ---------- Science page ----------
  function renderStudies(speciesId) {
    const studies = (CONTENT[speciesId] && CONTENT[speciesId].studies) || [];
    const list = $("#study-list");
    const filters = $("#study-filters");
    const ALL = "Alle";
    const types = [ALL, ...new Set(studies.map((s) => s.type))];
    let active = ALL;

    const tagClass = (t) => (/dyr/i.test(t) ? "animal" : /oversikt/i.test(t) ? "review" : "");

    function draw() {
      filters.innerHTML = types
        .map((t) => `<button type="button" class="${t === active ? "active" : ""}" data-type="${esc(t)}">${esc(t)}</button>`)
        .join("");
      list.innerHTML = studies
        .filter((s) => active === ALL || s.type === active)
        .sort((a, b) => b.year - a.year)
        .map((s) => {
          const url = s.url || "https://pubmed.ncbi.nlm.nih.gov/?term=" + encodeURIComponent(s.query || s.title);
          return `
          <div class="study">
            <span class="tag ${tagClass(s.type)}">${esc(s.type)}</span>${s.strain ? `<span class="tag">Stamme: ${esc(s.strain)}</span>` : ""}
            <h3>${esc(s.title)}</h3>
            <p class="meta">${esc(s.authors)} · <em>${esc(s.journal)}</em> · ${esc(s.year)}</p>
            <p>${esc(s.summary)}</p>
            <a href="${esc(url)}" target="_blank" rel="noopener">Les på PubMed →</a>
          </div>`;
        })
        .join("");
    }
    filters.addEventListener("click", (e) => {
      const b = e.target.closest("button[data-type]");
      if (b) { active = b.dataset.type; draw(); }
    });
    draw();
  }

  function renderVideos(speciesId, key = "videos", sel = "#video-list") {
    const videos = (CONTENT[speciesId] && CONTENT[speciesId][key]) || [];
    const grid = $(sel);
    if (!grid) return;
    if (!videos.length) {
      grid.innerHTML = `<p class="muted">Videoer legges til snart.</p>`;
      return;
    }
    // Show a thumbnail first; only load YouTube when clicked (faster page, fewer cookies).
    grid.innerHTML = videos
      .map((v) => `
        <div class="video">
          <div class="frame" data-id="${esc(v.id)}">
            <img class="thumb" src="https://i.ytimg.com/vi/${esc(v.id)}/hqdefault.jpg" alt="" loading="lazy">
            <button class="play" type="button" aria-label="Spill av ${esc(v.title)}">▶</button>
          </div>
          <div class="info"><strong>${esc(v.title)}</strong><span class="small muted">${v.channel ? `<a href="${esc(v.channel)}" target="_blank" rel="noopener">${esc(v.speaker || "")}</a>` : esc(v.speaker || "")}</span></div>
        </div>`)
      .join("");
    grid.addEventListener("click", (e) => {
      const frame = e.target.closest(".frame[data-id]");
      if (!frame || frame.querySelector("iframe")) return;
      frame.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(frame.dataset.id)}?autoplay=1"
        allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen title="YouTube-video"></iframe>`;
    });
  }

  // ---------- Footer ----------
  function setupContact() {
    const link = $("#contact-link");
    if (CFG.CONTACT_EMAIL) link.href = "mailto:" + CFG.CONTACT_EMAIL;
    else $("#contact-wrap").hidden = true;
  }

  // ---------- Små Venner: påskeegg ----------
  function setupFriend() {
    const mark = $(".brand-mark");
    if (!mark) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    function play(cls, ms) {
      mark.classList.remove(cls); void mark.getBoundingClientRect(); mark.classList.add(cls);
      setTimeout(() => mark.classList.remove(cls), ms);
    }
    function mini(x, y) {
      const m = mark.cloneNode(true);
      m.setAttribute("class", "friend-mini");
      m.style.left = x + "px"; m.style.top = y + "px";
      m.style.setProperty("--dx", (Math.random() * 240 - 120).toFixed(0) + "px");
      m.style.setProperty("--dy", (Math.random() * 160 + 40).toFixed(0) + "px");
      m.style.setProperty("--rot", (Math.random() * 360 - 180).toFixed(0) + "deg");
      document.body.appendChild(m);
      setTimeout(() => m.remove(), 1800);
    }

    let parading = false;
    function parade() {
      if (parading) return;
      parading = true;
      setTimeout(() => (parading = false), 12500);
      if (calm) return;
      // En glad magesekk som tar imot hjertene
      const tummy = document.createElement("div");
      tummy.className = "friend-tummy";
      tummy.innerHTML = `<svg viewBox="0 0 64 64" width="72" height="72" aria-hidden="true">
        <path d="M22 2h8v12c0 4 3 6 7 5c9-3 23 1 23 17c0 16-14 26-30 26C14 62 4 52 4 40c0-10 6-15 12-18c4-2 6-4 6-8z" fill="#f7b3c2" stroke="#d9768c" stroke-width="2.2" stroke-linejoin="round"/>
        <g class="ok">
          <circle cx="26" cy="38" r="2.6" fill="#1f2a24"/><circle cx="40" cy="38" r="2.6" fill="#1f2a24"/>
          <circle cx="26.9" cy="37.1" r=".9" fill="#fff"/><circle cx="40.9" cy="37.1" r=".9" fill="#fff"/>
          <path d="M29 44q4 3.5 8 0" stroke="#1f2a24" stroke-width="1.8" fill="none" stroke-linecap="round"/>
        </g>
        <g class="joy">
          <path d="M22.5 39q3.5-5 7 0M36.5 39q3.5-5 7 0" stroke="#1f2a24" stroke-width="2" fill="none" stroke-linecap="round"/>
          <path d="M26 43h14q0 9-7 9t-7-9z" fill="#1f2a24"/>
          <path d="M29 49.5q4-3 8 0q-1 2.5-4 2.5t-4-2.5z" fill="#ef7f97"/>
        </g>
        <circle cx="20" cy="44" r="2.6" fill="#ef7f97" opacity=".7"/><circle cx="46" cy="44" r="2.6" fill="#ef7f97" opacity=".7"/>
      </svg>`;
      document.body.appendChild(tummy);
      // Siste bakterie er ute av skjermen etter ca. 9 s. Ingen nye hjerter etter 7,6 s,
      // så alle rekker fram før magesekken forsvinner.
      let open = true;
      setTimeout(() => (open = false), 7600);
      setTimeout(() => tummy.classList.add("out"), 10600);
      setTimeout(() => tummy.remove(), 11200);

      // Finalen: organer dukker opp der de hører hjemme i kroppen, og magen sender hjerter til alle
      setTimeout(() => {
        if (!tummy.isConnected) return;
        const t = tummy.getBoundingClientRect();
        const cx = t.left + t.width / 2, cy = t.top + t.height / 2;
        // Plassering i forhold til magen, omtrent som i et menneske (sett forfra)
        const ORGANS = [
          { e: "🧠", x: 0, y: -1.85 },
          { e: "👀", x: 0, y: -1.5 },
          { e: "🦷", x: 0, y: -1.15 },
          { e: "🫁", x: -0.6, y: -0.65 },
          { e: "🫀", x: 0.6, y: -0.65 },
          { e: "💪", x: -1.15, y: -0.2, flip: true },
          { e: "💪", x: 1.15, y: -0.2 },
          { e: "🦴", x: -0.45, y: 1 },
          { e: "🦵", x: 0.45, y: 1 },
        ];
        const R = Math.min(105, (innerWidth / 2 - 30) / 1.15, (innerHeight - 160) / 1.85);
        ORGANS.forEach((org, i) => {
          const x = cx + org.x * R, y = cy + org.y * R;
          const o = document.createElement("span");
          o.className = "friend-organ" + (org.flip ? " flip" : "");
          o.innerHTML = `<span class="e">${org.e}</span><svg class="smile" viewBox="0 0 20 12" aria-hidden="true"><path d="M3 5q2.5-3.5 5 0M12 5q2.5-3.5 5 0" stroke="#1f2a24" stroke-width="1.8" fill="none" stroke-linecap="round"/><path d="M7 7.5q3 3.5 6 0" stroke="#1f2a24" stroke-width="1.8" fill="none" stroke-linecap="round"/></svg>`;
          let got = 0;
          o.style.left = x - 16 + "px";
          o.style.top = y - 16 + "px";
          o.style.animationDelay = i * 60 + "ms";
          document.body.appendChild(o);
          setTimeout(() => o.classList.add("out"), 3900);
          setTimeout(() => o.remove(), 4500);
          for (let k = 0; k < 3; k++) setTimeout(() => {
            const h = document.createElement("span");
            h.className = "friend-heart";
            h.textContent = "❤";
            h.style.left = cx - 8 + "px";
            h.style.top = cy - 8 + "px";
            document.body.appendChild(h);
            const a = h.animate([
              { transform: "translate(0,0) scale(.4)", opacity: 0 },
              { transform: `translate(${(x - cx) * 0.5}px,${(y - cy) * 0.5 - 12}px) scale(1.1)`, opacity: 1, offset: 0.5 },
              { transform: `translate(${x - cx}px,${y - cy}px) scale(.5)`, opacity: 0.9 },
            ], { duration: 650, easing: "ease-out" });
            setTimeout(() => h.remove(), 900);
            a.onfinish = () => {
              h.remove();
              o.classList.remove("bump"); void o.offsetWidth; o.classList.add("bump");
              if (++got === 3) o.classList.add("happy");
            };
          }, 400 + k * 450 + i * 70);
        });
        tummy.classList.remove("gulp"); void tummy.offsetWidth; tummy.classList.add("gulp");
      }, 7600);

      function heart(from) {
        if (!open || !from.isConnected) return;
        const r = from.getBoundingClientRect();
        if (r.right < 0 || r.left > innerWidth) return;
        const t = tummy.getBoundingClientRect();
        const h = document.createElement("span");
        h.className = "friend-heart";
        h.textContent = "❤";
        h.style.left = r.left + r.width / 2 - 8 + "px";
        h.style.top = r.top - 6 + "px";
        document.body.appendChild(h);
        const dx = t.left + t.width / 2 - (r.left + r.width / 2);
        const dy = t.top + t.height * 0.6 - r.top;
        const a = h.animate([
          { transform: "translate(0,0) scale(.6)", opacity: 0 },
          { transform: `translate(${dx * 0.3}px,${dy * 0.5 - 30}px) scale(1.1)`, opacity: 1, offset: 0.35 },
          { transform: `translate(${dx}px,${dy}px) scale(.4)`, opacity: 0.9 },
        ], { duration: 1300, easing: "ease-in-out" });
        setTimeout(() => h.remove(), 1500); // sikkerhetsnett: ingen hjerter blir liggende igjen
        a.onfinish = () => {
          h.remove();
          tummy.classList.add("happy");
          tummy.classList.remove("gulp"); void tummy.offsetWidth; tummy.classList.add("gulp");
        };
      }

      for (let i = 0; i < 12; i++) setTimeout(() => {
        const m = mark.cloneNode(true);
        m.setAttribute("class", "friend-parade");
        m.style.bottom = (8 + Math.random() * 40).toFixed(0) + "px";
        document.body.appendChild(m);
        const beat = setInterval(() => heart(m), 700 + Math.random() * 500);
        setTimeout(() => { clearInterval(beat); m.remove(); }, 6000);
      }, i * 280);
    }

    // Gjemt venn som titter fram nederst på siden: klikk for parade
    const foot = $(".site-footer");
    if (foot) {
      const peek = document.createElement("button");
      peek.type = "button";
      peek.className = "friend-peek";
      peek.setAttribute("aria-label", "Hemmelig parade");
      peek.appendChild(mark.cloneNode(true)).setAttribute("class", "");
      const bubble = document.createElement("span");
      bubble.className = "friend-bubble";
      bubble.setAttribute("aria-hidden", "true");
      bubble.textContent = "Hei!";
      peek.appendChild(bubble);
      foot.appendChild(peek);
      peek.addEventListener("click", () => {
        peek.classList.add("say");
        clearTimeout(peek._say);
        peek._say = setTimeout(() => peek.classList.remove("say"), 1800);
        parade();
      });
    }

    // Hold inne logoen i ett sekund (virker også på mobil)
    let holdTimer;
    const brand = mark.closest(".brand");
    const startHold = () => { holdTimer = setTimeout(() => { holdTimer = "done"; parade(); }, 900); };
    const endHold = () => { if (holdTimer !== "done") clearTimeout(holdTimer); };
    brand.addEventListener("pointerdown", startHold);
    brand.addEventListener("pointerup", endHold);
    brand.addEventListener("pointerleave", endHold);
    brand.addEventListener("contextmenu", (e) => { if (holdTimer === "done") e.preventDefault(); });

    // Hopp og snurr: flere måter å snuble over det på
    let hopping = false;
    function hop() {
      if (hopping) return;
      hopping = true;
      play("hop", 900);
      setTimeout(() => (hopping = false), 950);
    }
    // a) Klikk på det latinske navnet øverst
    document.querySelectorAll(".eyebrow").forEach((el) => {
      el.classList.add("friend-trigger");
      el.addEventListener("click", hop);
    });
    // b) Dobbeltklikk eller dobbelttrykk på logoen
    mark.closest(".brand").addEventListener("dblclick", (e) => { e.preventDefault(); hop(); });
    // c) Velkommen tilbake: scroller du langt ned og så tilbake til toppen
    let wentDown = false;
    window.addEventListener("scroll", () => {
      if (scrollY > 1200) wentDown = true;
      else if (wentDown && scrollY < 40) { wentDown = false; hop(); }
    }, { passive: true });

    // 1) Blunker av og til
    if (!calm) (function blink() {
      setTimeout(() => { play("blink", 220); blink(); }, 3500 + Math.random() * 5000);
    })();

    // 2) Kitle: klikk 5 ganger raskt, så deler den seg (celledeling)
    let clicks = [];
    mark.closest(".brand").addEventListener("click", () => {
      const now = Date.now();
      clicks = clicks.filter((t) => now - t < 1500).concat(now);
      play("giggle", 400);
      if (clicks.length >= 5) {
        clicks = [];
        const r = mark.getBoundingClientRect();
        if (!calm) for (let i = 0; i < 8; i++) setTimeout(() => mini(r.left, r.top), i * 90);
      }
    });

    // 3) Skriv «reuteri» hvor som helst på siden
    let typed = "";
    const KONAMI = "ArrowUp,ArrowUp,ArrowDown,ArrowDown,ArrowLeft,ArrowRight,ArrowLeft,ArrowRight,b,a";
    let keys = [];
    document.addEventListener("keydown", (e) => {
      if (e.target.closest && e.target.closest("input, textarea, select")) return;
      typed = (typed + (e.key.length === 1 ? e.key.toLowerCase() : "")).slice(-7);
      if (typed === "reuteri") { typed = ""; hop(); }
      // 4) Konami-koden: en parade av små venner
      keys = keys.concat(e.key).slice(-10);
      if (keys.join(",") === KONAMI) {
        keys = [];
        parade();
      }
    });

    // 5) Hilsen til de nysgjerrige i utviklerverktøyet
    console.log("%c🦠 Hei! Du fant en av Små Venner.", "font-size:14px;color:#3f6b52;font-weight:bold");
    console.log("Hint: klikk på meg fem ganger, hold meg inne, skriv «reuteri», se etter meg nederst på siden, eller prøv ↑↑↓↓←→←→BA.");
  }

  // ---------- Forstørr bilde (lightbox) ----------
  function setupZoom() {
    document.addEventListener("click", (e) => {
      const link = e.target.closest(".zoom-link");
      if (!link || e.ctrlKey || e.metaKey || e.shiftKey) return;
      e.preventDefault();
      const img = link.querySelector("img");
      const box = document.createElement("div");
      box.className = "lightbox";
      box.setAttribute("role", "dialog");
      box.setAttribute("aria-modal", "true");
      box.setAttribute("aria-label", "Forstørret bilde");
      box.innerHTML = `<button type="button" class="lightbox-close" aria-label="Lukk">✕</button><img alt="">`;
      const big = box.querySelector("img");
      big.src = link.href;
      big.alt = img ? img.alt : "";
      document.body.appendChild(box);
      document.body.classList.add("no-scroll");
      const close = () => {
        box.remove();
        document.body.classList.remove("no-scroll");
        document.removeEventListener("keydown", onKey);
        link.focus();
      };
      const onKey = (ev) => { if (ev.key === "Escape") close(); };
      document.addEventListener("keydown", onKey);
      box.addEventListener("click", close);
      box.querySelector(".lightbox-close").focus();
    });
  }

  // ---------- Start ----------
  renderProducts();
  setupOrderForm();
  setupReviewForm();
  loadReviews();
  renderStudies("reuteri");
  renderVideos("reuteri");
  renderVideos("reuteri", "sideEffectVideos", "#side-effect-videos");
  setupContact();
  setupFriend();
  setupZoom();

  // Banner om ventekø: kan lukkes, og husker det i denne nettleseren
  const qb = document.querySelector(".queue-banner");
  if (qb) {
    try { if (localStorage.getItem("queueBannerClosed") === "1") qb.classList.add("hidden"); } catch (e) {}
    qb.querySelector(".queue-close").addEventListener("click", () => {
      qb.classList.add("hidden");
      try { localStorage.setItem("queueBannerClosed", "1"); } catch (e) {}
    });
  }

  // Faner i matinformasjonen
  const fiTabs = document.querySelectorAll(".fi-tabs [role=tab]");
  fiTabs.forEach((tab) => tab.addEventListener("click", () => {
    fiTabs.forEach((t) => {
      const on = t === tab;
      t.setAttribute("aria-selected", on);
      t.tabIndex = on ? 0 : -1;
      document.getElementById(t.getAttribute("aria-controls")).hidden = !on;
    });
  }));
  // Bestill-knappen i toppen: virker også når adressen allerede er #order
  $(".header-order")?.addEventListener("click", (e) => {
    if (location.hash === "#order") { e.preventDefault(); route(); }
  });
  window.addEventListener("hashchange", route);
  route();
})();
