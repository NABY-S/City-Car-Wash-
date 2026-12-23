(function () {
  "use strict";
  var config = window.CW_CONFIG || {}, status = document.getElementById("price-status");
  var content = document.getElementById("price-content"), packs = document.getElementById("price-packs"), rows = document.getElementById("price-rows");
  var live = !!(config.SUPABASE_URL && config.SUPABASE_ANON_KEY), request = 0;
  var columns = ["wash", "engine", "blow", "under"];
  var packages = [
    { key: "premium", title: "Premium service", description: "Body, engine, under, seat, ceiling and vacuum" },
    { key: "interior", title: "Interior service", description: "Seat, ceiling and vacuum" },
    { key: "vacuum", title: "Vacuum only", description: "Quick interior clean-up" }
  ];

  function element(tag, text) {
    var el = document.createElement(tag);
    el.textContent = text;
    return el;
  }
  function amount(value) {
    return Number(value).toLocaleString("en-GH", { maximumFractionDigits: 2 });
  }
  function render(types) {
    rows.replaceChildren();
    packs.replaceChildren();
    types.forEach(function (type) {
      var tr = document.createElement("tr"), name = element("th", type.name);
      name.scope = "row";
      tr.appendChild(name);
      columns.forEach(function (key) { tr.appendChild(element("td", type[key] == null ? "–" : amount(type[key]))); });
      rows.appendChild(tr);
    });
    packages.forEach(function (pkg, index) {
      var offered = types.filter(function (type) { return type[pkg.key] != null; });
      if (!offered.length) return;
      var card = document.createElement("div"), list = document.createElement("dl");
      card.className = "pack" + (index === 0 ? " hot" : "");
      card.appendChild(element("h3", pkg.title));
      card.appendChild(element("p", pkg.description));
      var groups = new Map();
      offered.forEach(function (type) {
        var price = Number(type[pkg.key]);
        if (!groups.has(price)) groups.set(price, []);
        groups.get(price).push(type.name);
      });
      groups.forEach(function (names, price) {
        var term = document.createElement("dt");
        if (names.length === 1) {
          term.textContent = names[0];
        } else {
          var details = document.createElement("details");
          details.appendChild(element("summary", names.length + " vehicle types"));
          details.appendChild(element("span", names.join(", ")));
          term.appendChild(details);
        }
        list.appendChild(term);
        list.appendChild(element("dd", "GH₵" + amount(price)));
      });
      card.appendChild(list);
      packs.appendChild(card);
    });
  }
  async function load() {
    var current = ++request;
    try {
      var types;
      if (live) {
        var response = await fetch(config.SUPABASE_URL.replace(/\/$/, "") + "/rest/v1/vehicle_types?select=name,sort_order,wash,engine,blow,under,vacuum,premium,interior&active=eq.true&order=sort_order,name", {
          headers: { apikey: config.SUPABASE_ANON_KEY, Authorization: "Bearer " + config.SUPABASE_ANON_KEY },
          cache: "no-store"
        });
        if (!response.ok) throw new Error("Price request failed (" + response.status + ")");
        types = await response.json();
      } else if (config.DEMO) {
        var saved = localStorage.getItem("cw_demo_db_v1");
        types = saved ? JSON.parse(saved).types : window.CW_DEFAULT_TYPES;
      } else {
        throw new Error("Price list is not configured");
      }
      if (!Array.isArray(types)) throw new Error("Invalid price list");
      if (current !== request) return;
      types = types.filter(function (type) { return type.active !== false; });
      render(types);
      content.hidden = !types.length;
      status.textContent = !types.length ? "No prices are currently available. Please call us for a price." : live ? "" : "Demo prices shown on this browser only. Please call us to confirm.";
    } catch (error) {
      if (current !== request) return;
      console.error("Could not load the price list:", error);
      content.hidden = true;
      status.textContent = "Prices are temporarily unavailable. Please call us for a price.";
    }
  }
  load();
  document.addEventListener("visibilitychange", function () { if (!document.hidden) load(); });
  window.addEventListener("pageshow", function (event) { if (event.persisted) load(); });
  window.addEventListener("storage", function (event) { if (!live && event.key === "cw_demo_db_v1") load(); });
})();
