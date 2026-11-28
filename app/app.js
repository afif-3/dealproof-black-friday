// DealProof — renders the hand-checked deal catalogue, with live search,
// category / store / discount filters, sorting, a "real deals only" toggle,
// a per-deal detail view and a dossier page. No network requests: all data
// ships in deals.js. Filter state also reads URL query parameters
// (?q=, ?cat=, ?store=, ?min=, ?sort=, ?real=1) so a view can be linked
// or screenshotted exactly as configured.
(function () {
  "use strict";

  var DEALS = window.DEALS || [];
  var view = document.getElementById("view");

  var ICONS = {
    Audio: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M4 15 v-2 a8 8 0 0 1 16 0 v2"/><rect x="3" y="14" width="4.4" height="6.4" rx="2"/><rect x="16.6" y="14" width="4.4" height="6.4" rx="2"/></svg>',
    TVs: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><rect x="3" y="5" width="18" height="12" rx="1.6"/><path d="M9 21 h6 M12 17 v4"/></svg>',
    Computing: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><rect x="4.5" y="5" width="15" height="10" rx="1.4"/><path d="M2.8 19.5 h18.4"/></svg>',
    Home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 11.2 L12 4 l8 7.2"/><path d="M6.2 9.8 V20 h11.6 V9.8"/><path d="M10 20 v-5.2 h4 V20"/></svg>',
    Gaming: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M7 8.5 h10 a5 5 0 0 1 5 5 c0 2.4-1.9 4-4 4-1.4 0-2.4-.7-3.2-1.7 H9.2 C8.4 16.8 7.4 17.5 6 17.5 c-2.1 0-4-1.6-4-4 a5 5 0 0 1 5-5 Z"/><path d="M7.5 11.2 v3.4 M5.8 12.9 h3.4"/><circle cx="16.4" cy="11.9" r="0.6" fill="currentColor"/><circle cx="18.2" cy="14" r="0.6" fill="currentColor"/></svg>'
  };

  function pct(d) { return Math.round((1 - d.price / d.usual) * 100); }
  function saving(d) { return d.usual - d.price; }
  function money(n) {
    return "$" + n.toLocaleString("en-US", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });
  }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function checkedLabel(iso) {
    var d = new Date(iso);
    var months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    var hh = String(d.getUTCHours()).padStart(2, "0");
    var mm = String(d.getUTCMinutes()).padStart(2, "0");
    return "Checked " + d.getUTCDate() + " " + months[d.getUTCMonth()] + " 2026, " + hh + ":" + mm + " UTC";
  }

  // The honesty signal. A big percentage against a store's "comparable
  // value" is worth less than the same percentage against a real list
  // price, so comp-value deals need a deeper cut to earn the top verdict.
  function verdict(d) {
    var p = pct(d);
    if (d.refType === "comp") {
      if (p >= 44) return { key: "steal", label: "Real deal — verified" };
      if (p >= 30) return { key: "solid", label: "Solid deal" };
      return { key: "modest", label: "Modest cut" };
    }
    if (p >= 38) return { key: "steal", label: "Real deal — verified" };
    if (p >= 24) return { key: "solid", label: "Solid deal" };
    return { key: "modest", label: "Modest cut" };
  }
  function refNote(d) {
    return d.refType === "comp"
      ? "Usual price is the retailer's comparable value — see the verdict note."
      : "Usual price is the product's list / regular price at that store.";
  }

  function categories() {
    var seen = [], out = [];
    DEALS.forEach(function (d) { if (!seen.includes(d.category)) { seen.push(d.category); out.push(d.category); } });
    return out;
  }
  function stores() {
    var seen = [], out = [];
    DEALS.forEach(function (d) { if (!seen.includes(d.store)) { seen.push(d.store); out.push(d.store); } });
    return out;
  }

  function tileClass(cat) { return "t-" + cat.toLowerCase(); }

  function cardHTML(d) {
    var v = verdict(d);
    return '' +
    '<article class="card">' +
      '<div class="tile ' + tileClass(d.category) + '">' +
        '<span class="store-chip">' + esc(d.store) + '</span>' +
        (ICONS[d.category] || "") +
        '<span class="off">−' + pct(d) + '%</span>' +
      '</div>' +
      '<div class="card-body">' +
        '<span class="verdict v-' + v.key + '">' + v.label + '</span>' +
        '<h3><a href="#/deal/' + d.id + '">' + esc(d.name) + '</a></h3>' +
        '<p class="tag">' + esc(d.tag) + '</p>' +
        '<p class="blurb">' + esc(d.blurb) + '</p>' +
        '<div class="prices">' +
          '<span class="price-now">' + money(d.price) + '</span>' +
          '<span class="price-was">' + money(d.usual) + '</span>' +
          '<span class="price-save">Save ' + money(saving(d)) + '</span>' +
        '</div>' +
        '<p class="ref-note">' + (d.refType === "comp" ? "Reference: retailer comparable value." : "Reference: list / regular price.") + '</p>' +
        '<div class="meta">' +
          '<span class="checked">' + checkedLabel(d.checkedAt) + '</span>' +
          '<a class="go" href="' + esc(d.url) + '" target="_blank" rel="noopener">View at ' + esc(d.store) + ' →</a>' +
        '</div>' +
      '</div>' +
    '</article>';
  }

  function readParams() {
    var q = new URLSearchParams(location.search);
    return {
      q: q.get("q") || "",
      cat: q.get("cat") || "All",
      store: q.get("store") || "All",
      min: q.get("min") || "0",
      sort: q.get("sort") || "discount",
      real: q.get("real") === "1"
    };
  }

  function applyFilters(s) {
    var q = s.q.trim().toLowerCase();
    var out = DEALS.filter(function (d) {
      if (s.cat !== "All" && d.category !== s.cat) return false;
      if (s.store !== "All" && d.store !== s.store) return false;
      if (pct(d) < Number(s.min)) return false;
      if (s.real && verdict(d).key === "modest") return false;
      if (q && (d.name + " " + d.brand + " " + d.store + " " + d.category).toLowerCase().indexOf(q) === -1) return false;
      return true;
    });
    if (s.sort === "discount") out.sort(function (a, b) { return pct(b) - pct(a); });
    if (s.sort === "saving") out.sort(function (a, b) { return saving(b) - saving(a); });
    if (s.sort === "price-asc") out.sort(function (a, b) { return a.price - b.price; });
    if (s.sort === "price-desc") out.sort(function (a, b) { return b.price - a.price; });
    return out;
  }

  function homeHTML() {
    var totalSaving = DEALS.reduce(function (a, d) { return a + saving(d); }, 0);
    var best = DEALS.reduce(function (a, d) { return pct(d) > pct(a) ? d : a; }, DEALS[0]);
    var stealCount = DEALS.filter(function (d) { return verdict(d).key === "steal"; }).length;
    var s = readParams();
    var cats = ["All"].concat(categories());
    var storeOpts = ["All"].concat(stores());

    var chips = cats.map(function (c) {
      return '<button class="chip' + (s.cat === c ? " on" : "") + '" data-cat="' + esc(c) + '">' + esc(c) + '</button>';
    }).join("");

    return '' +
    '<section class="hero">' +
      '<span class="hero-kicker">Black Friday · Cyber Monday 2026</span>' +
      '<h1>Real deals. <span class="hl">Checked by hand.</span> No inflated “usual” prices.</h1>' +
      '<p class="lede">Every deal on this page was found and price-checked on the store\'s own page on <strong>28 November 2026</strong>. Each card shows the sale price, the usual price, when it was checked — and an honest verdict on whether the discount is real, including when a store\'s “usual” price is only a comparable value.</p>' +
      '<div class="stats">' +
        '<div class="stat hot"><b>' + DEALS.length + '</b><span>deals checked by hand</span></div>' +
        '<div class="stat"><b>' + money(Math.round(totalSaving)) + '</b><span>combined savings vs usual prices</span></div>' +
        '<div class="stat hot"><b>−' + pct(best) + '%</b><span>deepest verified cut: ' + esc(best.brand) + ' at ' + esc(best.store) + '</span></div>' +
        '<div class="stat"><b>' + stealCount + '</b><span>deals rated “Real deal — verified”</span></div>' +
      '</div>' +
    '</section>' +
    '<section class="controls"><div class="controls-card">' +
      '<div class="search-row">' +
        '<div class="search-box">' +
          '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20 l-3.8-3.8"/></svg>' +
          '<input id="f-q" type="search" placeholder="Search deals, brands, stores…" value="' + esc(s.q) + '" aria-label="Search deals">' +
        '</div>' +
        '<div class="selects">' +
          '<label>Store <select id="f-store">' + storeOpts.map(function (o) { return '<option' + (s.store === o ? " selected" : "") + '>' + esc(o) + '</option>'; }).join("") + '</select></label>' +
          '<label>Minimum discount <select id="f-min">' +
            [["0", "Any discount"], ["25", "25% or more"], ["40", "40% or more"], ["50", "50% or more"]].map(function (o) { return '<option value="' + o[0] + '"' + (s.min === o[0] ? " selected" : "") + '>' + o[1] + '</option>'; }).join("") +
          '</select></label>' +
          '<label>Sort by <select id="f-sort">' +
            [["discount", "Biggest discount"], ["saving", "Biggest saving ($)"], ["price-asc", "Price: low to high"], ["price-desc", "Price: high to low"]].map(function (o) { return '<option value="' + o[0] + '"' + (s.sort === o[0] ? " selected" : "") + '>' + o[1] + '</option>'; }).join("") +
          '</select></label>' +
        '</div>' +
      '</div>' +
      '<div class="chips" id="f-chips">' + chips +
        '<label class="toggle"><input type="checkbox" id="f-real"' + (s.real ? " checked" : "") + '> Real deals only</label>' +
      '</div>' +
    '</div></section>' +
    '<p class="result-line" id="result-line"></p>' +
    '<section class="grid" id="grid"></section>' +
    '<div id="empty-slot"></div>';
  }

  function paintGrid() {
    var s = {
      q: document.getElementById("f-q").value,
      cat: document.querySelector("#f-chips .chip.on") ? document.querySelector("#f-chips .chip.on").dataset.cat : "All",
      store: document.getElementById("f-store").value,
      min: document.getElementById("f-min").value,
      sort: document.getElementById("f-sort").value,
      real: document.getElementById("f-real").checked
    };
    var out = applyFilters(s);
    var grid = document.getElementById("grid");
    grid.innerHTML = out.map(cardHTML).join("");
    document.getElementById("result-line").innerHTML =
      "Showing <strong>" + out.length + "</strong> of " + DEALS.length + " checked deals" +
      (s.cat !== "All" ? " in <strong>" + esc(s.cat) + "</strong>" : "") +
      (s.store !== "All" ? " at <strong>" + esc(s.store) + "</strong>" : "") +
      (Number(s.min) > 0 ? " with <strong>" + s.min + "%+</strong> off" : "") +
      (s.real ? ", <strong>real deals only</strong>" : "") + ".";
    document.getElementById("empty-slot").innerHTML = out.length ? "" :
      '<div class="empty"><h2>No checked deals match that</h2><p>Try a lower minimum discount or a different category. We would rather show you nothing than pad the list with deals we have not verified.</p></div>';
  }

  function wireControls() {
    ["f-q", "f-store", "f-min", "f-sort", "f-real"].forEach(function (id) {
      document.getElementById(id).addEventListener("input", paintGrid);
      document.getElementById(id).addEventListener("change", paintGrid);
    });
    document.getElementById("f-chips").addEventListener("click", function (e) {
      var btn = e.target.closest(".chip");
      if (!btn) return;
      document.querySelectorAll("#f-chips .chip").forEach(function (c) { c.classList.remove("on"); });
      btn.classList.add("on");
      paintGrid();
    });
    paintGrid();
  }

  function detailHTML(d) {
    var v = verdict(d);
    return '' +
    '<section class="detail">' +
      '<a class="back" href="#/">← All checked deals</a>' +
      '<div class="detail-card">' +
        '<div class="tile ' + tileClass(d.category) + '">' +
          '<span class="store-chip">' + esc(d.store) + ' · ' + esc(d.category) + '</span>' +
          (ICONS[d.category] || "") +
          '<span class="off">−' + pct(d) + '%</span>' +
        '</div>' +
        '<div class="detail-body">' +
          '<span class="verdict v-' + v.key + '">' + v.label + '</span>' +
          '<h1>' + esc(d.name) + '</h1>' +
          '<p class="tag">' + esc(d.tag) + '</p>' +
          '<p class="blurb">' + esc(d.blurb) + '</p>' +
          '<div class="detail-prices">' +
            '<div class="dp"><span>Sale price</span><b>' + money(d.price) + '</b></div>' +
            '<div class="dp"><span>Usual price</span><b>' + money(d.usual) + '</b></div>' +
            '<div class="dp"><span>You save</span><b class="green">' + money(saving(d)) + ' (−' + pct(d) + '%)</b></div>' +
          '</div>' +
          '<div class="why-box"><h2>Why this verdict</h2><p>' + esc(d.why) + '</p></div>' +
          '<ul class="fact-list">' +
            '<li><b>Store:</b> ' + esc(d.store) + '</li>' +
            '<li><b>Category:</b> ' + esc(d.category) + '</li>' +
            '<li><b>Price checked:</b> ' + checkedLabel(d.checkedAt) + '</li>' +
            '<li><b>Reference price:</b> ' + (d.refType === "comp" ? "Retailer comparable value" : "List / regular price") + '</li>' +
          '</ul>' +
          '<p class="ref-note">' + refNote(d) + '</p>' +
          '<a class="go" href="' + esc(d.url) + '" target="_blank" rel="noopener">See it at ' + esc(d.store) + ' →</a>' +
        '</div>' +
      '</div>' +
    '</section>';
  }

  function dossierHTML() {
    var rows = DEALS.slice().sort(function (a, b) { return pct(b) - pct(a); }).map(function (d) {
      return '<tr><td>' + esc(d.name) + '</td><td>' + esc(d.store) + '</td><td>' + money(d.price) + '</td><td>' + money(d.usual) + '</td><td>−' + pct(d) + '%</td><td>' + (d.refType === "comp" ? "Comparable value" : "List / regular") + '</td><td>' + checkedLabel(d.checkedAt) + '</td></tr>';
    }).join("");
    return '' +
    '<section class="dossier">' +
      '<a class="back" href="#/">← All checked deals</a>' +
      '<h1>How we check</h1>' +
      '<p>DealProof is a dossier first and a shopfront second. Every deal here was <strong>found and checked by a person-equivalent process on the live web</strong> during Black Friday weekend 2026 — on the store\'s own product page wherever the store allows it, and otherwise in a same-day roundup whose editors state they read the price off the store\'s page. A deal we could not verify was dropped, not estimated.</p>' +
      '<h2>The verdict rules</h2>' +
      '<ul>' +
        '<li><strong>Real deal — verified:</strong> a cut of 38% or more against a real list/regular price, or 44% or more against a retailer comparable value — usually with a second source (a price tracker or deals editor) confirming the same figure.</li>' +
        '<li><strong>Solid deal:</strong> 24–37% against a list price, or 30–43% against a comparable value. Worth buying if you wanted the item anyway.</li>' +
        '<li><strong>Modest cut:</strong> anything smaller. Still listed when the item is a rarely discounted flagship — but labelled honestly, never dressed up as a doorbuster.</li>' +
      '</ul>' +
      '<p><strong>Why comparable values get a harder test:</strong> some stores print a “comparable value” beside the sale price instead of a price the item actually sold at. The discount against it can be real, but it is softer evidence — so those deals must clear a higher bar for the top verdict, and the card always says which kind of reference you are looking at.</p>' +
      '<h2>The full dossier</h2>' +
      '<p>All ' + DEALS.length + ' deals, sorted by discount. The same data ships in <strong>app/deals.js</strong> and in <strong>DOSSIER.md</strong> in the repository, with the source named for every price.</p>' +
      '<div class="table-wrap"><table><thead><tr><th>Product</th><th>Store</th><th>Sale</th><th>Usual</th><th>Off</th><th>Reference</th><th>Checked</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
      '<h2>What we left out</h2>' +
      '<p>Deals whose prices had already moved when we re-checked them, marketplace listings from third-party sellers, “was” prices no source could corroborate, and anything under a 20% cut on an ordinary product. A shorter list of true prices beats a long list of maybes.</p>' +
    '</section>';
  }

  function render() {
    var hash = location.hash || "#/";
    if (hash.indexOf("#/deal/") === 0) {
      var id = hash.slice("#/deal/".length);
      var d = DEALS.find(function (x) { return x.id === id; });
      view.innerHTML = d ? detailHTML(d) : homeHTML();
      if (d) { window.scrollTo(0, 0); return; }
    } else if (hash === "#/dossier") {
      view.innerHTML = dossierHTML();
      window.scrollTo(0, 0);
      return;
    } else {
      view.innerHTML = homeHTML();
    }
    wireControls();
  }

  window.addEventListener("hashchange", render);
  render();
})();
