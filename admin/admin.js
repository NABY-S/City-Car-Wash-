/* City Car Wash: admin dashboard */
(function () {
  "use strict";
  var CFG = window.CW_CONFIG || {};
  var LIVE = !!(CFG.SUPABASE_URL && CFG.SUPABASE_ANON_KEY), DEMO = !LIVE && !!CFG.DEMO;
  var URLB = (CFG.SUPABASE_URL || "").replace(/\/$/, ""), AKEY = CFG.SUPABASE_ANON_KEY || "";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var SERVICES = { body: "Body", engine: "Engine", under: "Under", blow: "Blow", vacuum: "Vacuum", premium: "Premium package", interior: "Interior package", paint: "Paint correction", tyre: "Tyre rejuvenation", waxing: "Waxing", rim: "Rim cleaning" };
  var PRICE_KEY = { body: "wash", engine: "engine", under: "under", blow: "blow", vacuum: "vacuum", premium: "premium", interior: "interior" };
  var NO_PRICE = ["paint", "tyre", "waxing", "rim"];
  var COVERS = { premium: ["body", "engine", "under", "vacuum", "interior"], interior: ["vacuum"] };
  var me = null, types = [], day = today(), recovery = null;

  function today() { return new Date().toISOString().slice(0, 10); } /* Ghana is on GMT all year */
  function money(n) { return "GH₵ " + Number(n || 0).toLocaleString("en-GH", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function niceDate(d) { return new Date(d + "T12:00:00Z").toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }); }
  function toast(msg, bad) { var t = document.createElement("div"); t.className = "toast" + (bad ? " bad" : ""); t.textContent = msg; $("#toasts").appendChild(t); setTimeout(function () { t.remove(); }, 4500); }
  function isAdmin() { return me && me.role === "admin"; }

  function modal(html) {
    var bg = document.createElement("div"); bg.className = "modal-bg";
    bg.innerHTML = '<div class="modal" role="dialog" aria-modal="true">' + html + "</div>";
    bg.close = function () { bg.remove(); document.removeEventListener("keydown", onKey); };
    function onKey(e) { if (e.key === "Escape") bg.close(); }
    document.addEventListener("keydown", onKey);
    bg.addEventListener("click", function (e) { if (e.target.closest("[data-close]")) bg.close(); });
    document.body.appendChild(bg); return bg;
  }

  /* ================= data layer ================= */
  var SKEY = "cw_admin_session", DKEY = "cw_demo_db_v1", sess = null, mem = null;
  function saveSess(s) { sess = s; try { if (s) localStorage.setItem(SKEY, JSON.stringify(s)); else localStorage.removeItem(SKEY); } catch (e) {} }
  async function refresh() {
    var r = await fetch(URLB + "/auth/v1/token?grant_type=refresh_token", { method: "POST", headers: { apikey: AKEY, "Content-Type": "application/json" }, body: JSON.stringify({ refresh_token: sess && sess.refresh_token }) });
    if (!r.ok) { saveSess(null); me = null; loginView("login", "Your session expired. Please sign in again."); throw new Error("Session expired"); }
    saveSess(await r.json());
  }
  async function sb(path, o) {
    o = o || {};
    var h = Object.assign({ apikey: AKEY, Authorization: "Bearer " + (sess ? sess.access_token : AKEY) }, o.headers || {});
    if (o.json !== undefined) h["Content-Type"] = "application/json";
    var r = await fetch(URLB + path, { method: o.method || "GET", headers: h, body: o.json === undefined ? undefined : JSON.stringify(o.json) });
    if (r.status === 401 && sess && !o.retry) { await refresh(); return sb(path, Object.assign({}, o, { retry: 1 })); }
    if (!r.ok) { var j = await r.json().catch(function () { return {}; }); throw new Error(j.message || j.msg || j.error_description || "Request failed (" + r.status + ")"); }
    return r.status === 204 || r.status === 201 && !o.headers ? null : r.json();
  }
  var REP = { Prefer: "return=representation" };
  function one(rows) { if (!rows || !rows.length) throw new Error("Nothing changed. You may not have permission."); return rows[0]; }

  function ddb() {
    if (mem) return mem;
    try { var s = JSON.parse(localStorage.getItem(DKEY)); if (s && s.records) return (mem = s); } catch (e) {}
    var t = window.CW_DEFAULT_TYPES.map(function (type) { return Object.assign({}, type); });
    var back = function (n) { return new Date(Date.now() - n * 864e5).toISOString().slice(0, 10); };
    var recs = [[0,"SAMPLE 1","Sample washer A","Saloon / Sedan",["body","engine"],40,"done"],[0,"SAMPLE 2","Sample washer B","SUV / 4x4",["premium"],150,"washing"],[0,"SAMPLE 3","Sample washer A","Motorbike (Motto)",["body"],15,"done"],[1,"SAMPLE 4","Sample washer B","Sprinter",["body","under"],80,"done"],[2,"SAMPLE 5","Sample washer A","Saloon / Sedan",["interior"],100,"done"]]
      .map(function (r, i) { return { id: "d" + i, wash_date: back(r[0]), car_number: r[1], washer_name: r[2], vehicle_type: r[3], services: r[4], amount: r[5], status: r[6], notes: "", created_at: new Date(Date.now() - r[0] * 864e5 - i * 6e5).toISOString() }; });
    mem = { types: t, records: recs, staff: [{ id: "u1", full_name: "Demo Admin", email: "admin@demo.local", role: "admin", active: true }, { id: "u2", full_name: "Demo Attendant", email: "attendant@demo.local", role: "attendant", active: true }] };
    dsave(); return mem;
  }
  function dsave() { localStorage.setItem(DKEY, JSON.stringify(mem)); }
  function group(rows, key) { var m = {}; rows.forEach(function (r) { var k = key(r); m[k] = m[k] || { wash_date: r.wash_date, washer_name: r.washer_name, cars: 0, total: 0 }; m[k].cars++; m[k].total += Number(r.amount); }); return Object.keys(m).map(function (k) { return m[k]; }); }

  var API = {
    async login(email, pw, role) {
      if (DEMO) { var u = ddb().staff.filter(function (x) { return x.role === role; })[0]; try { sessionStorage.setItem("cw_demo_me", u.id); } catch (e) {} return u; }
      var r = await fetch(URLB + "/auth/v1/token?grant_type=password", { method: "POST", headers: { apikey: AKEY, "Content-Type": "application/json" }, body: JSON.stringify({ email: email, password: pw }) });
      var j = await r.json().catch(function () { return {}; });
      if (!r.ok) throw new Error(j.error_description || j.msg || "Incorrect email or password.");
      saveSess(j); return API.profile();
    },
    async profile() {
      var rows = await sb("/rest/v1/staff?authentication_id=eq." + encodeURIComponent(sess.user.id) + "&select=*");
      if (!rows.length || !rows[0].active) { await API.logout(); throw new Error("This account is not switched on yet. Ask the admin to activate it."); }
      return rows[0];
    },
    async restore() {
      if (DEMO) { var id; try { id = sessionStorage.getItem("cw_demo_me"); } catch (e) {} return ddb().staff.filter(function (x) { return x.id === id; })[0] || null; }
      if (!LIVE) return null;
      try { sess = JSON.parse(localStorage.getItem(SKEY)); } catch (e) { sess = null; }
      if (!sess) return null;
      try { if (!sess.expires_at || sess.expires_at * 1000 < Date.now() + 30000) await refresh(); return await API.profile(); } catch (e) { return null; }
    },
    async logout() {
      if (DEMO) { try { sessionStorage.removeItem("cw_demo_me"); } catch (e) {} return; }
      try { if (sess) await fetch(URLB + "/auth/v1/logout", { method: "POST", headers: { apikey: AKEY, Authorization: "Bearer " + sess.access_token } }); } catch (e) {}
      saveSess(null);
    },
    async reset(email) {
      var r = await fetch(URLB + "/auth/v1/recover?redirect_to=" + encodeURIComponent(location.origin + location.pathname), { method: "POST", headers: { apikey: AKEY, "Content-Type": "application/json" }, body: JSON.stringify({ email: email }) });
      if (!r.ok) throw new Error("Could not send the reset email. Try again shortly.");
    },
    async types() { if (DEMO) return ddb().types; return sb("/rest/v1/vehicle_types?select=*&order=sort_order"); },
    async savePrice(name, patch) {
      if (!isAdmin()) throw new Error("Only an admin can change prices.");
      if (DEMO) {
        var db = JSON.parse(JSON.stringify(ddb())), type = db.types.filter(function (t) { return t.name === name; })[0];
        if (!type) throw new Error("Vehicle not found.");
        if (patch.name && patch.name !== name && db.types.some(function (t) { return t.name === patch.name; })) throw new Error("That vehicle already exists.");
        Object.assign(type, patch);
        if (patch.name) db.records.forEach(function (r) { if (r.vehicle_type === name) r.vehicle_type = patch.name; });
        localStorage.setItem(DKEY, JSON.stringify(db)); mem = db; return type;
      }
      return one(await sb("/rest/v1/vehicle_types?name=eq." + encodeURIComponent(name), { method: "PATCH", json: patch, headers: REP }));
    },
    async addType(name) {
      if (!isAdmin()) throw new Error("Only an admin can change prices.");
      var type = { name: name, sort_order: types.reduce(function (max, t) { return Math.max(max, t.sort_order); }, 0) + 1 };
      if (DEMO) {
        var db = JSON.parse(JSON.stringify(ddb()));
        if (db.types.some(function (t) { return t.name === name; })) throw new Error("That vehicle already exists.");
        Object.assign(type, { active: true, wash: null, engine: null, blow: null, under: null, vacuum: null, premium: null, interior: null });
        db.types.push(type); localStorage.setItem(DKEY, JSON.stringify(db)); mem = db; return type;
      }
      return one(await sb("/rest/v1/vehicle_types", { method: "POST", json: type, headers: REP }));
    },
    async records(date) { if (DEMO) return ddb().records.filter(function (r) { return r.wash_date === date; }).sort(function (a, b) { return b.created_at.localeCompare(a.created_at); }); return sb("/rest/v1/wash_records?wash_date=eq." + encodeURIComponent(date) + "&select=*&order=created_at.desc"); },
    async washers() {
      var rows = DEMO ? ddb().records : await sb("/rest/v1/wash_records?select=washer_name&order=created_at.desc&limit=500");
      return rows.map(function (r) { return r.washer_name; }).filter(function (n, i, a) { return a.indexOf(n) === i; });
    },
    async save(rec, id) {
      if (DEMO) { var d = ddb(); rec.car_number = rec.car_number.toUpperCase(); if (id) Object.assign(d.records.filter(function (r) { return r.id === id; })[0], rec); else d.records.push(Object.assign({ id: "r" + Date.now(), created_at: new Date().toISOString() }, rec)); return dsave(); }
      one(await sb("/rest/v1/wash_records" + (id ? "?id=eq." + encodeURIComponent(id) : ""), { method: id ? "PATCH" : "POST", json: rec, headers: REP }));
    },
    async remove(id) { if (DEMO) { var d = ddb(); d.records = d.records.filter(function (r) { return r.id !== id; }); return dsave(); } one(await sb("/rest/v1/wash_records?id=eq." + encodeURIComponent(id), { method: "DELETE", headers: REP })); },
    async dailyTotals(from, to) {
      if (DEMO) return group(ddb().records.filter(function (r) { return r.wash_date >= from && r.wash_date <= to; }), function (r) { return r.wash_date; }).sort(function (a, b) { return b.wash_date.localeCompare(a.wash_date); });
      return sb("/rest/v1/daily_totals?wash_date=gte." + encodeURIComponent(from) + "&wash_date=lte." + encodeURIComponent(to) + "&order=wash_date.desc");
    },
    async team() { if (DEMO) return ddb().staff; return sb("/rest/v1/staff?select=*&order=created_at"); },
    async updateStaff(id, patch) { if (DEMO) { Object.assign(ddb().staff.filter(function (u) { return u.id === id; })[0], patch); return dsave(); } one(await sb("/rest/v1/staff?id=eq." + encodeURIComponent(id), { method: "PATCH", json: patch, headers: REP })); }
  };

  /* ================= login ================= */
  function loginView(mode, msg) {
    var form, demo = "";
    if (mode === "reset") form = '<h2>Reset password</h2><p class="sub">We will email you a reset link.</p><form id="f"><div class="field"><label for="em">Email</label><input id="em" type="email" required autocomplete="username"></div><button class="btn btn-primary full">Send link</button><p class="center"><a href="#" id="alt">Back to sign in</a></p></form>';
    else if (mode === "newpw") form = '<h2>New password</h2><p class="sub">At least 8 characters.</p><form id="f"><div class="field"><label for="pw">New password</label><input id="pw" type="password" minlength="8" required autocomplete="new-password"></div><button class="btn btn-primary full">Save password</button></form>';
    else form = '<h2>Sign in</h2><p class="sub">Staff access only.</p><form id="f"><div class="field"><label for="em">Email</label><input id="em" type="email" required autocomplete="username"></div><div class="field"><label for="pw">Password</label><div class="pw"><input id="pw" type="password" required autocomplete="current-password"><button type="button" id="peek">Show</button></div></div><button class="btn btn-primary full" ' + (LIVE ? "" : "disabled") + '>Sign in</button><p class="center"><a href="#" id="alt">Forgot password?</a></p></form>';
    if (DEMO) demo = '<div class="demo-box"><b>Demo mode</b><br>No database connected. Sample data stays in this browser only.<div class="row"><button class="btn btn-ghost btn-sm" data-role="admin">Enter as Admin</button><button class="btn btn-ghost btn-sm" data-role="attendant">Enter as Attendant</button></div></div>';
    else if (!LIVE) demo = '<div class="alert">The database is not connected. Fill in <code>admin/config.js</code>.</div>';
    $("#app").innerHTML = '<div class="login"><div class="login-side"><img src="../assets/img/logo.png" alt="City Car Wash"><h1>City Car Wash<br><em>Dashboard</em></h1><p>Record every car, track each washer and see the day\'s takings at a glance.</p><a href="../index.html">← Back to website</a></div><div class="login-main"><div class="login-card">' + (msg ? '<div class="alert">' + esc(msg) + "</div>" : "") + form + demo + "</div></div></div>";
    var alt = $("#alt"); if (alt) alt.onclick = function (e) { e.preventDefault(); loginView(mode === "reset" ? "login" : "reset"); };
    var peek = $("#peek"); if (peek) peek.onclick = function () { var p = $("#pw"), show = p.type === "password"; p.type = show ? "text" : "password"; peek.textContent = show ? "Hide" : "Show"; };
    $$("[data-role]").forEach(function (b) { b.onclick = async function () { me = await API.login("", "", b.dataset.role); start(); }; });
    $("#f").onsubmit = async function (e) {
      e.preventDefault(); var b = $("button.btn-primary", e.target); b.disabled = true;
      try {
        if (mode === "reset") { if (!LIVE) throw new Error("Needs the database connection."); await API.reset($("#em").value.trim()); loginView("login", "If that email has an account, a reset link is on its way."); }
        else if (mode === "newpw") { await sb("/auth/v1/user", { method: "PUT", json: { password: $("#pw").value } }); saveSess(null); loginView("login", "Password saved. Please sign in."); }
        else { me = await API.login($("#em").value.trim(), $("#pw").value); start(); }
      } catch (x) { if (mode === "login") loginView("login", x.message); else { toast(x.message, true); b.disabled = false; } }
    };
  }

  /* ================= shell & routes ================= */
  var NAV = [["today", "Daily washes"], ["history", "Daily totals"], ["prices", "Price list"], ["team", "Team", true]];
  async function start() {
    try { types = await API.types(); } catch (e) { toast(e.message, true); }
    $("#app").innerHTML = '<div class="shell"><aside class="side" id="side"><img src="../assets/img/logo.png" alt="City Car Wash"><nav>' + NAV.filter(function (n) { return !n[2] || isAdmin(); }).map(function (n) { return '<a href="#/' + n[0] + '" data-r="' + n[0] + '">' + n[1] + "</a>"; }).join("") + '<a href="../index.html">View website</a></nav><button class="btn btn-ghost" id="logout">Log out</button></aside><div class="main"><header class="top"><button class="btn btn-ghost btn-sm" id="menu" aria-label="Open menu">☰ Menu</button>' + (DEMO ? '<span class="tag warn">Demo mode: not saved to a database</span>' : "") + '<div class="who"><b>' + esc(me.full_name || me.email) + "</b><small>" + (isAdmin() ? "Admin" : "Attendant") + '</small></div></header><main class="content" id="view"></main></div></div>';
    $("#menu").onclick = function () { $("#side").classList.toggle("open"); };
    $("#logout").onclick = async function () { await API.logout(); me = null; location.hash = ""; loginView("login"); };
    route();
  }
  async function route() {
    if (!me) return;
    var r = location.hash.replace("#/", "") || "today"; if (!NAV.some(function (n) { return n[0] === r && (!n[2] || isAdmin()); })) r = "today";
    $$("[data-r]").forEach(function (a) { a.classList.toggle("on", a.dataset.r === r); }); $("#side").classList.remove("open");
    try { await { today: todayView, history: historyView, prices: pricesView, team: teamView }[r](); } catch (e) { toast(e.message, true); }
  }
  window.addEventListener("hashchange", route);
  function stat(label, value, cls) { return '<div class="stat ' + (cls || "") + '"><small>' + label + "</small><b>" + value + "</b></div>"; }

  async function todayView() {
    var asked = day, rows = await API.records(asked);
    if (asked !== day || !$("#view")) return;
    var total = rows.reduce(function (s, r) { return s + Number(r.amount); }, 0);
    var by = group(rows, function (r) { return r.washer_name.toLowerCase(); }).sort(function (a, b) { return b.total - a.total; });
    $("#view").innerHTML = '<div class="head"><div><h1>Daily washes</h1><p>' + niceDate(day) + '</p></div><div class="tools"><input type="date" id="day" aria-label="Date" value="' + day + '"><button class="btn btn-primary" id="add">+ Add car</button></div></div>' +
      '<div class="stats">' + stat("Cars washed", rows.length) + stat("Total amount", money(total), "gold") + stat("Still washing", rows.filter(function (r) { return r.status === "washing"; }).length) + "</div>" +
      '<div class="panel"><div class="panel-head"><h2>Cars</h2><input type="search" id="q" placeholder="Search car number or washer" aria-label="Search"></div>' +
      (rows.length ? '<table class="rows"><thead><tr><th>Car number</th><th>Washer</th><th>Vehicle</th><th>Services</th><th>Status</th><th class="num">Amount</th><th></th></tr></thead><tbody>' + rows.map(function (r) {
        return '<tr data-id="' + esc(r.id) + '" data-s="' + esc((r.car_number + " " + r.washer_name).toLowerCase()) + '"><td data-l="Car"><b class="plate">' + esc(r.car_number) + '</b></td><td data-l="Washer">' + esc(r.washer_name) + '</td><td data-l="Vehicle">' + esc(r.vehicle_type) + '</td><td data-l="Services">' + r.services.map(function (s) { return '<span class="tag">' + esc(SERVICES[s] || s) + "</span>"; }).join(" ") + (r.notes ? "<small>" + esc(r.notes) + "</small>" : "") + '</td><td data-l="Status"><button class="status ' + esc(r.status) + '" data-a="toggle">' + (r.status === "done" ? "✓ Done" : "Washing") + '</button></td><td data-l="Amount" class="num"><b>' + money(r.amount) + '</b></td><td class="acts"><button class="btn btn-ghost btn-sm" data-a="edit">Edit</button>' + (isAdmin() ? '<button class="btn btn-danger btn-sm" data-a="del">Delete</button>' : "") + "</td></tr>";
      }).join("") + "</tbody></table>" : '<p class="empty">No cars recorded for this day yet.</p>') + "</div>" +
      (by.length ? '<div class="panel"><h2>By washer</h2><table><thead><tr><th>Washer</th><th class="num">Cars</th><th class="num">Amount</th></tr></thead><tbody>' + by.map(function (w) { return "<tr><td>" + esc(w.washer_name) + '</td><td class="num">' + w.cars + '</td><td class="num">' + money(w.total) + "</td></tr>"; }).join("") + "</tbody></table></div>" : "");
    $("#day").onchange = function () { day = this.value || today(); route(); };
    $("#add").onclick = function () { recordForm(); };
    $("#q").oninput = function () { var q = this.value.toLowerCase(); $$(".rows tbody tr").forEach(function (tr) { tr.hidden = tr.dataset.s.indexOf(q) < 0; }); };
    var table = $(".rows");
    if (table) table.onclick = async function (e) {
      var b = e.target.closest("[data-a]"); if (!b) return;
      var rec = rows.filter(function (r) { return r.id === b.closest("tr").dataset.id; })[0];
      if (b.dataset.a === "edit") return recordForm(rec);
      if (b.dataset.a === "toggle") { try { await API.save(Object.assign(fields(rec), { status: rec.status === "done" ? "washing" : "done" }), rec.id); } catch (x) { toast(x.message, true); } return route(); }
      var m = modal("<h3>Delete this record?</h3><p>" + esc(rec.car_number) + " · " + money(rec.amount) + '. This cannot be undone.</p><div class="row"><button class="btn btn-ghost" data-close>Cancel</button><button class="btn btn-danger" id="yes">Delete</button></div>');
      $("#yes", m).onclick = async function () { try { await API.remove(rec.id); toast("Record deleted"); } catch (x) { toast(x.message, true); } m.close(); route(); };
    };
  }
  function fields(r) { var o = {}; ["wash_date", "car_number", "washer_name", "vehicle_type", "services", "amount", "status", "notes"].forEach(function (k) { o[k] = r[k]; }); return o; }

  function price(typeName, chosen) {
    var t = types.filter(function (x) { return x.name === typeName; })[0] || {}, covered = [];
    chosen.forEach(function (s) { covered = covered.concat(COVERS[s] || []); });
    return chosen.reduce(function (sum, s) { return covered.indexOf(s) >= 0 ? sum : sum + Number(t[PRICE_KEY[s]] || 0); }, 0);
  }
  async function recordForm(rec) {
    try { types = await API.types(); }
    catch (error) { toast("Could not load current prices: " + error.message, true); return; }
    var names = await API.washers().catch(function () { return []; });
    var available = types.filter(function (t) { return t.active !== false || rec && t.name === rec.vehicle_type; });
    if (!available.length) return toast("No active vehicle types. Ask an admin to add or restore one.", true);
    var r = rec || { wash_date: day, car_number: "", washer_name: "", vehicle_type: available[0].name, services: ["body"], status: "washing", notes: "" };
    var m = modal("<h3>" + (rec ? "Edit record" : "Add a car") + '</h3><form id="rf"><div class="grid2"><div class="field"><label for="car">Car number</label><input id="car" required maxlength="20" placeholder="e.g. GR 1234-26" value="' + esc(r.car_number) + '"></div><div class="field"><label for="washer">Washer name</label><input id="washer" required maxlength="60" list="washers" autocomplete="off" value="' + esc(r.washer_name) + '"><datalist id="washers">' + names.map(function (n) { return '<option value="' + esc(n) + '">'; }).join("") + '</datalist></div><div class="field"><label for="type">Type of vehicle</label><select id="type">' + available.map(function (t) { return '<option value="' + esc(t.name) + '"' + (t.name === r.vehicle_type ? " selected" : "") + ">" + esc(t.name) + (t.active === false ? " (archived)" : "") + "</option>"; }).join("") + '</select></div><div class="field"><label for="date">Date</label><input id="date" type="date" required value="' + esc(r.wash_date) + '"></div></div><fieldset><legend>Services</legend><div class="checks">' + Object.keys(SERVICES).map(function (k) { return '<label data-k="' + k + '"><input type="checkbox" value="' + k + '"' + (r.services.indexOf(k) >= 0 ? " checked" : "") + "> " + SERVICES[k] + "</label>"; }).join("") + '</div></fieldset><div class="grid2"><div class="field"><label for="amt">Amount (GH₵)</label><input id="amt" type="number" min="0" step="0.01" inputmode="decimal" required value="' + (rec ? esc(r.amount) : "") + '"><small id="hint"></small></div><div class="field"><label for="st">Status</label><select id="st"><option value="washing">Washing</option><option value="done"' + (r.status === "done" ? " selected" : "") + '>Done</option></select></div></div><div class="field"><label for="notes">Notes (optional)</label><input id="notes" maxlength="200" value="' + esc(r.notes) + '"></div><div class="row"><button type="button" class="btn btn-ghost" data-close>Cancel</button><button class="btn btn-primary" id="save">Save</button></div></form>');
    var chosen = function () { return $$(".checks input:checked", m).map(function (i) { return i.value; }); };
    function update(recalc) {
      var t = types.filter(function (x) { return x.name === $("#type", m).value; })[0] || {};
      $$(".checks label", m).forEach(function (l) { var k = PRICE_KEY[l.dataset.k]; l.hidden = !!k && t[k] == null; if (l.hidden) $("input", l).checked = false; });
      var list = price($("#type", m).value, chosen());
      $("#hint", m).textContent = "Price list: " + money(list) + (chosen().some(function (s) { return NO_PRICE.indexOf(s) >= 0; }) ? " + extras. Add their price to the amount." : "");
      if (recalc) $("#amt", m).value = list;
    }
    $("#type", m).onchange = function () { update(true); };
    $(".checks", m).onchange = function () { update(true); };
    update(!rec);
    $("#car", m).focus();
    $("#rf", m).onsubmit = async function (e) {
      e.preventDefault();
      var data = { wash_date: $("#date", m).value, car_number: $("#car", m).value.trim(), washer_name: $("#washer", m).value.trim(), vehicle_type: $("#type", m).value, services: chosen(), amount: Number($("#amt", m).value), status: $("#st", m).value, notes: $("#notes", m).value.trim() };
      if (!data.car_number || !data.washer_name) return toast("Enter the car number and washer name.", true);
      if (!data.services.length) return toast("Tick at least one service.", true);
      $("#save", m).disabled = true;
      try { await API.save(data, rec && rec.id); day = data.wash_date; m.close(); toast("Saved"); route(); }
      catch (x) { toast(x.message, true); $("#save", m).disabled = false; }
    };
  }

  var range = { from: new Date(Date.now() - 29 * 864e5).toISOString().slice(0, 10), to: today() };
  async function historyView() {
    var rows = await API.dailyTotals(range.from, range.to);
    var total = rows.reduce(function (s, r) { return s + Number(r.total); }, 0), cars = rows.reduce(function (s, r) { return s + r.cars; }, 0);
    var max = Math.max.apply(null, [1].concat(rows.map(function (r) { return Number(r.total); })));
    $("#view").innerHTML = '<div class="head"><div><h1>Daily totals</h1><p>Every day\'s cars and takings</p></div><div class="tools"><label>From <input type="date" id="from" value="' + range.from + '"></label><label>To <input type="date" id="to" value="' + range.to + '"></label><button class="btn btn-ghost" id="csv">Download CSV</button></div></div><div class="stats">' + stat("Cars in period", cars) + stat("Total amount", money(total), "gold") + stat("Average per working day", money(rows.length ? total / rows.length : 0)) + '</div><div class="panel">' + (rows.length ? '<table><thead><tr><th>Date</th><th class="num">Cars</th><th class="bar-col"></th><th class="num">Total</th></tr></thead><tbody>' + rows.map(function (r) { return '<tr><td><a href="#/today" data-d="' + esc(r.wash_date) + '">' + niceDate(r.wash_date) + '</a></td><td class="num">' + r.cars + '</td><td class="bar-col"><i class="bar" style="width:' + (Number(r.total) / max * 100) + '%"></i></td><td class="num"><b>' + money(r.total) + "</b></td></tr>"; }).join("") + "</tbody></table>" : '<p class="empty">No records in this period.</p>') + "</div>";
    ["from", "to"].forEach(function (k) { $("#" + k).onchange = function () { if (this.value) range[k] = this.value; route(); }; });
    $$("[data-d]").forEach(function (a) { a.onclick = function () { day = a.dataset.d; }; });
    $("#csv").onclick = function () {
      var csv = "Date,Cars,Total (GHS)\n" + rows.map(function (r) { return r.wash_date + "," + r.cars + "," + Number(r.total).toFixed(2); }).join("\n");
      var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" })); a.download = "daily-totals-" + range.from + "-to-" + range.to + ".csv"; a.click();
    };
  }

  async function pricesView() {
    types = await API.types();
    var cols = [["wash", "Wash"], ["engine", "Engine"], ["blow", "Blow"], ["under", "Under"], ["vacuum", "Vacuum"], ["premium", "Premium"], ["interior", "Interior"]];
    $("#view").innerHTML = '<div class="head"><div><h1>Price list</h1><p>' + (isAdmin() ? "Prices update the website and new dashboard records. Leave a price blank if it is not offered." : "Only the admin can change prices.") + (DEMO ? " Demo changes are only visible in this browser." : "") + '</p></div>' + (isAdmin() ? '<button class="btn btn-primary" id="add-type">+ Add vehicle</button>' : "") + '</div><div class="panel scroll"><table class="prices"><thead><tr><th>Vehicle</th>' + cols.map(function (c) { return "<th>" + c[1] + "</th>"; }).join("") + (isAdmin() ? "<th>Manage</th>" : "") + "</tr></thead><tbody>" + types.map(function (t) { return '<tr data-name="' + esc(t.name) + '"><th>' + esc(t.name) + (t.active === false ? ' <span class="tag warn">Archived</span>' : "") + "</th>" + cols.map(function (c) { return '<td><input type="number" min="0" max="99999999.99" step="0.01" aria-label="' + esc(t.name + " " + c[1]) + '" data-c="' + c[0] + '" value="' + (t[c[0]] == null ? "" : esc(t[c[0]])) + '" placeholder="–"' + (isAdmin() ? "" : " disabled") + "></td>"; }).join("") + (isAdmin() ? '<td class="acts"><button class="btn btn-ghost btn-sm" data-action="rename">Rename</button><button class="btn btn-ghost btn-sm" data-action="archive">' + (t.active === false ? "Restore" : "Archive") + "</button></td>" : "") + "</tr>"; }).join("") + "</tbody></table></div>";
    $$(".prices input").forEach(function (input) {
      input.onchange = async function () {
        if (!input.checkValidity()) { toast("Enter a valid non-negative price with at most two decimals.", true); input.focus(); return; }
        var name = input.closest("tr").dataset.name, patch = {};
        patch[input.dataset.c] = input.value === "" ? null : Number(input.value);
        input.disabled = true;
        try {
          await API.savePrice(name, patch);
          Object.assign(types.filter(function (t) { return t.name === name; })[0], patch);
          toast("Price saved");
        } catch (error) { toast(error.message, true); await route(); }
        finally { input.disabled = false; }
      };
    });
    function nameForm(type) {
      var m = modal("<h3>" + (type ? "Rename vehicle" : "Add vehicle") + '</h3>' + (type ? "<p>Existing wash records will also use the new name.</p>" : "<p>Set its prices after adding it.</p>") + '<form id="type-form"><div class="field"><label for="type-name">Vehicle name</label><input id="type-name" required maxlength="80" value="' + esc(type ? type.name : "") + '"></div><div class="row"><button type="button" class="btn btn-ghost" data-close>Cancel</button><button class="btn btn-primary" id="save-type">Save</button></div></form>');
      $("#type-name", m).focus();
      $("#type-form", m).onsubmit = async function (event) {
        event.preventDefault();
        var name = $("#type-name", m).value.trim();
        if (!name) return toast("Enter a vehicle name.", true);
        $("#save-type", m).disabled = true;
        try {
          if (type) await API.savePrice(type.name, { name: name }); else await API.addType(name);
          m.close(); toast("Vehicle saved"); await route();
        } catch (error) { toast(error.message, true); $("#save-type", m).disabled = false; }
      };
    }
    if (isAdmin()) {
      $("#add-type").onclick = function () { nameForm(); };
      $(".prices").onclick = function (event) {
        var button = event.target.closest("[data-action]");
        if (!button) return;
        var type = types.filter(function (t) { return t.name === button.closest("tr").dataset.name; })[0];
        if (button.dataset.action === "rename") return nameForm(type);
        var restore = type.active === false;
        var m = modal("<h3>" + (restore ? "Restore" : "Archive") + " vehicle?</h3><p>" + esc(type.name) + (restore ? " will appear on the website and in new records again." : " will be hidden from the website and new records. Existing records will be kept.") + '</p><div class="row"><button class="btn btn-ghost" data-close>Cancel</button><button class="btn btn-primary" id="confirm-type">' + (restore ? "Restore" : "Archive") + "</button></div>");
        $("#confirm-type", m).onclick = async function () {
          this.disabled = true;
          try { await API.savePrice(type.name, { active: restore }); m.close(); toast(restore ? "Vehicle restored" : "Vehicle archived"); await route(); }
          catch (error) { toast(error.message, true); this.disabled = false; }
        };
      };
    }
  }

  async function teamView() {
    var team = await API.team();
    $("#view").innerHTML = '<div class="head"><div><h1>Team</h1><p>Create logins in Supabase (Authentication → Users → Add user), then switch them on here.</p></div></div><div class="panel scroll"><table><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Access</th></tr></thead><tbody>' + team.map(function (u) { var self = u.id === me.id; return '<tr data-id="' + esc(u.id) + '"><td>' + esc(u.full_name) + "</td><td>" + esc(u.email) + '</td><td><select data-f="role" aria-label="Role"' + (self ? " disabled" : "") + '><option value="attendant">Attendant</option><option value="admin"' + (u.role === "admin" ? " selected" : "") + '>Admin</option></select></td><td><label><input type="checkbox" data-f="active"' + (u.active ? " checked" : "") + (self ? " disabled" : "") + "> Active</label></td></tr>"; }).join("") + "</tbody></table></div>";
    $$("[data-f]").forEach(function (el) { el.onchange = async function () { var p = {}; p[el.dataset.f] = el.type === "checkbox" ? el.checked : el.value; try { await API.updateStaff(el.closest("tr").dataset.id, p); toast("Updated"); } catch (x) { toast(x.message, true); route(); } }; });
  }

  /* ================= boot ================= */
  (async function () {
    var h = new URLSearchParams(location.hash.slice(1));
    if (LIVE && h.get("type") === "recovery" && h.get("access_token")) { sess = { access_token: h.get("access_token"), refresh_token: h.get("refresh_token") }; history.replaceState(null, "", location.pathname); return loginView("newpw"); }
    me = await API.restore();
    if (me) start(); else loginView("login");
  })();
})();
