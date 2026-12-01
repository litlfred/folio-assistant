// lean-decl.js — the ONE renderer of a Lean declaration's KG node.
//
// A declaration node (`data/d/<stem>.jsonld`, written by lean-kg-pages.ts) is
// the rendered declaration itself: doc-gen4's signature HTML, its doc comment,
// kind, module, source line, build status, axioms, the content blocks it
// formalizes and the cited results it states. Two places draw it, and both
// call this script, so they cannot drift:
//
//   - the declaration's thin page (`d/<stem>/`), through the generic
//     renderer kg-render.js, which hands it every element declaring
//     typeof="…/LeanDeclaration";
//   - the ∀ panel of a block on a document page (cat-harness-tools
//     edit-links.ts), which loads this script and calls
//     window.faLeanDecl.render(element, { node, fallback }).
//
// Sources are tried in order, like mirrors: the declaration's own node, then
// (`fallback`) its module shard and signature chunk. What is loading is said
// while it loads; when every source fails, each is listed with what went wrong.
//
// Every href in a node is relative to the node file, so it is resolved against
// the URL the node was fetched from, wherever the drawing page is.
//
// HTML from the data (the signature, the doc comment rendered by marked) comes
// from ingested Lean sources and is not trusted: it reaches the page only
// through DOMPurify. On a page without DOMPurify this script loads the pinned
// copy (Subresource Integrity); if that fails too, it draws plain text.
(function () {
  if (window.faLeanDecl) return;
  var NS = "https://litlfred.github.io/folio-assistant-sci/v0/ns/";
  // Pinned, with SRI — the same files lean-kg-viewer's pages load.
  var PURIFY = { src: "https://cdn.jsdelivr.net/npm/dompurify@3.4.17/dist/purify.min.js", integrity: "sha384-P0JNneQf81HOl9VwNXK76cQ9VMD6Nfsnepxb0cCOg8+UzEdzgPHAPV4wVQrvYQSx" };
  var MARKED = { src: "https://cdn.jsdelivr.net/npm/marked@12.0.2/marked.min.js", integrity: "sha384-/TQbtLCAerC3jgaim+N78RZSDYV7ryeoBCVqTuzRrFec2akfBkHS7ACQ3PQhvMVi" };
  var REASON = { error: "Lean reports an error", killed: "Lean was killed (exit 137, usually out of memory)", failed: "the build failed" };

  /**
   * A declaration's file stem: its name, with every character outside
   * [A-Za-z0-9_.'-] written as ~<hex>~ and a leading "." escaped; a stem over
   * 180 characters is cut and suffixed with a hash of the whole name. The same
   * function as declStem in lean-kg-pages.ts (lean-kg-pages.test.ts holds them equal).
   */
  function declStem(name) {
    var out = "";
    for (var i = 0; i < name.length; i++) {
      var c = name.charAt(i);
      var cp = name.codePointAt(i);
      if (cp > 0xffff) i++;
      if (/[A-Za-z0-9_.'-]/.test(c) && !(i === 0 && c === ".")) out += c;
      else out += "~" + cp.toString(16) + "~";
    }
    if (out.length <= 180) return out;
    return out.slice(0, 160) + "~" + fnv(name);
  }
  /** 32-bit FNV-1a of the UTF-16 code units, as 8 hex digits. */
  function fnv(s) {
    var h = 0x811c9dc5;
    for (var i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return ("0000000" + h.toString(16)).slice(-8);
  }

  function el(tag, attrs, kids) {
    var e = document.createElement(tag);
    for (var k in attrs || {}) {
      var v = attrs[k];
      if (v == null) continue;
      if (k === "class") e.className = v;
      else if (k === "text") e.textContent = v;
      else e.setAttribute(k, v);
    }
    (kids || []).forEach(function (c) { if (c != null) e.append(c); });
    return e;
  }
  var loads = {};
  function loadScript(s) {
    if (!loads[s.src]) {
      loads[s.src] = new Promise(function (resolve) {
        var t = document.createElement("script");
        t.src = s.src;
        t.integrity = s.integrity;
        t.crossOrigin = "anonymous";
        t.onload = function () { resolve(true); };
        t.onerror = function () { resolve(false); };
        document.head.append(t);
      });
    }
    return loads[s.src];
  }
  /** The sanitiser and the Markdown renderer, loaded when the page has none. */
  function ready() {
    return Promise.all([
      window.DOMPurify ? true : loadScript(PURIFY),
      window.marked ? true : loadScript(MARKED),
    ]);
  }
  /** The text of an HTML string, read from an inert document (nothing runs or loads). */
  function htmlText(html) {
    return new DOMParser().parseFromString(html, "text/html").body.textContent || "";
  }
  /** Put sanitised HTML into `node`, or plain text when no sanitiser is loaded. */
  function setSafeHTML(node, html) {
    var purify = window.DOMPurify;
    if (purify && purify.isSupported && typeof purify.sanitize === "function") node.innerHTML = purify.sanitize(html);
    else node.textContent = htmlText(html);
  }
  /** A link target from the data, resolved against `base`: http(s) only, else null. */
  function safeHref(url, base) {
    if (typeof url !== "string") return null;
    try {
      var u = new URL(url, base || location.href);
      return u.protocol === "http:" || u.protocol === "https:" ? u.href : null;
    } catch (e) { return null; }
  }
  /** Resolve every link inside `node` against `base`; a link that does not resolve to http(s) loses its href. */
  function resolveLinks(node, base) {
    node.querySelectorAll("a[href]").forEach(function (a) {
      var h = safeHref(a.getAttribute("href"), base);
      if (h) a.setAttribute("href", h);
      else a.removeAttribute("href");
    });
  }
  function typeset(node) {
    if (window.MathJax && window.MathJax.typesetPromise) window.MathJax.typesetPromise([node]).catch(function () {});
  }
  function renderDoc(md) {
    var d = el("div", { class: "lkg-doc" });
    if (window.marked && window.DOMPurify) setSafeHTML(d, window.marked.parse(md));
    else d.textContent = md;
    return d;
  }
  function getJSON(url) {
    return fetch(url).then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    });
  }

  var STYLE = ".lkg-declcard .lkg-facts{display:grid;grid-template-columns:max-content 1fr;gap:.2rem .8rem;margin:.6rem 0 0;font-size:.85rem}" +
    ".lkg-declcard .lkg-facts dt{color:var(--lkg-muted,#5f6368)}.lkg-declcard .lkg-facts dd{margin:0;overflow-wrap:anywhere}" +
    ".lkg-declcard .lkg-badge{background:var(--lkg-badge,#e8f0fe);border-radius:999px;padding:0 .55rem;text-decoration:none;color:inherit;display:inline-block;margin:0 .25rem .2rem 0}" +
    ".lkg-declcard a.lkg-badge{color:var(--lkg-accent,#2a62c9)}.lkg-declcard .lkg-broken{background:#b3261e;color:#fff}.lkg-declcard .lkg-ok{background:#2e7d32;color:#fff}" +
    ".lkg-declcard .lkg-sig{overflow-x:auto;margin:.4rem 0}.lkg-declcard.compact .lkg-sig{font-size:.85em;overflow-wrap:anywhere}" +
    ".lkg-declcard .lkg-src{font-size:.78rem;color:var(--lkg-muted,#5f6368)}.lkg-declcard .lkg-name{font-weight:600;overflow-wrap:anywhere}";
  function style() {
    if (document.getElementById("lkg-declcard-style")) return;
    document.head.append(el("style", { id: "lkg-declcard-style", text: STYLE }));
  }

  /** The node from its module shard and signature chunk: the fallback when the node file is not published. */
  function fromShard(fb) {
    var shardUrl = new URL(fb.module, location.href).href;
    return getJSON(shardUrl).then(function (g) {
      var nodes = (g["@graph"] || []);
      var decls = nodes.filter(function (n) { return n["@type"] === "LeanDeclaration"; });
      var i = decls.findIndex(function (n) { return n.name === fb.name; });
      if (i < 0) throw new Error("the module does not list " + fb.name);
      var d = decls[i];
      var mod = nodes.find(function (n) { return n["@type"] === "LeanModule"; }) || {};
      var stem = shardUrl.replace(/\.jsonld(\?.*)?$/, "");
      return getJSON(new URL("../index.json", shardUrl).href).catch(function () { return {}; }).then(function (idx) {
        var size = idx.chunkSize || 500;
        var k = d.signatureChunk || 0;
        return getJSON(stem + "." + k + ".sig.json").then(function (sigs) {
          return {
            url: shardUrl,
            node: {
              name: d.name, kind: d.kind, line: d.line, sourceLink: d.sourceLink, doc: d.doc,
              module: { name: mod.name },
              signature: sigs[i - k * size] || "",
              signatureBase: new URL("../../", shardUrl).href,
              formalizes: d.formalizes,
            },
          };
        });
      });
    });
  }

  /** Try each source in turn; resolve with the first node and the URL it came from, or reject listing every failure. */
  function load(o, say) {
    var sources = [];
    if (o.node) sources.push({ label: new URL(o.node, location.href).href, get: function () { return getJSON(new URL(o.node, location.href).href).then(function (n) { return { url: new URL(o.node, location.href).href, node: n }; }); } });
    if (o.fallback && o.fallback.module) sources.push({ label: new URL(o.fallback.module, location.href).href + " (module shard)", get: function () { return fromShard(o.fallback); } });
    var failures = [];
    function next(i) {
      if (i >= sources.length) {
        var e = new Error("no source loaded");
        e.failures = failures;
        return Promise.reject(e);
      }
      say("Loading " + sources[i].label + "…");
      return sources[i].get().catch(function (e) {
        failures.push({ source: sources[i].label, error: (e && e.message) || String(e) });
        return next(i + 1);
      });
    }
    return next(0);
  }

  function fact(dl, term, kids) {
    if (!kids || kids.length === 0) return;
    dl.append(el("dt", { text: term }), el("dd", {}, kids));
  }

  /** Draw a loaded node into `element`. */
  function draw(element, n, url, o) {
    var card = el("div", { class: "lkg-declcard" + (o.compact ? " compact" : "") });
    var page = n.page ? safeHref(n.page, url) : null;
    var here = page && new URL(page).pathname === location.pathname;
    var src = safeHref(n.sourceLink, url);
    card.append(el("div", { class: "lkg-meta" }, [
      el("span", { class: "lkg-badge", text: n.kind || "declaration" }),
      page && !here ? el("a", { class: "lkg-name", href: page, text: n.name }) : el("span", { class: "lkg-name", text: n.name }),
    ]));
    var sig = el("div", { class: "lkg-sig" });
    setSafeHTML(sig, n.signature || "");
    resolveLinks(sig, n.signatureBase || url);
    card.append(sig);
    if (n.doc) {
      var doc = renderDoc(n.doc);
      resolveLinks(doc, url);
      card.append(doc);
    }
    var dl = el("dl", { class: "lkg-facts" });
    var mod = n.module || {};
    var modHref = mod.page ? safeHref(mod.page, url) : null;
    fact(dl, "Module", mod.name ? [modHref ? el("a", { href: modHref, text: mod.name }) : document.createTextNode(mod.name)] : []);
    var b = n.build || {};
    if (b.status === "not-built") {
      fact(dl, "Build", [el("span", { class: "lkg-badge lkg-broken", text: "does not build", title: b.detail || REASON[b.reason] || "" }), document.createTextNode(" " + (REASON[b.reason] || ""))]);
    } else if (b.status === "elaborated") {
      fact(dl, "Build", [el("span", { class: "lkg-badge lkg-ok", text: "builds" }), document.createTextNode(" elaborated by doc-gen4" + (b.ref ? " at " + String(b.ref).slice(0, 12) : ""))]);
    }
    if (Array.isArray(n.axioms)) {
      fact(dl, "Axioms", n.axioms.length
        ? n.axioms.map(function (a) { return el("span", { class: "lkg-badge" + (/sorryAx$/.test(a) ? " lkg-broken" : ""), text: a, title: /sorryAx$/.test(a) ? "depends on sorry" : "" }); })
        : [document.createTextNode("none")]);
    } else fact(dl, "Axioms", [document.createTextNode("not recorded in this render")]);
    fact(dl, "Formalizes", (n.formalizes || []).map(function (f) {
      var h = f.href ? safeHref(f.href, url) : null;
      var title = f.via === "sibling" ? "the content block whose Lean file holds this declaration" : "the content block whose lean.ref names this declaration";
      return h ? el("a", { class: "lkg-badge", href: h, title: title, text: f.label }) : el("span", { class: "lkg-badge", title: title, text: f.label });
    }));
    fact(dl, "Cited results", (n.citesResult || []).map(function (c) {
      var h = c.href ? safeHref(c.href, url) : null;
      return h ? el("a", { class: "lkg-badge", href: h, title: "the library statement this declaration states", text: c.claim }) : el("span", { class: "lkg-badge", text: c.claim });
    }));
    fact(dl, "Source", src ? [el("a", { href: src, target: "_blank", rel: "noopener", text: "Lean source" + (n.line ? " L" + n.line : "") })] : []);
    card.append(dl);
    if (o.showSource) card.append(el("p", { class: "lkg-src", text: "Loaded from " + url }));
    element.replaceChildren(card);
    typeset(card);
  }

  /**
   * Draw the declaration into `element`. `o.node` is the node's URL;
   * `o.fallback` = { module: <module shard URL>, name } is tried when the node
   * cannot be loaded; `o.compact` draws for a narrow panel.
   */
  function render(element, o) {
    style();
    var status = el("p", { class: "lkg-note", text: "Loading…" });
    element.replaceChildren(status);
    return ready().then(function () {
      return load(o, function (t) { status.textContent = t; });
    }).then(function (r) {
      draw(element, r.node, r.url, Object.assign({ showSource: !!o.compact }, o));
    }, function (e) {
      var list = el("ul", {}, (e.failures || []).map(function (f) { return el("li", { text: f.source + ": " + f.error }); }));
      element.replaceChildren(el("p", { class: "lkg-note", text: "The rendered declaration could not be loaded from any source:" }), list);
    });
  }

  window.faLeanDecl = { NS: NS, render: render, declStem: declStem, setSafeHTML: setSafeHTML, safeHref: safeHref, resolveLinks: resolveLinks, renderDoc: renderDoc, ready: ready, typeset: typeset, el: el };
  // On a thin page: the generic renderer hands over every element declaring a LeanDeclaration.
  (window.kgRenderers = window.kgRenderers || []).push({
    match: NS + "LeanDeclaration",
    render: function (ctx) {
      var href = ctx.alternates["application/ld+json"];
      return render(ctx.element, { node: href });
    },
  });
})();
