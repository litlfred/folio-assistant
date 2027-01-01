// Lean KG viewer — the chrome and the module renderer of the viewer's thin pages.
//
// Owner, 2026-11-28: "the lean visualizer itself should use slim pages". Every
// page is a file of its own, written by lean-kg-pages.ts, a few KB that names
// what it draws (the FHIR IG thin-page pattern, cat-harness-tools thin-page.ts):
//
//   index.html                 home: the libraries                  (config view "home")
//   m/<stem>/index.html        a module, typeof lean:LeanModule      (node data/m/<Module>)
//   d/<stem>/index.html        a declaration, typeof lean:LeanDeclaration (node data/d/<stem>)
//
// The page's config block (`lean-kg-page`) gives `root`, the way up to the
// viewer root. This script draws the chrome every page shares (the module tree,
// search) and registers the module renderer with the generic renderer
// (kg-render.js); lean-decl.js draws declarations, on their own pages and in
// the ∀ panel of a document page.
//
// Data (lean-kg-ingest.ts, lean-kg-pages.ts):
//   data/index.json            modules (each with its `page`), totals, notBuilt
//   data/names.json            [name, moduleIdx, kindIdx, stem?] — stem when the declaration has a page
//   data/m/<Module>.jsonld     module graph: module node + declaration nodes
//   data/m/<Module>.<k>.sig.json.gz  rendered signatures, gzip-compressed, fetched
//                                 as cards scroll in (faLeanDecl.getSigChunk)
//   data/d/<stem>.jsonld       a paged declaration's node
//   data/overlay.json          optional: a branches/ overlay; modules not in
//                              `changed` are fetched from `base` instead
//   config.json                { repo, ref, contentPrefix, paperBase?, siblings? }
//
// Signature links in the chunks are in the old route form (#/m/<M>/<decl>,
// ../<pkg>/#/m/<M>/<decl>); they are rewritten here to page paths. An old
// route link to the home page (…/#/m/<M>/<decl>) redirects to the module page.
//
// HTML from the data reaches the page only through faLeanDecl.setSafeHTML
// (DOMPurify, else plain text).
(function () {
  const L = window.faLeanDecl;
  const cfgEl = document.getElementById("lean-kg-page");
  let PAGE = { root: "", view: "home" };
  try { if (cfgEl) PAGE = Object.assign(PAGE, JSON.parse(cfgEl.textContent)); } catch { /* defaults */ }
  const ROOT = PAGE.root || "";
  const DATA = `${ROOT}data/`;
  const $ = (id) => document.getElementById(id);
  const el = L.el;
  const state = { showEmpty: false, pendingOnly: false, index: null, names: null, overlay: null, config: {}, shards: new Map(), chunks: new Map() };

  async function getJSON(url) {
    const r = await fetch(url);
    if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
    return r.json();
  }
  async function optionalJSON(url) {
    try { return await getJSON(url); } catch { return null; }
  }
  const safeHref = (u) => L.safeHref(u, location.href);

  /** Where a module's files live: the overlay for changed modules, else the base. */
  function moduleBase(name) {
    const o = state.overlay;
    if (!o || o.changed.includes(name)) return DATA;
    return o.base.replace(/\/+$/, "") + "/";
  }
  function shard(name) {
    if (!state.shards.has(name)) state.shards.set(name, getJSON(`${moduleBase(name)}m/${name}.jsonld`));
    return state.shards.get(name);
  }
  function chunk(name, k) {
    const key = `${name}#${k}`;
    if (!state.chunks.has(key)) state.chunks.set(key, L.getSigChunk(`${moduleBase(name)}m/${name}`, k));
    return state.chunks.get(key);
  }

  // ── Addresses ─────────────────────────────────────────────────────────────
  /** A module's page. */
  function modulePage(name) {
    const m = state.index?.modules.find((x) => x.name === name);
    return `${ROOT}${m?.page ?? `m/${L.declStem(name)}/`}`;
  }
  /** A declaration's page when it has one, else its anchor on the module page. */
  function declPage(name, module, stem) {
    return stem ? `${ROOT}d/${stem}/` : `${modulePage(module)}#${encodeURIComponent(name)}`;
  }
  /** An old route (`#/m/<M>[/<frag>]`, optionally under `../<pkg>/`) as a page path under ROOT; else undefined. */
  function routePath(href) {
    const m = /^((?:\.\.\/[A-Za-z0-9_-]+\/)?)#\/m\/([^/]+)(?:\/(.*))?$/.exec(href);
    if (!m) return undefined;
    let frag = m[3] ?? "";
    try { frag = decodeURIComponent(frag); } catch { /* keep */ }
    return `${ROOT}${m[1]}m/${L.declStem(m[2])}/${frag ? `#${encodeURIComponent(frag)}` : ""}`;
  }
  /** Rewrite the old-route links inside a signature to page paths. */
  function rerouteLinks(node) {
    for (const a of node.querySelectorAll("a[href]")) {
      const p = routePath(a.getAttribute("href"));
      if (p !== undefined) a.setAttribute("href", p);
    }
  }

  /** The paper a block belongs to: the first directory of its `.md` path. */
  function paperOf(b) { return String(b.md).split("/")[0]; }
  function blockHref(b) {
    const c = state.config;
    if (typeof c.paperBase === "string") return `${ROOT}${c.paperBase}${paperOf(b)}/#${encodeURIComponent(b.label).replace(/%3A/g, ":")}`;
    if (!c.repo) return null;
    return `https://github.com/${c.repo}/blob/${c.ref || "main"}/${c.contentPrefix || ""}${b.md}`;
  }
  function blockBadge(b) {
    const title = b.via === "sibling" ? "the content block whose Lean file holds this declaration" : "the content block whose lean.ref names this declaration";
    const h = blockHref(b);
    return h ? el("a", { class: "lkg-badge lkg-block", href: safeHref(h), title, text: b.label }) : el("span", { class: "lkg-badge lkg-block", title, text: b.label });
  }
  /** A block whose Lean uses this declaration (`usedIn`, from the folio's formal cache). */
  function usedInBadge(u) {
    const title = `used in ${u.how === "type" ? "the statement" : "the proof"} of ${u.decl}` + (u.source === "scan" ? " (found by a text scan of the Lean source, so the list can be incomplete)" : "");
    const h = blockHref(u);
    const text = `\u21a9 ${u.label}`;
    return h ? el("a", { class: "lkg-badge lkg-block lkg-used", href: safeHref(h), title, text }) : el("span", { class: "lkg-badge lkg-block lkg-used", title, text });
  }
  /** The build failure recorded for a module, if it has one. */
  function notBuilt(name) { return (state.index.notBuilt ?? []).find((n) => n.name === name) ?? null; }
  const REASON = { error: "Lean reports an error", killed: "Lean was killed (exit 137, usually out of memory)", failed: "the build failed" };
  function brokenBadge(n) { return el("span", { class: "lkg-badge lkg-broken", title: n.detail ?? REASON[n.reason] ?? "", text: "does not build" }); }
  /** Modules the tree lists: no empty ones unless asked. */
  function listed() { return state.index.modules.filter((m) => (state.showEmpty || m.decls > 0) && (!state.pendingOnly || m.pending > 0)); }

  // ── Module tree ───────────────────────────────────────────────────────────
  function countMods(node) {
    let n = node.__mod ? 1 : 0;
    for (const k of Object.keys(node)) if (k !== "__mod") n += countMods(node[k]);
    return n;
  }
  function nsTree(mods) {
    const root = {};
    for (const m of mods) {
      let node = root;
      for (const part of m.name.split(".")) node = (node[part] ??= {});
      node.__mod = m;
    }
    return root;
  }
  /** The namespaces on the way to the current module, opened on load. */
  const openPath = new Set();
  if (PAGE.module) { const parts = PAGE.module.split("."); for (let i = 1; i < parts.length; i++) openPath.add(parts.slice(0, i).join(".")); }
  function renderNs(node, prefix) {
    const frag = document.createDocumentFragment();
    for (const key of Object.keys(node).filter((k) => k !== "__mod").sort()) {
      const child = node[key];
      const name = prefix ? `${prefix}.${key}` : key;
      const subs = Object.keys(child).filter((k) => k !== "__mod");
      const count = subs.length ? `${countMods(child)} modules` : `${child.__mod?.decls ?? 0}${child.__mod?.pending ? `, ${child.__mod.pending} pending` : ""}`;
      const link = child.__mod
        ? el("a", { href: modulePage(name), "data-mod": name, text: key }, [" ", el("span", { class: "n", text: `(${count})` })])
        : el("span", { text: key }, [" ", el("span", { class: "n", text: `(${count})` })]);
      if (subs.length === 0) frag.append(el("div", {}, [link]));
      else frag.append(lazyDetails(el("summary", {}, [link]), () => renderNs(child, name), { "data-ns": name }, openPath.has(name)));
    }
    return frag;
  }
  /** A <details> whose body is built the first time it opens. */
  function lazyDetails(summary, fill, attrs = {}, open = false) {
    const d = el("details", attrs, [summary]);
    d.addEventListener("toggle", () => { if (d.open && !d.dataset.filled) { d.append(fill()); d.dataset.filled = "1"; } });
    // Filled now, not on the toggle event (which fires later), so the current module can be marked.
    if (open) { d.open = true; d.append(fill()); d.dataset.filled = "1"; }
    return d;
  }
  function buildTree() {
    const mods = listed();
    const libs = mods.filter((m) => !m.block);
    const blocks = mods.filter((m) => m.block);
    const byPaper = new Map();
    for (const m of blocks) {
      const p = paperOf(m.block);
      if (!byPaper.has(p)) byPaper.set(p, []);
      byPaper.get(p).push(m);
    }
    const hidden = state.index.modules.length - mods.length;
    const kids = [el("div", { class: "lkg-tree-h", text: "Libraries" }), renderNs(nsTree(libs), "")];
    if (blocks.length) {
      kids.push(el("div", { class: "lkg-tree-h", text: "Formalized blocks" }));
      for (const [p, ms] of [...byPaper].sort((a, b) => a[0].localeCompare(b[0]))) {
        ms.sort((a, b) => a.block.label.localeCompare(b.block.label));
        kids.push(lazyDetails(el("summary", {}, [el("span", { text: p }), " ", el("span", { class: "n", text: `(${ms.length} blocks)` })]),
          () => { const f = document.createDocumentFragment(); for (const m of ms) f.append(el("div", {}, [el("a", { href: modulePage(m.name), "data-mod": m.name, title: m.name, text: m.block.label }, [" ", el("span", { class: "n", text: `(${m.decls})` })])])); return f; },
          { "data-paper": p }, ms.some((m) => m.name === PAGE.module)));
      }
    }
    const broken = state.index.notBuilt ?? [];
    if (broken.length) {
      kids.push(el("div", { class: "lkg-tree-h lkg-broken-h", text: `Does not build (${broken.length})` }));
      for (const n of broken) kids.push(el("div", {}, [el("a", { href: modulePage(n.name), "data-mod": n.name, text: n.name }), " ", brokenBadge(n)]));
    }
    if (hidden > 0 || state.showEmpty) {
      const toggle = el("a", { href: "#", text: state.showEmpty ? "hide empty modules" : `show ${hidden} empty module(s)` });
      toggle.addEventListener("click", (e) => { e.preventDefault(); state.showEmpty = !state.showEmpty; buildTree(); markCurrent(); });
      kids.push(el("p", { class: "lkg-note" }, [toggle]));
    }
    const pendingMods = state.index.modules.filter((m) => m.pending > 0);
    if (pendingMods.length || state.pendingOnly) {
      const sum = pendingMods.reduce((a, m) => a + m.pending, 0);
      const only = el("a", { href: "#", class: "lkg-pending-toggle", text: state.pendingOnly ? "show all modules" : `pending only (${sum} sorry in ${pendingMods.length} module(s))` });
      only.addEventListener("click", (e) => { e.preventDefault(); state.pendingOnly = !state.pendingOnly; buildTree(); markCurrent(); });
      kids.unshift(el("p", { class: "lkg-note" }, [only]));
    }
    $("tree").replaceChildren(...kids);
  }
  function wireFilter() {
    $("filter").addEventListener("input", () => {
      const q = $("filter").value.trim().toLowerCase();
      if (!q) { buildTree(); markCurrent(); return; }
      const hits = listed().filter((m) => m.name.toLowerCase().includes(q) || (m.block && m.block.label.toLowerCase().includes(q))).slice(0, 300);
      $("tree").replaceChildren(...hits.map((m) => el("div", {}, [el("a", { href: modulePage(m.name), "data-mod": m.name, text: m.block ? `${m.block.label} — ${m.name}` : m.name }, [" ", el("span", { class: "n", text: `(${m.decls})` })])])));
    });
  }
  function markCurrent() {
    if (!PAGE.module) return;
    const a = document.querySelector(`.lkg-tree a[data-mod="${CSS.escape(PAGE.module)}"]`);
    if (a) { a.classList.add("cur"); a.scrollIntoView({ block: "nearest" }); }
  }

  // ── Search ────────────────────────────────────────────────────────────────
  async function search(q) {
    if (!state.names) state.names = await getJSON(`${DATA}names.json`);
    const ql = q.toLowerCase();
    const out = [];
    for (const [name, mi, ki, stem] of state.names) {
      const nl = name.toLowerCase();
      const i = nl.indexOf(ql);
      if (i < 0) continue;
      const score = (nl.endsWith(ql) ? 0 : 1) + (i === nl.lastIndexOf(".") + 1 ? 0 : 1) + name.length / 1000;
      out.push([score, name, mi, ki, stem]);
      if (out.length > 4000) break;
    }
    out.sort((a, b) => a[0] - b[0]);
    return out.slice(0, 60);
  }
  function wireSearch() {
    const q = $("q"), hits = $("hits");
    let seq = 0;
    q.addEventListener("input", async () => {
      const v = q.value.trim(), my = ++seq;
      if (v.length < 2) { hits.hidden = true; return; }
      const res = await search(v);
      if (my !== seq) return;
      hits.replaceChildren(...res.map(([, name, mi, ki, stem]) => {
        const mod = state.index.modules[mi].name;
        return el("li", {}, [el("a", { href: declPage(name, mod, stem) }, [name, el("small", { text: state.index.kinds[ki] })])]);
      }));
      hits.hidden = res.length === 0;
    });
    hits.addEventListener("click", () => { hits.hidden = true; });
    document.addEventListener("click", (e) => { if (!$("search").contains(e.target)) hits.hidden = true; });
  }

  // ── Pages ─────────────────────────────────────────────────────────────────
  function home() {
    // An old route link (#/m/<Module>[/<decl>]) goes to the module's page.
    const old = routePath(location.hash);
    if (old !== undefined) { location.replace(old); return; }
    const t = state.index.totals;
    const mods = state.index.modules;
    const empty = mods.filter((m) => m.decls === 0).length;
    const libs = new Map();
    for (const m of mods) {
      if (m.block || m.decls === 0) continue;
      const r = m.name.split(".")[0];
      const e = libs.get(r) ?? { modules: 0, decls: 0 };
      e.modules++; e.decls += m.decls;
      libs.set(r, e);
    }
    const blocks = mods.filter((m) => m.block && m.decls > 0).length;
    $("main").replaceChildren(...[
      el("h1", { text: "Lean declarations" }),
      el("p", { text: `${t.modules} modules, ${t.decls} declarations; ${t.formalized} formalize a content block.` }),
      state.overlay ? el("p", { class: "lkg-note", text: `Staging overlay: ${state.overlay.changed.length} module(s) changed; the rest load from the base graph.` }) : null,
      (state.index.notBuilt ?? []).length ? el("p", { class: "lkg-note lkg-broken-note" }, [brokenBadge({ reason: "failed" }), ` ${state.index.notBuilt.length} module(s) did not build, so their declarations are missing here; they are listed under "Does not build".`]) : null,
      el("h2", { text: "Libraries" }),
      el("ul", {}, [...libs].sort((a, b) => a[0].localeCompare(b[0])).map(([r, e]) => el("li", {}, [state.index.modules.some((m) => m.name === r) ? el("a", { href: modulePage(r), text: r }) : el("span", { text: r }), ` — ${e.modules} modules, ${e.decls} declarations`]))),
      state.index.uml ? el("div", { class: "lkg-uml" }, [
        el("h2", { text: "API UML" }),
        el("p", {}, [
          el("a", { href: `${ROOT}${state.index.uml.page}`, text: "Package Lean API UML" }),
          " (",
          el("a", { href: `${ROOT}${state.index.uml.mermaid}`, text: "Mermaid .mmd" }),
          " · ",
          el("a", { href: `${ROOT}${state.index.uml.dot}`, text: "Graphviz .dot" }),
          ")",
        ]),
        ...(state.index.uml.papers?.length
          ? [el("ul", {}, state.index.uml.papers.map((p) => el("li", {}, [
              el("strong", { text: p.paper }),
              ` (${p.modules} module(s)): `,
              el("a", { href: `${ROOT}${p.mermaid}`, text: "Mermaid .mmd" }),
              " · ",
              el("a", { href: `${ROOT}${p.dot}`, text: "Graphviz .dot" }),
            ])))]
          : []),
      ]) : null,
      blocks ? el("p", { text: `${blocks} module(s) are a content block's own Lean file; they are listed under "Formalized blocks" and each declaration links back to its block in the paper.` }) : null,
      empty ? el("p", { class: "lkg-note", text: `${empty} module(s) with no declarations are hidden from the list.` }) : null,
    ].filter(Boolean));
  }

  /** The module's page body, drawn into `main` (the element declaring the module's node). */
  async function drawModule(main, name) {
    const target = (() => { try { return decodeURIComponent(location.hash.slice(1)); } catch { return ""; } })();
    const nb = notBuilt(name);
    if (nb) {
      main.replaceChildren(el("h1", { text: name }), el("p", {}, [brokenBadge(nb), ` This module did not build: ${REASON[nb.reason] ?? nb.reason}.`]), ...(nb.detail ? [el("pre", { class: "lkg-broken-detail", text: nb.detail })] : []));
      return;
    }
    main.replaceChildren(el("p", { class: "lkg-note", text: `Loading ${name}…` }));
    let g;
    try { g = await shard(name); } catch (e) {
      main.replaceChildren(el("p", { class: "lkg-note", text: `No module ${name} in this graph (${e.message}).` }));
      return;
    }
    const nodes = g["@graph"];
    const mod = nodes.find((n) => n["@type"] === "LeanModule") ?? { imports: [] };
    const decls = nodes.filter((n) => n["@type"] === "LeanDeclaration");
    const stems = new Map();
    if (state.names === null) state.names = await optionalJSON(`${DATA}names.json`);
    for (const r of state.names ?? []) if (r[3]) stems.set(r[0], r[3]);
    const observer = new IntersectionObserver((entries) => {
      for (const en of entries) {
        if (!en.isIntersecting) continue;
        observer.unobserve(en.target);
        fill(en.target);
      }
    }, { rootMargin: "800px 0px" });
    async function fill(card) {
      if (card.dataset.filled) return;
      card.dataset.filled = "1";
      const i = Number(card.dataset.i), k = Number(card.dataset.k);
      const sigs = await chunk(name, k);
      const sig = card.querySelector(".lkg-sig");
      sig.classList.remove("pending");
      L.setSafeHTML(sig, sigs[i - k * state.index.chunkSize] ?? "");
      rerouteLinks(sig);
      const d = decls[i];
      if (d.doc && !card.querySelector(".lkg-doc")) card.append(L.renderDoc(d.doc));
      L.typeset(card);
    }
    const kids = [
      el("h1", { text: name }),
      el("p", { class: "lkg-imports" }, ["Imports: ", ...(mod.imports ?? []).flatMap((id, j) => {
        const m = id.replace(/^lean:module:/, "");
        const known = state.index.modules.some((x) => x.name === m);
        // An import from another package's sub-KG links there (config.siblings: root → its viewer).
        const sib = state.config.siblings?.[m.split(".")[0].toLowerCase()];
        const there = !known && typeof sib === "string" ? safeHref(`${ROOT}${sib}m/${L.declStem(m)}/`) : null;
        return [j ? ", " : "", known ? el("a", { href: modulePage(m), text: m }) : there ? el("a", { href: there, text: m }) : m];
      })]),
      mod.block ? el("p", { class: "lkg-formalizes" }, ["The Lean file of content block ", blockBadge(mod.block), "."]) : null,
      el("p", { class: "lkg-note", text: `${decls.length} declaration(s).` }),
    ].filter(Boolean);
    let targetCard = null;
    decls.forEach((d, i) => {
      const stem = stems.get(d.name);
      const meta = el("div", { class: "lkg-meta" }, [
        el("span", { class: "lkg-badge", text: d.kind }),
        el("a", { href: `#${encodeURIComponent(d.name)}`, text: d.name.slice(name.length + 1) || d.name }),
        stem ? el("a", { href: `${ROOT}d/${stem}/`, title: "this declaration's own page: its build status, axioms, blocks and cited results", text: "page" }) : null,
        safeHref(d.sourceLink) ? el("a", { href: safeHref(d.sourceLink), target: "_blank", rel: "noopener", text: `source${d.line ? ` L${d.line}` : ""}` }) : null,
        ...(d.formalizes ?? []).map(blockBadge),
        ...((d.usedIn ?? []).length ? [el("span", { class: "lkg-used-h", text: "used in" }), ...d.usedIn.map(usedInBadge)] : []),
      ]);
      const card = el("section", { class: "lkg-decl", id: d.name, "data-i": String(i), "data-k": String(d.signatureChunk) },
        [meta, el("div", { class: "lkg-sig pending", text: "signature loading…" })]);
      if (d.name === target) targetCard = card;
      kids.push(card);
    });
    main.replaceChildren(...kids);
    for (const c of main.querySelectorAll(".lkg-decl")) observer.observe(c);
    if (targetCard) {
      await fill(targetCard);
      targetCard.classList.add("target");
      targetCard.scrollIntoView({ block: "start" });
    }
  }

  const started = (async () => {
    state.config = (await optionalJSON(`${ROOT}config.json`)) ?? {};
    state.overlay = await optionalJSON(`${DATA}overlay.json`);
    state.index = await getJSON(`${DATA}index.json`);
    const t = state.index.totals;
    $("totals").textContent = `${t.modules} modules · ${t.decls} declarations`;
    buildTree();
    markCurrent();
    wireFilter();
    wireSearch();
  })();

  // A module page declares its node; the generic renderer hands the element here.
  (window.kgRenderers = window.kgRenderers || []).push({
    match: `${L.NS}LeanModule`,
    render: (ctx) => started.then(() => drawModule(ctx.element, PAGE.module)),
  });
  started.then(() => {
    if (PAGE.view === "home") {
      home();
      // An old route link followed from this page changes only the hash.
      addEventListener("hashchange", () => { const old = routePath(location.hash); if (old !== undefined) location.replace(old); });
    }
    // A module that did not build has a page without a node: draw it directly.
    else if (PAGE.view === "module" && !$("main").hasAttribute("resource")) drawModule($("main"), PAGE.module);
  }).catch((e) => { $("main").replaceChildren(el("p", { class: "lkg-note", text: `Could not load the graph: ${e.message}` })); });
})();
