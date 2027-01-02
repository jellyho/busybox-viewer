/* BusyBox site: pictures first. Hash routes: #/ (story), #/house, #/factory, #/connections, #/prints, #/build, #/survey,
   #/job/<ID>.
   Everything comes from assets/data.js (window.BB), generated with the site; nothing is fetched, so the site
   also works opened straight from disk. */
function BBApp(D) {                                    // live1: a function, so the live data can re-run it (see the end of the file)
  "use strict";
  const OFFS = [];                                     // live1: window/document listeners, removed before a re-run
  const on = (t, e, f) => { t.addEventListener(e, f); OFFS.push(() => t.removeEventListener(e, f)); };
  let main = document.getElementById("main");           // v148a: the Assembly hub renders sections into their own boxes
  if (!D) { main.innerHTML = "<p style='padding:40px 16px'>assets/data.js is missing.</p>"; return; }

  // ---------- helpers ----------
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const JOB = {}; D.jobs.forEach(j => { JOB[j.id] = j; });
  const IDS = D.jobs.map(j => j.id);
  const HIDS = IDS.filter(i => i[0] === "H"), FIDS = IDS.filter(i => i[0] === "F");
  const SUB = D.subtasks;
  const GROUP = {}; D.subtask_groups.forEach(g => { GROUP[g.id] = g; });
  const subColor = id => ((GROUP[(SUB[id] || {}).group] || {}).color) || "#8b95a1";
  const fmt = t => { t = Math.max(0, Math.round(t)); return Math.floor(t / 60) + ":" + String(t % 60).padStart(2, "0"); };

  function pill(id, opt) {
    const j = JOB[id]; if (!j) return esc(id);
    opt = opt || {};
    const cls = "jp " + (id[0] === "H" ? "h" : "f") + (j.video ? " vid" : "") + (opt.cls ? " " + opt.cls : "");
    const title = esc(id + " " + j.name);
    return opt.span ? `<span class="${cls}" title="${title}">${id}</span>` : `<a class="${cls}" href="#/job/${id}" title="${title}">${id}</a>`;
  }
  const chip = id => `<span class="chip" style="--c:${subColor(id)}" title="${esc(id + " " + ((SUB[id] || {}).name || ""))}">${esc(id)}</span>`;
  const img = (im, alt, extra) => (im ? `<img src="${im.src}" width="${im.w}" height="${im.h}" alt="${esc(alt || "")}"${extra || ""}>` : "");
  const picOf = j => (j.video ? { src: j.video.poster } : j.still);

  // a job tile: picture, id and name
  function tile(j) {
    const p = picOf(j);
    return `<a class="tile ${j.side}" href="#/job/${j.id}"><span class="pic">${p ? `<img src="${p.src}" alt="" loading="lazy">` : ""}${j.video ? `<span class="dur">&#9654; ${fmt(j.video.dur)}</span>` : j.coming ? `<span class="dur coming">video coming</span>` : ""}${j.video && j.video.current ? `<span class="vtag">current kit</span>` : ""}${(D.vnotes || {})[j.id] && (j.video ? /^older design/.test(D.vnotes[j.id]) : !j.coming) ? `<span class="vtag">${j.video ? "older design" : "no video yet"}</span>` : ""}</span>
      <span class="nm">${pill(j.id, { span: true })}<span>${esc(j.name)}</span></span></a>`;
  }

  const hasConn = ids => ids.length > 0 && ids.every(id => JOB[id].connects);   // a side is drawn from connects only when all its jobs have them
  // v147i: flow.json's factory_hand: the factory is hand-laid there (cards and labelled arrows like the house), not drawn from connects
  const FF = hasConn(FIDS) && !D.flow.factory_hand, NOFLOW = FF && hasConn(HIDS);           // v147: both sides drawn from their connects
  const houseOnly = f => (FF ? Object.assign({}, f, { jobs: (f.jobs || []).filter(j => j.id[0] === "H"), edges: (f.edges || []).filter(e => e.from[0] === "H" && e.to[0] === "H"),
    trunks: (f.trunks || []).filter(t => t.from[0] === "H"), checks: null, hub: null, stack: null, _house_bottom: f.stack ? f.stack.house_bottom : f.panels.bottom }) : f);
  // ---------- links between jobs (flow.json) ----------
  const LINKS = [];
  (houseOnly(D.flow).trunks || []).forEach(t => t.to.forEach(d => LINKS.push({ a: t.from, b: d.id, label: (d.label || []).join(" "), two: false })));
  (houseOnly(D.flow).edges || []).forEach(e => LINKS.push({ a: e.from, b: e.to, label: (e.label || []).join(" "), two: !!e.two_way }));
  function linksOf(id) {
    const gets = [], leaves = [];
    LINKS.forEach(l => {
      if (l.b === id) gets.push({ other: l.a, label: l.label });
      else if (l.two && l.a === id) gets.push({ other: l.b, label: l.label });
      if (l.a === id) leaves.push({ other: l.b, label: l.label });
      else if (l.two && l.b === id) leaves.push({ other: l.a, label: l.label });
    });
    const C = houseOnly(D.flow).checks || null;
    return { gets, leaves, checkedBy: C && C.to.indexOf(id) >= 0 ? C.from : null, checks: C && C.from === id ? C.to : null };
  }

  // ---------- the flow figure ----------
  function flowBlock() {
    if (NOFLOW) return ffBlock("house") + ffBlock("factory");
    const chips = D.flow_chips.map(c => `<b class="fchip" style="background:${c.color}">${esc(c.label)}</b>`).join("");
    const C = houseOnly(D.flow).checks;
    return `<div class="flowwrap"><svg class="flow" id="flowSvg" role="img" aria-label="How the jobs connect"></svg></div>
      <div class="legend"><span><i class="lg-arrow"></i>object passed on</span>${C ? `<span><i class="lg-check"></i>checked by ${esc(C.from)}</span>` : ""}
        <span>${chips} shared</span>${D.flow.factory_hand ? `<span><b class="fchip ftag">count</b> a state the job leaves (a count, a selector, the board in the slot): hover it for what</span>` : ""}<span><i class="lg-vid"></i>video</span></div>${FF ? ffBlock("factory") : ""}`;
  }
  // Drawn from the flow layout (rows, columns, trunks, edges, checks, hub), the same way as the print figure.
  // v147: the factory jobs carry their own connects (catalog.json); then this figure is the house only and the factory
  // gets its own diagram drawn from the connects (drawFF), since the hand layout of flow.json predates the 14 jobs
  function drawFlow(svg) {
    const S = houseOnly(D.flow), NS = "http://www.w3.org/2000/svg", K = 1.12;   // K: text a little larger than the print figure
    const H = { bg: "#f4eee4", box: "#fdfaf4", edge: "#a9794e", id: "#8a5a34", txt: "#3d3128", arrow: "#a9794e", lab: "#74563b" };
    const F = { bg: "#eceef1", box: "#2e3136", stripe: "#f2c200", id: "#f5c518", txt: "#f1f2f3", arrow: "#2e3136", lab: "#2e3136", dot: "#c99700" };
    const P = S.panels, R = S.rows, BH = R.box_h, row = i => R.y0 + (i - 1) * R.step;
    const pal = id => (id[0] === "H" ? H : F);
    // stack: the factory panel under the house panel, as wide as it, its content centred (dx, dy move the factory)
    const ST = S.stack ? Object.assign({}, S.stack) : null;
    if (ST) { ST.dx = P.house[0] - P.factory[0] + ((P.house[1] - P.house[0]) - (P.factory[1] - P.factory[0])) / 2; ST.dy = ST.house_bottom + ST.gap - P.top; }
    const hb = ST ? ST.house_bottom : S._house_bottom || P.bottom, fb = ST ? ST.factory_bottom : P.bottom;
    const fx = ST ? [P.house[0] - ST.dx, P.house[1] - ST.dx] : P.factory;
    const vx0 = P.house[0] - 6, vx1 = (ST || FF ? P.house[1] : P.factory[1]) + 6, vy1 = ST ? fb + ST.dy : FF ? hb + 6 : P.bottom;
    svg.setAttribute("viewBox", `${vx0} ${P.top - 6} ${vx1 - vx0} ${vy1 - P.top + 12}`);
    svg.innerHTML = "";
    const el = (tag, at, parent) => { const e = document.createElementNS(NS, tag); Object.keys(at).forEach(k => e.setAttribute(k, at[k])); (parent || svg).appendChild(e); return e; };
    const defs = el("defs", {});
    const mk = (id, c) => { const m = el("marker", { id, viewBox: "0 0 10 10", refX: 9, refY: 5, markerWidth: 5.5, markerHeight: 5.5, orient: "auto-start-reverse" }, defs); el("path", { d: "M0,0 L10,5 L0,10 z", fill: c }, m); };
    mk("fmH", H.arrow); mk("fmF", F.arrow); mk("fmD", F.dot);
    const txt = (x, y, s, px, fill, o, parent) => { const t = el("text", Object.assign({ x, y, "font-size": (px * K).toFixed(1), fill }, o || {}), parent); t.textContent = s; return t; };
    const halo = { stroke: "#ffffff", "stroke-width": 5, "paint-order": "stroke", "stroke-linejoin": "round" };
    const side = { H: el("g", {}), F: el("g", ST ? { transform: `translate(${ST.dx},${ST.dy})` } : {}) };
    el("rect", { x: P.house[0], y: P.top, width: P.house[1] - P.house[0], height: hb - P.top, rx: 22, fill: H.bg }, side.H);
    if (!FF) el("rect", { x: fx[0], y: P.top, width: fx[1] - fx[0], height: fb - P.top, rx: 22, fill: F.bg }, side.F);
    txt(P.house[0] + 24, P.top + 40, "House", 32, H.id, { "font-weight": 700 }, side.H);
    if (!FF) txt(fx[0] + 24, P.top + 40, "Factory", 32, F.box, { "font-weight": 700 }, side.F);
    // per side: edges under labels under job boxes
    const layer = {}; ["H", "F"].forEach(k => { layer[k] = { edge: el("g", {}, side[k]), lab: el("g", {}, side[k]), job: el("g", {}, side[k]) }; });
    const lay = id => layer[id[0] === "H" ? "H" : "F"];
    const node = {}, links = [];
    const wrap = (s, px, w) => { const out = []; let cur = ""; s.split(" ").forEach(wd => { const t = (cur + " " + wd).trim(); if (t.length * px * K * 0.53 <= w || !cur) cur = t; else { out.push(cur); cur = wd; } }); return out.concat(cur ? [cur] : []); };
    (S.jobs || []).forEach(j => {
      const c = S.columns[j.col], rs = j.rows || [j.row, j.row];
      node[j.id] = { x0: c[0], x1: c[1], y0: row(rs[0]) - BH / 2, y1: row(rs[1]) + BH / 2, col: j.col, rows: rs };
    });
    const yc = id => (node[id].y0 + node[id].y1) / 2;
    const line = (g, pts, c, o) => el("polyline", Object.assign({ points: pts.map(p => p.join(",")).join(" "), fill: "none", stroke: c, "stroke-width": 2.6 }, o || {}), g);
    const label = (x, y, lines, c, lk) => { const g = el("g", { class: "fl" }, lay(lk.a).lab); lk.lab = g;
      lines.slice().reverse().forEach((ln, k) => txt(x, y - 10 - k * 26 * K, ln, 21, c, Object.assign({ "text-anchor": "middle" }, halo), g)); return g; };
    const mkId = c => (c === H.arrow ? "fmH" : "fmF");
    (S.trunks || []).forEach(t => {
      const a = node[t.from], p = pal(t.from), x = t.x, ys = t.to.map(d => yc(d.id)), all = ys.concat([yc(t.from)]);
      const stem = el("g", { class: "fe" }, lay(t.from).edge);
      line(stem, [[a.x1, yc(t.from)], [x, yc(t.from)]], p.arrow);
      line(stem, [[x, Math.min.apply(null, all)], [x, Math.max.apply(null, all)]], p.arrow);
      links.push({ g: stem, a: t.from, b: t.to.map(d => d.id), kind: "stem" });
      t.to.forEach((d, i) => {
        const b = node[d.id], g = el("g", { class: "fe" }, lay(t.from).edge);
        line(g, [[x, ys[i]], [b.x0 - 2, ys[i]]], p.arrow, { "marker-end": `url(#${mkId(p.arrow)})` });
        const lk = { g, a: t.from, b: d.id, kind: "edge" }; links.push(lk);
        label((x + b.x0) / 2, ys[i], d.label || [], p.lab, lk);
      });
    });
    (S.edges || []).forEach(e => {
      const a = node[e.from], b = node[e.to], p = pal(e.from), c = p.arrow, two = !!e.two_way, g = el("g", { class: "fe" }, lay(e.from).edge);
      const lk = { g, a: e.from, b: e.to, kind: "edge" }; links.push(lk);
      const M = { "marker-end": `url(#${mkId(c)})` }, M2 = Object.assign({ "marker-start": `url(#${mkId(c)})` }, M);
      const lab = e.label || [];
      if (e.route === "vertical") {
        const cx = (a.x0 + a.x1) / 2 + (e.dx || 0), up = a.y0 > b.y1, y0 = up ? a.y0 : a.y1, y1 = up ? b.y1 : b.y0;
        if (two) { line(g, [[cx - 10, y0], [cx - 10, y1]], c, M); line(g, [[cx + 10, y1], [cx + 10, y0]], c, M); }
        else line(g, [[cx, y0], [cx, y1]], c, M);
        const ym = (y0 + y1) / 2, wmax = Math.max.apply(null, [0].concat(lab.map(s => s.length * 11 * K)));
        const right = cx + 24 + wmax <= (e.from[0] === "H" ? P.house[1] : P.factory[1]) - 12;
        const lg = el("g", { class: "fl" }, lay(e.from).lab); lk.lab = lg;
        lab.forEach((ln, k) => txt(right ? cx + 24 : cx - 24, ym + 7 + (k - (lab.length - 1) / 2) * 26 * K, ln, 21, p.lab, Object.assign({ "text-anchor": right ? "start" : "end" }, halo), lg));
        return;
      }
      if (e.route === "down") {            // v147j: from a's foot down to row e.row, then across into b's near side
        const xa = (a.x0 + a.x1) / 2 + (e.dxa || 0), y = row(e.row), xe = a.x1 <= b.x0 ? b.x0 - 2 : b.x1 + 2;
        line(g, [[xa, a.y1], [xa, y], [xe, y]], c, two ? M2 : M); label((xa + xe) / 2, y, lab, p.lab, lk); return;
      }
      if (e.route === "lane") {
        const ya = row(e.lane_row), xa = (a.x0 + a.x1) / 2 + (e.dxa || 0), xb = (b.x0 + b.x1) / 2 + (e.dxb || 0);
        line(g, [[xa, a.y0], [xa, ya], [xb, ya], [xb, b.y0]], c, two ? M2 : M); label((xa + xb) / 2, ya, lab, p.lab, lk); return;
      }
      const leftIsA = a.x1 <= b.x0, L = leftIsA ? a : b, Rr = leftIsA ? b : a;
      const shared = []; for (let r = a.rows[0]; r <= a.rows[1]; r++) if (r >= b.rows[0] && r <= b.rows[1]) shared.push(r);
      if (shared.length) {
        const r = e.row != null ? e.row : shared.indexOf(a.rows[0]) >= 0 ? a.rows[0] : Math.min.apply(null, shared), y = row(r);
        line(g, leftIsA ? [[a.x1, y], [b.x0 - 2, y]] : [[a.x0, y], [b.x1 + 2, y]], c, two ? M2 : M);
        label((L.x1 + Rr.x0) / 2, y, lab, p.lab, lk);
      } else {
        const ya = yc(e.from), yb = yc(e.to), xm = (L.x1 + Rr.x0) / 2, xs = leftIsA ? a.x1 : a.x0, xe = leftIsA ? b.x0 - 2 : b.x1 + 2;
        line(g, [[xs, ya], [xm, ya], [xm, yb], [xe, yb]], c, two ? M2 : M);
        label((xs + xm) / 2, ya, lab, p.lab, lk);
      }
    });
    const C = S.checks;
    if (C && node[C.from]) {
      const src = node[C.from], bx = (src.x0 + src.x1) / 2, dash = { "stroke-dasharray": "7 7", "stroke-width": 2.2, "marker-end": "url(#fmD)" };
      const sameCol = Object.keys(node).filter(k => node[k].col === src.col), busy = {};
      sameCol.forEach(k => { for (let r = node[k].rows[0]; r <= node[k].rows[1]; r++) busy[r] = true; });
      let top = src.y0;
      C.to.forEach(t => {
        const n = node[t], g = el("g", { class: "fe" }, lay(C.from).edge); links.push({ g, a: C.from, b: t, kind: "check" });
        if (sameCol.indexOf(t) >= 0) { line(g, [[bx, n.y1 + 22], [bx, n.y1 + 2]], F.dot, dash); top = Math.min(top, n.y1 + 22); }
        else if (busy[n.rows[0]]) { const y = row(n.rows[0]) + R.step / 2, tx = (n.x0 + n.x1) / 2; line(g, [[bx, y], [tx, y], [tx, n.y1 + 2]], F.dot, dash); top = Math.min(top, y); }
        else { const y = row(n.rows[0]); line(g, [[bx, y], [n.x0 - 2, y]], F.dot, dash); top = Math.min(top, y); }
      });
      const stem = el("g", { class: "fe" }, lay(C.from).edge);
      line(stem, [[bx, src.y0], [bx, top]], F.dot, { "stroke-dasharray": "7 7", "stroke-width": 2.2 });
      links.push({ g: stem, a: C.from, b: C.to, kind: "stem" });
      if (C.label) {
        const lr = C.label_rows || [src.rows[0] - 1, src.rows[0]], lg = el("g", { class: "fl" }, lay(C.from).lab);
        txt(bx - 12, (row(lr[0]) + row(lr[1])) / 2 + 8, C.label, 20, F.dot, { "text-anchor": "end", "font-weight": 700 }, lg);
        links.push({ g: lg, a: C.from, b: C.to, kind: "stem" });
      }
    }
    const hub = S.hub;
    if (hub && ST) {   // stacked: one pill in the gap between the panels, the jobs that share it in a line
      const ch = D.flow_chips.filter(c => c.label === hub.chip)[0], js = ch ? ch.jobs : [];
      const srt = p => js.filter(j => j[0] === p).sort((u, v) => +u.slice(1) - +v.slice(1)).join(" ");
      const parts = [[hub.title, 30, "#4a4e55", 700], [hub.sub || "", 19, "#6b7078", 400], [srt("H"), 21, H.id, 700], [srt("F"), 21, F.box, 700]];
      const w = parts.reduce((s, q) => s + q[0].length * q[1] * K * 0.56 + 34, 40), xm = (P.house[0] + P.house[1]) / 2, h = ST.gap - 28, y0 = hb + 14;
      const pill = el("rect", { x: xm - w / 2, y: y0, width: w, height: h, rx: h / 2, fill: "#ffffff", stroke: ch ? ch.color : "#888", "stroke-width": 2.4 });
      const t = el("text", { x: xm, y: y0 + h / 2 + 10, "text-anchor": "middle" });
      parts.forEach((q, k) => { const s = el("tspan", { dx: k ? 34 : 0, "font-size": (q[1] * K).toFixed(1), fill: q[2], "font-weight": q[3] }, t); s.textContent = q[0]; });
      try {                             // v147j: the pill fits the text as drawn (the estimate above ran short: "Cart" stuck out)
        const bb = t.getBBox(); if (bb.width > 0) { const ww = bb.width + 64; pill.setAttribute("x", bb.x + bb.width / 2 - ww / 2); pill.setAttribute("width", ww); }
      } catch (e) { /* not laid out: keep the estimate */ }
    } else if (hub) {
      const hx = (P.house[1] + P.factory[0]) / 2, y0 = row(hub.rows[0]) - 30, y1 = row(hub.rows[1]) + 30;
      const ch = D.flow_chips.filter(c => c.label === hub.chip)[0], js = ch ? ch.jobs : [];
      el("rect", { x: hx - 78, y: y0, width: 156, height: y1 - y0, rx: 26, fill: "#ffffff", stroke: ch ? ch.color : "#888", "stroke-width": 2.4 });
      txt(hx, y0 + 60, hub.title, 30, "#4a4e55", { "text-anchor": "middle", "font-weight": 700 });
      txt(hx, y0 + 92, hub.sub || "", 19, "#6b7078", { "text-anchor": "middle" });
      const srt = p => js.filter(j => j[0] === p).sort((u, v) => +u.slice(1) - +v.slice(1));
      const hs = srt("H"), fs = srt("F"), lines = [];
      for (let i = 0; i < hs.length; i += 2) lines.push(hs.slice(i, i + 2).join(" "));
      lines.push("");
      for (let i = 0; i < fs.length; i += 2) lines.push(fs.slice(i, i + 2).join(" "));
      const step = Math.min(34, (y1 - y0 - 130) / Math.max(1, lines.length));
      lines.forEach((ln, k) => txt(hx, y0 + 140 + k * step, ln, 20, ln[0] === "H" ? H.id : F.box, { "text-anchor": "middle", "font-weight": 700 }));
    }
    (S.jobs || []).forEach(j => {
      const n = node[j.id], p = pal(j.id), job = JOB[j.id] || {};
      const g = el("g", { class: "fj", tabindex: 0, role: "link", "aria-label": `${j.id} ${job.name || ""}` }, lay(j.id).job);
      el("title", {}, g).textContent = `${j.id} ${job.name || ""}`;
      el("rect", Object.assign({ class: "fbox", x: n.x0, y: n.y0, width: n.x1 - n.x0, height: n.y1 - n.y0, rx: 14, fill: p.box }, p === H ? { stroke: H.edge, "stroke-width": 3 } : {}), g);
      if (p === F) el("rect", { x: n.x0 + 2, y: n.y0 + 12, width: 8, height: n.y1 - n.y0 - 24, fill: F.stripe }, g);
      const tx = n.x0 + (p === F ? 24 : 18);
      txt(tx, n.y0 + 37, j.id, 26, p.id, { "font-weight": 700 }, g);
      let cx = n.x1 - 12;
      // v147i: a job's state tags (flow.json jobs[].tags: a count, a selector, the board) as outlined pills after its chips
      const chs = (j.tags || []).slice().reverse().map(t => ({ label: t.label, tag: t })).concat(D.flow_chips.slice().reverse().filter(c => c.jobs.indexOf(j.id) >= 0));
      // v147j: chips keep one size; on a card tall enough, those that do not fit beside the id go on a second line under it
      // (the name moves down); a short card (the house's) shrinks them instead, as before
      const room = n.x1 - 12 - (tx + j.id.length * 26 * K * 0.74 + 10), canWrap = n.y1 - n.y0 >= 150;
      const cwAll = chs.reduce((t, c) => t + c.label.length * 10 + 24, -6), sc = canWrap ? 1 : Math.max(0.6, Math.min(1, (room + 8) / Math.max(1, cwAll)));
      let used = 0, line2 = false;
      chs.forEach(c => {
        const w = (c.label.length * 10 + 18) * sc;   // the print figure's chip size
        if (canWrap && !line2 && used > 0 && used + w > room + 8) { line2 = true; cx = n.x1 - 12; }
        if (!line2) used += w + 6;
        const dy = line2 ? 32 : 0;
        const r = el("rect", Object.assign({ x: cx - w, y: n.y0 + 14 + dy + 13 * (1 - sc), width: w, height: 26 * sc, rx: 11 * sc },
          c.tag ? { fill: "none", stroke: p === H ? H.id : "#f5c518", "stroke-width": 1.6 } : { fill: c.color }), g);
        const tt = txt(cx - w / 2, n.y0 + 33 + dy - 6 * (1 - sc), c.label, 18 / K * sc, c.tag ? (p === H ? H.id : "#f5c518") : "#ffffff", { "text-anchor": "middle", "font-weight": 700 }, g);
        if (c.tag && c.tag.title) { el("title", {}, r).textContent = c.tag.title; el("title", {}, tt).textContent = c.tag.title; }
        cx -= w + 6 * sc;
      });
      const ny = n.y0 + 69 + (line2 ? 30 : 0), nl = Math.max(1, 1 + Math.floor((n.y1 - 4 - ny) / (25 * K)));
      wrap(job.name || j.id, 21, n.x1 - tx - 14 - (job.video ? 30 : 0)).slice(0, nl).forEach((ln, k) => txt(tx, ny + k * 25 * K, ln, 21, p.txt, {}, g));
      if (job.video) {
        const bx = n.x1 - 22, by = n.y1 - 22;
        el("circle", { cx: bx, cy: by, r: 12, fill: "#d9443a" }, g);
        el("path", { d: `M${bx - 4},${by - 6} L${bx + 6},${by} L${bx - 4},${by + 6} z`, fill: "#ffffff" }, g);
      }
      n.g = g;
    });
    // point (or focus) to light up a job's links; click (or Enter) to open it
    const touches = (lk, id) => lk.a === id || lk.b === id || (Array.isArray(lk.b) && lk.b.indexOf(id) >= 0);
    function show(id) {
      svg.classList.toggle("focus", !!id);
      links.forEach(lk => { const on = !!id && touches(lk, id); lk.g.classList.toggle("on", on); if (lk.lab) lk.lab.classList.toggle("on", on); });
      Object.keys(node).forEach(k => {
        const n = node[k]; if (!n.g) return;
        n.g.classList.toggle("on", k === id);
        n.g.classList.toggle("near", !!id && links.some(lk => lk.kind !== "stem" && touches(lk, id) && touches(lk, k)));
      });
    }
    Object.keys(node).forEach(k => {
      const g = node[k].g; if (!g) return;
      const open = () => { location.hash = "#/job/" + k; };
      g.addEventListener("mouseenter", () => show(k));
      g.addEventListener("mouseleave", () => show(null));
      g.addEventListener("focus", () => show(k));
      g.addEventListener("blur", () => show(null));
      g.addEventListener("click", open);
      g.addEventListener("keydown", ev => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); open(); } });
    });
  }
  const mountFlow = () => { const svg = $("#flowSvg"); if (svg) drawFlow(svg); $$(".ffsvg").forEach(drawFF); };
  // ---------- v147: each side's job order and what each job takes and leaves (catalog.json connects) ----------
  const SIDE_IDS = { house: HIDS, factory: FIDS };
  const num = id => +id.slice(1);
  const jref = /\b[HF]\d+\b/g;
  const refIds = t => (String(t || "").match(jref) || []).filter(id => JOB[id]);
  const linkF = t => esc(t).replace(jref, m => (JOB[m] ? `<a class="fref" href="#/job/${m}" title="${esc(JOB[m].name)}">${m}</a>` : m));
  const STATE = /count|Selector|board in|Stool|setting|record|card|lit|until|next season/i;   // dashed: a state or a record, not material
  function ffEdges(ids) {                 // from the outputs only: an input may name the jobs that used a thing up (a loop)
    const E = [], seen = {};
    ids.forEach(a => ((JOB[a].connects || {}).outputs || []).forEach(o => refIds(o.to).filter(b => ids.indexOf(b) >= 0).forEach(b => {
      if (b === a || seen[a + ">" + b]) return; seen[a + ">" + b] = 1;
      E.push({ a, b, what: o.what, dash: STATE.test(o.what), back: num(b) < num(a) }); })));
    return E;
  }
  function ffBlock(side) {
    const T = { house: ["House", "the day"], factory: ["Factory", "the shift"] }[side];
    return `<div class="ffwrap ${side}"><div class="ffhead"><b>${T[0]}</b><span>Left to right in the order their inputs need them; within a column, in ${T[1]}'s order. Click a job to see what it takes and leaves.</span></div>
      <div class="ffscroll"><svg class="ffsvg" data-side="${side}" role="img" aria-label="${T[0]} flow: which job leaves what for which"></svg></div>
      <div class="ffinfo" aria-live="polite"></div>
      <div class="fflegend"><span><i class="lg-arrow"></i>a thing passed on</span><span><i class="lg-dash"></i>a state or record (a count, a setting, a card, the Stool)</span><span><i class="lg-back"></i>loops back to an earlier job (the next round)</span><span>&#9654; has a video</span></div></div>`;
  }
  function drawFF(svg) {
    const ids = SIDE_IDS[svg.dataset.side] || FIDS;
    const NS = "http://www.w3.org/2000/svg", E = ffEdges(ids), rank = {};
    ids.forEach(id => { rank[id] = 0; });
    const fwd = E.filter(e => !e.back);                                  // the ranks follow the forward edges only (no loops)
    for (let k = 0; k < ids.length; k++) fwd.forEach(e => { if (rank[e.b] < rank[e.a] + 1) rank[e.b] = rank[e.a] + 1; });
    const nc = Math.max.apply(null, ids.map(id => rank[id])) + 1, cols = [];
    for (let c = 0; c < nc; c++) cols.push(ids.filter(id => rank[id] === c));
    const BW = 178, BH = 62, GX = 92, GY = 16, PAD = 14, LOOP = E.some(e => e.back) ? 46 : 0, nr = Math.max.apply(null, cols.map(c => c.length));
    const W = PAD * 2 + nc * BW + (nc - 1) * GX, Hh = PAD * 2 + nr * BH + (nr - 1) * GY + LOOP, pos = {};
    cols.forEach((c, ci) => { const off = (Hh - LOOP - PAD * 2 - (c.length * BH + (c.length - 1) * GY)) / 2;
      c.forEach((id, ri) => { pos[id] = { x: PAD + ci * (BW + GX), y: PAD + off + ri * (BH + GY) }; }); });
    svg.setAttribute("viewBox", `0 0 ${W} ${Hh}`); svg.style.minWidth = Math.min(W, 900) + "px"; svg.innerHTML = "";
    const el = (tag, at, parent) => { const e = document.createElementNS(NS, tag); Object.keys(at).forEach(k => e.setAttribute(k, at[k])); (parent || svg).appendChild(e); return e; };
    const mid = "ffm-" + svg.dataset.side, defs = el("defs", {}), mk = el("marker", { id: mid, viewBox: "0 0 10 10", refX: 9, refY: 5, markerWidth: 6, markerHeight: 6, orient: "auto" }, defs);
    el("path", { d: "M0,0 L10,5 L0,10 z", fill: "#4a4f57" }, mk);
    const eg = el("g", {}), ng = el("g", {});
    // a box's in and out ports spread over its height, in the order of the other ends
    const outs = {}, ins = {};
    fwd.forEach(e => { (outs[e.a] = outs[e.a] || []).push(e); (ins[e.b] = ins[e.b] || []).push(e); });
    Object.keys(outs).forEach(id => outs[id].sort((p, q) => pos[p.b].y - pos[q.b].y));
    Object.keys(ins).forEach(id => ins[id].sort((p, q) => pos[p.a].y - pos[q.a].y));
    const port = (list, e, id) => { const i = list.indexOf(e), n = list.length; return pos[id].y + BH * (i + 1) / (n + 1); };
    const yLoop = Hh - PAD - 6;
    E.forEach((e, k) => {
      const a = pos[e.a], b = pos[e.b], g = el("g", { class: "ffe" + (e.dash ? " dash" : "") + (e.back ? " back" : ""), "data-a": e.a, "data-b": e.b }, eg);
      let d;
      if (e.back) {                     // under the boxes, from a's foot back to b's foot
        const xa = a.x + BW * 0.62, xb = b.x + BW * 0.38, ya = a.y + BH, yb = b.y + BH + 2, yl = yLoop - (k % 3) * 9;
        d = `M${xa},${ya} C${xa},${yl} ${xb},${yl} ${xb},${yb}`;
      } else {
        const x0 = a.x + BW, y0 = port(outs[e.a], e, e.a), x1 = b.x - 2, y1 = port(ins[e.b], e, e.b), dx = Math.max(40, (x1 - x0) * 0.45);
        d = `M${x0},${y0} C${x0 + dx},${y0} ${x1 - dx},${y1} ${x1},${y1}`;
      }
      el("path", { d, fill: "none", "marker-end": `url(#${mid})` }, g);
      el("title", {}, g).textContent = `${e.a} → ${e.b}: ${e.what}`;
    });
    ids.forEach(id => {
      const p = pos[id], j = JOB[id], g = el("g", { class: "ffn", "data-id": id, tabindex: 0, role: "button" }, ng);
      el("rect", { x: p.x, y: p.y, width: BW, height: BH, rx: 9 }, g);
      el("rect", { x: p.x, y: p.y, width: 5, height: BH, class: "ffstripe" }, g);
      const t = el("text", { x: p.x + 14, y: p.y + 22, class: "ffid" }, g); t.textContent = id + (j.video ? "  ▶" : "");
      const lines = [""];
      j.name.split(" ").forEach(w => { const l = lines[lines.length - 1]; if ((l + " " + w).trim().length > 21 && l) lines.push(w); else lines[lines.length - 1] = (l + " " + w).trim(); });
      lines.slice(0, 2).forEach((l, k) => { const tt = el("text", { x: p.x + 14, y: p.y + 39 + k * 15, class: "ffnm" }, g); tt.textContent = l; });
      el("title", {}, g).textContent = id + " " + j.name;
    });
    const info = svg.closest(".ffwrap").querySelector(".ffinfo");
    const pick = id => {
      $$(".ffe", svg).forEach(g => { const on = id && (g.dataset.a === id || g.dataset.b === id); g.classList.toggle("on", !!on); g.classList.toggle("off", !!id && !on); });
      $$(".ffn", svg).forEach(g => g.classList.toggle("on", g.dataset.id === id));
      info.innerHTML = id ? `<div class="ffi"><div class="ffih">${pill(id)} <b>${esc(JOB[id].name)}</b> ${vidState(JOB[id])} <a href="#/job/${id}">open the job &rarr;</a></div>${ioLists(JOB[id])}</div>` : "";
    };
    $$(".ffn", svg).forEach(g => { g.addEventListener("click", () => pick(g.classList.contains("on") ? null : g.dataset.id));
      g.addEventListener("keydown", ev => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); pick(g.dataset.id); } }); });
  }
  const ioLists = j => { const C = j.connects || {};
    const li = (xs, k) => (xs || []).map(x => `<li>${esc(x.what)} <span class="muted">${k === "from" ? "from" : "to"}</span> ${linkF(x[k])}</li>`).join("");
    return `<div class="io"><div><h4>Takes</h4><ul>${li(C.inputs, "from") || "<li class='muted'>nothing</li>"}</ul></div><div><h4>Leaves</h4><ul>${li(C.outputs, "to") || "<li class='muted'>nothing</li>"}</ul></div></div>`; };
  const vidState = j => (j.video ? `<span class="vst on">&#9654; video ${fmt(j.video.dur)}</span>` : j.coming ? `<span class="vst coming">video coming</span>` : `<span class="vst">no video</span>`);
  function jobOrder(side) {
    const ids = SIDE_IDS[side];
    if (!hasConn(ids)) return "";
    const T = side === "house" ? ["The day, job by job", `H1 to H${ids.length} in story order, morning to evening`] : ["The shift, job by job", `F1 to F${ids.length} in shift order`];
    return `<section class="sec jorder ${side}"><h2>${T[0]}</h2><p class="muted">${T[1]}: what each job takes and what it leaves for the next. Lengths are estimates until a job's video is made.</p>
      <ol class="jol">${ids.map(id => { const j = JOB[id]; return `<li><div class="jolh">${pill(id)}<a href="#/job/${id}"><b>${esc(j.name)}</b></a>${vidState(j)}${j.length ? `<span class="muted">${esc(j.length)}</span>` : ""}</div>${ioLists(j)}</li>`; }).join("")}</ol></section>`;
  }

  // ---------- the rack switch (v145e): the scene pictures as the kit (Penn rack) or the IKEA furniture study ----------
  const IKEA_NOTE = "IKEA study (v145b): kitchen and workshop cabinets (IKEA METOD: drawers, side doors, a glass-door dish "
    + "cabinet and a lift-up flap) in place of the Penn rack, and a white SKÅDIS roof. Picture only: the jobs and their "
    + "videos still use the Penn rack.";
  let RACK = "penn";
  try { if (localStorage.getItem("bbRack") === "ikea") RACK = "ikea"; } catch (e) { /* storage blocked: Penn */ }
  const sceneOf = key => (key === "kit" ? { penn: D.kit, ikea: D.kit_ikea } : { penn: D.sides[key].image, ikea: D.sides[key].image_ikea });
  const sceneImg = (key, alt) => { const s = sceneOf(key); return img((RACK === "ikea" && s.ikea) || s.penn, alt, ` data-scene="${key}"`); };
  const rackSwitch = key => (sceneOf(key).ikea ? `<div class="rackbar"><div class="racksw" role="group" aria-label="Which rack the pictures show">`
    + `<span>Rack</span><button type="button" data-rack="penn">Penn</button><button type="button" data-rack="ikea">IKEA study (v145b)</button></div>`
    + `<p class="racknote">${esc(IKEA_NOTE)}</p></div>` : "");
  function applyRack() {
    $$("img[data-scene]", main).forEach(im => {
      const s = sceneOf(im.dataset.scene), p = (RACK === "ikea" && s.ikea) || s.penn;
      if (p && im.getAttribute("src") !== p.src) { im.src = p.src; im.width = p.w; im.height = p.h; }
    });
    $$(".racksw button", main).forEach(b => b.setAttribute("aria-pressed", b.dataset.rack === RACK ? "true" : "false"));
    $$(".racknote", main).forEach(n => { n.hidden = RACK !== "ikea"; });
  }
  main.addEventListener("click", e => {
    const b = e.target.closest(".racksw button");
    if (!b || b.dataset.rack === RACK) return;
    RACK = b.dataset.rack;
    try { localStorage.setItem("bbRack", RACK); } catch (err) { /* not kept */ }
    applyRack();
  });

  // ---------- pages ----------
  const vglobal = () => (D.vglobal ? `<p class="klim vnote vglobal"><b>All job videos:</b> ${esc(D.vglobal)}</p>` : "");
  const tiles = ids => `<div class="tiles">${ids.map(id => tile(JOB[id])).join("")}</div>`;

  function renderStory() {
    const sidePic = side => {
      const S = D.sides[side];
      return `<a class="sidepic ${side}" href="#/${side}">${sceneImg(side, S.title)}<span class="cap"><b>${esc(S.title)}</b><span>${S.jobs.length} jobs</span></span></a>`;
    };
    main.innerHTML = `<div class="wrap">
      <section class="hero">
        <div class="hero-t"><h1>One kit.<br>A house and a factory.</h1><p class="sub">${IDS.length} jobs on its two sides.</p></div>
        ${D.kit ? `<figure class="kitpic">${sceneImg("kit", "The kit with the Cart and the Stool")}${rackSwitch("kit")}</figure>` : ""}
      </section>
      <section class="sides2">${sidePic("house")}${sidePic("factory")}</section>
      <section class="sec"><h2>How the jobs connect</h2>${flowBlock()}</section>
      <section class="sec"><h2>Jobs</h2>
        ${vglobal()}<h3 class="grp h">House</h3>${tiles(HIDS)}
        <h3 class="grp f">Factory</h3>${tiles(FIDS)}</section>
    </div>`;
    mountFlow();
  }

  function renderSide(side) {
    const S = D.sides[side], nv = S.jobs.filter(id => JOB[id].video).length;
    main.innerHTML = `<div class="wrap">
      <div class="pagehead ${side}"><h1>${esc(S.title)}</h1><span class="count">${S.jobs.length} jobs${nv ? ` &middot; ${nv} video${nv === 1 ? "" : "s"}` : ""}</span></div>
      <section class="ov ${side}" id="ov" data-side="${side}" aria-label="${esc(S.title)}: the jobs in story order"></section>
      ${S.image ? `<figure class="scene">${sceneImg(side, S.title)}${rackSwitch(side)}</figure>` : ""}
      ${vglobal()}${tiles(S.jobs)}
      ${hasConn(S.jobs) ? `${side === "factory" && !FF ? "" : `<section class="sec"><h2>How the ${side} jobs connect</h2>${ffBlock(side)}</section>`}${jobOrder(side)}` : ""}
    </div>`;
    drawOverview(); mountFlow();
  }

  // ---------- the task overview: a side's jobs in story order, and what each leaves for a later one ----------
  // Cards run left to right in the day's order (overview.json). Above them, each job that leaves something for later
  // jobs gets one line that rises from its card, runs right and drops an arrow into each of those jobs, labelled with
  // the object (flow.json). Lines sit on stacked levels so they never overlap; the round's checks (F8 since v146a) run dashed underneath.
  function drawOverview() {
    const box = $("#ov"); if (!box) return;
    const side = box.dataset.side, order = D.sides[side].order, n = order.length;
    const house = side === "house", ink = house ? "#a9794e" : "#3a3e45", labInk = house ? "#74563b" : "#2e3136";
    const G = 26, W = Math.max(112, Math.min(176, Math.floor((box.clientWidth - 2 - (n - 1) * G) / n)));
    const total = n * W + (n - 1) * G, picH = Math.round(W * 10 / 16);
    const pos = {}; order.forEach((id, k) => { pos[id] = k; });
    const cx = id => pos[id] * (W + G) + W / 2;
    // one bus per source job, rightward to its targets on this side
    const bus = {};
    LINKS.forEach(l => {
      if (pos[l.a] == null || pos[l.b] == null || pos[l.b] <= pos[l.a]) return;
      (bus[l.a] = bus[l.a] || { src: l.a, drops: [], two: false }).drops.push({ to: l.b, label: l.label });
      if (l.two) bus[l.a].two = true;
    });
    const buses = Object.keys(bus).map(k => bus[k]);
    buses.forEach(b => { b.drops.sort((p, q) => pos[p.to] - pos[q.to]); b.x0 = cx(b.src) + 8; b.x1 = cx(b.drops[b.drops.length - 1].to) - 8; });
    // stack: shortest lines lowest, each on the lowest level where it overlaps nothing
    const levels = [];
    buses.slice().sort((p, q) => (p.x1 - p.x0) - (q.x1 - q.x0)).forEach(b => {
      let l = 0;
      while (levels[l] && levels[l].some(o => b.x0 < o.x1 + 30 && o.x0 < b.x1 + 30)) l++;
      (levels[l] = levels[l] || []).push(b); b.level = l;
    });
    // arrows into one card: the lowest line takes the leftmost slot, so a higher line's drop never cuts a lower line
    const into = {};
    buses.forEach(b => b.drops.forEach(d => (into[d.to] = into[d.to] || []).push({ b, d })));
    Object.keys(into).forEach(t => {
      const arr = into[t].sort((p, q) => p.b.level - q.b.level);
      arr.forEach((e, i) => { e.d.x = cx(t) - 8 - (arr.length - 1 - i) * 12; });
    });
    buses.forEach(b => { b.x1 = b.drops[b.drops.length - 1].x; });
    const L = Math.max(1, levels.length), Ht = 30 + (L - 1) * 24, ly = l => Ht - 12 - l * 24;
    const C = D.flow.checks, checks = C && pos[C.from] != null ? C.to.filter(t => pos[t] != null) : [];
    const Hb = checks.length ? 36 : 0;
    const NS = 'xmlns="http://www.w3.org/2000/svg"';
    const mark = (id, c) => `<marker id="${id}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="${c}"/></marker>`;
    const halo = 'stroke="#fff" stroke-width="6" stroke-linejoin="round" paint-order="stroke"';
    // a label sits in the widest stretch of its own segment that no higher line's riser or drop cuts through
    const verts = [];
    buses.forEach(b => { verts.push({ x: b.x0, l: b.level }); b.drops.forEach(d => verts.push({ x: d.x, l: b.level })); });
    const labelX = (a, z, l) => {
      const cuts = verts.filter(v => v.l > l && v.x > a && v.x < z).map(v => v.x).sort((p, q) => p - q);
      let best = [a, z], edges = [a].concat(cuts, [z]);
      if (cuts.length) best = edges.slice(1).map((x, i) => [edges[i], x]).sort((p, q) => (q[1] - q[0]) - (p[1] - p[0]))[0];
      return (best[0] + best[1]) / 2;
    };
    let top = `<svg ${NS} class="ovtop" width="${total}" height="${Ht}" viewBox="0 0 ${total} ${Ht}" aria-hidden="true"><defs>${mark("ovA", ink)}</defs>`;
    levels.forEach((lv, l) => lv.forEach(b => {
      const y = ly(l), d = `M${b.x0},${Ht} L${b.x0},${y} L${b.x1},${y}`;
      top += `<path d="${d}" fill="none" stroke="#fff" stroke-width="6"/><path d="${d}" fill="none" stroke="${ink}" stroke-width="2"${b.two ? ' marker-start="url(#ovA)"' : ""}/>`;
      let prev = b.x0;
      b.drops.forEach(dr => {
        top += `<path d="M${dr.x},${y} L${dr.x},${Ht - 1}" fill="none" stroke="${ink}" stroke-width="2" marker-end="url(#ovA)"/>`;
        top += `<text x="${labelX(prev, dr.x, l)}" y="${y - 5}" text-anchor="middle" font-size="11.5" fill="${labInk}" ${halo}>${esc(dr.label)}</text>`;
        prev = dr.x;
      });
    }));
    top += "</svg>";
    let bot = "";
    if (checks.length) {   // the End-of-Shift Round checks earlier jobs: a dashed line under the cards
      const xs = checks.map(cx), xf = cx(C.from), xl = Math.min.apply(null, xs);
      bot = `<svg ${NS} class="ovbot" width="${total}" height="${Hb}" viewBox="0 0 ${total} ${Hb}" aria-hidden="true"><defs>${mark("ovC", "#c99700")}</defs>
        <path d="M${xf},1 L${xf},24 L${xl},24" fill="none" stroke="#c99700" stroke-width="2" stroke-dasharray="6 5"/>
        ${xs.map(x => `<path d="M${x},24 L${x},3" fill="none" stroke="#c99700" stroke-width="2" stroke-dasharray="6 5" marker-end="url(#ovC)"/>`).join("")}
        <text x="${xf - 8}" y="20" text-anchor="end" font-size="11.5" font-weight="700" fill="#b08600" ${halo}>${esc(C.label || "checks")}</text></svg>`;
    }
    const cards = order.map(id => {
      const j = JOB[id], p = picOf(j);
      return `<a class="ovc ${j.side}" href="#/job/${id}" style="width:${W}px" title="${esc(id + " " + j.name)}">
        <span class="pic" style="height:${picH}px">${p ? `<img src="${p.src}" alt="" loading="lazy">` : ""}${pill(id, { span: true })}</span>
        <span class="g">${esc(j.gist)}</span></a>`;
    }).join("");
    const chev = order.slice(1).map((_, k) => `<i class="chev" style="left:${(k + 1) * (W + G) - G / 2}px;top:${Ht + picH / 2}px" aria-hidden="true"></i>`).join("");
    box.innerHTML = `<div class="ovin" style="width:${total}px">${top}<div class="ovrow" style="gap:${G}px">${cards}</div>${bot}${chev}</div>`;
  }

  function matrix(groups) {
    const sep = k => (k === HIDS.length ? ' class="sep"' : "");
    const head = `<tr><th class="rh"></th>${IDS.map((id, k) => `<th${sep(k)}>${pill(id)}</th>`).join("")}</tr>`;
    const body = groups.map(g => `<tr class="grp"><th colspan="${IDS.length + 1}">${esc(g.title)}</th></tr>` + g.rows.map(r =>
      `<tr><th class="rh">${r.head}</th>${IDS.map((id, k) => `<td${sep(k)}>${r.jobs.indexOf(id) >= 0 ? `<span class="dot ${id[0] === "H" ? "h" : "f"}" title="${id}"></span>` : ""}</td>`).join("")}</tr>`).join("")).join("");
    return `<div class="mxwrap"><table class="mx"><thead>${head}</thead><tbody>${body}</tbody></table></div>`;
  }
  function renderConnections() {
    const skills = D.subtask_groups.map(g => ({ title: g.name,
      rows: Object.keys(SUB).filter(id => SUB[id].group === g.id).map(id => ({ head: `${chip(id)} ${esc(SUB[id].name)}`, jobs: SUB[id].jobs })) })).filter(g => g.rows.length);
    const KIND = { tool: "Tools", stock: "Stored items", fixture: "Fixtures", board: "Boards", mobile: "Cart and Stool", prop: "Props" };
    const kinds = D.objects.map(o => o.kind).filter((k, i, a) => a.indexOf(k) === i);
    const objs = kinds.map(k => ({ title: KIND[k] || k, rows: D.objects.filter(o => o.kind === k).map(o => ({ head: esc(o.name), jobs: o.jobs })) }));
    main.innerHTML = `<div class="wrap wide">
      <div class="pagehead"><h1>How the jobs connect</h1><span class="count">An arrow is an object one job leaves for another.</span></div>
      ${flowBlock()}
      <details class="more-box"><summary>Shared skills and objects</summary><div>
        <h3>Skills</h3>${matrix(skills)}<h3>Objects</h3>${matrix(objs)}</div></details>
    </div>`;
    mountFlow();
  }

  // ---------- the job page ----------
  function linksRow(j) {
    const L = linksOf(j.id);
    const item = x => `<span class="it">${pill(x.other)}<span>${esc(x.label)}</span></span>`;
    const parts = [];
    if (L.gets.length) parts.push(`<span class="grp"><b>Gets</b>${L.gets.map(item).join("")}</span>`);
    if (L.leaves.length) parts.push(`<span class="grp"><b>Leaves</b>${L.leaves.map(item).join("")}</span>`);
    if (L.checks) parts.push(`<span class="grp"><b>Checks</b>${L.checks.map(x => pill(x)).join("")}</span>`);
    if (L.checkedBy) parts.push(`<span class="grp"><b>Checked by</b>${pill(L.checkedBy)}</span>`);
    return parts.length ? `<div class="links">${parts.join("")}</div>` : "";
  }
  function extras(j) {
    let h = "";
    if (j.menus.length) {
      h += `<div class="menus">${D.menus.filter(m => j.menus.indexOf(m.n) >= 0).map(m =>
        `<figure><a href="${m.src}" target="_blank" rel="noopener"><img src="${m.src}" alt="Menu ${m.n}" loading="lazy"></a><figcaption>Menu ${m.n}</figcaption></figure>`).join("")}</div>`;
    }
    if (j.checks.length) {
      h += `<div class="checkcard"><div class="cc-h">Check Card</div><ol>${j.checks.map(c => {
        const m = /^([a-z])\.\s*(.*)$/.exec(c.point) || [null, "", c.point];
        return `<li><b>${esc(m[1])}</b><span>${esc(m[2])}</span></li>`; }).join("")}</ol></div>`;
    }
    return h ? `<div class="extras">${h}</div>` : "";
  }
  function details(j) {
    const kv = (k, v) => (v ? `<dt>${k}</dt><dd>${esc(v)}</dd>` : "");
    const steps = `<ol class="dsteps">${j.steps.map(s => `<li><p>${esc(s.text)}</p><span class="chips">${s.subs.map(chip).join("")}</span></li>`).join("")}</ol>`;
    const cols = j.deck.cols;
    const deck = j.deck.cards.length ? `<div class="tablewrap"><table class="deck"><thead><tr><th>Card</th>${cols.map(c => `<th${c.hidden ? ' class="hid"' : ""}>${esc(c.label)}</th>`).join("")}<th>Said</th></tr></thead>
      <tbody>${j.deck.cards.map(cd => `<tr><td class="no">${esc(cd.no)}</td>${cols.map(c => `<td${c.hidden ? ' class="hid"' : ""}>${esc(cd[c.k])}</td>`).join("")}<td>${esc(cd.say)}</td></tr>`).join("")}</tbody></table></div>` : "";
    const checks = j.checks.length ? `<h3>Check Card</h3><dl class="kv">${j.checks.map(c => `<dt>${esc(c.point)}</dt><dd>${esc(c.ok)}<br><span class="muted">Wrong: ${esc(c.wrong)}</span><br><span class="muted">Fix: ${esc(c.fix)}</span></dd>`).join("")}</dl>` : "";
    return `<details class="more-box details"><summary>Details</summary><div>
      <p class="story">${esc(j.story)}</p>
      <h3>Steps</h3>${steps}
      <h3>Done when</h3><ul class="judge">${j.judge.map(x => `<li>${esc(x)}</li>`).join("")}</ul>
      <dl class="kv">${kv("Start", j.start)}${kv("Reset", j.reset)}${kv("Real life", j.real)}${kv("Tests", j.point)}${kv("Uses", j.uses)}</dl>
      ${checks}
      ${deck ? `<h3>Reset cards</h3>${deck}` : ""}
      ${j.notes.length ? `<h3>Notes</h3><ul>${j.notes.map(n => `<li>${esc(n)}</li>`).join("")}</ul>` : ""}
      ${j.refs.length ? `<h3>References</h3><ul>${j.refs.map(r => `<li><a href="${esc(r.u)}" target="_blank" rel="noopener">${esc(r.t)}</a></li>`).join("")}</ul>` : ""}
    </div></details>`;
  }
  function mediaHtml(j) {
    const v = j.video;
    if (!v) {
      return `<div class="vcol"><div class="still">${j.still ? img(j.still, j.id + " " + j.name) : ""}<span class="tag">${j.coming ? "Video coming" : "No video yet"}</span></div></div>
        <div class="lcol"><ol class="list steps">${j.short.map((s, k) => `<li><span class="n">${k + 1}</span><span class="t">${esc(s)}</span></li>`).join("")}</ol></div>`;
    }
    const C = v.chapters;
    const segs = C.map((c, k) => `<span data-k="${k}" style="width:${((c.t1 - c.t0) / v.dur * 100).toFixed(3)}%;--c:${c.sub ? subColor(c.sub) : "#8b95a1"}" title="${esc(fmt(c.t0) + "  " + c.text)}"></span>`).join("");
    const list = C.length ? C.map((c, k) => `<li data-k="${k}"><img src="${c.thumb}" alt="" loading="lazy"><span class="tm">${fmt(c.t0)}</span><span class="t">${esc(c.text)}</span></li>`).join("")
      : j.short.map((s, k) => `<li><span class="n">${k + 1}</span><span class="t">${esc(s)}</span></li>`).join("");
    return `<div class="vcol"><div class="player"><video id="vid" controls muted playsinline preload="metadata" poster="${v.poster}"><source src="${v.src}" type="video/mp4"></video></div>
        ${C.length ? `<div class="tl" id="tl">${segs}<i id="ph"></i></div>` : ""}
        <div class="vbar">${(v.dl || []).length ? `<span class="dl">Download ${v.dl.map(d => `<a href="${d.src}" download="${esc(d.file)}">${esc(d.label)} · ${d.mb} MB</a>`).join("")}</span>` : ""}
          <div class="speed" role="group" aria-label="Playback speed">${[[4, "x12"], [2, "x6"], [1, "x3"], [0.5, "x1.5"], [0.3333, "x1"]].map(r => `<button type="button" data-rate="${r[0]}"${r[0] === 1 ? ' class="on"' : ""}>${r[1]}</button>`).join("")}</div></div></div>
      <div class="lcol"><ol class="list ${C.length ? "chapters" : "steps"}" id="chap">${list}</ol></div>`;
  }
  function renderJob(j) {
    const i = IDS.indexOf(j.id), prev = IDS[(i + IDS.length - 1) % IDS.length], next = IDS[(i + 1) % IDS.length];
    main.innerHTML = `<div class="wrap wide job">
      <div class="jobbar ${j.side}"><span class="jid">${j.id}</span><h1>${esc(j.name)}</h1>
        <nav class="nav2"><a class="btn" href="#/job/${prev}" title="${esc(JOB[prev].name)}">&larr; ${prev}</a><a class="btn" href="#/${j.side}">${j.side === "house" ? "House" : "Factory"}</a><a class="btn" href="#/job/${next}" title="${esc(JOB[next].name)}">${next} &rarr;</a></nav></div>
      ${j.goal ? `<p class="goal">&ldquo;${esc(j.goal)}&rdquo;</p>` : ""}
      <div class="vgrid">${mediaHtml(j)}</div>
      ${(D.limits || {})[j.id] && j.video ? `<p class="klim"><b>Known limits:</b> ${esc(D.limits[j.id])}</p>` : ""}
      ${(D.jtrack || {})[j.id] ? `<p class="klim vnote"><b>Tracking by the camera plan (model numbers):</b> whole body seen by 2 or more of the 20 cameras in ${D.jtrack[j.id].body} % of marker-frames, hands ${D.jtrack[j.id].hands} %. Weakest stretch: ${esc(D.jtrack[j.id].stretch)} (body ${D.jtrack[j.id].stretch_body} %). <a href="#/lab/cameras">Tracking by camera position</a></p>` : ""}${j.video && j.video.current ? `<p class="klim vnote"><b>Current kit:</b> this video shows the IKEA version of the kit. Black line: edge of the work area. Green line: limit for the robot's body.</p>` : ""}${(D.vnotes || {})[j.id] ? (j.video ? `<p class="klim vnote"><b>${/^older design/.test(D.vnotes[j.id]) ? "Older design" : "Note"}:</b> ${esc(D.vnotes[j.id].replace(/^older design: /, ""))}</p>` : `<p class="klim vnote"><b>No video yet${/^video not made yet$/.test(D.vnotes[j.id]) ? "." : ":"}</b>${/^video not made yet$/.test(D.vnotes[j.id]) ? "" : " " + esc(D.vnotes[j.id]).replace(/\b(Q\d+)\b/g, '<a href="#/questions/$1">$1</a>')}</p>`) : ""}
      ${extras(j)}
      ${j.connects ? `<div class="jio">${ioLists(j)}${j.length ? `<p class="muted">Length: ${esc(j.length)}</p>` : ""}</div>` : linksRow(j)}
      ${details(j)}
    </div>`;
    if (j.video) wireVideo(j);
  }
  function wireVideo(j) {
    const v = j.video, vid = $("#vid"), chap = $("#chap"), tl = $("#tl"), ph = $("#ph"), C = v.chapters;
    if (!vid) return;
    const lis = chap && C.length ? $$("li", chap) : [], segs = tl ? $$("span", tl) : [];
    let cur = -2;
    const seek = t => { vid.currentTime = Math.max(0, t + 0.02); const p = vid.play(); if (p && p.catch) p.catch(() => {}); };
    function update() {
      const t = vid.currentTime, d = vid.duration || v.dur;
      if (ph) ph.style.left = Math.min(100, t / d * 100) + "%";
      let k = -1;
      for (let i = 0; i < C.length; i++) { if (t >= C[i].t0 - 0.01) k = i; else break; }
      if (k === cur) return;
      cur = k;
      lis.forEach((li, i) => li.classList.toggle("on", i === k));
      segs.forEach((s, i) => s.classList.toggle("on", i === k));
      if (k >= 0 && chap && lis[k]) {   // keep the chapter in view inside its own list, without scrolling the page
        const li = lis[k], top = li.offsetTop, bot = top + li.offsetHeight;
        if (top < chap.scrollTop || bot > chap.scrollTop + chap.clientHeight) chap.scrollTop = Math.max(0, top - 6);
      }
    }
    ["timeupdate", "seeked", "loadedmetadata"].forEach(ev => vid.addEventListener(ev, update));
    if (chap && C.length) chap.addEventListener("click", e => { const li = e.target.closest("li[data-k]"); if (li) seek(C[+li.dataset.k].t0); });
    if (tl) tl.addEventListener("click", e => { const r = tl.getBoundingClientRect(); seek((e.clientX - r.left) / r.width * (vid.duration || v.dur)); });
    $$(".speed button").forEach(b => b.addEventListener("click", () => {
      vid.playbackRate = +b.dataset.rate;
      $$(".speed button").forEach(x => x.classList.toggle("on", x === b));
    }));
    update();
  }

  // ---------- the Prints page: the kit's 3D prints, what can go on the printer now, and what is bought with them ----------
  // Read only: the counts come from viewer/site_src/prints.json and change with the next site build.
  const PST = { done: "Printed", printing: "Printing", missing: "Needs a file", stale: "Remake the file", partial: "Partly printed", ready: "Ready" };
  const SUP = { need: "To buy", check: "Check stock", ordered: "Ordered", have: "In stock", pending: "Pending decision" };
  // v149b: purchase rows (purchase/purchase_rows.json through the build): item, qty, price, vendor, where used, state
  const supPrice = x => (x.price != null ? (x.cur === "KRW" ? "₩" : x.cur + " ") + Number(x.price).toLocaleString("en-US") : x.est != null ? "≈ ₩" + Number(x.est).toLocaleString("en-US") : "");
  const supRows = xs => xs.map(x => `<tr><td>${x.link ? `<a href="${esc(x.link)}" target="_blank" rel="noopener">${esc(x.name)}</a>` : esc(x.name)}${x.spec ? `<div class="muted">${esc(x.spec)}</div>` : ""}</td><td class="no">${esc(x.qty)}</td>
      <td class="no">${esc(supPrice(x))}</td><td>${esc(x.vendor || "")}</td><td>${esc(x.used)}</td><td><span class="psup ${esc(x.state)}">${esc(SUP[x.state] || x.state)}</span></td></tr>`).join("");
  const SUPHEAD = `<thead><tr><th>Item</th><th>Qty</th><th>Unit</th><th>Vendor</th><th>For</th><th>State</th></tr></thead>`;
  function printState(r) {
    const o = ovSt(r); if (o) return o === "printed" ? "done" : o === "failed" ? "ready" : "printing";    // link1
    if (r.state === "missing" || r.state === "stale") return r.state;
    return r.done > 0 && !(psLast(r.id) || {}).status ? "partial" : "ready";
  }
  const hm = m => { m = Math.round(m); return m < 60 ? m + " min" : Math.floor(m / 60) + " h" + (m % 60 ? " " + (m % 60) + " min" : ""); };
  // v146p: each print's filament colours (prints.json 'colors', 'pieces'): a swatch per print, split for several colours,
  // and a filament filter that combines with the state filter ("Black" + "Print now": what can go on in black now)
  const PCOL = { black: "#1e1f23", white: "#f7f7f3", red: "#c8322b", green: "#2f9a4a", blue: "#2c5fb2" };
  const PCOLN = { black: "Black", white: "White", red: "Red", green: "Green", blue: "Blue", multi: "Multi", any: "Any" };
  const pcols = r => (r.colors && r.colors.length ? r.colors : ["any"]);
  const pkind = r => { const c = pcols(r); return c.indexOf("any") >= 0 ? "any" : c.length > 1 ? "multi" : c[0]; };
  function swatch(cols, title) {
    const c = cols.filter(x => PCOL[x]);
    if (!c.length) return `<span class="psw any" title="${esc(title || "any colour")}">?</span>`;
    const bg = c.length === 1 ? PCOL[c[0]] : `linear-gradient(90deg, ${c.map((x, i) => `${PCOL[x]} ${(i / c.length * 100).toFixed(1)}% ${((i + 1) / c.length * 100).toFixed(1)}%`).join(", ")})`;
    return `<span class="psw" style="background:${bg}" title="${esc(title || c.join(" + "))}"></span>`;
  }
  const colWords = r => pcols(r).map(c => (PCOLN[c] || c).toLowerCase()).join(" + ");
  let printFilter = "all", printColor = "all";
  function renderPrints() {
    const P = D.prints;
    if (!P) { main.innerHTML = `<div class="wrap"><p class="muted">This build has no prints list.</p></div>`; return; }
    const rows = HUB.area ? P.prints.filter(r => r.area === HUB.area) : P.prints, left = r => Math.max(0, r.qty - r.done);
    const queue = rows.filter(r => r.start === "now" && printState(r) !== "done" && printState(r) !== "printing" && !waitWhy(r)).sort((a, b) => (a.prio || 99) - (b.prio || 99));
    const tot = rows.reduce((s, r) => s + r.qty, 0), done = rows.reduce((s, r) => s + Math.min(r.done, r.qty), 0);
    const qMin = queue.reduce((s, r) => s + (r.min || 0) * left(r), 0), qG = queue.reduce((s, r) => s + (r.g || 0) * left(r), 0);
    const n = st => rows.filter(r => printState(r) === st).length;
    const jobs = r => (r.jobs.length ? `<span class="pjobs">${r.jobs.map(id => pill(id)).join("")}</span>` : "");
    const file = r => (r.file ? `<code class="pfile">${esc(r.file)}</code>` : `<span class="pnone">No file yet</span>`);
    const stPill = r => { const ps = printState(r), st = plateSt(r);       // v148c: the same words as the 3D checklist
      return (ps === "missing" || ps === "stale") && st !== "replaced" ? `<span class="pst ${ps}">${PST[ps]}</span>` : `<span class="pst ${pstC(r, st)}">${pstL(r, st)}</span>`; };
    const DES = {};   // print id -> the Build page's design that covers it
    ((D.build || {}).designs || []).forEach(d => (d.rows || []).forEach(id => { DES[id] = d; }));
    const how = r => { const d = DES[r.id], dn = d && (D.design_notes || {})[d.id];     // v151c: a live plate of a replaced design points to its module's current guide
      const g = dn && /^replaced/.test(dn.badge || "") && plateSt(r) !== "replaced" ? (D.guides || []).filter(x => (x.modules || []).indexOf(r.area) >= 0)[0] : null;
      return !d ? "" : g ? `<a class="pdes" href="#/instructions/guide/${esc(g.id)}">How it is built: ${esc(g.title)} &rarr;</a>`
        : `<a class="pdes" href="#/build/${esc(d.id)}">How it is built: ${esc(d.name)}${dn && dn.badge ? ` (${esc(dn.badge)})` : ""} &rarr;</a>`; };
    // the part's picture(s): a sculta render of the file, or the kit model's own part; a click opens it full size
    const pics = r => `<div class="ppics">${(r.pics || []).map(p => `<a class="ppic" href="${p.src}" target="_blank" rel="noopener" title="${esc(p.cap)}">
      <img src="${p.src}" width="${p.w}" height="${p.h}" alt="${esc(r.name + ": " + p.cap)}" loading="lazy"></a>`).join("") || `<span class="ppic none">No picture</span>`}
      ${r.pics && r.pics.length ? `<span class="pcap">${esc(r.pics.map(p => p.cap).join(" / "))}</span>` : ""}</div>`;
    const facts = r => [`× ${r.qty}`, r.size, r.mat, r.g != null ? `${r.g} g each` : "", r.min != null ? `${hm(r.min)} each (${r.est})` : ""]
      .filter(Boolean).map(esc).join(" &middot; ");
    const colTag = r => `<span class="pcol">${swatch(pcols(r))}${esc(colWords(r))}</span>`;
    const pieces = r => (r.pieces && r.pieces.length ? `<div class="ppcs">${r.pieces.map(p =>
      `<span>${swatch(p.colors)}${esc(p.what)}</span>`).join("")}</div>` : "");
    const keepC = r => printColor === "all" || pkind(r) === printColor;
    const tickBox = r => statusCtl(r);
    const qShown = queue.filter(keepC);
    const qHtml = qShown.map(r => `<li class="pq ${printState(r)}"><span class="pn">${queue.indexOf(r) + 1}</span>${pics(r)}
      <div class="pb"><div class="pname">${esc(r.name)}</div>
        <div class="pfacts">${colTag(r)} &middot; ${esc(left(r) + " to print")}${r.min != null ? " &middot; " + esc(hm(r.min * left(r))) : ""} &middot; ${esc(r.mat)}${jobs(r)}</div>
        ${holdTag(r)}${pieces(r)}${r.why ? `<div class="pwhen">${esc(r.why)}</div>` : ""}${r.file ? file(r) : ""}${mfLinks(r)}</div>
      <div class="pside">${stPill(r)}<span class="pcount">${r.done} / ${r.qty}</span></div></li>`).join("");
    const keepS = r => printFilter === "all" || (printFilter === "now" ? queue.indexOf(r) >= 0 : printState(r) === printFilter);
    const keep = r => keepS(r) && keepC(r);
    const groups = P.areas.filter(a => !HUB.area || a[0] === HUB.area).map(a => {
      const all = rows.filter(r => r.area === a[0]), shown = all.filter(keep);
      if (!shown.length) return "";
      const q = all.reduce((s, r) => s + r.qty, 0), d = all.reduce((s, r) => s + Math.min(r.done, r.qty), 0);
      const rk = r => ({ printed: 0, hold: 1, final: 1, pending: 3, withdrawn: 3, superseded: 4 }[(tierOf(r) || {}).t] ?? 2);
      return `<section class="sec"><h3 class="pgrp">${esc(a[1])}<span>${esc(a[2] ? a[2] + " · " : "")}${all.length} parts · ${d} / ${q} printed</span></h3>${splitBox(a[0])}
        <div class="prows">${shown.slice().sort((x, y) => rk(x) - rk(y)).map(r => {
          const st = printState(r), qi = queue.indexOf(r);
          return `<div class="prow ${st}" id="p-${esc(r.id)}">${pics(r)}<div class="pb">
            <div class="pname">${esc(r.name)}${qi >= 0 ? `<span class="pqno">print now · ${qi + 1}</span>` : ""}</div>
            <div class="pfacts">${colTag(r)} &middot; ${facts(r)}${jobs(r)}</div>${holdTag(r)}${pieces(r)}${file(r)}${mfLinks(r)}${mfSettings(r)}${how(r)}
            ${r.start === "hold" && r.why && st !== "done" ? `<div class="pwait">Waiting: ${esc(r.why)}</div>` : ""}
            ${r.note ? `<div class="pnote">${esc(r.note)}</div>` : ""}</div>
            <div class="pside">${stPill(r)}<span class="pcount">${r.done} / ${r.qty}</span>${tickBox(r)}</div></div>`; }).join("")}</div></section>`;
    }).join("");
    const chipsF = [["all", "All", rows.length], ["now", "Print now", queue.length], ["missing", "Needs a file", n("missing")],
      ["stale", "Remake the file", n("stale")], ["printing", "On the printer", n("printing")], ["done", "Printed", n("done")]]
      .filter(c => c[0] === "all" || c[2] || c[0] === printFilter)
      .map(c => `<button type="button" class="pf${printFilter === c[0] ? " on" : ""}" data-f="${c[0]}">${c[1]} <span>${c[2]}</span></button>`).join("");
    // the filament filter: its counts follow the state filter, and the set both filters leave is summed below them
    const STW = { now: "print now", missing: "needs a file", stale: "remake the file", printing: "on the printer", done: "printed" };
    const inS = rows.filter(keepS), sel = inS.filter(keepC);
    const chipsC = ["all", "black", "white", "red", "green", "blue", "multi", "any"].map(k => {
      const cnt = k === "all" ? inS.length : inS.filter(r => pkind(r) === k).length;
      if (!cnt && k !== "all" && k !== printColor) return "";
      const sw = PCOL[k] ? swatch([k]) : k === "multi" ? swatch(["black", "white", "red", "green", "blue"], "several colours") : k === "any" ? swatch(["any"]) : "";
      return `<button type="button" class="pf pc${printColor === k ? " on" : ""}" data-c="${k}">${sw}${k === "all" ? "All colours" : PCOLN[k]} <span>${cnt}</span></button>`;
    }).join("");
    const sLeft = sel.reduce((s, r) => s + left(r), 0), sG = sel.reduce((s, r) => s + (r.g || 0) * left(r), 0), sMin = sel.reduce((s, r) => s + (r.min || 0) * left(r), 0);
    const kg = g => (g >= 1000 ? (g / 1000).toFixed(2) + " kg" : Math.round(g) + " g");
    const withBW = PCOL[printColor] ? inS.filter(r => pkind(r) === "multi" && pcols(r).indexOf(printColor) >= 0) : [];
    const sumLine = `<p class="psum"><b>${sel.length}</b> lines · <b>${sLeft}</b> pieces to print · about <b>${kg(sG)}</b> · <b>${hm(sMin)}</b>
      ${printFilter !== "all" || printColor !== "all" ? ` <span class="muted">(${esc([printFilter !== "all" ? STW[printFilter] : "", printColor !== "all" ? PCOLN[printColor].toLowerCase() + (PCOL[printColor] ? " only" : "") : ""].filter(Boolean).join(", "))})</span>` : ""}
      ${withBW.length ? `<span class="muted"> · ${withBW.length} more use ${PCOLN[printColor].toLowerCase()} with other colours: see Multi</span>` : ""}</p>`;
    const KP = ((D.kitdata || {}).purchases || []);
    const supOf = x => (KP.filter(k => k.id === x.id)[0] || {}).modules || ["kit"];
    const sup = supRows(P.supplies.filter(x => !HUB.area || supOf(x).indexOf(HUB.area) >= 0));
    main.innerHTML = `<div class="wrap prints">
      <div class="pagehead"><h1>Prints</h1><span class="count">${rows.length} printed parts in the kit · list of ${esc(P.updated)}</span></div>
      ${ptabs("list")}
      ${printPlan(rows)}
      <div class="pstats">
        <div><b>${done} / ${tot}</b><span>pieces printed</span><i class="pbar"><i style="width:${tot ? (done / tot * 100).toFixed(1) : 0}%"></i></i></div>
        <div class="now"><b>${hm(qMin)}</b><span>ready to print now, ${queue.length} lines, about ${qG >= 1000 ? (qG / 1000).toFixed(1) + " kg" : Math.round(qG) + " g"}</span></div>
        <div class="missing"><b>${n("missing")}</b><span>need a file first</span></div>
        <div class="stale"><b>${n("stale")}</b><span>need the file remade</span></div>
      </div>
      <section class="sec pfsec"><h2>Show</h2>
        <div class="pfilters" role="group" aria-label="Filament colour">${chipsC}</div>
        <div class="pfilters" role="group" aria-label="State">${chipsF}</div>${sumLine}</section>
      ${(printFilter === "all" || printFilter === "now") && queue.length ? `<section class="sec"><h2>Print now, in this order${printColor !== "all" ? ` <span class="muted">· ${esc(PCOLN[printColor].toLowerCase())}</span>` : ""}</h2>
        ${qShown.length ? `<ol class="pqueue">${qHtml}</ol>` : `<p class="muted">Nothing to print now in ${esc(PCOLN[printColor].toLowerCase())}.</p>`}</section>` : ""}
      <section class="sec"><h2>All prints</h2></section>
      ${groups || `<p class="muted">Nothing matches.</p>`}
      <section class="sec"><h2>Bought with the prints</h2><div class="mxwrap"><table class="deck psupt">${SUPHEAD}<tbody>${sup}</tbody></table></div></section>
      <p class="muted pfoot">Times and grams are per piece: 'slicer' is Bambu Studio on the H2D (0.4 nozzle, 0.20 mm, 10 % gyroid, supports on); 'sculta-print' is its H2D estimate without supports, so real prints take a little longer. The counts come from viewer/site_src/prints.json and change with the next site build.</p>
    </div>`;
    const PRI = {}; rows.forEach(r => { PRI[r.id] = r; });
    $$(".pf", main).forEach(b => b.addEventListener("click", () => {
      if (b.dataset.c) printColor = b.dataset.c; else printFilter = b.dataset.f;
      const y = window.scrollY; if (HUB.area) renderHub(HUB.page); else renderPrints(); window.scrollTo(0, y); }));
  }

  // ---------- v146r: the .3mf files (D.mf, copied by build_site.py): a download button per project that holds a print,
  // and a per-plate 3D preview (three.js and its fflate, loaded from the CDN only when a preview opens). Bambu Studio's
  // projects keep each object in its own model part (the production extension's p:path), which three.js's 3MFLoader does
  // not follow, so the preview reads the project itself: the plate's objects from model_settings (in D.mf), their meshes
  // from the zip, each part in its filament's colour.
  const nfmt = b => (b >= 1e6 ? (b / 1e6).toFixed(1) + " MB" : Math.max(1, Math.round(b / 1e3)) + " kB");
  const runs = ns => { const out = []; ns.forEach(n => { const l = out[out.length - 1]; if (l && n === l[1] + 1) l[1] = n; else out.push([n, n]); });
    return out.map(r => (r[0] === r[1] ? `${r[0]}` : r[1] === r[0] + 1 ? `${r[0]}, ${r[1]}` : `${r[0]}–${r[1]}`)).join(", "); };
  // v148a: the print settings baked into the plate's .3mf (read at build time) and the file's md5
  function mfSettings(r) {
    const M = D.mf || {};
    const xs = (r.mf || []).filter(x => M[x.p] && M[x.p].settings);
    const lines = xs.map(x => `<div class="pset"><b>${r.standby ? "Standby file settings" : "Settings"}</b> ${esc(M[x.p].settings.line)}${M[x.p].md5 ? ` <span class="muted">· md5 ${esc(M[x.p].md5)}</span>` : ""}</div>`).join("");
    return lines + (r.settings_note ? `<div class="pset ok">${esc(r.settings_note)}</div>` : "") + (r.flag ? `<div class="pset flag">${esc(r.flag)}</div>` : "");
  }
  // v150u: a plate's standby file (kit.json "standby"): a corrected file kept ready, NOT the one that is printing
  const sbChip = r => (r.standby ? `<span class="mfold sb" title="${esc(r.standby)}">standby file</span>` : "");
  // v150v: ONE file of a plate held back while its other files stay printable (kit.json "mfhold": [{p, chip, text}]);
  // the download stays, because the project's other plates are still needed
  const mfHold = (r, p) => (r.mfhold || []).filter(h => h.p === p)[0];
  function mfLinks(r) {
    const M = D.mf || {};
    const xs = (r.mf || []).filter(x => M[x.p]);
    if (!xs.length) return "";
    return `<div class="mfrow">${xs.map(x => { const P = M[x.p], pl = P.project && x.plates.length ? ` · plate${x.plates.length > 1 ? "s" : ""} ${runs(x.plates)}` : "";
      if (withheld(r, x.p)) return `<span class="mfitem off" title="Pending redesign: not ready to print"><span class="mfdl dis">.3mf withheld<span>${esc(P.name)}${pl}</span></span><span class="mfold">${{ superseded: "superseded: do not print", hold: "on hold: not to print yet", withdrawn: "withdrawn: do not print" }[tierOf(r).t] || "pending redesign: not ready"}</span></span>`;
      const old = mfOld(P, x.plates), fh = mfHold(r, x.p);
      return `<span class="mfitem${old ? " old" : ""}${r.standby ? " sb" : ""}${fh ? " fh" : ""}"><a class="mfdl" href="${esc(P.src)}" download="${esc(P.name)}" title="Download the whole project">&darr; .3mf<span>${esc(P.name)}${pl} · ${nfmt(P.size)}</span></a>${P.project
        ? `<button type="button" class="mfpv" data-p="${esc(x.p)}" data-r="${esc(r.id)}" data-n="${x.plates[0] || 1}">Preview</button>` : ""}${old ? `<span class="mfold">${esc(old)}</span>` : ""}${sbChip(r)}${fh ? `<span class="mfold fh">${esc(fh.chip)}</span>` : ""}</span>`; }).join("")}</div>${r.standby ? `<div class="pset sb">${esc(r.standby)}</div>` : ""}${
      (r.mfhold || []).filter(h => xs.some(x => x.p === h.p) && !withheld(r, h.p)).map(h => `<div class="pset fh">${esc(h.text)}</div>`).join("")}`;
  }
  // v147t: PRINT NOW / DON'T PRINT YET / printed, across every module: a row waits when mf_notes.json's plan gives a reason,
  // when its file is being remade or missing, or when its tier is on hold, pending, provisional or superseded
  function waitWhy(r) {
    const P = D.plan || {}, t = (D.tiers || {})[r.id];
    if (printState(r) === "done") return "";
    if (P[r.id]) return P[r.id];
    if (t && ["hold", "pending", "provisional", "superseded", "withdrawn"].indexOf(t.t) >= 0) return t.note || TIERL[t.t];
    if (r.state === "missing") return "No file yet: it waits for the CAD.";
    if (r.state === "stale") return "The file is being remade: " + (String(r.why || "").replace(/^Remake the (file|label)[:.]?\s*/i, "").split(/(?<=\.)\s/)[0] || "see its card") ;
    return "";
  }
  function printPlan(rows) {
    const AREA = {}; ((D.prints || {}).areas || []).forEach(a => { AREA[a[0]] = a[1]; });
    const alt = rows.filter(r => /^fb-/.test(r.id)); rows = rows.filter(r => !/^(fb|fs)-/.test(r.id));   // v157fs: the full set from scratch is listed on the module page only
    const done = rows.filter(r => printState(r) === "done"), wait = rows.filter(r => printState(r) !== "done" && waitWhy(r));
    const now = rows.filter(r => printState(r) !== "done" && printState(r) !== "printing" && !waitWhy(r));
    const onp = rows.filter(r => printState(r) === "printing");     // v148b: on the printer (purchase/print_log.md)
    const item = (r, why) => `<li><a href="#/prints/${esc(r.id)}">${swatch(pcols(r))}<b>${esc(r.name)}</b></a> <span class="muted">${esc(AREA[r.area] || r.area)}${r.g != null ? " · " + r.g + " g" : ""}${r.qty > 1 ? " · × " + r.qty : ""}</span>${why ? `<div class="pwhy">${esc(why)}</div>` : ""}</li>`;
    return `<section class="pplan" aria-label="What to print">
      <div class="pp now"><h2>Print now <span>${now.length}</span></h2><p class="muted">Final, and not waiting on any decision.</p>${onp.length ? `<h3 class="ppon">On the printer <span>${onp.length}</span></h3><ul class="ppon">${onp.map(r => item(r, typeof r.printing === "string" ? "Printing since " + r.printing + "." : "Printing.")).join("")}</ul>` : ""}<ul>${now.map(r => item(r, "")).join("")}</ul></div>
      <div class="pp wait"><h2>Don't print yet <span>${wait.length}</span></h2><p class="muted">On hold, pending a redesign or a decision, provisional, or the file is being made.</p><ul>${wait.map(r => item(r, waitWhy(r))).join("")}</ul></div>
      ${alt.length ? `<details class="pp alt"><summary>Only if the pitch gauge binds <span>${alt.length}</span></summary><p class="muted">The same parts with bosses narrowed at the far fixings. Use them only if the pitch gauge strip does not drop into one row of the board.</p><ul>${alt.map(r => item(r, waitWhy(r))).join("")}</ul></details>` : ""}
      <details class="pp done"><summary>Printed <span>${done.length}</span></summary>${done.length ? `<ul>${done.map(r => item(r, "")).join("")}</ul>` : `<p class="muted">Nothing marked printed yet.</p>`}</details>
    </section>`;
  }
  // v146v: the drive's three groups (site_src/mf_notes.json tiers, split): final and printed, printed but may change,
  // pending redesign (not ready: its downloads are withheld, except files that hold its final or printed parts)
  const TIERL = { printing: "printing", final: "final, ready to print", printed: "printed", pending: "pending redesign", superseded: "superseded, do not print", provisional: "provisional", hold: "on hold", withdrawn: "withdrawn, do not print" };   // v147k: v146x
  const tierOf = r => (D.tiers || {})[r.id] || null;
  const tierB = t => `<span class="tier ${esc(t)}">${esc(TIERL[t] || t)}</span>`;
  const holdTag = r => { const t = tierOf(r); return t ? `<div class="phold">${tierB(t.t)} ${esc(t.note || "")}</div>` : ""; };
  const withheld = (r, name) => { const t = tierOf(r); return !!t && (t.t === "pending" || t.t === "superseded" || t.t === "hold" || t.t === "withdrawn") && (t.keep || []).indexOf(name) < 0; };
  function splitBox(area) {
    const X = (D.split || {})[area]; if (!X) return "";
    return `<div class="split"><p><b>${esc(X.date)}.</b> ${esc(X.note)}</p><div class="splitg">${X.groups.map(g => { const P = g.file ? (D.mf || {})[g.file] : null;
      return `<div class="sg ${esc(g.t)}"><div class="sgh">${tierB(g.t)}<b>${esc(g.label)}</b></div>${g.file ? `<code class="pfile">${esc(g.file)}</code>` : ""}<p>${esc(g.text)}</p>${P && ["pending", "superseded", "hold"].indexOf(g.t) < 0 ? `<a class="mfdl sm" href="${esc(P.src)}" download="${esc(P.name)}">&darr; .3mf · ${nfmt(P.size)}</a>` : ""}</div>`; }).join("")}</div></div>`;
  }
  // v146t: a project's superseded plates (site_src/mf_notes.json): the note, when the plates shown include one
  const mfOld = (P, plates) => (P.superseded && (plates || []).some(n => P.superseded.plates.indexOf(n) >= 0) ? P.superseded.note : "");
  let MF3 = null;                                        // three.js, OrbitControls and fflate once loaded
  const MFZIP = {};                                      // project name -> its bytes, and the model parts read so far
  async function mfLibs() {
    if (!MF3) {
      const [THREE, OC, FF] = await Promise.all([import("three"), import("three/addons/controls/OrbitControls.js"), import("three/addons/libs/fflate.module.js")]);
      MF3 = { THREE, OrbitControls: OC.OrbitControls, fflate: FF };
    }
    return MF3;
  }
  function mfMeshes(text, ids) {
    // the meshes of the given object ids in one model part: vertices and triangles by regex (the parts are machine-written)
    const out = {};
    ids.forEach(id => {
      const a = text.indexOf(`<object id="${id}"`); if (a < 0) return;
      const b = text.indexOf("</object>", a), seg = text.slice(a, b);
      const v = [], t = [];
      for (const m of seg.matchAll(/<vertex x="([^"]+)" y="([^"]+)" z="([^"]+)"/g)) v.push(+m[1], +m[2], +m[3]);
      for (const m of seg.matchAll(/<triangle v1="(\d+)" v2="(\d+)" v3="(\d+)"/g)) t.push(+m[1], +m[2], +m[3]);
      out[id] = { v: new Float32Array(v), t: new Uint32Array(t) };
    });
    return out;
  }
  async function openPreview(name, printId, plateN) {
    const P = (D.mf || {})[name]; if (!P) return;
    const r = printId ? ((D.prints || {}).prints || []).filter(x => x.id === printId)[0] : null;
    const ref = r ? (r.mf || []).filter(x => x.p === name)[0] : null;
    const hi = new Set(ref ? ref.hi : []), mine = new Set(ref ? ref.plates : []);
    const box = document.createElement("div");
    box.className = "mfmodal"; box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-label", "Preview of " + name);
    box.innerHTML = `<div class="mfbox"><div class="mfbar"><b>${esc(name)}</b><div class="mftabs" role="tablist">${P.plates.map(p =>
      `<button type="button" data-n="${p.n}" class="${mine.has(p.n) ? "mine" : ""}${mfOld(P, [p.n]) ? " old" : ""}" title="${esc(p.name + (mfOld(P, [p.n]) ? " · " + mfOld(P, [p.n]) : ""))}">${p.n}</button>`).join("")}</div>
      <a class="mfdl sm" href="${esc(P.src)}" download="${esc(P.name)}">&darr; .3mf · ${nfmt(P.size)}</a><button type="button" class="mfx" aria-label="Close">&times;</button></div>
      <div class="mfview"><div class="mfmsg">Loading the viewer…</div></div><div class="mfleg"></div></div>`;
    document.body.appendChild(box); document.body.classList.add("mfopen");
    const view = $(".mfview", box), leg = $(".mfleg", box), msg = $(".mfmsg", box);
    let alive = true, raf = 0, ren = null, ctl = null, scene = null, cam = null, ro = null, cur = 0;
    const close = () => { alive = false; cancelAnimationFrame(raf); if (ro) ro.disconnect();
      if (scene) scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
      if (ren) { ren.dispose(); ren.forceContextLoss && ren.forceContextLoss(); }
      document.removeEventListener("keydown", key); box.remove(); document.body.classList.remove("mfopen"); };
    const key = e => { if (e.key === "Escape") close();
      else if (e.key === "ArrowRight" || e.key === "ArrowLeft") { const i = P.plates.findIndex(p => p.n === cur), j = i + (e.key === "ArrowRight" ? 1 : -1); if (P.plates[j]) show(P.plates[j].n); } };
    document.addEventListener("keydown", key);
    $(".mfx", box).addEventListener("click", close);
    box.addEventListener("click", e => { if (e.target === box) close(); });
    $$(".mftabs button", box).forEach(b => b.addEventListener("click", () => show(+b.dataset.n)));
    let L;
    try {
      L = await mfLibs();
      if (!MFZIP[name]) { msg.textContent = `Loading ${name} (${nfmt(P.size)})…`; const res = await fetch(P.src); if (!res.ok) throw new Error("HTTP " + res.status); MFZIP[name] = { buf: new Uint8Array(await res.arrayBuffer()), parts: {} }; }
    } catch (e) { if (alive) msg.textContent = "The preview could not load: " + (e && e.message || e) + ". The download still works."; console.warn(e); return; }
    if (!alive) return;
    const { THREE, OrbitControls, fflate } = L, Z = MFZIP[name];
    ren = new THREE.WebGLRenderer({ antialias: true }); ren.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    view.innerHTML = ""; view.appendChild(ren.domElement);
    scene = new THREE.Scene(); scene.background = new THREE.Color(0xeef1f5);
    cam = new THREE.PerspectiveCamera(35, 1, 1, 5000); cam.up.set(0, 0, 1);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8f99, 1.6));
    const sun = new THREE.DirectionalLight(0xffffff, 1.4); sun.position.set(-200, -300, 500); scene.add(sun);
    const [BW, BH] = P.bed;
    const bed = new THREE.Mesh(new THREE.PlaneGeometry(BW, BH), new THREE.MeshStandardMaterial({ color: 0x9aa1ab, roughness: 1 }));
    bed.position.set(BW / 2, BH / 2, -0.3); scene.add(bed);
    const gl = [];                                                     // a 25 mm grid inside the bed
    for (let x = 25; x < BW; x += 25) gl.push(x, 0, -0.2, x, BH, -0.2);
    for (let y = 25; y < BH; y += 25) gl.push(0, y, -0.2, BW, y, -0.2);
    const gg = new THREE.BufferGeometry(); gg.setAttribute("position", new THREE.Float32BufferAttribute(gl, 3));
    scene.add(new THREE.LineSegments(gg, new THREE.LineBasicMaterial({ color: 0xb9bec6 })));
    const edge = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(BW, BH, 0.01)), new THREE.LineBasicMaterial({ color: 0x44546a }));
    edge.position.set(BW / 2, BH / 2, 0); scene.add(edge);
    ctl = new OrbitControls(cam, ren.domElement); ctl.target.set(BW / 2, BH / 2, 0); ctl.enableDamping = true;
    let moved = false; ctl.addEventListener("start", () => { moved = true; });
    const fit = () => {                                                // the whole bed in view, seen from the front and above
      const half = Math.tan(cam.fov * Math.PI / 360), d = 0.6 * Math.max(BH, BW / Math.max(0.3, cam.aspect)) / half;
      cam.position.set(BW / 2, BH / 2 - d * 0.6, d * 0.8); ctl.target.set(BW / 2, BH / 2, 0); ctl.update(); };
    const parts = new THREE.Group(); scene.add(parts);
    const size = () => { const w = view.clientWidth, h = view.clientHeight; if (!w || !h) return; ren.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); if (!moved) fit(); };
    ro = new ResizeObserver(size); ro.observe(view); size();
    const tick = () => { if (!alive) return; ctl.update(); ren.render(scene, cam); raf = requestAnimationFrame(tick); };
    tick();
    const colorOf = ext => { const c = P.fil[ext - 1]; return PCOL[c] || "#8b95a1"; };
    async function show(n) {
      if (!alive || !scene) return;
      const pl = P.plates.filter(p => p.n === n)[0] || P.plates[0]; cur = pl.n;
      $$(".mftabs button", box).forEach(b => b.classList.toggle("on", +b.dataset.n === cur));
      while (parts.children.length) { const o = parts.children.pop(); o.traverse(q => { if (q.geometry) q.geometry.dispose(); if (q.material) q.material.dispose(); }); }
      // the model parts this plate needs, unzipped once each
      const need = {};
      pl.obj.forEach(o => o[2].forEach(c => { (need[c[0]] = need[c[0]] || []).push(c[1]); }));
      const todo = Object.keys(need).filter(f => !Z.parts[f]);
      if (todo.length) {
        const files = fflate.unzipSync(Z.buf, { filter: f => todo.indexOf(f.name) >= 0 }), dec = new TextDecoder();
        todo.forEach(f => { Z.parts[f] = files[f] ? dec.decode(files[f]) : ""; });
      }
      const used = {}, M4 = new THREE.Matrix4();
      pl.obj.forEach(o => {
        const own = !hi.size || hi.has(o[0]);
        o[2].forEach(c => {
          const mesh = mfMeshes(Z.parts[c[0]], [c[1]])[c[1]]; if (!mesh || !mesh.t.length) return;
          const g = new THREE.BufferGeometry();
          g.setAttribute("position", new THREE.BufferAttribute(mesh.v, 3)); g.setIndex(new THREE.BufferAttribute(mesh.t, 1));
          const gn = g.toNonIndexed(); g.dispose(); gn.computeVertexNormals();
          const col = new THREE.Color(colorOf(c[3]));
          if (!own) col.lerp(new THREE.Color(0xc9ced6), 0.4);
          const m = new THREE.Mesh(gn, new THREE.MeshStandardMaterial({ color: col, roughness: 0.75, metalness: 0, transparent: !own, opacity: own ? 1 : 0.55, flatShading: true }));
          const t = (c[2] || "").trim().split(/\s+/).map(Number);
          if (t.length === 12) { M4.set(t[0], t[3], t[6], t[9], t[1], t[4], t[7], t[10], t[2], t[5], t[8], t[11], 0, 0, 0, 1); m.applyMatrix4(M4); }
          parts.add(m);
          const k = P.fil[c[3] - 1] || "any"; used[k] = (used[k] || 0) + 1;
        });
      });
      const nHi = pl.obj.filter(o => hi.has(o[0])).length;
      leg.innerHTML = `${mfOld(P, [pl.n]) ? `<span class="mfold">${esc(mfOld(P, [pl.n]))}</span>` : ""}<b>Plate ${pl.n}</b> <span class="muted">${esc(pl.name)}</span> · ${pl.obj.length} objects · ${Object.keys(used).map(k => `${swatch([k])}${esc(k)}`).join(" ")}
        ${r ? ` · <span class="mfhi">${ref && ref.nohi ? `${esc(r.name)}: its files could not be matched to this project's objects with confidence, so the whole plate is shown without a highlight`
          : nHi ? `${nHi} highlighted: ${esc(r.name)}` : `none of ${esc(r.name)} on this plate`}</span>` : ""}
        <span class="muted mfhint">drag to turn · scroll or pinch to zoom${P.plates.length > 1 ? " · ← → plates" : ""}</span>`;
    }
    try { await show(plateN || (ref && ref.plates[0]) || P.plates[0].n); }
    catch (e) { leg.textContent = "This plate could not be read: " + (e && e.message || e); console.warn(e); }
  }
  on(document, "click", e => { const b = e.target.closest && e.target.closest(".mfpv"); if (b) { e.preventDefault(); openPreview(b.dataset.p, b.dataset.r, +b.dataset.n); } });

  // ---------- the Prints page's Build order tab: prints, fit checks and assembly in one sequence (site_src/build_order.json)
  // v146q. The assembly and check text is the Build page's (designs.json steps and checks), shown as it stands there.
  const SUPN = { need: "need", check: "check", ordered: "ordered", have: "have" };
  const ptabs = cur => `<div class="ptabs" role="tablist"><a href="#/prints" class="${cur === "list" ? "on" : ""}">All prints</a>${D.order ? `<a href="#/prints/order" class="${cur === "order" ? "on" : ""}">Build order</a>` : ""}${D.instr && Object.keys(D.instr).length ? `<a href="#/prints/instructions" class="${cur === "instr" ? "on" : ""}">Instructions</a>` : ""}${D.asm && Object.keys(D.asm).length ? `<a href="#/prints/assembly" class="${cur === "asm" ? "on" : ""}">Assembly</a>` : ""}</div>`;
  // v146u: the instruction steps that belong to a build order step (instructions_<area>.json by_build_order)
  const instrFor = (area, id) => (((D.instr || {})[area] || {}).by_build_order || {})[id] || [];
  const instrLink = (area, ns) => (ns.length ? `<a class="oinstr" href="#/prints/instructions/${esc(area)}/${ns[0]}">Instructions: step${ns.length > 1 ? "s" : ""} ${runs(ns.slice().sort((a, b) => a - b))} &rarr;</a>` : "");
  function renderOrder(areaKey) {
    const O = D.order;
    if (!O) { main.innerHTML = `<div class="wrap"><p class="muted">This build has no build order.</p></div>`; return; }
    const keys = Object.keys(O.areas), area = keys.indexOf(areaKey) >= 0 ? areaKey : keys[0], A = O.areas[area];
    const PR = {}, SU = {}, DS = {}, ST = {};
    ((D.prints || {}).prints || []).forEach(r => { PR[r.id] = r; });
    ((D.prints || {}).supplies || []).forEach(s => { if (s.id) SU[s.id] = s; });
    ((D.build || {}).designs || []).forEach(d => { DS[d.id] = d; });
    A.steps.forEach((s, i) => { ST[s.id] = Object.assign({ n: i + 1 }, s); });
    const left = r => Math.max(0, r.qty - r.done);
    const printed = ids => (ids || []).every(id => PR[id] && left(PR[id]) === 0);
    // v146t: an optional fit test (build_order.json 'optional') never holds a step back; it is listed instead
    const waitOn = s => (s.after || []).filter(c => ST[c] && !ST[c].passed && !ST[c].optional);
    const optOn = s => (s.after || []).filter(c => ST[c] && !ST[c].passed && ST[c].optional);
    const status = s => {
      if (s.optional && !(s.kind === "print" ? printed(s.prints) : s.passed)) return "optional";
      if (s.kind === "print") return printed(s.prints) ? "done" : waitOn(s).length ? "waiting" : "ready";
      if (s.kind === "check") return s.passed ? "done" : !printed([s.print].filter(Boolean).concat(s.uses || [])) ? "needprint" : waitOn(s).length ? "waiting" : "ready";
      return s.done ? "done" : waitOn(s).length ? "waiting" : !printed(s.uses) ? "needprint" : "ready";
    };
    const SL = { done: "Done", ready: "Can start", waiting: "Waiting", needprint: "Prints first", optional: "Optional fit test" };
    const ref = s => `<a class="oref" href="#/prints/order/${esc(area)}" data-to="o-${esc(s.id)}">${s.n}. ${esc(s.name)}</a>`;
    const unlocks = id => A.steps.filter(x => (x.after || []).indexOf(id) >= 0).map(x => ST[x.id]);
    const fromText = f => {
      const d = DS[f.design]; if (!d) return "";
      const k = f.step ? "step" : "check", t = (k === "step" ? d.steps : d.checks)[(f[k] || 0) - 1];
      return t ? `<li>${esc(t)} <a class="osrc" href="#/build/${esc(d.id)}">${esc(d.name)}, ${k} ${f[k]}</a></li>` : "";
    };
    const need = n => {
      if (typeof n !== "string") return `<li><span class="psup kit">kit</span>${esc(n.name)}${n.note ? ` <span class="muted">(${esc(n.note)})</span>` : ""}</li>`;
      const s = SU[n]; if (!s) return "";
      return `<li><span class="psup ${esc(s.state)}">${esc(SUPN[s.state] || s.state)}</span>${esc(s.name)}${s.qty ? ` <span class="muted">· ${esc(s.qty)}</span>` : ""}</li>`;
    };
    const prow = id => { const r = PR[id]; if (!r) return "";
      return `<li><a href="#/prints/${esc(id)}" class="oprint">${swatch(pcols(r))}${esc(r.name)}</a>
        <span class="muted">${esc([`× ${r.qty}`, r.g != null ? `${r.g} g` : "", r.min != null ? hm(r.min) : ""].filter(Boolean).join(" · "))} each</span>
        <span class="pst ${printState(r)}">${PST[printState(r)]}</span><span class="pcount">${r.done} / ${r.qty}</span>${mfLinks(r)}</li>`; };
    const pics = s => (s.pics || []).map(p => { const d = DS[p.design], q = d && d.pics[p.pic]; return q ? `<a class="opic" href="${q.src}" target="_blank" rel="noopener" title="${esc(q.cap)}"><img src="${q.src}" alt="${esc(q.cap)}" loading="lazy"></a>` : ""; }).join("");
    const stepTier = s => { const ts = [s.print].concat(s.prints || [], s.uses || []).filter(id => id && PR[id] && tierOf(PR[id])).map(id => tierOf(PR[id]).t).filter(t => t !== "superseded");   // v151c: a step whose plates are all superseded gets no badge
      return ts.length ? tierB(ts.indexOf("withdrawn") >= 0 ? "withdrawn" : ts.indexOf("pending") >= 0 ? "pending" : ts.indexOf("hold") >= 0 ? "hold" : ts.indexOf("printed") >= 0 ? "printed" : "final") : ""; };
    const step = s0 => {
      const s = ST[s0.id], st = status(s), w = waitOn(s), un = s.kind === "check" ? unlocks(s.id) : [];
      const from = (s.from || []).map(fromText).join("");
      const kindL = (s.optional ? "Optional " : "") + { print: "print", check: "check", assemble: "assemble" }[s.kind];
      return `<li class="ostep ${s.kind} ${st}" id="o-${esc(s.id)}"><span class="onum">${s.n}</span><div class="ob">
        <div class="ohead"><span class="okind ${s.kind}">${kindL}</span><b>${esc(s.name)}</b>${stepTier(s)}<span class="ost ${st}">${SL[st]}</span></div>
        ${s.old ? `<div class="oold"><span class="imay">${esc(s.old.tag)}</span> ${esc(s.old.text)} ${(s.old.links || []).map(l => `<a href="${esc(l[0])}">${esc(l[1])} &rarr;</a>`).join(" ")}</div>` : ""}
        ${w.length && st !== "done" ? `<div class="owait">Waiting on ${w.map(c => ref(ST[c])).join(", ")}</div>` : ""}
        ${optOn(s).length && st !== "done" ? `<div class="oopt">Optional fit test before it: ${optOn(s).map(c => ref(ST[c])).join(", ")}</div>` : ""}
        ${s.optional ? `<div class="oopt">Optional fit test: skip it if you like; nothing waits for it.</div>` : ""}
        ${s.kind === "print" ? `<ul class="oprints">${s.prints.map(prow).join("")}</ul>${s.plate ? `<div class="oplate"><code class="pfile">${esc(s.plate)}</code></div>` : ""}${s.note ? `<div class="pnote">${esc(s.note)}</div>` : ""}` : ""}
        ${s.kind !== "print" && (s.uses || s.print) ? `<div class="ouses">Uses ${[s.print].filter(Boolean).concat(s.uses || []).filter((x, i, a) => a.indexOf(x) === i).map(id => PR[id] ? `<a href="#/prints/${esc(id)}" class="${left(PR[id]) ? "" : "ok"}">${swatch(pcols(PR[id]))}${esc(id)}</a>` : "").join(" ")}</div>` : ""}
        ${s.doc ? `<div class="odoc">${s.kind === "check" ? "<b>Pass:</b> " : ""}${esc(s.doc.text)} <span class="osrc">${esc(s.doc.src)}</span></div>` : ""}
        ${from ? `<${s.kind === "check" ? "ul" : "ol"} class="ofrom">${from}</${s.kind === "check" ? "ul" : "ol"}>` : ""}
        ${instrLink(area, instrFor(area, s.id)) || ((D.instr || {})[area] && !D.instr[area].withdrawn && s.kind !== "print" && !s.optional
          ? `<span class="oinstr pend">Instructions: pending (its parts wait on a redesign or are unchanged; not written yet)</span>` : "")}
        ${s.gap ? `<div class="ogap">${esc(s.gap)}</div>` : ""}
        ${(s.needs || []).length ? `<div class="oneeds"><span>Needs</span><ul>${s.needs.map(need).join("")}</ul></div>` : ""}
        ${un.length ? `<div class="ounl">Unlocks ${un.map(ref).join(", ")}</div>` : ""}
        ${pics(s) ? `<div class="opics">${pics(s)}</div>` : ""}</div></li>`;
    };
    // what is left to print in this area: grams and hours by colour (a print of several colours counts as mixed)
    const ids = [];
    A.steps.forEach(s => (s.optional ? [] : s.prints || []).forEach(id => { if (ids.indexOf(id) < 0 && PR[id]) ids.push(id); }));
    const bucket = {};
    ids.forEach(id => { const r = PR[id], k = pkind(r) === "multi" ? "mixed" : pkind(r), b = bucket[k] || (bucket[k] = { g: 0, min: 0, n: 0, cols: [] });
      b.g += (r.g || 0) * left(r); b.min += (r.min || 0) * left(r); if (left(r)) b.n++; pcols(r).forEach(c => { if (b.cols.indexOf(c) < 0) b.cols.push(c); }); });
    const kg = g => (g >= 1000 ? (g / 1000).toFixed(2) + " kg" : Math.round(g) + " g");
    const tg = Object.values(bucket).reduce((s, b) => s + b.g, 0), tm = Object.values(bucket).reduce((s, b) => s + b.min, 0);
    const order = ["black", "white", "red", "green", "blue", "mixed", "any"];
    const split = order.filter(k => bucket[k] && bucket[k].g > 0).map(k => `<span>${swatch(k === "mixed" ? bucket[k].cols : [k])}${k === "mixed" ? "mixed" : PCOLN[k].toLowerCase()} <b>${kg(bucket[k].g)}</b> · ${hm(bucket[k].min)}</span>`).join("");
    const nChk = A.steps.filter(s => s.kind === "check" && !s.optional), nPass = nChk.filter(s => s.passed).length, nOpt = A.steps.filter(s => s.optional).length;
    const tabs = keys.length > 1 ? `<div class="pfilters">${keys.map(k => `<a class="pf${k === area ? " on" : ""}" href="#/assembly/${esc(k)}">${esc(O.areas[k].title)}</a>`).join("")}</div>` : "";
    main.innerHTML = `<div class="wrap prints order">
      <div class="pagehead"><h1>Prints</h1><span class="count">Build order · ${esc(A.title)} · list of ${esc(O.updated)}</span></div>
      ${ptabs("order")}${tabs}
      <p class="ointro">${esc(A.intro || "")}</p>${splitBox(area)}
      <div class="osum"><div><b>${kg(tg)}</b> · <b>${hm(tm)}</b> left to print in ${ids.filter(id => left(PR[id])).length} lines</div><div class="osplit">${split}</div>
        <div class="muted">${A.steps.length} steps · ${nPass} / ${nChk.length} checks passed${nOpt ? ` · ${nOpt} optional fit-test steps, not counted` : ""} · times and grams per the Prints page (sculta-print or slicer)</div></div>
      <ol class="osteps">${A.steps.map(step).join("")}</ol>
      <p class="muted pfoot">Sources: ${(A.sources || []).map(esc).join(" · ")}. The steps marked "to be written" are where the sources say nothing yet. Progress comes from viewer/site_src/prints.json (done) and build_order.json (passed, done) at the next site build.</p>
    </div>`;
    $$(".oref", main).forEach(a => a.addEventListener("click", e => { const t = document.getElementById(a.dataset.to); if (t) { e.preventDefault(); t.scrollIntoView({ behavior: "smooth", block: "start" }); } }));
  }

  // ---------- v146u: the Prints page's Instructions tab: step by step, large pictures (site_src/instructions_<area>.json)
  // v147n: the top bar's Instructions page: every module with instructions, and the 3D Assembly views, one click away
  function renderInstrList() {
    const I = D.instr || {}, A = D.asm || {};
    const card = (href, title, sub, pic) => `<a class="icard" href="${href}">${pic ? `<img src="${pic}" alt="" loading="lazy">` : ""}<span><b>${esc(title)}</b><span class="muted">${esc(sub)}</span></span></a>`;
    const firstPic = x => { const st = (x.steps || [])[0] || {}; const q = (st.pics || [])[0] || st.pic || null; return q && (q.src || q) || (x.hardware && x.hardware.src) || ""; };
    main.innerHTML = `<div class="wrap prints">
      <div class="pagehead"><h1>Instructions</h1><span class="count">Step-by-step build instructions and the 3D assemblies, by module</span></div>
      <section class="sec"><h2>Build instructions</h2><div class="icards">${Object.keys(I).map(k => card(`#/instructions/${esc(k)}`, I[k].title || k,
        I[k].withdrawn ? "being redone" : `${(I[k].steps || []).length} steps${I[k].updated ? " · " + I[k].updated : ""}`, I[k].withdrawn ? "" : firstPic(I[k]))).join("") || `<p class="muted">No module has instructions yet.</p>`}</div></section>
      ${(D.guides || []).length ? `<section class="sec"><h2>Guides</h2><div class="icards">${D.guides.map(g => card(`#/instructions/guide/${esc(g.id)}`, g.title, g.section, "")).join("")}</div></section>` : ""}
      <section class="sec"><h2>3D Assembly</h2><div class="icards">${Object.keys(A).map(k => card(`#/assembly/${esc(k)}`, A[k].title || k,
        `${A[k].parts.filter(x => x.kind !== "board").length} parts in place · tick what you have printed`, "")).join("") || `<p class="muted">No module has a 3D assembly yet.</p>`}</div></section>
    </div>`;
  }
  // v147zk: a guide (site_src/guides.json): one section of a source document as paragraphs, tables and numbered steps
  function renderGuide(id) {
    const G = (D.guides || []).filter(g => g.id === id)[0] || (D.guides || [])[0];
    if (!G) { main.innerHTML = `<div class="wrap"><p class="muted">No guide here.</p></div>`; return; }
    // v149a: the source's **bold** and `code` (escaped first)
    const inl = x => esc(x).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/`([^`]+)`/g, "<code>$1</code>");
    const blk = b => b.h ? `<h2 class="gh">${inl(b.h)}</h2>` : b.p ? `<p>${inl(b.p)}</p>`
      : b.table ? `<div class="mxwrap"><table class="deck bt gtab"><thead><tr>${b.table.head.map(h => `<th>${inl(h)}</th>`).join("")}</tr></thead><tbody>${b.table.rows.map(r => `<tr>${r.map(c => `<td>${inl(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`
      : b.ol ? `<ol class="gsteps">${b.ol.map(x => `<li>${inl(x)}</li>`).join("")}</ol>`
      : b.ul ? `<ul class="gbul">${b.ul.map(x => `<li>${inl(x)}</li>`).join("")}</ul>` : "";
    // v147zl: the drawings (SVG, PNG fallback) next to the block they illustrate; a tap opens one full size
    const F = G.figures || [];
    const fig = f => `<figure class="gfig">${f.files.map(x => `<button type="button" class="gzoomb" data-src="${esc(x.svg || x.png || x.gif)}" aria-label="Open the drawing full size"><img src="${esc(x.svg || x.png || x.gif)}"${x.svg && x.png ? ` onerror="this.onerror=null;this.src='${esc(x.png)}'"` : ""} alt="${esc(f.cap)}" loading="lazy"></button>`).join("")}
      <figcaption>${esc(f.cap)}${f.note ? `<span class="gnote">${esc(f.note)}</span>` : ""}</figcaption></figure>`;
    const at = (k, i) => F.filter(f => f.at && f.at[k] === i).map(fig).join("");
    const nts = b => (b.h ? (G.notes || []).filter(n => n.under && b.h.indexOf(n.under) === 0).map(n => `<div class="hubban" role="note">${esc(n.text)}</div>`).join("") : "");   // v150r
    const blk2 = (b, i) => at("before", i) + (b.ol ? `<ol class="gsteps">${b.ol.map((x, k) => `<li>${inl(x)}${at("step", k + 1)}</li>`).join("")}</ol>` : blk(b)) + nts(b) + at("after", i);
    main.innerHTML = `<div class="wrap prints instr guide" id="g-${esc(G.id)}">
      <div class="pagehead"><h1>${esc(G.title)}</h1><span class="count">Guide · from ${esc(G.src)}, “${esc(G.section)}”</span></div>
      ${ptabs("instr")}
      <p><a href="#/instructions">&larr; All instructions and guides</a></p>
      <div class="gbody">${G.blocks.map(blk2).join("")}</div>
    </div>`;
    bindZoom(main);
  }
  // v149e: drawings that open full size on a tap (guides and the Assembly modules)
  const zfig = (srcs, cap, note) => `<figure class="gfig">${srcs.map(x => `<button type="button" class="gzoomb" data-src="${esc(x.svg || x.png || x.gif)}" aria-label="Open the drawing full size"><img src="${esc(x.svg || x.png || x.gif)}"${x.svg && x.png ? ` onerror="this.onerror=null;this.src='${esc(x.png)}'"` : ""} alt="${esc(cap)}" loading="lazy"></button>`).join("")}
      <figcaption>${esc(cap)}${note ? `<span class="gnote">${esc(note)}</span>` : ""}</figcaption></figure>`;
  function bindZoom(root) {
    $$(".gzoomb", root).forEach(bt => bt.addEventListener("click", () => {
      const box = document.createElement("div");
      box.className = "gzoom"; box.setAttribute("role", "dialog"); box.setAttribute("aria-label", "Drawing, full size");
      box.innerHTML = `<button type="button" class="gzx" aria-label="Close">&times;</button><div class="gzin"><img src="${esc(bt.dataset.src)}" alt=""></div>`;
      const close = () => { box.remove(); document.removeEventListener("keydown", key); };
      const key = e => { if (e.key === "Escape") close(); };
      box.addEventListener("click", e => { if (e.target === box || e.target.classList.contains("gzx")) close(); });
      document.addEventListener("keydown", key); document.body.appendChild(box);
    }));
  }
  function renderInstr(areaKey) {
    const I = D.instr || {}, keys = Object.keys(I);
    if (!keys.length) { main.innerHTML = `<div class="wrap"><p class="muted">This build has no instructions.</p></div>`; return; }
    const area = keys.indexOf(areaKey) >= 0 ? areaKey : keys[0], A = I[area];
    if (A.withdrawn) {                  // v147k: withdrawn site-side (instr_notes.json): the note and the way to the 3D view
      main.innerHTML = `<div class="wrap prints instr"><div class="pagehead"><h1>Prints</h1><span class="count">Instructions · ${esc(A.title)}</span></div>
        ${ptabs("instr")}<p class="imaynote"><span class="imay">being redone</span> ${esc(A.withdrawn)}</p>
        <p><a class="btn" href="#/prints/assembly">Open the 3D Assembly &rarr;</a> <a class="btn" href="#/prints/order">Build order &rarr;</a></p></div>`;
      return;
    }
    const PR = {}, SU = {}, BO = {};
    ((D.prints || {}).prints || []).forEach(r => { PR[r.id] = r; });
    ((D.prints || {}).supplies || []).forEach(x => { if (x.id) SU[x.id] = x; });
    (((D.order || {}).areas || {})[area] || { steps: [] }).steps.forEach((x, i) => { BO[x.id] = Object.assign({ n: i + 1 }, x); });
    const mc = A.may_change || {}, mcs = new Set(mc.steps || []);
    const add = {};                                                    // the instruction agent's own additions, by step
    (A.additions || []).forEach(t => { const m = t.match(/^steps? ([\d ,and]+):\s*(.*)$/); if (m) (m[1].match(/\d+/g) || []).forEach(n => { (add[n] = add[n] || []).push(m[2]); }); });
    const gaps = {}; (A.gaps || []).forEach(g => { (gaps[g.step] = gaps[g.step] || []).push(g.text); });
    const part = x => {
      if (x.print) { const r = PR[x.print]; return `<li>${r ? swatch(pcols(r)) : ""}<a href="#/prints/${esc(x.print)}">${esc(x.name)}</a>${x.qty ? ` <b class="iq">× ${esc(x.qty)}</b>` : ""}</li>`; }
      if (x.supply) { const u = SU[x.supply]; return `<li>${u ? `<span class="psup ${esc(u.state)}">${esc(SUPN[u.state] || u.state)}</span>` : ""}${esc(x.name)}${x.qty ? ` <b class="iq">× ${esc(x.qty)}</b>` : ""}${x.note ? ` <span class="muted">(${esc(x.note)})</span>` : ""}</li>`; }
      return `<li><span class="psup kit">kit</span>${esc(x.item || x.name || "")}${x.qty ? ` <b class="iq">× ${esc(x.qty)}</b>` : ""}${x.note ? ` <span class="muted">(${esc(x.note)})</span>` : ""}</li>`;
    };
    const lst = (t, xs, cls) => (xs && xs.length ? `<div class="iblk ${cls}"><h4>${t}</h4><ul>${xs.map(x => `<li>${esc(x)}</li>`).join("")}</ul></div>` : "");
    const srcs = st => (st.sources || []).map(q => q.design ? `<a href="#/build/${esc(q.design)}">Build page: ${esc(q.design)}${q.step ? ", step " + q.step : q.check ? ", check " + q.check : ""}</a>` : `<span>${esc(q.doc || "")}${q.section ? ", " + esc(q.section) : ""}</span>`).join(" · ");
    let sec = "";
    const body = A.steps.map(st => {
      const head = st.section !== sec ? `</div><h2 class="isec">${esc(st.section)}</h2><div class="igrid">` : ""; sec = st.section;   // grid1: each section is its own card grid
      const bo = (st.build_order || []).filter(b => BO[b]).map(b => `<a href="#/prints/order/${esc(area)}/${esc(b)}">${BO[b].n}. ${esc(BO[b].name)}</a>`).join(", ");
      if (st.line !== undefined) {                                     // ikea1: picture-first step (one line of words, the figure carries the rest)
        return `${head}<article class="istep ikea" id="i-${st.n}"><div class="ihead"><span class="inum">${st.n}</span><h3>${esc(st.title)}</h3></div>
          ${st.pic ? `<a class="ipic" href="${st.pic.src}" target="_blank" rel="noopener"><img src="${st.pic.src}" width="${st.pic.w}" height="${st.pic.h}" alt="${esc(st.pic.cap)}" loading="lazy"></a>` : ""}
          ${st.line ? `<p class="iline">${esc(st.line)}</p>` : ""}${st.warn ? `<p class="iwarn">${esc(st.warn)}</p>` : ""}</article>`;
      }
      return `${head}<article class="istep" id="i-${st.n}"><div class="ihead"><span class="inum">${st.n}</span><h3>${esc(st.title)}</h3>
          ${mcs.has(st.n) ? `<span class="imay" title="${esc(mc.note || "")}">may change</span>` : ""}</div>
        ${st.pic ? `<a class="ipic" href="${st.pic.src}" target="_blank" rel="noopener"><img src="${st.pic.src}" width="${st.pic.w}" height="${st.pic.h}" alt="${esc(st.pic.cap)}" loading="lazy"></a>` : ""}
        <div class="icols"><div>
          ${(st.actions || []).length ? `<ol class="iact">${st.actions.map(a => `<li>${esc(a)}</li>`).join("")}</ol>` : ""}
          ${lst("Check before going on", st.checks, "chk")}${lst("Careful", st.warnings, "warn")}
          ${(gaps[st.n] || []).map(g => `<div class="ogap">${esc(g)}</div>`).join("")}
          ${st.gap ? `<div class="ogap">${esc(st.gap)}</div>` : ""}
        </div><div>
          ${(st.parts || []).length ? `<div class="iblk"><h4>Parts</h4><ul class="iparts">${st.parts.map(part).join("")}</ul></div>` : ""}
          ${lst("Tools", st.tools, "tools")}
          ${(add[st.n] || []).length ? `<div class="iblk ours"><h4>Our additions (not in the sources)</h4><ul>${add[st.n].map(x => `<li>${esc(x)}</li>`).join("")}</ul></div>` : ""}
          ${bo ? `<div class="ibo">Build order: ${bo}</div>` : ""}
          ${srcs(st) ? `<div class="isrc">Sources: ${srcs(st)}</div>` : ""}
        </div></div></article>`;
    }).join("");
    const toc = A.steps.map(st => `<a href="#/prints/instructions/${esc(area)}/${st.n}" title="${esc(st.title)}">${st.n}</a>`).join("");
    main.innerHTML = `<div class="wrap prints instr">
      <div class="pagehead"><h1>Prints</h1><span class="count">Instructions · ${esc(A.title)} · ${A.steps.length} steps · ${esc(A.updated || "")}</span></div>
      ${ptabs("instr")}
      <p class="ointro">${esc(A.intro || "")}</p>
      ${mc.steps && mc.steps.length ? `<p class="imaynote"><span class="imay">may change</span> steps ${runs(mc.steps)}: ${esc(mc.note || "")}</p>` : ""}
      <nav class="itoc" aria-label="Steps">${toc}</nav>
      ${A.hardware ? `<details class="ihw"><summary>The bought parts, as the pictures draw them</summary><a href="${A.hardware.src}" target="_blank" rel="noopener"><img src="${A.hardware.src}" alt="${esc(A.hardware.cap)}" loading="lazy"></a></details>` : ""}
      <div class="igrid">${body}</div>
      ${(A.additions || []).length ? `<section class="sec iblk ours"><h4>Our additions, in full (the instruction pictures' own choices, not from the sources)</h4><ul>${A.additions.map(x => `<li>${esc(x)}</li>`).join("")}</ul></section>` : ""}
    </div>`;
  }

  // ---------- build page: how each part that had no print file is made (site_src/designs.json) ----------
  function renderBuild() {
    const B0 = D.build;
    const AREA = {}; ((D.prints || {}).prints || []).forEach(r => { AREA[r.id] = r.area; });
    const B = B0 && HUB.area ? Object.assign({}, B0, { designs: B0.designs.filter(d => (d.rows || []).some(id => AREA[id] === HUB.area)) }) : B0;
    if (!B) { main.innerHTML = `<div class="wrap"><p class="muted">This build has no design notes.</p></div>`; return; }
    const PR = {};
    ((D.prints || {}).prints || []).forEach(r => { PR[r.id] = r; });
    const tbl = (head, rows) => (rows.length ? `<div class="mxwrap"><table class="deck bt"><thead><tr>${head.map(h => `<th>${h}</th>`).join("")}</tr></thead>
      <tbody>${rows.join("")}</tbody></table></div>` : "");
    const each = x => [x.g != null ? `${x.g} g` : "", x.min != null ? hm(x.min) : ""].filter(Boolean).join(" · ");
    const one = d => {
      const reads = tbl(["Reading", "How it shows", "Home"], (d.reads || []).map(x =>
        `<tr><td class="bw">${esc(x.what)}</td><td>${esc(x.shows)}</td><td class="no">${esc(x.home || "")}</td></tr>`));
      const printed = tbl(["Printed part", "Material", "Qty", "Each", "File"], (d.printed || []).map(x =>
        `<tr><td>${esc(x.name)}${x.note ? `<div class="muted">${esc(x.note)}</div>` : ""}</td><td>${esc([x.mat, x.colour].filter(Boolean).join(", "))}</td>
        <td class="no">${esc(x.qty != null ? x.qty : "")}</td><td class="no">${esc(each(x))}</td><td>${x.file ? `<code class="pfile">${esc(x.file)}</code>` : ""}</td></tr>`));
      const verify = tbl(["Checked", "Result", ""], (d.verify || []).map(x =>
        `<tr><td class="bw">${esc(x.what)}</td><td>${esc(x.result)}</td><td><span class="vst ${x.ok ? "ok" : "bad"}">${x.ok ? "Pass" : "Fail"}</span></td></tr>`));
      const bought = tbl(["Bought part", "Maker and part no", "Qty", "Note"], (d.bought || []).map(x =>
        `<tr><td>${esc(x.name)}</td><td>${esc([x.maker, x.part].filter(Boolean).join(" "))}</td><td class="no">${esc(x.qty != null ? x.qty : "")}</td>
        <td class="muted">${esc(x.note || "")}</td></tr>`));
      const pics = (d.pics || []).map(p => `<figure><a href="${p.src}" target="_blank" rel="noopener"><img src="${p.src}" width="${p.w}" height="${p.h}"
        alt="${esc(d.name + ": " + p.cap)}" loading="lazy"></a><figcaption>${esc(p.cap)}</figcaption></figure>`).join("");
      // v151b: a replaced design (design_notes old_prints) lists only its own old plates, marked as such, never the current ones
      const dn = (D.design_notes || {})[d.id], brow = r => `<a class="brow" href="#/prints/${esc(r)}" title="${esc(PR[r].name)}">${esc(r)}</a>`;
      const rows = dn && dn.old_prints ? "" : (d.rows || []).filter(r => PR[r]).map(brow).join("");
      const oldRows = dn && dn.old_prints ? dn.old_prints.filter(r => PR[r]).map(brow).join("") : "";
      const ord = Object.keys((D.order || {}).areas || {}).filter(k => D.order.areas[k].steps.some(x => (x.from || []).concat(x.pics || []).some(f => f.design === d.id)));
      const srcs = (d.sources || []).map(s => `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.what)}</a>`).join(" · ");
      // v152f: a step's own figures (d.step_pics: step number -> file stems of d.pics) and one note under the steps (d.steps_note)
      const spic = n => ((d.step_pics || {})[n] || []).map(st => (d.pics || []).find(p => p.src.indexOf("/" + st + ".") >= 0)).filter(Boolean);
      const steps = (d.steps || []).map((s, i) => { const ps = spic(i + 1); return `<li>${esc(s)}${ps.length ? `<span class="bsfigs">${ps.map(p =>
        `<a href="${p.src}" target="_blank" rel="noopener" title="${esc(p.cap)}"><img src="${p.src}" width="${p.w}" height="${p.h}" alt="${esc(d.name + ", step " + (i + 1) + ": " + p.cap)}" loading="lazy"></a>`).join("")}</span>` : ""}</li>`; }).join("");
      return `<section class="sec bd" id="b-${esc(d.id)}">
        <div class="bhead"><h2>${esc(d.name)}</h2><span class="bmeta">${d.where ? esc(d.where) : ""}
          ${(d.jobs || []).length ? `<span class="pjobs">${d.jobs.map(id => pill(id)).join("")}</span>` : ""}${rows ? `<span class="brows">Prints: ${rows}</span>` : ""}${oldRows ? `<span class="brows">Old version's prints (replaced, do not print): ${oldRows}</span>` : ""}</span></div>
        ${dn ? `<p class="imaynote"><span class="imay">${esc(dn.badge || "note")}</span> ${esc(dn.note)} ${(dn.links || []).map(l => `<a href="${esc(l[0])}">${esc(l[1])} &rarr;</a>`).join(" ")} ${dn.asm !== false && D.asm && D.asm.drive ? `<a href="#/prints/assembly">3D Assembly (v146x) &rarr;</a>` : ""}</p>` : ""}
        ${(D.guides || []).filter(g => (g.designs || []).indexOf(d.id) >= 0).map(g => `<p class="bord"><a href="#/instructions/guide/${esc(g.id)}">Mounting the boards: ${esc(g.title)} &rarr;</a></p>`).join("")}
        <p class="bsum">${esc(d.summary)}</p>
        ${ord.length ? `<p class="bord">${ord.map(k => `<a href="#/assembly/${esc(k)}">Build order: ${esc(D.order.areas[k].title)}, with its prints and fit checks &rarr;</a>`).join(" ")}</p>` : ""}
        ${pics ? `<div class="bpics">${pics}</div>` : ""}
        ${reads ? `<h3>How it reads</h3>${reads}` : ""}
        ${verify ? `<h3>Checked in Sculta</h3>${verify}` : ""}
        ${printed ? `<h3>Printed</h3>${printed}` : ""}
        ${bought ? `<h3>Bought</h3>${bought}` : ""}
        <div class="bcols"><div><h3>Build it</h3><ol class="bsteps">${steps}</ol>${d.steps_note ? `<p class="bsnote">${esc(d.steps_note)}</p>` : ""}</div>
          ${(d.checks || []).length ? `<div><h3>Check</h3><ul class="bchecks">${d.checks.map(s => `<li>${esc(s)}</li>`).join("")}</ul></div>` : ""}</div>
        ${srcs ? `<p class="bsrc">Sources: ${srcs}</p>` : ""}
      </section>`;
    };
    const toc = B.groups.map(g => {
      const ds = B.designs.filter(d => d.group === g[0]);
      return ds.length ? `<div><b>${esc(g[1])}</b>${ds.map(d => `<a href="#/build/${esc(d.id)}">${esc(d.name)}</a>`).join("")}</div>` : "";
    }).join("");
    const body = B.groups.map(g => {
      const ds = B.designs.filter(d => d.group === g[0]);
      return ds.length ? `<h2 class="bgrp">${esc(g[1])}</h2>${ds.map(one).join("")}` : "";
    }).join("");
    main.innerHTML = `<div class="wrap build">
      <div class="pagehead"><h1>Build</h1><span class="count">${B.designs.length} designs · ${esc(B.updated)}</span></div>
      <p class="bintro">How each part that had no print file is made: the printed parts (modelled in Sculta), the parts bought for them, the steps and the checks.
        Print counts are on the <a href="#/prints">Prints</a> page${D.order ? `; the <a href="#/prints/order">Build order</a> puts the Twister Drive's prints, fit checks and these steps in one sequence` : ""}.</p>
      <nav class="btoc" aria-label="Designs">${toc}</nav>
      ${body}
    </div>`;
  }

  // ---------- the Survey page: benchmarks for humanoids that others can use (benchmarks.json) ----------
  const COV = { loco: "Locomotion", track: "Tracking", wb: "Whole-body", lm: "Loco-manip", manip: "Manipulation", nav: "Navigation" };
  const SRS = [["sim", "Sim", "s"], ["sim+real", "Sim + real", "b"], ["real", "Real", "r"]];
  // task counts each benchmark defines itself; the chart uses a log scale because they run from 1 to a few hundred
  const TS = [["tasks_sim", "Sim", "s"], ["tasks_real", "Real robot", "r"]];
  const TMAX = 300, TTICKS = [1, 10, 100];
  const SV = { q: "", group: "", sr: "", cov: "", data: false, recent: false, sort: "date", tgroup: "high" };
  function renderSurvey() {
    const V = D.survey;
    if (!V) { main.innerHTML = `<div class="wrap"><p class="muted">No survey data in this build.</p></div>`; return; }
    const GN = {}; V.groups.forEach(g => { GN[g.id] = g.name; });
    const items = V.items;
    const count = f => items.filter(f).length;
    const tcount = i => Math.max(0, ...TS.map(t => i[t[0]] || 0));
    const fmtH = h => (h >= 100 ? Math.round(h).toLocaleString("en-US") : String(+h.toFixed(2))) + " h";
    const link = i => i.link ? `<a href="${esc(i.link)}" target="_blank" rel="noopener">${esc(i.name)}</a>` : esc(i.name);
    const tnums = i => TS.filter(t => i[t[0]]).map(t => `<b class="${t[2]}">${i[t[0]].toLocaleString("en-US")}</b>`).join("");
    const chipBtn = (k, v, label, n) => `<button type="button" class="sfb${SV[k] === v ? " on" : ""}" data-k="${k}" data-v="${esc(v)}">${esc(label)}${n != null ? ` <i>${n}</i>` : ""}</button>`;
    // the overview: each group (row) by where it is evaluated (column); a chip per benchmark, newest first, with its task counts
    const COLS = SRS.concat(items.some(i => !i.sim_real) ? [["", "Not stated", "n"]] : []);
    const byDate = (a, b) => ((b.date || "") > (a.date || "") ? 1 : (b.date || "") < (a.date || "") ? -1 : 0);
    const mx = `<table class="smx"><thead><tr><th></th>${COLS.map(c => `<th><span class="ssr ${c[2]}">${c[1]}</span></th>`).join("")}</tr></thead><tbody>
      ${V.groups.map(g => `<tr><th><b>${esc(g.name)}</b> <i>${count(i => i.group === g.id)}</i><small>${esc(g.note)}</small></th>${COLS.map(c => {
        const xs = items.filter(i => i.group === g.id && (i.sim_real || "") === c[0]).sort(byDate);
        return `<td data-col="${c[1]}">${xs.length ? `<div class="mn">${xs.length}</div>` : ""}${xs.map(i => `<span class="mchip" title="${esc([i.date, i.org, i.headline].filter(Boolean).join(" · "))}">${link(i)}${tnums(i)}</span>`).join("")}</td>`;
      }).join("")}</tr>`).join("")}</tbody></table>`;
    // the tasks chart: one row per benchmark with a task count, in the chosen group, sorted by count
    const lx = v => 88 * Math.log10(1 + v) / Math.log10(1 + TMAX);   // leaves room for the value label
    const grid = TTICKS.map(t => `linear-gradient(90deg, transparent calc(${lx(t)}% - 1px), var(--line) calc(${lx(t)}% - 1px), var(--line) ${lx(t)}%, transparent ${lx(t)}%)`).join(",");
    const tgroups = V.groups.filter(g => items.some(i => i.group === g.id && tcount(i)));
    if (!tgroups.some(g => g.id === SV.tgroup)) SV.tgroup = tgroups[0].id;
    const tchart = () => {
      const all = items.filter(i => i.group === SV.tgroup), rows = all.filter(tcount).sort((a, b) => tcount(b) - tcount(a));
      return `<div class="trow tax"><span></span><div class="tbars">${TTICKS.map(t => `<span style="left:${lx(t)}%">${t}</span>`).join("")}</div></div>`
        + rows.map(i => `<div class="trow"><span class="tname">${link(i)}</span>
          <div class="tbars" style="background:${grid}">${TS.filter(t => i[t[0]]).map(t => `<div class="tline"><i class="tb ${t[2]}" style="width:${lx(i[t[0]]).toFixed(1)}%"
            title="${esc(i.name)} · ${t[1]}: ${i[t[0]]} tasks"></i><span>${i[t[0]].toLocaleString("en-US")}</span></div>`).join("")}</div></div>`).join("")
        + `<p class="muted tfoot">${rows.length} of ${all.length} in this group give a task count; the rest report none.</p>`;
    };
    main.innerHTML = `<div class="wrap wide survey">
      <div class="pagehead"><h1>Humanoid benchmarks</h1><span class="count">${items.length} benchmarks others can use · ${esc(V.updated)}</span></div>
      <p class="sintro">${esc(V.scope)}</p>
      <section class="smxw" aria-label="Overview"><h2>Where each benchmark is evaluated</h2>
        <p class="muted">Newest first in each cell. Numbers after a name: <b class="s">sim tasks</b> <b class="r">real-robot tasks</b>.</p>
        <div class="smxs">${mx}</div></section>
      <section class="stask"><h2>Tasks per benchmark</h2>
        <p class="muted">The tasks each benchmark defines: in simulation and on a real robot. Log scale; the number is the count.</p>
        <div class="sfrow">${tgroups.map(g => chipBtn("tgroup", g.id, g.name, items.filter(i => i.group === g.id && tcount(i)).length)).join("")}
          <span class="tleg">${TS.map(t => `<span><i class="tb ${t[2]}"></i>${t[1]}</span>`).join("")}</span></div>
        <div class="tchart" id="tchart">${tchart()}</div></section>
      <section class="sfind"><h2>Across the field</h2><ol>${V.findings.map(f => `<li>${esc(f)}</li>`).join("")}</ol></section>
      <section class="sctl" id="sctl" aria-label="Filters">
        <input type="search" id="sq" placeholder="Search name, robot, org…" value="${esc(SV.q)}" aria-label="Search">
        <div class="sfrow">${chipBtn("group", "", "All", items.length)}${V.groups.map(g => chipBtn("group", g.id, g.name, count(i => i.group === g.id))).join("")}</div>
        <div class="sfrow">${chipBtn("sr", "", "Sim and real")}${SRS.map(s => chipBtn("sr", s[0], s[1], count(i => i.sim_real === s[0]))).join("")}
          <span class="sfsep"></span>${chipBtn("cov", "", "Any task")}${Object.keys(COV).map(c => chipBtn("cov", c, COV[c], count(i => (i.coverage || []).indexOf(c) >= 0))).join("")}</div>
        <div class="sfrow"><label class="sfchk"><input type="checkbox" id="sdata"${SV.data ? " checked" : ""}> Ships a dataset</label>
          <label class="sfchk"><input type="checkbox" id="srecent"${SV.recent ? " checked" : ""}> Jul–Dec 2026 only</label>
          <label class="sfchk">Sort <select id="ssort">${[["date", "Newest"], ["tasks", "Most tasks"], ["hours", "Most own data (h)"], ["episodes", "Most own episodes"]].map(o => `<option value="${o[0]}"${SV.sort === o[0] ? " selected" : ""}>${o[1]}</option>`).join("")}</select></label>
          <span class="muted" id="sn"></span></div>
      </section>
      <div class="stwrap"><table class="stab"><thead><tr><th>Name</th><th>Group</th><th>Sim / real</th><th>Robot</th><th>Tasks</th><th>Data</th><th>Evaluation</th><th>Tasks covered</th><th>Open</th></tr></thead><tbody id="sbody"></tbody></table></div>
    </div>`;
    const open = i => [["code", i.code], ["data", i.data_release]].map(p => `<span class="sop ${p[1] === "yes" ? "y" : p[1] === "announced" ? "a" : "n"}">${p[0]}</span>`).join("")
      + (i.kit === "yes" ? `<span class="sop y">kit</span>` : "") + (i.license && i.license !== "n/r" ? `<div class="sl">${esc(i.license)}</div>` : "");
    const tr = i => `<tr>
      <td class="sn">${i.link ? link(i) : `<b>${esc(i.name)}</b>`}
        <div class="sm">${esc(i.date || "date n/r")}${i.org ? ` · ${esc(i.org)}` : ""}${i.paper ? ` · <a href="${esc(i.paper)}" target="_blank" rel="noopener">paper</a>` : ""}</div>${i.note ? `<div class="snote">${esc(i.note)}</div>` : ""}</td>
      <td>${esc(GN[i.group] || "")}<div class="sm">${esc(i.type)}</div></td>
      <td>${i.sim_real ? `<span class="ssr ${i.sim_real === "sim" ? "s" : i.sim_real === "real" ? "r" : "b"}">${esc(i.sim_real)}</span>` : "&ndash;"}${i.simulator ? `<div class="sm">${esc(i.simulator)}</div>` : ""}</td>
      <td>${esc(i.robot)}${i.body ? `<div class="sm">${esc(i.body)}</div>` : ""}</td>
      <td class="snum">${TS.filter(t => i[t[0]]).map(t => `<span class="tcn ${t[2]}">${t[1]} ${i[t[0]].toLocaleString("en-US")}</span>`).join("")}<div${tcount(i) ? ' class="sm"' : ""}>${esc(i.tasks)}</div></td>
      <td>${i.own_h || i.own_ep ? `<div class="sown">Provides ${[i.own_h && fmtH(i.own_h), i.own_ep && `${i.own_ep.toLocaleString("en-US")} eps`].filter(Boolean).join(" · ")}</div>` : ""}${esc(i.data)}
        ${i.reuse ? `<div class="sreu">Not counted: ${esc(i.reuse)}</div>` : ""}${i.collection ? `<div class="sm">${esc(i.collection)}</div>` : ""}${i.modalities ? `<div class="sm">${esc(i.modalities)}</div>` : ""}</td>
      <td>${esc(i.eval)}${i.headline ? `<div class="shl">${esc(i.headline)}</div>` : ""}${i.real_eval ? `<div class="sm">Real: ${esc(i.real_eval)}</div>` : ""}</td>
      <td>${(i.coverage || []).map(c => `<span class="scov">${esc(COV[c] || c)}</span>`).join("")}</td>
      <td>${open(i)}</td></tr>`;
    function fill() {
      const q = SV.q.trim().toLowerCase();
      const hit = i => (!SV.group || i.group === SV.group) && (!SV.sr || i.sim_real === SV.sr) && (!SV.cov || (i.coverage || []).indexOf(SV.cov) >= 0)
        && (!SV.data || /dataset/.test(i.type)) && (!SV.recent || i.date >= "2026-07")
        && (!q || [i.name, i.org, i.robot, i.note, i.simulator, i.collection].join(" ").toLowerCase().indexOf(q) >= 0);
      const key = { date: i => i.date, hours: i => i.own_h || -1, episodes: i => i.own_ep || -1, tasks: i => tcount(i) || -1 }[SV.sort];
      const rows = items.filter(hit).sort((a, b) => (key(a) < key(b) ? 1 : key(a) > key(b) ? -1 : 0));
      $("#sbody").innerHTML = rows.map(tr).join("") || `<tr><td colspan="9" class="muted">Nothing matches.</td></tr>`;
      $("#sn").textContent = `${rows.length} shown`;
      $$(".sfb").forEach(b => b.classList.toggle("on", SV[b.dataset.k] === b.dataset.v));
    }
    $$(".sfb").forEach(b => b.addEventListener("click", () => {
      SV[b.dataset.k] = b.dataset.v;
      if (b.dataset.k === "tgroup") $("#tchart").innerHTML = tchart();
      fill();
    }));
    $("#sq").addEventListener("input", e => { SV.q = e.target.value; fill(); });
    $("#sdata").addEventListener("change", e => { SV.data = e.target.checked; fill(); });
    $("#srecent").addEventListener("change", e => { SV.recent = e.target.checked; fill(); });
    $("#ssort").addEventListener("change", e => { SV.sort = e.target.value; fill(); });
    fill();
  }

  // ---------- v146v: Assembly (#/prints/assembly/<module>) ----------
  // A module as built (site_src/assembly/<module>.json + .bin, viewer/make_assembly.py): every printed and bought part in
  // place. Tick a print file's plate ("printed") or a supply ("have"); the parts they cover turn green, in 3D and in the
  // list. Ticks stay in this browser only (localStorage; the page works without it).
  const ASM = { stop: null, bins: {} };
  const asmKey = m => "bb-asm-" + m;
  const asmLoad = m => { try { const t = JSON.parse(localStorage.getItem(asmKey(m)) || "{}"); return { f: t.f || {}, s: t.s || {} }; } catch (e) { return { f: {}, s: {} }; } };
  const asmSave = (m, t) => { try { localStorage.setItem(asmKey(m), JSON.stringify(t)); } catch (e) { /* private window: ticks last until reload */ } };
  const ACOL = { own: 0x9aa0a8, failed: 0xc62828, printing: 0x2f7fd6, hold: 0x6f7480, wait: 0xe9eaed, print: 0xf0902a, steel: 0x8b929c, brass: 0xa08a52, magnet: 0x8f949e, acrylic: 0xbfd8ec, sel: 0xd63fa6, board: 0xf3f3f1 };
  // v148c: ONE state per plate, read by the plate list and the 3D checklist alike: the plate's record (kit.json and
  // purchase/print_log.md, through the build) and this viewer's own tick (localStorage bb-asm-<module>, f[<plate id>])
  const ticked = r => false;   // status1: the old browser-only ticks are gone; the shared print status is the only state
  // ps1: print progress marked from the site (live/print_status.json, append-only events). The newest event per plate wins.
  const PSE = () => window.BBPS || (window.BBPS = { events: [] });
  const psLast = id => { let b = null; PSE().events.forEach(e => { if (e && e.plate === id && (!b || String(e.time) >= String(b.time))) b = e; }); return b; };
  const psTok = () => { try { return localStorage.getItem("bbTok1") || ""; } catch (e) { return ""; } };
  const psDev = () => { try { return localStorage.getItem("bbDev1") || ""; } catch (e) { return ""; } };
  const PSMARK = {};                                                 // plate id -> "saving" | "saved" | "failed"
  // link1: the print-state overlay (live events, ticks, kit.json) is read by plateSt AND printState, so every plate list agrees
  function ovSt(r) {
    const ev = psLast(r.id), evs = ev && ev.status;
    if (evs === "printed") return "printed";
    if (evs === "printing") return "printing";
    if (evs === "failed") return "failed";
    if (r.qty > 0 && r.done >= r.qty) return "printed";
    if (r.printing) return "printing";
    return null;
  }
  function plateSt(r) {
    if (!r) return "now";
    const o = ovSt(r); if (o) return o;
    const t = (D.tiers || {})[r.id];
    if (t && t.t === "superseded") return "replaced";                // v148e: replaced by something bought, or by another print
    if (t && ["hold", "pending", "withdrawn"].indexOf(t.t) >= 0) return "hold";   // v150r: withdrawn (failed in print) holds like the others
    return waitWhy(r) ? "wait" : "now";
  }
  const PSTL = { failed: "Failed, print again", printed: "\u2713 Printed", printing: "Printing", now: "Print now", wait: "Don't print yet", hold: "On hold", replaced: "Do not print (replaced)" };
  const pstL = (r, st) => (st === "hold" && r && ((D.tiers || {})[r.id] || {}).t === "withdrawn" ? "Withdrawn" : PSTL[st]);   // v150r
  const pstC = (r, st) => (st === "printed" ? "done" : st) + (pstL(r, st) === "Withdrawn" ? " wd" : "");
  const fixedSt = r => !!r && ((r.qty > 0 && r.done >= r.qty) || plateSt(r) === "hold" || plateSt(r) === "replaced");    // a tick can't change these
  function setTick(r, on) {
    const T = asmLoad(r.area);
    if (on) T.f[r.id] = 1; else delete T.f[r.id];
    asmSave(r.area, T);
    if (HUB.refresh) HUB.refresh();                    // v149t: the module page's plate list
    else if (HUB.area) {                               // the plate list re-renders; the 3D checklist re-reads the same key
      const b = $('.hubbox[data-box="prints"]'), y = window.scrollY;
      if (b) { inBox(b, () => renderPrints()); $$(".psupt", b).forEach(t => { const sx = t.closest(".sec"); if (sx) sx.remove(); }); }
      window.scrollTo(0, y);
    }
    if (ASM.sync) ASM.sync();
  }
  const fkey = x => x.file + "#" + x.plate + (x.status === "pending redesign" ? "#pending" : "");   // a file's superseded parts apart
  function renderAsm(modKey) {
    const A = D.asm || {}, keys = Object.keys(A);
    if (!keys.length) {                 // v147v: a module whose 3D view is being updated shows a note and a picture instead
      const N = D.asm_note, R = N && ((D.prints || {}).prints || []).filter(r => r.id === N.pic_from)[0], pic = R && (R.pics || [])[0];
      main.innerHTML = `<div class="wrap prints asm"><div class="pagehead"><h1>Assembly</h1><span class="count">3D views of the modules</span></div>${ptabs("asm")}
        ${N ? `<p class="imaynote"><span class="imay">updating</span> ${esc(N.text)}</p>${pic ? `<figure class="asmpic"><img src="${pic.src}" alt="${esc(pic.cap)}"><figcaption class="muted">${esc(pic.cap)}</figcaption></figure>` : ""}` : `<p class="muted">No module has an assembly yet.</p>`}</div>`;
      return;
    }
    const mod = keys.indexOf(modKey) >= 0 ? modKey : keys[0], M = A[mod];
    const SU = {}; ((D.prints || {}).supplies || []).forEach(x => { if (x.id) SU[x.id] = x; });
    const PR = {}; ((D.prints || {}).prints || []).forEach(r => { PR[r.id] = r; });
    const parts = M.parts.filter(x => x.kind !== "board");
    // groups: one per print file plate, one per supply; inside, the parts by name (without the "(where)" suffix)
    const G = {}, order = [];
    parts.forEach(x => {
      const k = x.kind === "print" ? "f:" + x.print : "s:" + x.supply;
      if (!G[k]) { G[k] = { k, kind: x.kind, x, items: {}, ids: [] }; order.push(k); }
      const nm = x.name.replace(/\s*\([^)]*\)\s*$/, "");
      (G[k].items[nm] = G[k].items[nm] || []).push(x.id); G[k].ids.push(x.id); x.g = k; x.nm = nm;
    });
    const stK = k => (k === "f:kept" ? "printed" : PR[k.slice(2)] ? plateSt(PR[k.slice(2)]) : "hold");   // link1: a part whose plate left the site shows grey
    // link1: the Print files rows ARE the module's plate list (same filter, same order); a plate without 3D parts gets a row too
    const files = modPlates(mod).map(r => { const k = "f:" + r.id;
      if (!G[k]) { const m0 = (r.mf || [])[0] || {}; G[k] = { k, kind: "print", x: { print: r.id, file: m0.p, plate: (m0.plates || [1])[0] }, items: {}, ids: [] }; }
      return k; });
    if (G["f:"]) files.push("f:");               // parts whose plate is not published yet
    if (G["f:kept"]) files.push("f:kept");               // asm159: parts printed earlier and still used, no plate of their own
    const sups = order.filter(k => G[k].kind === "supply");
    let T = asmLoad(mod), sel = null;
    const owned = k => (k[0] === "f" ? stK(k) === "printed" : !!T.s[k.slice(2)]);
    const pid = id => M.parts[id];
    const row = k => {
      const g = G[k], x = g.x, isF = g.kind === "print", r = isF ? PR[x.print] : null, st = isF ? stK(k) : "";
      const kept = k === "f:kept", ttl = kept ? "Already printed and kept" : isF && !x.print ? "Not on a plate yet" : isF ? (r ? r.name : x.file) : ((SU[x.supply] || {}).name || x.supply);
      const P = isF ? (D.mf || {})[x.file] : null, hold = st === "hold" || st === "replaced";
      const its = Object.keys(g.items).map(nm => { const ids = g.items[nm];
        return `<li><button type="button" class="aitem" data-ids="${ids.join(",")}">${isF ? swatch([pid(ids[0]).colour]) : ""}${esc(nm)}${ids.length > 1 ? ` <b>× ${ids.length}</b>` : ""}</button></li>`; }).join("");
      return `<div class="arow${hold ? " hold" : ""}${isF ? " st-" + st : ""}" data-k="${esc(k)}" id="a-${esc(k.replace(/[^A-Za-z0-9_-]/g, "_"))}">
        ${isF ? '<span class="atick aplate" aria-hidden="true"></span>' : `<label class="atick"><input type="checkbox" data-k="${esc(k)}"${owned(k) ? " checked" : ""}><span>have</span></label>`}
        <div class="abody"><button type="button" class="aname" data-k="${esc(k)}">${esc(ttl)}</button>
          <span class="acount" data-c="${esc(k)}"></span>
          ${isF ? `<span class="pst ast ${pstC(r, st)}" data-st="${esc(k)}">${pstL(r, st)}</span>${kept || !x.print ? "" : ` <a class="muted sm" href="#/assembly/${esc(mod)}" data-plate="${esc(x.print)}">plate card &darr;</a>`}` : ""}
          ${isF && P && !hold ? `<a class="mfdl sm" href="${esc(P.src)}" download="${esc(P.name)}">&darr; .3mf · ${nfmt(P.size)}</a><button type="button" class="mfpv sm" data-p="${esc(x.file)}" data-r="${esc(x.print)}" data-n="${x.plate}">Preview</button>` : ""}
          ${isF && hold ? `<span class="mfdl sm dis" title="Don't print yet">no download: ${(tierOf({ id: x.print }) || {}).t === "withdrawn" ? "withdrawn" : "don't print yet"}</span><div class="aholdn">${esc((tierOf({ id: x.print }) || {}).note || "")}</div>` : ""}
          <ul class="aitems">${its}</ul></div></div>`;
    };
    const tabs = keys.length > 1 ? `<div class="pfilters">${keys.map(k => `<a class="pf${k === mod ? " on" : ""}" href="#/assembly/${esc(k)}">${esc(A[k].title)}</a>`).join("")}</div>` : "";
    main.innerHTML = `<div class="wrap prints asm">
      <div class="pagehead"><h1>Prints</h1><span class="count">Assembly · ${esc(M.title)} · ${parts.length} parts</span></div>
      ${ptabs("asm")}${tabs}${splitBox(mod)}
      <p class="ointro">${esc(M.title)} as built, every printed and bought part in place. Each part is coloured by the plate that prints it: <b class="aorange">orange</b> print now, <b class="ablue">blue</b> printing, <b class="agrey">grey</b> printed, very light grey not yet, <b class="agrey">dark grey</b> on hold; pink is the part you clicked; darker outlined parts are bought. Mark a plate on its card below (one shared status for everyone, needs the token in the settings) and tick a supply when you have it. Click a part to find it in the list, or a list entry to find it in 3D. Supply ticks stay in this browser only.</p>
      ${M.note ? `<p class="imaynote"><span class="imay">not shown</span> ${esc(M.note)}</p>` : ""}
      <div class="aprog"><div class="abar"><i></i></div><span class="atot"></span></div>
      <div class="agrid">
        <div class="aview"><div class="mfmsg">Loading the viewer…</div><div class="atools"><label><input type="checkbox" class="acover" checked> cover</label><label><input type="checkbox" class="aboard" checked> board</label><button type="button" class="btn sm areset">Reset view</button></div><div class="apick" aria-live="polite"></div></div>
        <div class="alist">
          <section><h3 class="pgrp">Print files<span class="asub" data-sub="f"></span></h3>${files.map(row).join("")}</section>
          ${sups.length ? `<section><h3 class="pgrp">Bought<span class="asub" data-sub="s"></span></h3>${sups.map(row).join("")}</section>` : `<p class="muted">No bought parts in this 3D view.</p>`}
        </div></div></div>`;
    const view = $(".aview"), pick = $(".apick");
    let paint = () => {}, focus = () => {};
    const counts = () => {
      let own = 0; const sub = { f: [0, 0], s: [0, 0] };
      order.forEach(k => { const n = G[k].ids.length, o = owned(k); if (o) own += n; sub[k[0]][0] += o ? n : 0; sub[k[0]][1] += n;
        const c = $(`.acount[data-c="${CSS.escape(k)}"]`); if (c) c.textContent = `${n} part${n > 1 ? "s" : ""}`;
        const r = $(`.arow[data-k="${CSS.escape(k)}"]`); if (r) r.classList.toggle("own", o); });
      $(".atot").textContent = `${own} / ${parts.length} parts owned · ${Math.round(100 * own / parts.length)}%`;
      $(".abar i").style.width = (100 * own / parts.length) + "%";
      ["f", "s"].forEach(t => { const e = $(`.asub[data-sub="${t}"]`); if (e) e.textContent = `${sub[t][0]} / ${sub[t][1]} parts`; });
    };
    const select = (ids, from3d) => {
      sel = ids && ids.length ? new Set(ids) : null;
      $$(".aitem.on, .arow.on").forEach(e => e.classList.remove("on"));
      if (sel) {
        const p0 = pid(ids[0]), r = $(`.arow[data-k="${CSS.escape(p0.g)}"]`);
        if (r) { r.classList.add("on"); const it = $$(".aitem", r).filter(b => b.dataset.ids.split(",").map(Number).some(i => sel.has(i)))[0]; if (it) it.classList.add("on");
          if (from3d) r.scrollIntoView({ block: "nearest", behavior: "smooth" }); }
        pick.textContent = p0.name + (p0.kind === "print" ? " · " + p0.file + " plate " + p0.plate : " · bought");
        if (!from3d) focus(ids);
      } else pick.textContent = "";
      paint();
    };
    $$(".atick input").forEach(c => c.addEventListener("change", () => {
      const k = c.dataset.k;
      if (k[0] === "f") return;
      if (c.checked) T.s[k.slice(2)] = 1; else delete T.s[k.slice(2)];
      asmSave(mod, T); counts(); paint(); }));
    $$(".arow a[data-plate]").forEach(a => a.addEventListener("click", e => { const t = document.getElementById("p-" + a.dataset.plate); if (t) { e.preventDefault(); t.scrollIntoView({ behavior: "smooth" }); } }));
    ASM.sync = () => {                                 // the plate list changed a tick: the same state here
      T = asmLoad(mod);
      $$(".atick input").forEach(c => { c.checked = owned(c.dataset.k); });
      $$(".arow[data-k^='f:']").forEach(e => { const st = stK(e.dataset.k); e.className = e.className.replace(/\bst-\w+/, "st-" + st);
        const b = $(".ast", e), r = PR[e.dataset.k.slice(2)]; if (b) { b.textContent = pstL(r, st); b.className = "pst ast " + pstC(r, st); } });
      counts(); paint();
    };
    $$(".aname").forEach(b => b.addEventListener("click", () => select(G[b.dataset.k].ids)));
    $$(".aitem").forEach(b => b.addEventListener("click", () => select(b.dataset.ids.split(",").map(Number))));
    counts();
    // the 3D view
    let alive = true, raf = 0, ren = null, scene = null, ro = null;
    ASM.stop = () => { alive = false; ASM.sync = null; cancelAnimationFrame(raf); if (ro) ro.disconnect();
      if (scene) scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
      if (ren) { ren.dispose(); ren.forceContextLoss && ren.forceContextLoss(); } };
    (async () => {
      let L, buf;
      try {
        L = await mfLibs();
        if (!ASM.bins[M.bin]) { $(".mfmsg", view).textContent = `Loading ${M.title} (${nfmt(M.size)})…`; const res = await fetch(M.bin); if (!res.ok) throw new Error("HTTP " + res.status); ASM.bins[M.bin] = await res.arrayBuffer(); }
        buf = ASM.bins[M.bin];
      } catch (e) { if (alive) $(".mfmsg", view).textContent = "The 3D view could not load: " + (e && e.message || e) + ". The list still works."; console.warn(e); return; }
      if (!alive) return;
      const { THREE, OrbitControls } = L;
      const pos = new Float32Array(buf, 0, M.nverts * 3), idx = new Uint32Array(buf, M.nverts * 12, M.nidx);
      ren = new THREE.WebGLRenderer({ antialias: true }); ren.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
      $(".mfmsg", view).remove(); view.insertBefore(ren.domElement, view.firstChild);
      scene = new THREE.Scene(); scene.background = new THREE.Color(0xeef1f5);
      const cam = new THREE.PerspectiveCamera(30, 1, 5, 20000);
      scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8f99, 1.5));
      const sun = new THREE.DirectionalLight(0xffffff, 1.3); sun.position.set(300, 500, 900); scene.add(sun);
      const fill = new THREE.DirectionalLight(0xffffff, 0.5); fill.position.set(-600, -200, 400); scene.add(fill);
      const meshes = [], box = new THREE.Box3();
      M.parts.forEach(x => {
        const g = new THREE.BufferGeometry();
        g.setAttribute("position", new THREE.BufferAttribute(pos.slice(x.v[0] * 3, (x.v[0] + x.v[1]) * 3), 3));
        g.setIndex(new THREE.BufferAttribute(idx.slice(x.i[0], x.i[0] + x.i[1]), 1));
        g.computeVertexNormals();
        const glass = x.mat === "acrylic", brd = x.kind === "board";
        const m = new THREE.MeshStandardMaterial({ flatShading: true, roughness: x.kind === "supply" ? 0.45 : 0.8, metalness: x.kind === "supply" && !glass ? 0.35 : 0,
          transparent: glass || brd, opacity: glass ? 0.22 : brd ? 0.55 : 1, depthWrite: !glass,
          polygonOffset: x.kind === "supply", polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
        const o = new THREE.Mesh(g, m); o.userData.p = x; scene.add(o); meshes[x.id] = o;
        if (x.kind === "supply" && !glass) {                           // bought parts: outlined
          const e = new THREE.LineSegments(new THREE.EdgesGeometry(g, 35), new THREE.LineBasicMaterial({ color: 0x2a2f36 })); o.add(e); o.userData.edge = e; }
        if (!brd) box.expandByObject(o);
      });
      const cover = M.parts.filter(x => x.mat === "acrylic" || /cover_bar|_cover$/.test(x.stem || "") || /^Front quadrant/.test(x.name || "")).map(x => meshes[x.id]);
      const board = M.parts.filter(x => x.kind === "board").map(x => meshes[x.id]);
      $(".acover").addEventListener("change", e => { cover.forEach(o => { o.visible = e.target.checked; }); });
      $(".aboard").addEventListener("change", e => { board.forEach(o => { o.visible = e.target.checked; }); });
      paint = () => M.parts.forEach(x => {
        const o = meshes[x.id]; if (!o || x.kind === "board") return;
        const own = owned(x.g), on = sel && sel.has(x.id), glass = x.mat === "acrylic";
        const pst = x.kind === "print" ? stK(x.g) : "";
        o.material.color.setHex(on ? ACOL.sel : own ? ACOL.own : x.kind === "print" ? (pst === "printing" ? ACOL.printing : pst === "hold" ? ACOL.hold : pst === "wait" ? ACOL.wait : pst === "failed" ? ACOL.failed : ACOL.print) : (ACOL[x.mat] || ACOL.steel));
        if (glass) o.material.opacity = on ? 0.5 : own ? 0.35 : 0.22;
        o.material.emissive.setHex(on ? 0x5a3500 : 0x000000);
        if (o.userData.edge) o.userData.edge.material.color.setHex(own ? 0x1d5c2c : 0x2a2f36);
      });
      const ctr = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3()).length();
      const ctl = new OrbitControls(cam, ren.domElement); ctl.enableDamping = true;
      const home = () => { ctl.target.copy(ctr); cam.position.copy(ctr).add(new THREE.Vector3(0.45, 0.32, 1).normalize().multiplyScalar(size * 1.4 * Math.max(1, 1.15 / cam.aspect))); cam.up.set(0, 1, 0); ctl.update(); };
      focus = ids => { const b = new THREE.Box3(); ids.forEach(i => { if (meshes[i]) b.expandByObject(meshes[i]); });
        if (b.isEmpty()) return; const c = b.getCenter(new THREE.Vector3()), d = Math.max(b.getSize(new THREE.Vector3()).length() * 2.4, 140);
        const dir = cam.position.clone().sub(ctl.target).normalize(); ctl.target.copy(c); cam.position.copy(c).add(dir.multiplyScalar(d)); ctl.update(); };
      $(".areset").addEventListener("click", () => { home(); select(null); });
      const rc = new THREE.Raycaster(), ndc = new THREE.Vector2(); let down = null;
      ren.domElement.addEventListener("pointerdown", e => { down = [e.clientX, e.clientY]; });
      ren.domElement.addEventListener("pointerup", e => {
        if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return;
        const r = ren.domElement.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
        rc.setFromCamera(ndc, cam);
        const hit = rc.intersectObjects(meshes.filter(o => o && o.visible && o.userData.p.kind !== "board"), false);
        const solid = hit.filter(h => h.object.userData.p.mat !== "acrylic")[0] || hit[0];
        select(solid ? [solid.object.userData.p.id] : null, true);
      });
      const size2 = () => { const w = view.clientWidth, h = view.clientHeight; ren.setSize(w, h, false); cam.aspect = w / Math.max(1, h); cam.updateProjectionMatrix(); };
      ro = new ResizeObserver(size2); ro.observe(view); size2(); home(); paint();
      const tick = () => { if (!alive) return; ctl.update(); ren.render(scene, cam); raf = requestAnimationFrame(tick); };
      tick();
      window.__asm = { meshes, paint, select, owned };                // for the site's own headless checks
    })();
  }

  // ---------- v148a: the Assembly hub (#/assembly[/<module>]): per module the 3D assembly, the ordered steps, the plates to
  // print (status, download, time, settings, tick when printed), how the parts are made and what is bought; on top, what can
  // be printed now across the modules. Everything comes from site_src/kit.json through the build; the old Prints, Build
  // order and Build pages open here.
  const HUB = { area: "", page: "" };
  function inBox(box, fn) {
    const keep = main; main = box;
    try { fn(); } finally { main = keep; }
    // the sub-page's own head, sub-tabs, module tabs and module note: the hub shows them once
    $$(".pagehead, .ptabs, .split", box).forEach(e => e.remove());
    $$(".pfilters", box).forEach(e => { if (e.children.length && [...e.children].every(c => c.tagName === "A")) e.remove(); });
    $$(".wrap", box).forEach(e => e.classList.remove("wrap"));
  }
  function hubSummary(rows) {
    const left = r => Math.max(0, r.qty - r.done);
    const now = rows.filter(r => printState(r) !== "done" && printState(r) !== "printing" && !waitWhy(r) && r.state === "ready");
    const onp = rows.filter(r => printState(r) === "printing");
    const mins = now.reduce((t, r) => t + (r.min || 0) * left(r), 0), grams = now.reduce((t, r) => t + (r.g || 0) * left(r), 0);
    const nowR = rows.filter(r => plateSt(r) === "now" || plateSt(r) === "printing" || plateSt(r) === "failed").sort((a, b) => (ORDERST[plateSt(a)] ?? 5) - (ORDERST[plateSt(b)] ?? 5));
    const waitR = rows.filter(r => plateSt(r) === "wait" || plateSt(r) === "hold");
    const AREA = {}; ((D.kitdata || {}).modules || []).forEach(m => { AREA[m.id] = m.title; });
    const li = r => `<li><a href="#/assembly/${esc(r.area)}">${swatch(pcols(r))}<b>${esc(r.name)}</b></a> <span class="pst ${pstC(r, plateSt(r))}">${pstL(r, plateSt(r))}</span> <span class="muted">${esc(AREA[r.area] || r.area)}${r.min != null ? " · " + hm(r.min) : ""}</span></li>`;
    return `<p class="hubtot"><b>Print now:</b> ${now.length} plates, about <b>${hm(mins)}</b> and <b>${grams >= 1000 ? (grams / 1000).toFixed(2) + " kg" : Math.round(grams) + " g"}</b>${onp.length ? `; ${onp.length} on the printer` : ""}.</p>${cartLine()}
      <section class="sec hubnow"><ul class="hublist">${nowR.map(li).join("")}</ul>
      ${waitR.length ? `<details class="hubwait"><summary>${waitR.length} waiting (on hold or not yet)</summary><ul class="hublist">${waitR.map(r => `<li><a href="#/assembly/${esc(r.area)}"><b>${esc(r.name)}</b></a> <span class="muted">${esc(waitWhy(r) || "")}</span></li>`).join("")}</ul></details>` : ""}</section>`;
    return `<p class="hubtot"><b>Print now:</b> ${now.length} plates and prints, about <b>${hm(mins)}</b> and <b>${grams >= 1000 ? (grams / 1000).toFixed(2) + " kg" : Math.round(grams) + " g"}</b> of filament in all${onp.length ? `; ${onp.length} on the printer now` : ""}.</p>${cartLine()}${printPlan(rows)}`;
  }
  // v148e: the shopping cart's totals (purchase/cart_<date>.md, read by the build); prices for ordering, a lower bound
  function cartLine() {
    const C = (D.kitdata || {}).cart; if (!C) return "";
    const w = n => "₩" + n.toLocaleString("en-US"), all = C.priced + C.est;
    return `<p class="hubtot hubcart"><b>To buy:</b> the cart of ${esc(C.date)} (${C.lines} lines) is priced at ${w(C.priced)} + estimated ${w(C.est)} ≈ <b>₩${(all / 1e6).toFixed(2)} M</b>, a lower bound (${C.unpriced} lines have no price yet); IKEA ${w(C.ikea)} of it.</p>`;
  }
  // fullkit1: "Full kit from scratch": the plates a lab prints to make the WHOLE kit from zero (D.full_kit, written by
  // viewer/publish_plate.py --full-kit from concepts/full_kit_v159/). A separate list: it is not part of What to print now.
  function fullKitSection() {
    const F = D.full_kit; if (!F || !(F.plates || []).length) return "";
    const T = F.totals || {}, gsum = Object.keys(T.grams || {}).map(c => `<span class="fkc">${swatch([c])}${esc(PCOLN[c] || c)} ${T.grams[c]} g &middot; ${T.spools[c]} &times; 1 kg</span>`).join("");
    return `<section class="sec fullkit" id="hub-fullkit"><h2>Full kit from scratch</h2>
      <p class="muted">Every plate a lab prints to make the whole kit from zero, packed best on the H2D (290 &times; 310 mm, 0.24 mm layers, no brim, no supports). This list is separate from What to print now: it also holds parts already printed and kept. ${F.plates.length} plates, about ${T.hours} h of printing, ${T.grams_all} g (Bambu Studio estimates).</p>
      <div class="fkgs">${gsum}</div>
      <div class="fkgrid">${F.plates.map((p, i) => `<div class="fkcard"><div class="fkh"><span class="fkn">${i + 1}</span>${swatch(p.colours)}<b>${esc(p.name.replace(/^fk\d+_/, ""))}</b></div>
        <div class="fkf">${p.min != null ? hm(p.min) : ""} &middot; ${p.g != null ? Math.round(p.g) + " g" : ""} &middot; ${esc(p.colours.join(" + "))}</div>
        <div class="fkp">${esc(p.contents.join(", "))}</div>
        ${(p.gate_fail || []).length ? `<div class="fkw">Layer gate not clean: ${esc(p.gate_fail.join("; "))} (a design issue of that part, not fixed yet)</div>` : ""}
        <a class="mfdl" href="${esc(p.src)}" download="${esc(p.name)}.3mf" title="Download the project">&darr; .3mf<span>${esc(p.name)}</span></a></div>`).join("")}</div>
      <p class="muted sm">Generated ${esc(String(F.generated || "").slice(0, 16).replace("T", " "))} from the kit's current STL files.</p></section>`;
  }
  function renderHub(mod) {
    if (ASM.stop) { ASM.stop(); ASM.stop = null; }
    HUB.refresh = null;
    const P = D.prints || { prints: [], areas: [] }, rows = P.prints, K = D.kitdata || { modules: (P.areas || []).map(a => ({ id: a[0], title: a[1], sub: a[2] })) };
    const mods = K.modules, M = mods.filter(m => m.id === mod)[0];
    const count = id => { const rr = rows.filter(r => r.area === id && !/^fs-/.test(r.id)); return [rr.filter(r => printState(r) !== "done" && printState(r) !== "printing" && !waitWhy(r) && r.state === "ready").length, rr.filter(r => printState(r) !== "done" && waitWhy(r)).length, rr.length]; };
    const tabs = `<nav class="hubtabs" aria-label="Modules"><a href="#/assembly" class="${M ? "" : "on"}">All modules</a>${mods.map(m => `<a href="#/assembly/${esc(m.id)}" class="${M && M.id === m.id ? "on" : ""}">${esc(m.title)}</a>`).join("")}</nav>`;
    if (!M) {
      HUB.area = ""; HUB.page = "";
      main.innerHTML = `<div class="wrap prints hub"><div class="pagehead"><h1>Assembly</h1><span class="count">Every module: its 3D assembly, steps, plates to print and what to buy</span></div>
        ${tabs}${qOpen().length ? `<p class="hubq"><a href="#/questions"><b>${qOpen().length} open questions</b> need you (a measurement, a try on the real part or a decision) &rarr;</a></p>` : ""}${hubSummary(rows)}
        ${(() => { const kw = ((D.prints || {}).supplies || []).filter(x => ((((D.kitdata || {}).purchases || []).filter(k => k.id === x.id)[0] || {}).modules || ["kit"]).indexOf("kit") >= 0);
          return kw.length ? `<details class="sec hubwait" id="hub-kitbuy"><summary>Kit-wide purchases (${kw.length}): frame, fixings and shared materials</summary><div class="mxwrap"><table class="deck psupt">${SUPHEAD}<tbody>${supRows(kw)}</tbody></table></div></details>` : ""; })()}
        <section class="sec"><h2>Modules</h2><div class="icards">${mods.map(m => { const c = count(m.id);
          return `<a class="icard" href="#/assembly/${esc(m.id)}"><span><b>${esc(m.title)}</b><span class="muted">${esc(m.sub || "")}</span><span class="hubc"><span class="now">${c[0]} to print now</span>${c[1] ? `<span class="wait">${c[1]} wait</span>` : ""}<span>${c[2]} lines</span>${(D.asm || {})[m.id] ? "<span>3D</span>" : ""}${(((D.order || {}).areas) || {})[m.id] ? "<span>steps</span>" : ""}</span></span></a>`; }).join("")}</div></section>
        ${fullKitSection()}
      </div>`;
      return;
    }
    HUB.area = M.id; HUB.page = M.id;
    renderModule(M, rows, tabs);
  }
  // v149t: a module's page shows only what is used now: the 3D view with its plate checklist, the plates to print and the
  // parts to buy; everything else (steps, drawings, notes, studies, history, replaced rows) is on its Notes page
  const ORDERST = { failed: 0, printing: 0, now: 1, wait: 2, hold: 3, printed: 4 };
  // link1: ONE plate list per module, read by 'What to print now' and by the Assembly's 'Print files' alike
  const modPlates = id => ((D.prints || {}).prints || []).filter(r => r.area === id && plateSt(r) !== "replaced" && !/^(fb|fs)-/.test(r.id)).sort((a, b) => (ORDERST[plateSt(a)] ?? 5) - (ORDERST[plateSt(b)] ?? 5));
  // status1: ONE control per plate. The shared print status (live/print_status.json) is the only state; with a token the
  // select writes a new event, without one the status is read-only and a hint points to the settings page.
  function statusCtl(r) {
    if (!r || /^fs-/.test(r.id) || fixedSt(r)) return "";
    const tok = psTok(), mk = PSMARK[r.id];
    if (!tok) return `<div class="psctl psro muted">Status is shared: set a token in <a href="#/settings">&#9881;</a> to mark it.</div>`;
    return `<div class="psctl" data-ps="${esc(r.id)}"><input type="text" class="psnote" maxlength="200" placeholder="note (optional)" aria-label="Note for ${esc(r.name)}">
      <select class="pssel" data-pss aria-label="Mark ${esc(r.name)}"><option value="">Mark as&hellip;</option><option value="printing">Printing</option><option value="printed">&#10003; Printed</option><option value="failed">Failed</option><option value="reset">Clear mark</option></select>${mk ? ` <span class="psmark ${mk}">${mk === "saving" ? "saving…" : mk}</span>` : ""}</div>`;
  }
  function psBlock(r) {
    const ev = psLast(r.id);
    const line = ev ? `<div class="psline ps-${esc(ev.status)}">${ev.status === "reset" ? "Mark cleared" : "Marked <b>" + esc(ev.status) + "</b>"}${ev.note ? ": " + esc(ev.note) : ""} <span class="muted">(${esc(String(ev.time).slice(0, 16).replace("T", " "))}${ev.device ? ", " + esc(ev.device) : ""})</span></div>` : "";
    return line + statusCtl(r);
  }
  function plateRow(r) {
    const st = plateSt(r), pic = (r.pics || [])[0], why = (st === "hold" || st === "wait") ? waitWhy(r) : r.standby ? (r.why || "") : "";
    const facts = [r.min != null ? hm(r.min * Math.max(1, r.qty || 1)) : "", r.g != null ? `${Math.round(r.g * Math.max(1, r.qty || 1) * 10) / 10} g` : "", colWords(r), (r.qty || 1) > 1 ? `× ${r.qty}` : ""].filter(Boolean).map(esc).join(" · ");
    return `<div class="mrow st-${st}" id="p-${esc(r.id)}">${pic ? `<a class="mthumb" href="${pic.src}" target="_blank" rel="noopener"><img src="${pic.src}" alt="" loading="lazy"></a>` : `<span class="mthumb none"></span>`}
      <div class="mbody"><div class="mname">${esc(r.name)}</div>
        <div class="mfacts"><span class="pst ${pstC(r, st)}">${pstL(r, st)}</span> ${swatch(pcols(r))}${facts}</div>
        ${why ? `<div class="mwhy">${esc(why)}</div>` : ""}${mfLinks(r)}${mfSettings(r)}
        ${r.note ? `<details class="mnote"><summary>Notes</summary><p>${esc(r.note)}</p></details>` : ""}${psBlock(r)}</div>
      </div>`;
  }
  function renderModule(M, rows, tabs) {
    const allMine = rows.filter(r => r.area === M.id && plateSt(r) !== "replaced"), altR = allMine.filter(r => /^fb-/.test(r.id)), fsR = allMine.filter(r => /^fs-/.test(r.id)).sort((a, b) => a.id.localeCompare(b.id, "en", { numeric: true })), mine = modPlates(M.id);
    const KP = (D.kitdata || {}).purchases || [], mods = x => ((KP.filter(k => k.id === x.id)[0] || {}).modules || []);
    const buy = ((D.prints || {}).supplies || []).filter(x => ["need", "have", "check", "ordered"].indexOf(x.state) >= 0 && mods(x).indexOf(M.id) >= 0);
    const hasAsm = !!(D.asm || {})[M.id], nNow = mine.filter(r => plateSt(r) === "now").length;
    const guides = (D.guides || []).filter(g => (g.modules || []).indexOf(M.id) >= 0);
    main.innerHTML = `<div class="wrap prints hub mod" data-mod="${esc(M.id)}"><div class="pagehead"><h1>${esc(M.title)}</h1><span class="count">${esc(M.sub || "")}${nNow ? ` · ${nNow} to print now` : ""}</span></div>
      ${tabs}
      ${M.line ? `<p class="modline">${esc(M.line)}</p>` : ""}
      ${QS().filter(q => q.status === "open" && (q.modules || []).indexOf(M.id) >= 0).map(q => `<p class="modq"><a href="#/questions/${esc(q.id)}"><b>Open question ${esc(q.id)}:</b> ${esc(q.question)} &rarr;</a></p>`).join("")}
      ${hasAsm ? `<section class="sec" id="hub-3d"><div class="hubbox" data-box="asm"></div><p class="mlegend"><b class="aorange">orange</b> print now · <b class="ablue">blue</b> printing · <b class="agrey">grey</b> printed · <b class="ared">red</b> failed · very light grey not yet · <b class="agrey">dark grey</b> on hold; mark a plate in its card (shared with everyone)</p></section>` : ""}
      <section class="sec" id="hub-plates"><h2>What to print now</h2>${fsR.length ? `<p class="muted">The parts still missing from what is already printed, with the test plate first. A second list further down gives the full set if the whole drive were printed again from nothing.</p>` : ""}${mine.length ? `<div class="mplates">${mine.map(plateRow).join("")}</div>` : `<p class="muted">Nothing to print for this module.</p>`}${altR.length ? `<details class="altplates" id="hub-alt"><summary>Only if the pitch gauge binds (${altR.length})</summary><p class="muted">The same parts with bosses narrowed at the far fixings. Use them only if the pitch gauge strip does not drop into one row of the board.</p><div class="mplates">${altR.map(plateRow).join("")}</div></details>` : ""}</section>
      ${fsR.length ? (() => { const tot = {}; fsR.forEach(r => { const c = (r.colors || ["any"])[0]; tot[c] = (tot[c] || 0) + (r.min || 0); }); const all = fsR.reduce((s, r) => s + (r.min || 0), 0);
        return `<section class="sec fullset" id="hub-fullset"><h2>Full set from scratch</h2><p class="muted">If the whole drive were printed again from nothing: every current drive part once, on ${fsR.length} plates (${Object.keys(tot).map(c => `${c} ${tot[c] >= 60 ? hm(tot[c]) : tot[c] + " min"}`).join(", ")}; ${hm(all)} in all, Bambu estimates). Same gates as the list above: the test plate first, the frame only after the pitch gauge and D1, the cover after the frame. It is a separate list: do not print plates from both lists.</p><div class="mplates">${fsR.map(plateRow).join("")}</div></section>`; })() : ""}
      <section class="sec" id="hub-buy"><h2>To buy</h2>${buy.length ? `<div class="mxwrap"><table class="deck mbuy"><thead><tr><th>Item</th><th>Qty</th><th></th></tr></thead><tbody>${buy.map(x => `<tr><td>${x.link ? `<a href="${esc(x.link)}" target="_blank" rel="noopener">${esc(x.name)}</a>` : esc(x.name)}</td><td class="no">${esc(x.qty)}</td><td><span class="psup ${esc(x.state)}">${esc(SUP[x.state] || x.state)}</span></td></tr>`).join("")}</tbody></table></div>` : `<p class="muted">Nothing to buy for this module.</p>`}</section>
      <p class="modmore">${guides.map(g => `<a href="#/instructions/guide/${esc(g.id)}">Guide: ${esc(g.title)}</a>`).join(" · ")}${guides.length ? " · " : ""}<a href="#/notes/${esc(M.id)}">Steps, drawings, notes and history &rarr;</a></p>
    </div>`;
    if (hasAsm) {
      inBox($('.hubbox[data-box="asm"]', main), () => renderAsm(M.id));
      $$('.hubbox[data-box="asm"] .ointro, .hubbox[data-box="asm"] .imaynote', main).forEach(e => e.remove());
    }
    const PRI = {}; mine.forEach(r => { PRI[r.id] = r; });
    HUB.refresh = () => { const sec = $("#hub-plates .mplates"); if (sec) sec.innerHTML = mine.map(plateRow).join(""); };
  }
  function renderNotes(mod) {
    if (ASM.stop) { ASM.stop(); ASM.stop = null; }
    const P = D.prints || { prints: [], areas: [] }, rows = P.prints, K = D.kitdata || { modules: [] };
    const mods = K.modules, M = mods.filter(m => m.id === mod)[0];
    if (!M) { location.hash = "#/assembly"; return; }
    const count = id => { const rr = rows.filter(r => r.area === id && !/^fs-/.test(r.id)); return [rr.filter(r => plateSt(r) === "now").length, rr.filter(r => plateSt(r) === "wait" || plateSt(r) === "hold").length, rr.length]; };
    const tabs = `<nav class="hubtabs" aria-label="Modules"><a href="#/assembly">All modules</a>${mods.map(m => `<a href="#/notes/${esc(m.id)}" class="${m.id === M.id ? "on" : ""}">${esc(m.title)}</a>`).join("")}</nav>`;
    HUB.area = M.id; HUB.page = M.id;
    const hasAsm = !!(D.asm || {})[M.id], hasOrder = !!(((D.order || {}).areas) || {})[M.id], hasInstr = !!(D.instr || {})[M.id];
    const guides = (D.guides || []).filter(g => (g.modules || []).indexOf(M.id) >= 0 || (g.designs || []).some(id => ((D.build || {}).designs || []).some(d => d.id === id && (d.rows || []).some(r => (rows.filter(x => x.id === r)[0] || {}).area === M.id))));
    const c = count(M.id), hist = ((D.kitdata || {}).history || []).filter(h => h.module === M.id);
    main.innerHTML = `<div class="wrap prints hub notes" data-mod="${esc(M.id)}"><div class="pagehead"><h1>${esc(M.title)}: notes</h1><span class="count">Steps, drawings, notes and history · <a href="#/assembly/${esc(M.id)}">back to the module</a></span></div>
      ${tabs}
      ${(M.banners || (M.banner ? [M.banner] : [])).map(b => `<div class="hubban" role="note">${esc(b)}</div>`).join("")}
      ${M.bolts ? `<div class="hubbolts" role="note"><b>Board bolts (spring nuts in the crossbars):</b> ${M.bolts.map(x => `<span>${esc(x)}</span>`).join("")}</div>` : ""}
      ${(() => { const qs = QS().filter(q => q.status !== "answered" && (q.modules || []).indexOf(M.id) >= 0); return qs.length ? `<details class="hubqs"><summary><b>${qs.length} open question${qs.length > 1 ? "s" : ""}</b> for this module</summary><ol class="qlist">${qs.map(qItem).join("")}</ol></details>` : ""; })()}
      ${M.links ? `<p class="hublinks">${M.links.map(l => `<a class="btn" href="${esc(l.href)}">${esc(l.text)} &rarr;</a>`).join(" ")}</p>` : ""}
      ${splitBox(M.id)}
      <nav class="hubjump">${hasOrder || M.steps || M.figures ? `<a href="#hub-steps">Steps</a>` : ""}<a href="#hub-parts">Parts</a></nav>

      ${M.steps || M.figures ? `<section class="sec hubsec" id="hub-steps"><h2>Steps</h2>
        ${(M.figures || []).filter(f => f.src && f.src.length).slice(0, 1).map(f => zfig(f.src, f.cap, f.note)).join("")}
        ${M.steps ? `<ol class="gsteps">${M.steps.map(x => `<li>${esc(x.text)}</li>`).join("")}</ol>` : ""}
        ${(M.figures || []).filter(f => f.src && f.src.length).slice(1).map(f => zfig(f.src, f.cap, f.note)).join("")}</section>` : ""}
      ${hasOrder || hasInstr || guides.length ? `<section class="sec hubsec" id="hub-steps2"><h2>${M.steps ? "More steps" : "Steps"}</h2>
        ${hasInstr ? `<p><a class="btn" href="#/instructions/${esc(M.id)}">Step-by-step instructions &rarr;</a></p>` : ""}
        ${guides.map(g => `<p><a class="btn" href="#/instructions/guide/${esc(g.id)}">Guide: ${esc(g.title)} &rarr;</a></p>`).join("")}
        ${hasOrder ? `<div class="hubbox" data-box="order"></div>` : ""}</section>` : ""}
      ${(M.sections || []).map((sc, k) => `<section class="sec hubsec hubextra" id="hub-x${k}"><h2>${esc(sc.title)}</h2>
        ${sc.note ? `<p class="muted">${esc(sc.note)}</p>` : ""}
        ${sc.video_src ? `<figure class="hubvid"><video controls preload="metadata" playsinline${sc.poster_src ? ` poster="${esc(sc.poster_src)}"` : ""} src="${esc(sc.video_src)}"></video>${sc.video_cap ? `<figcaption class="muted">${esc(sc.video_cap)}</figcaption>` : ""}</figure>` : ""}
        ${sc.table ? `<div class="mxwrap"><table class="deck"><thead><tr>${sc.table.head.map(h => `<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>${sc.table.rows.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>` : ""}
        ${(sc.figures || []).filter(f => f.src && f.src.length).map(f => zfig(f.src, f.cap, f.note)).join("")}</section>`).join("")}
      ${(() => { const rep = rows.filter(r => r.area === M.id && plateSt(r) === "replaced"); return rep.length ? `<section class="sec hubsec" id="hub-rep"><h2>Replaced (do not print)</h2><ul class="mrep">${rep.map(r => `<li id="p-${esc(r.id)}"><b>${esc(r.name)}</b> <span class="muted">${esc(waitWhy(r) || "")}</span></li>`).join("")}</ul></section>` : ""; })()}
      ${hist.length ? `<section class="sec hubsec" id="hub-hist"><h2>Print history</h2><p class="muted">What has been printed for this module so far, from the print log; parts no longer in the design are kept here for the record.</p>
        <div class="mxwrap"><table class="deck"><thead><tr><th>Date</th><th>Plate or part</th><th>What happened</th><th>Still used?</th></tr></thead><tbody>${hist.map(h => `<tr><td>${esc(h.date)}</td><td>${esc(h.what)}</td><td>${esc(h.status)}</td><td class="muted">${esc(h.used)}</td></tr>`).join("")}</tbody></table></div></section>` : ""}
      <section class="sec hubsec" id="hub-parts"><h2>Parts: how they are made</h2><div class="hubbox" data-box="build"></div></section>
    </div>`;
    const box = k => $(`.hubbox[data-box="${k}"]`, main);

    if (hasOrder) inBox(box("order"), () => renderOrder(M.id));

    inBox(box("build"), () => renderBuild());
    const pend = ((D.prints || {}).supplies || []).filter(x => x.state === "pending" && ((((D.kitdata || {}).purchases || []).filter(k => k.id === x.id)[0] || {}).modules || []).indexOf(M.id) >= 0);
    if (pend.length) { const bs = document.createElement("section"); bs.className = "sec hubsec"; bs.id = "hub-pend"; bs.innerHTML = `<h2>Purchases still to decide</h2><div class="mxwrap"><table class="deck psupt">${SUPHEAD}<tbody>${supRows(pend)}</tbody></table></div>`; $(".hub", main).appendChild(bs); }
    bindZoom(main);
    $$(".hubjump a", main).forEach(a => a.addEventListener("click", e => { e.preventDefault(); const t = document.getElementById(a.getAttribute("href").slice(1)); if (t) t.scrollIntoView({ behavior: "smooth" }); }));
  }
  // the old pages' URLs: #/prints[/<id> | /order[/<area>[/<step>]] | /assembly] and #/build[/<design>] open in the hub
  function hubRedirect(parts) {
    const rows = ((D.prints || {}).prints || []), page = parts[0];
    if (page === "prints" && parts[1] === "order") return ["#/notes/" + (parts[2] || "drive"), parts[3] ? "o-" + parts[3] : "hub-steps"];
    if (page === "prints" && parts[1] === "assembly") return ["#/assembly/" + (parts[2] || "drive"), "hub-3d"];
    if (page === "prints" && parts[1]) { const r = rows.filter(x => x.id === parts[1])[0]; return r ? [(plateSt(r) === "replaced" ? "#/notes/" : "#/assembly/") + r.area, "p-" + r.id] : ["#/assembly", ""]; }
    if (page === "prints") return ["#/assembly", ""];
    if (page === "build" && parts[1]) {
      const d = ((D.build || {}).designs || []).filter(x => x.id === parts[1])[0], r = d && rows.filter(x => (d.rows || []).indexOf(x.id) >= 0)[0];
      return [r ? "#/notes/" + r.area : "#/assembly", "b-" + parts[1]];
    }
    if (page === "build") return ["#/assembly", ""];
    return null;
  }

  // ---------- v149o: open questions for the user (site_src/questions.json) ----------
  const QS = () => D.questions || [];
  const qOpen = () => QS().filter(q => q.status === "open");
  const QSTL = { open: "Open", parked: "Parked", answered: "Answered" };
  const qItem = q => `<li class="q ${esc(q.status)}" id="q-${esc(q.id)}"><div class="qh"><b>${esc(q.id)}</b> <span class="pst ${q.status === "answered" ? "done" : q.status === "parked" ? "wait" : "now"}">${QSTL[q.status] || esc(q.status)}</span>
      ${(q.modules || []).map(m => { const M = ((D.kitdata || {}).modules || []).filter(x => x.id === m)[0]; return M ? `<a class="qm" href="#/assembly/${esc(m)}">${esc(M.title)}</a>` : m === "lab" ? `<a class="qm" href="#/lab">Lab</a>` : `<span class="qm">${esc(m === "kit" ? "Purchases" : m === "jobs" ? "Jobs" : m === "frame" ? "Frame" : m)}</span>`; }).join("")}</div>
    <p class="qq">${esc(q.question)}</p>${q.finding ? `<p class="qf"><b>Finding:</b> ${esc(q.finding.replace(/^Finding: /, ""))}</p>` : ""}${q.why ? `<p class="muted"><b>Why it matters:</b> ${esc(q.why)}</p>` : ""}${q.check ? `<p class="muted"><b>How to check:</b> ${esc(q.check)}</p>` : ""}${q.fig ? zfig([{ png: q.fig }], q.figcap || "") : ""}${q.fig2 ? zfig([{ png: q.fig2 }], q.figcap2 || "") : ""}
    ${q.answer ? `<p class="qa"><b>Answer${q.date ? ` (${esc(q.date)})` : ""}:</b> ${esc(q.answer)}</p>` : ""}</li>`;
  function renderQuestions() {
    const order = ["open", "parked", "answered"], qs = QS();
    main.innerHTML = `<div class="wrap prints questions"><div class="pagehead"><h1>Open questions</h1><span class="count">${qOpen().length} open${qs.filter(q => q.status === "parked").length ? ` · ${qs.filter(q => q.status === "parked").length} parked` : ""}${qs.filter(q => q.status === "answered").length ? ` · ${qs.filter(q => q.status === "answered").length} answered` : ""}</span></div>
      <p class="muted">What the kit still needs from you: a measurement, a try on the real part, or a decision. Each module's Assembly page lists its own.</p>
      ${order.map(st => { const xs = qs.filter(q => q.status === st); return xs.length ? `<section class="sec"><h2>${QSTL[st]}</h2><ol class="qlist">${xs.map(qItem).join("")}</ol></section>` : ""; }).join("")}
    </div>`;
    bindZoom(main);
  }
  // ---------- b11: the Lab tab (site_src/lab.json, made by viewer/make_lab_tab.py from the lab concept's checked text) ----------
  // v157places: #/places[/<item code>]: every item of the kit at its home place, in 3D (kitmap/, same origin; the page reports its height when it stacks)
  function renderPlaces(code) {
    const u = "kitmap/index.html?v=" + encodeURIComponent(window.KITMAP || "") + (/^[A-Z]{2}-[A-Z0-9]{3}$/.test(code) ? "&item=" + code : "");
    main.innerHTML = `<div class="wrap places"><div class="pagehead"><h1>Places</h1><span class="count">where every item of the kit lives (home position)</span></div>
      <p class="muted plnote">The kit as the jobs find it at the start. Click an item in the 3D view or in the list to see its place, its module and the jobs that use it. An amber outline or tag means the place is under review; purple means the Wire Station, which is being redesigned.</p>
      <div class="lab3d kitmap"><iframe id="kmframe" src="${esc(u)}" title="3D view of the kit's home positions" allowfullscreen></iframe>
      <p class="lab3dl"><a href="${esc(u)}" target="_blank" rel="noopener">Open the 3D view in its own tab</a></p></div></div>`;
    const f = document.getElementById("kmframe");
    if (window.__kmh) removeEventListener("message", window.__kmh);
    window.__kmh = e => { if (e.source === f.contentWindow && e.data && typeof e.data.kitmapH === "number") f.style.height = e.data.kitmapH ? Math.max(e.data.kitmapH, 480) + "px" : ""; };
    addEventListener("message", window.__kmh);
  }
  // #/lab, #/lab/<part id> and #/lab/src-<n>: one page of three parts; Part 3 ("separate") stands in its own panel
  function renderLab() {
    const L = D.lab;
    if (!L) { main.innerHTML = `<div class="wrap"><p class="muted">This build has no Lab page.</p></div>`; return; }
    // the source's **bold** and *italic* (escaped first), its URLs as links, and [n] as links to the part's source list
    const URLS = /(https?:\/\/[^\s<>"')]*[^\s<>"').,;:])/;
    const marks = x => esc(x).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/(^|[^\w*])\*(\S(?:.*?\S)?)\*(?![\w*])/g, "$1<i>$2</i>");
    const cites = x => x.replace(/\[(\d+(?:, \d+)*)\]/g, (m, ns) => "[" + ns.split(", ").map(n => `<a href="#/lab/src-${n}" data-lab="src-${n}">${n}</a>`).join(", ") + "]");
    const inl = (x, src) => x.split(URLS).map((s, i) => (i % 2 ? `<a href="${esc(s)}" target="_blank" rel="noopener noreferrer">${esc(s)}</a>` : src ? cites(marks(s)) : marks(s))).join("");
    const tbl = t => `<div class="mxwrap"><table class="deck labt"><thead><tr>${t.head.map(h => `<th>${inl(h)}</th>`).join("")}</tr></thead><tbody>${t.rows.map(r => `<tr>${r.map(c => `<td>${inl(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
    // a figure: the PNG on the page (a tap opens it full size, as on the guides), the SVG as the download
    const fig = b => `<figure class="gfig labfig" style="--ar:${(b.w / b.h).toFixed(3)}"><button type="button" class="gzoomb" data-src="${esc(b.png)}" aria-label="Open the figure full size"><img src="${esc(b.png)}" width="${b.w}" height="${b.h}" alt="${esc(b.cap)}" loading="lazy"></button>
      <figcaption>${esc(b.cap)} <a class="labdl" href="${esc(b.svg)}" download>Download SVG</a></figcaption></figure>`;
    // the 3D view: a page of its own in lab3d/, same origin, no sandbox (it fetches its two JSON files)
    const lab3u = u => u + "?v=" + encodeURIComponent(window.LAB3D || "");      // b13i: the 3D page and its files change with this stamp, so no visitor keeps an old copy
    const v3d = b => `<div class="lab3d"><iframe src="${esc(lab3u(b.view3d))}" title="3D view of the lab" allowfullscreen></iframe>
      <p class="lab3dl"><a href="${esc(lab3u(b.view3d))}" target="_blank" rel="noopener">Open the 3D view in its own tab</a></p></div>`;
    const vid = b => `<figure class="gfig labfig labvid"><video controls preload="metadata" playsinline src="${esc(b.video)}"></video><figcaption>${esc(b.cap)}</figcaption></figure>`;
    const rep3d = b => `<div class="lab3d replay3d"><iframe src="${esc(b.replay3d + "?v=" + encodeURIComponent(window.REPLAY3D || ""))}" title="Replay of a job with the camera view" allowfullscreen></iframe>
      <p class="lab3dl"><a href="${esc(b.replay3d + "?v=" + encodeURIComponent(window.REPLAY3D || ""))}" target="_blank" rel="noopener">Open the replay in its own tab</a></p></div>`;
    const blk = (b, src) => b.replay3d ? rep3d(b) : b.view3d ? v3d(b) : b.video ? vid(b) : b.fig ? fig(b) : b.table ? tbl(b.table)
      : b.p ? (/^\*\*[^*]+\*\*$/.test(b.p) ? `<h3>${esc(b.p.slice(2, -2))}</h3>` : `<p${/^\*[^*]+\*$/.test(b.p) ? ' class="lablead"' : ""}>${inl(b.p, src)}</p>`)
      : b.ol ? `<ol class="gsteps">${b.ol.map(x => `<li>${inl(x, src)}</li>`).join("")}</ol>`
      : b.ul ? `<ul class="gbul">${b.ul.map(x => `<li>${inl(x, src)}</li>`).join("")}</ul>`
      : b.src ? `<ol class="gsteps labsrc">${b.src.map((x, i) => `<li id="lab-src-${i + 1}">${inl(x)}</li>`).join("")}</ol>` : "";
    const qs = QS().filter(q => (q.modules || []).indexOf("lab") >= 0);
    main.innerHTML = `<div class="wrap prints lab">
      <div class="pagehead"><h1>Lab</h1><span class="count">${L.parts.length} parts · ${esc(L.updated)}</span></div>
      <nav class="labnav" aria-label="Parts of the Lab page">${L.parts.map(p => `<a href="#/lab/${esc(p.id)}" data-lab="${esc(p.id)}"><b>${p.n}</b><span>${esc(p.title)}</span></a>`).join("")}</nav>
      ${L.parts.map(p => { const src = p.blocks.some(b => b.src); return `<section class="sec labpart${p.separate ? " labown" : ""}" id="lab-${esc(p.id)}">
        <header class="labhd"><span class="labk">Part ${p.n}</span><h2>${esc(p.title)}</h2></header>
        <div class="gbody">${p.blocks.map(b => blk(b, src)).join("")}</div></section>`; }).join("")}
      ${qs.length ? `<p class="labq">Open questions about the lab: ${qs.map(q => `<a href="#/questions/${esc(q.id)}">${esc(q.id)}</a>`).join(" ")} on the <a href="#/questions">Questions page</a>.</p>` : ""}
    </div>`;
    bindZoom(main);
    // a jump inside the page: scroll only, without a new render, so the 3D view keeps running
    $$("a[data-lab]", main).forEach(a => a.addEventListener("click", e => {
      const t = document.getElementById("lab-" + a.dataset.lab);
      if (!t || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault(); history.replaceState(null, "", a.getAttribute("href")); t.scrollIntoView();
    }));
  }
  // ---------- router ----------

  // v157buyp: the Purchases tab (#/purchases[/area|module|vendor]): every row of purchase/purchase_rows.json grouped three ways, the
  // builder's tools in their own section (never in a group or a total), removed rows (qty 0) at the end. Grouping rules: purchase/GROUPS.md
  const BUYMOD = { frame: "Frame (profile, brackets, T-nuts)", floor: "Floor marks", kit: "Kit-wide (spares, not split)", roof: "Roof" };
  const BUYAREA = { factory: "Factory", house: "House", shared: "Shared", roof: "Roof: not reviewed" };
  function renderBuy(view) {
    const B = (D.kitdata || {}).buy || { rows: [], tools: [], rates: {} };
    view = ["area", "module", "vendor", "category"].indexOf(view) >= 0 ? view : "area";
    const rate = c => c === "KRW" || !c ? 1 : (B.rates || {})[c] || 1;
    const unitKrw = r => r.price != null ? { v: r.price * rate(r.cur), est: false } : r.est != null ? { v: r.est, est: true } : null;
    const modTitle = id => BUYMOD[id] || (((D.kitdata || {}).modules || []).filter(m => m.id === id)[0] || {}).title || id;
    const won = n => "₩" + Math.round(n).toLocaleString("en-US");
    const kit = B.rows.filter(r => r.kind !== "tool" && r.qty > 0), gone = B.rows.filter(r => r.kind !== "tool" && !r.qty);
    // one entry per (row, use); a use's share of the row's quantity is use.qty / sum(use.qty) x row.qty
    const ent = [];
    kit.forEach(r => { const us = r.uses && r.uses.length ? r.uses : [{ area: "shared", module: "kit", qty: r.qty }], tot = us.reduce((a, u) => a + u.qty, 0) || 1;
      us.forEach(u => ent.push({ r, area: r.roof ? "roof" : u.area, module: r.roof ? "roof" : u.module, share: u.qty / tot * r.qty, note: u.note || "" })); });
    const sum = es => { let pr = 0, est = 0, un = 0, pcs = 0; const seen = {};
      es.forEach(e => { pcs += e.share; const u = unitKrw(e.r); if (!u) { if (!seen[e.r.no]) un++; seen[e.r.no] = 1; } else if (u.est) est += u.v * e.share; else pr += u.v * e.share; });
      return `${new Set(es.map(e => e.r.no)).size} lines, ${Math.round(pcs)} pieces${pr ? ", " + won(pr) : ""}${est ? ", ≈ " + won(est) + " estimated" : ""}${un ? `, <span class="buyun">${un} without a price</span>` : ""}`; };
    const pill = r => { const d1 = r.dep === "D1"; return `<span class="psup ${esc(r.state)}">${esc(SUP[r.state] || r.state || "")}</span>${d1 ? ' <span class="psup check">depends on D1</span>' : ""}`; };
    const unitTxt = r => supPrice(r);
    const row = (e, vend) => { const r = e.r, q = vend ? r.qty : Math.round(e.share * 10) / 10, of = !vend && Math.round(e.share) !== r.qty ? ` <span class="muted">of ${esc(r.qty)}</span>` : "";
      const forTxt = vend ? [...new Set(r.uses.map(u => modTitle(u.module)))].join(", ") || esc(r.used) : (e.note || r.used);
      return `<tr id="r${r.no}"><td data-l="Item"><span class="buyno">${r.no}</span> ${r.link ? `<a href="${esc(r.link)}" target="_blank" rel="noopener">${esc(r.name)}</a>` : esc(r.name)}${r.spec ? `<div class="muted">${esc(r.spec)}</div>` : ""}${r.roof ? ' <span class="psup">roof: not reviewed</span>' : ""}</td>
        <td class="no" data-l="Qty">${esc(q)}${of}</td><td class="no" data-l="Unit">${esc(unitTxt(r))}</td><td data-l="Vendor">${esc(r.vendor)}</td><td data-l="For" class="buyfor">${esc(forTxt.length > 150 ? forTxt.slice(0, 148) + "…" : forTxt)}</td><td data-l="State">${pill(r)}</td></tr>`; };
    const head = `<thead><tr><th>Item</th><th>Qty</th><th>Unit</th><th>Vendor</th><th>For</th><th>State</th></tr></thead>`;
    const tbl = (es, vend) => `<div class="mxwrap"><table class="deck psupt buyt">${head}<tbody>${es.map(e => row(e, vend)).join("")}</tbody></table></div>`;
    const grp = (title, es, vend, lvl) => `<section class="sec buygrp"><h${lvl}>${esc(title)}</h${lvl}><p class="muted buytot">${sum(es)}</p>${tbl(es, vend)}</section>`;
    const notRoof = ent.filter(e => e.area !== "roof"), roof = ent.filter(e => e.area === "roof");
    let body = "";
    if (view === "area") {
      ["factory", "house", "shared"].forEach(a => { const es = notRoof.filter(e => e.area === a); if (es.length) body += grp(BUYAREA[a], es, false, 2); });
    } else if (view === "module") {
      ["factory", "house", "shared"].forEach(a => { const es = notRoof.filter(e => e.area === a); if (!es.length) return;
        body += `<h2 class="buyarea">${esc(BUYAREA[a])}</h2><p class="muted buytot">${sum(es)}</p>`;
        [...new Set(es.map(e => e.module))].forEach(m => { body += grp(modTitle(m), es.filter(e => e.module === m), false, 3); }); });
    } else if (view === "category") {
      // cat1: two levels, category > sub; every kit row once with its whole quantity (roof rows included and marked); a category bar with counts and subtotals first
      const ORD = ["Lamp system", "House furniture", "Factory furniture", "Shared furniture", "Pegboards", "Swap boards", "Instrument boards", "Wire Station", "Drive and twister", "Roof and eave", "Frame", "Electronics and power", "Props", "Floor and cable", "Fasteners shared", "Filament and printing"];
      const live = B.rows.filter(r => r.kind !== "tool" && r.qty > 0 && r.category), byc = {};
      live.forEach(r => { ((byc[r.category] = byc[r.category] || {})[r.sub] = byc[r.category][r.sub] || []).push(r); });
      const cats = ORD.filter(c => byc[c]).concat(Object.keys(byc).filter(c => ORD.indexOf(c) < 0));
      const ents = rs => rs.map(r => ({ r, share: r.qty, note: "" })), cid = c => "cat-" + c.replace(/[^a-z0-9]+/gi, "-").toLowerCase();
      body += `<nav class="muted buycats">${cats.map(c => { const rs = [].concat(...Object.values(byc[c])); return `<a href="#/purchases/category" onclick="document.getElementById('${cid(c)}').scrollIntoView();return false">${esc(c)}</a> (${new Set(rs.map(r => r.no)).size})`; }).join(" · ")}</nav>`;
      cats.forEach(c => { const rs = [].concat(...Object.values(byc[c]));
        body += `<h2 class="buyarea" id="${cid(c)}">${esc(c)}</h2><p class="muted buytot">${sum(ents(rs))}</p>`;
        Object.keys(byc[c]).forEach(sb => { body += grp(sb, ents(byc[c][sb]), true, 3); }); });
    } else {
      const byv = {}; B.rows.filter(r => r.kind !== "tool" && r.qty > 0 && !r.roof).forEach(r => { (byv[r.vendor] = byv[r.vendor] || []).push(r); });
      Object.keys(byv).sort((a, b) => byv[b].length - byv[a].length).forEach(v => { const es = byv[v].map(r => ({ r, share: r.qty, note: "" })); body += grp(v, es, true, 2); });
    }
    if (roof.length && view !== "category") body += `<section class="sec buygrp"><h2>Roof: not reviewed</h2><p class="muted">These rows belong to the roof, which has not been checked against the current frame. They are listed, not counted in the groups above.</p><p class="muted buytot">${sum(roof)}</p>${tbl(roof, false)}</section>`;
    const toolRows = B.rows.filter(r => r.kind === "tool");
    const tools = `<section class="sec buygrp" id="buy-tools"><h2>Tools you need (not part of the kit)</h2><p class="muted">A lab is expected to own these. The benchmark does not include them, the build uses them. They are not in any group or total above.</p>
      <div class="mxwrap"><table class="deck psupt buyt"><thead><tr><th>Tool</th><th>Used for</th><th>Guide step</th><th>Status</th></tr></thead><tbody>${
        B.tools.map(t => `<tr><td data-l="Tool"><b>${esc(t.name)}</b></td><td data-l="Used for">${esc(t.what)}${t.note ? `<div class="muted">${esc(t.note)}</div>` : ""}</td><td data-l="Guide step">${(t.steps || []).map(esc).join("<br>")}</td><td data-l="Status"><span class="psup check">bring your own</span></td></tr>`).join("") +
        toolRows.map(r => `<tr><td data-l="Tool"><span class="buyno">${r.no}</span> <b>${esc(r.name)}</b></td><td data-l="Used for">${esc(r.used)}${r.note ? `<div class="muted">${esc(r.note.slice(0, 160))}</div>` : ""}</td><td data-l="Guide step">row ${r.no}${(r.uses || []).length ? "" : ""}</td><td data-l="Status">${r.qty ? '<span class="psup check">own or check</span>' : '<span class="psup">not needed now</span>'}</td></tr>`).join("")}</tbody></table></div></section>`;
    const goneBy = {}; gone.forEach(r => { const k = r.no >= 30 && r.no <= 46 ? "Penn Elcom rack rows 30 to 46" : "Other rows now at 0"; (goneBy[k] = goneBy[k] || []).push(r); });
    const removed = `<details class="sec buygrp" id="buy-removed" open><summary><b>Removed from the list (${gone.length} rows at quantity 0)</b></summary>${Object.keys(goneBy).map(k => `<h3>${esc(k)}</h3><div class="mxwrap"><table class="deck psupt buyt"><thead><tr><th>Item</th><th>Qty</th><th>Why it is out</th></tr></thead><tbody>${goneBy[k].map(r => `<tr id="r${r.no}"><td data-l="Item"><span class="buyno">${r.no}</span> ${esc(r.name)}</td><td class="no" data-l="Qty">0</td><td data-l="Why">${esc((r.used || "").slice(0, 160))}${r.note ? `<div class="muted">${esc(r.note.slice(0, 200))}</div>` : ""}</td></tr>`).join("")}</tbody></table></div>`).join("")}</details>`;
    const tabs = `<nav class="hubtabs buyviews" aria-label="Group the list by">${[["area", "By area"], ["module", "By module"], ["vendor", "By vendor"], ["category", "By category"]].map(v => `<a href="#/purchases/${v[0]}" class="${view === v[0] ? "on" : ""}">${v[1]}</a>`).join("")}<a href="#/purchases/${view}" onclick="document.getElementById('buy-tools').scrollIntoView();return false">Tools</a></nav>`;
    main.innerHTML = `<div class="wrap prints hub buy"><div class="pagehead"><h1>Purchases</h1><span class="count">${kit.length} lines to buy, ${B.tools.length + toolRows.filter(r => r.qty).length} tools to bring, ${gone.length} removed. List of ${esc(B.date)}. Nothing is bought yet.</span></div>
      ${cartLine()}${tabs}${body}${tools}${removed}</div>`;
  }
  // ---- ps1: write one event to live/print_status.json through the GitHub contents API (token only ever goes to the API host)
  const PS_API = () => window.BB_API || "https://api.github.com", PS_REPO = "jellyho/busybox-viewer", PS_PATH = "live/print_status.json";
  const b64d = t => new TextDecoder().decode(Uint8Array.from(atob(t.replace(/\s/g, "")), c => c.charCodeAt(0)));
  const b64e = t => { const u = new TextEncoder().encode(t); let s = ""; u.forEach(c => { s += String.fromCharCode(c); }); return btoa(s); };
  async function psWrite(ev, tok) {
    const url = PS_API() + "/repos/" + PS_REPO + "/contents/" + PS_PATH, H = { Authorization: "Bearer " + tok, Accept: "application/vnd.github+json" };
    for (let attempt = 0; attempt < 2; attempt++) {
      const g = await fetch(url + "?ref=main&_=" + Date.now(), { headers: H });
      if (!g.ok) throw new Error("read " + g.status);
      const cur = await g.json();
      let doc; try { doc = JSON.parse(b64d(cur.content)); } catch (e) { doc = { events: [] }; }
      if (!doc || !Array.isArray(doc.events)) doc = { events: [] };
      doc.events.push(ev);
      const put = await fetch(url, { method: "PUT", headers: Object.assign({ "Content-Type": "application/json" }, H),
        body: JSON.stringify({ message: "print status: " + ev.plate + " " + ev.status, content: b64e(JSON.stringify(doc, null, 1) + "\n"), sha: cur.sha, branch: "main" }) });
      if (put.ok) return;
      if (put.status !== 409 && put.status !== 422 || attempt) throw new Error("write " + put.status);
    }
  }
  const psRepaint = id => {
    const el = document.getElementById("p-" + id), r = (((D.prints || {}).prints) || []).filter(x => x.id === id)[0];
    if (el && r && el.classList.contains("mrow")) { const t = document.createElement("div"); t.innerHTML = plateRow(r); el.replaceWith(t.firstElementChild); }
  };
  const psAfter = id => { psRepaint(id); if (HUB.refresh) HUB.refresh(); if (ASM.sync) ASM.sync(); if (!document.getElementById("p-" + id) && !HUB.refresh && !ASM.sync) { const y = window.scrollY; route(); window.scrollTo(0, y); } };
  const psMark = (id, status, note) => {
    const tok = psTok(); if (!tok) return Promise.resolve();
    const ev = { plate: id, status, note: note || "", time: new Date().toISOString(), device: psDev() || "browser" };
    PSE().events.push(ev); PSMARK[id] = "saving"; psAfter(id);
    return psWrite(ev, tok).then(() => { PSMARK[id] = "saved"; }, () => { PSMARK[id] = "failed"; }).then(() => psAfter(id));
  };
  on(document, "change", e => {
    const sel = e.target.closest && e.target.closest("select[data-pss]");
    if (!sel || !sel.value) return;
    const box = sel.closest(".psctl");
    psMark(box.dataset.ps, sel.value, ($(".psnote", box).value || "").trim());
  });
  // status1: one-time migration of the old browser-only "printed" ticks (localStorage bb-asm-<module>.f) into shared events
  async function psMigrate() {
    if (!psTok()) return;
    const keys = [];
    try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (/^bb-asm-/.test(k)) keys.push(k); } } catch (e) { return; }
    const ids = [], tabs = [];
    keys.forEach(k => { try { const t = JSON.parse(localStorage.getItem(k) || "{}"), f = Object.keys(t.f || {}); if (f.length) { ids.push.apply(ids, f); tabs.push([k, t]); } } catch (e) { /* skip */ } });
    if (!tabs.length) return;
    const known = {}; ((D.prints || {}).prints || []).forEach(r => { known[r.id] = 1; });
    const todo = ids.filter(id => known[id] && !((psLast(id) || {}).status === "printed"));
    if (todo.length && window.confirm("This browser has " + todo.length + " plate(s) ticked as printed in the old local list. Save them as shared printed marks now?\n\n" + todo.join(", "))) {
      for (const id of todo) await psMark(id, "printed", "moved from this browser's old tick");
    }
    tabs.forEach(([k, t]) => { delete t.f; try { localStorage.setItem(k, JSON.stringify(t)); } catch (e) { /* ignore */ } });   // the old key is cleared either way
  }
  setTimeout(psMigrate, 1500);
  function renderSettings() {
    const tok = psTok();
    main.innerHTML = `<div class="wrap prints"><div class="pagehead"><h1>Settings</h1></div>
      <section class="sec"><h2>Print progress token</h2>
      <p>${tok ? "A token is stored in this browser. Every plate in the Assembly tab has a Mark as menu (printing, printed, failed, clear mark) that saves for everyone." : "No token in this browser. Without one the site is read-only."}</p>
      <p><label>Token <input type="password" id="ps-tok" autocomplete="off" placeholder="github_pat_..." size="40"></label> <button class="btn" id="ps-save" type="button">Save token</button> <button class="btn" id="ps-forget" type="button">Forget token</button></p>
      <p><label>Device label <input type="text" id="ps-dev" maxlength="30" placeholder="e.g. phone" value="${esc(psDev())}"></label></p>
      <p class="muted" id="ps-msg"></p>
      <h3>How to create the token</h3>
      <p>On GitHub open Settings, Developer settings, Personal access tokens, Fine-grained tokens, Generate new token. Give it a name and a short expiry (for example 90 days). Under Repository access choose "Only select repositories" and pick <b>jellyho/busybox-viewer</b> alone. Under Repository permissions set <b>Contents</b> to "Read and write" and leave everything else at no access. Generate it, copy it once, and paste it in the box above, in this browser only. It is kept in this browser's local storage, is sent only to api.github.com, and is never part of the site. Use "Forget token" when you are done on a shared device; revoke it on GitHub if it is ever exposed.</p></section></div>`;
    $("#ps-save").addEventListener("click", () => {
      const v = $("#ps-tok").value.trim(), d = $("#ps-dev").value.trim();
      try { if (v) localStorage.setItem("bbTok1", v); localStorage.setItem("bbDev1", d); $("#ps-msg").textContent = v ? "Saved in this browser." : "Device label saved."; if (v) { $("#ps-tok").value = ""; setTimeout(psMigrate, 200); } } catch (x) { $("#ps-msg").textContent = "This browser blocks local storage."; }
    });
    $("#ps-forget").addEventListener("click", () => { try { localStorage.removeItem("bbTok1"); } catch (x) { /* nothing stored */ } $("#ps-msg").textContent = "Token forgotten."; });
  }
  (() => { const n = $("nav.nav"); if (n && !$('nav.nav a[data-nav="settings"]')) n.insertAdjacentHTML("beforeend", '<a href="#/settings" data-nav="settings" title="Settings" aria-label="Settings">&#9881;</a>'); })();
  function route() {
    if (ASM.stop) { ASM.stop(); ASM.stop = null; }                    // v146v: the Assembly tab's viewer, when leaving it
    const parts = decodeURIComponent(location.hash.replace(/^#\/?/, "")).split("/");
    const red = (parts[0] === "prints" && parts[1] !== "instructions") || parts[0] === "build" ? hubRedirect(parts) : null;
    if (red) { HUB.jump = red[1]; history.replaceState(null, "", red[0]); return route(); }
    const page = parts[0] || "story", arg = (parts[1] || "").toUpperCase();
    let nav = page;
    if (page === "job" && JOB[arg]) { renderJob(JOB[arg]); nav = ""; document.title = `${arg} ${JOB[arg].name} · BusyBox`; }
    else if (page === "house" || page === "factory") { renderSide(page); document.title = `${D.sides[page].title} · BusyBox`; }
    else if (page === "connections") { renderConnections(); document.title = "Connections · BusyBox"; }
    else if (page === "prints" && parts[1] === "order") { renderOrder(parts[2] || ""); document.title = "Build order · BusyBox"; }
    else if (page === "prints" && parts[1] === "instructions") { renderInstr(parts[2] || ""); document.title = "Instructions · BusyBox"; nav = "instructions"; }
    // v147n: Instructions and Assembly on the top bar (#/instructions[/<area>[/<n>]], #/assembly[/<module>]); the #/prints/... URLs stay
    else if (page === "instructions" && parts[1] === "guide") { renderGuide(parts[2] || ""); document.title = "Guide · BusyBox"; nav = "instructions"; }
    else if (page === "instructions" && parts[1]) { renderInstr(parts[1]); document.title = "Instructions · BusyBox"; }
    else if (page === "instructions") { renderInstrList(); document.title = "Instructions · BusyBox"; }
    else if (page === "purchases") { renderBuy(parts[1] || ""); document.title = "Purchases · BusyBox"; }
    else if (page === "assembly") { renderHub(parts[1] || ""); document.title = "Assembly · BusyBox"; }
    else if (page === "prints" && parts[1] === "assembly") { renderAsm(parts[2] || ""); document.title = "Assembly · BusyBox"; nav = "assembly"; }
    else if (page === "prints") { renderPrints(); document.title = "Prints · BusyBox"; }
    else if (page === "build") { renderBuild(); document.title = "Build · BusyBox"; }
    else if (page === "notes") { HUB.refresh = null; renderNotes(parts[1] || ""); document.title = "Notes · BusyBox"; nav = "assembly"; }
    else if (page === "questions") { renderQuestions(); document.title = "Open questions · BusyBox"; }
    else if (page === "survey") { renderSurvey(); document.title = "Humanoid benchmarks · BusyBox"; }
    else if (page === "places") { renderPlaces(parts[1] || ""); document.title = "Places · BusyBox"; }      // v157places: #/places[/<item code>]
    else if (page === "settings") { renderSettings(); document.title = "Settings · BusyBox"; }
    else if (page === "lab") { renderLab(); document.title = "Lab · BusyBox"; }                    // b11: #/lab[/<part id> | /src-<n>]
    else { renderStory(); nav = "story"; document.title = "BusyBox: House and Factory"; }
    applyRack();                                                       // v145e: the switch's state on the new page
    $$("nav.nav a").forEach(a => a.classList.toggle("on", a.dataset.nav === nav));
    $$("#jobstrip .jp").forEach(a => a.classList.toggle("cur", page === "job" && a.textContent === arg));
    const at = page === "build" && parts[1] ? document.getElementById("b-" + parts[1])      // #/build/<design id>
      : page === "prints" && parts[1] === "order" && parts[3] ? document.getElementById("o-" + parts[3])      // #/prints/order/<area>/<step>
      : page === "prints" && parts[1] === "instructions" && parts[3] ? document.getElementById("i-" + parts[3])
      : page === "instructions" && parts[2] ? document.getElementById("i-" + parts[2])
      : page === "questions" && parts[1] ? document.getElementById("q-" + parts[1])
      : page === "lab" && parts[1] ? document.getElementById("lab-" + parts[1])
      : page === "prints" && parts[1] && parts[1] !== "order" && parts[1] !== "instructions" && parts[1] !== "assembly" ? document.getElementById("p-" + parts[1]) : null;   // #/prints/<print id>
    const jump = HUB.jump && document.getElementById(HUB.jump); HUB.jump = "";
    if (page !== "assembly" && page !== "notes") { HUB.area = ""; HUB.page = ""; HUB.refresh = null; }
    if (jump) jump.scrollIntoView(); else if (at) at.scrollIntoView(); else window.scrollTo(0, 0);
  }
  const setHdr = () => document.documentElement.style.setProperty("--hdr", $("#top").offsetHeight + "px");
  $("#jobstrip").innerHTML = HIDS.map(id => pill(id)).join("") + '<span class="sep" aria-hidden="true"></span>' + FIDS.map(id => pill(id)).join("");
  (() => { const a = $('nav.nav a[data-nav="questions"]'), n = qOpen().length; if (a && n) a.insertAdjacentHTML("beforeend", ` <span class="qbadge">${n}</span>`); })();
  $("#foot").textContent = `BusyBox · kit ${D.version} · ${D.built}`;
  setHdr();
  let resizeQueued = false;
  on(window, "resize", () => {
    setHdr();
    if (resizeQueued) return;
    resizeQueued = true;
    requestAnimationFrame(() => { resizeQueued = false; drawOverview(); });   // the overview sizes its cards to the page
  });
  on(window, "hashchange", route);
  route();
  return () => { OFFS.forEach(f => f()); if (ASM.stop) { ASM.stop(); ASM.stop = null; } };   // live1: teardown for a re-run
}

/* ---------- live1: the whole site shows a push within seconds, without waiting for the Pages deploy ----------
   1. BBApp runs at once on the Pages copy of assets/data.js (instant, works offline).
   2. One GitHub API call (commits/main, ~40 bytes, shared 60 s cache) gives the latest commit sha. If it is the sha cached in
      localStorage (bbLive1) nothing else is fetched; otherwise assets/data.js at that sha is read from raw.githubusercontent.com
      (no API quota; the contents API is the fallback, so at most 2 API calls per page load, none on in-page navigation).
   3. If that data differs from the Pages copy, window.BB is swapped and BBApp re-runs on the current route (scroll kept).
      Every media/... path that is NEW (not in the Pages copy) is rewritten to the commit-pinned raw URL, which is correct at
      once; paths the Pages copy already has stay on Pages. Any error or rate limit: silently keep the Pages copy. */
(function () {
  const REPO = "jellyho/busybox-viewer", KEY = "bbLive1", RAW = "https://raw.githubusercontent.com/" + REPO + "/";
  let off = BBApp(window.BB);
  const pages = window.BB;
  if (!pages || !window.fetch) return;
  const pagesJson = JSON.stringify(pages);
  let psShown = "[]";
  const getText = async (url, h) => { const r = await fetch(url, h ? { headers: h } : undefined); if (!r.ok) throw new Error("HTTP " + r.status); return r.text(); };
  const toData = txt => JSON.parse(txt.slice(txt.indexOf("{"), txt.lastIndexOf("}") + 1));   // "window.BB = {...};"
  const setPS = t => { try { const d = JSON.parse(t); if (d && Array.isArray(d.events)) { const mine = (window.BBPS && window.BBPS.events || []).filter(e => d.events.every(x => x.time !== e.time || x.plate !== e.plate)); window.BBPS = { events: d.events.concat(mine) }; return true; } } catch (e) { /* bad file: ignore */ } return false; };
  function apply(sha, txt, ps) {
    const data = toData(txt);
    const psNew = ps != null && setPS(ps) && JSON.stringify(window.BBPS.events) !== psShown;
    if (psNew) psShown = JSON.stringify(window.BBPS.events);
    if (JSON.stringify(data) === pagesJson) { if (psNew) { const x = window.scrollX, y = window.scrollY; if (off) off(); off = BBApp(window.BB); window.scrollTo(x, y); } return; }   // Pages is already current
    const old = new Set(), re = /(^|[^\w/])(media\/[^"'\s)<>\\]+)/g;     // no lookbehind: older Safari
    pagesJson.replace(re, (all, p, m) => { old.add(m); return all; });
    const fixed = txt.replace(re, (all, p, m) => old.has(m) ? all : p + RAW + sha + "/" + m);
    const x = window.scrollX, y = window.scrollY;
    if (off) off();
    window.BB = toData(fixed);
    off = BBApp(window.BB);
    window.scrollTo(x, y);
  }
  (async () => {
    try {
      let c = null;
      try { c = JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) { c = null; }
      const sha = (await getText((window.BB_API || "https://api.github.com") + "/repos/" + REPO + "/commits/main", { Accept: "application/vnd.github.sha" })).trim();
      if (!/^[0-9a-f]{40}$/.test(sha)) return;
      let txt = c && c.sha === sha && c.txt;
      if (!txt) {
        try { txt = await getText((window.BB_RAW || RAW) + sha + "/assets/data.js"); }
        catch (e) { txt = await getText("https://api.github.com/repos/" + REPO + "/contents/assets/data.js?ref=" + sha, { Accept: "application/vnd.github.raw" }); }
        try { localStorage.setItem(KEY, JSON.stringify({ sha, txt })); } catch (e) { /* full or blocked: just not cached */ }
      }
      let ps = c && c.sha === sha && c.ps;                           // ps1: the print-status events at the same sha (missing file = none yet)
      if (!ps) {
        try { ps = await getText((window.BB_RAW || RAW) + sha + "/live/print_status.json"); } catch (e) { ps = null; }
        try { localStorage.setItem(KEY, JSON.stringify({ sha, txt, ps })); } catch (e) { /* not cached */ }
      }
      apply(sha, txt, ps);
    } catch (e) { /* offline, rate-limited or blocked: keep the Pages copy */ }
  })();
  // downloads: the download attribute is ignored on a cross-origin link, so a raw URL is fetched and saved under its own name
  document.addEventListener("click", e => {
    const a = e.target.closest && e.target.closest("a[download]");
    if (!a || a.href.indexOf(RAW) !== 0 || e.defaultPrevented) return;
    e.preventDefault();
    fetch(a.href).then(r => { if (!r.ok) throw new Error(r.status); return r.blob(); }).then(b => {
      const u = URL.createObjectURL(b), l = document.createElement("a");
      l.href = u; l.download = a.getAttribute("download") || a.href.split("/").pop().split("?")[0];
      document.body.appendChild(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(u), 10000);
    }).catch(() => { window.open(a.href, "_blank"); });
  });
  // a raw media URL that fails: a video is retried as a blob (raw serves mp4 as octet-stream), then the Pages path
  document.addEventListener("error", e => {
    let t = e.target; if (!t || !t.tagName) return;
    const el = t.tagName === "SOURCE" ? t.parentNode : t;
    const attr = t.tagName === "SOURCE" || el.tagName === "VIDEO" || el.tagName === "IMG" ? "src" : "";
    const u = attr && t.getAttribute(attr);
    if (!u || u.indexOf(RAW) !== 0 || t.dataset.liveTried === "2") return;
    const page = u.replace(/^.*?[0-9a-f]{40}\//, "");
    if (el.tagName === "VIDEO" && !t.dataset.liveTried) {
      t.dataset.liveTried = "1";
      fetch(u).then(r => r.blob()).then(b => { t.setAttribute("src", URL.createObjectURL(new Blob([b], { type: "video/mp4" }))); if (t !== el) el.load(); })
        .catch(() => { t.dataset.liveTried = "2"; t.setAttribute("src", page); if (t !== el) el.load(); });
      return;
    }
    t.dataset.liveTried = "2"; t.setAttribute("src", page); if (t !== el && el.load) el.load();
  }, true);
})();
