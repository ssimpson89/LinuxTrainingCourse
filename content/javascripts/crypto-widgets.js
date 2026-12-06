/* Widgets for the "Locks, Keys and Proof" series (modules 60 to 69).
 *
 * Same conventions as widgets.js: each widget is a Markdown-in-HTML container
 * that reads correctly with JavaScript off, init runs on Material's document$
 * (so instant navigation works), and data-ready guards against double init.
 * Authoring syntax: STYLE.md, "Crypto series components (modules 60-69)".
 *
 *   .ladder       message ladder: two lanes, optional observer lane and reveal
 *   .barchart     horizontal bars drawn from a Markdown table (linear or log)
 *   .matrix       policy matrix: state words, legend, tap a row for its source
 *   .mosca        Mosca slider: X + Y against your assumption Z
 *   .cryptobench  real Web Crypto demos, with captured Rocky output as fallback
 */

(function () {
  "use strict";

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }

  function children(root, selector) {
    return Array.prototype.filter.call(root.children, function (c) {
      return c.matches(selector);
    });
  }

  function once(root, name) {
    if (root.dataset.ready === name) return false;
    root.dataset.ready = name;
    return true;
  }

  function button(cls, text) {
    var b = el("button", cls, text);
    b.type = "button";
    return b;
  }

  var uidN = 0;
  function uid(prefix) { return "cw-" + prefix + "-" + ++uidN; }

  function num(text) {
    var v = parseFloat(String(text == null ? "" : text).replace(/[,\s  ]/g, ""));
    return isFinite(v) ? v : null;
  }

  function fmt(v) { return Number(v).toLocaleString("en-US"); }

  /* ----------------------------------------------------------- message ladder */

  function initLadder(root) {
    if (!once(root, "ladder")) return;
    var items = children(root, ".msg, .divider");
    if (!items.length) return;
    var left = root.dataset.left || "Client";
    var right = root.dataset.right || "Server";
    var observer = root.getAttribute("data-observer");
    var reveal = root.hasAttribute("data-reveal");
    if (observer !== null) root.classList.add("ladder--observer");

    var head = el("div", "ladder__head");
    head.setAttribute("aria-hidden", "true");
    head.append(el("span", "ladder__lane", left), el("span", "ladder__lane", observer || ""), el("span", "ladder__lane", right));

    var list = el("ol", "ladder__rows");
    var rows = items.map(function (item) {
      var li = el("li", "ladder__row");
      if (item.classList.contains("divider")) {
        li.classList.add("ladder__row--divider");
        li.append(el("span", "ladder__divider", item.dataset.label || ""));
        item.remove();
        return li;
      }
      var dir = item.dataset.dir === "left" || item.dataset.dir === "both" ? item.dataset.dir : "right";
      li.dataset.dir = dir;
      var arrow = el("div", "ladder__arrow");
      arrow.append(el("span", "ladder__dir",
        dir === "right" ? left + " to " + right + ": " : dir === "left" ? right + " to " + left + ": " : "Both sides: "));
      arrow.append(el("span", "ladder__label", item.dataset.label || ""));
      if (item.hasAttribute("data-lock")) { li.classList.add("is-lock"); arrow.append(" ", el("span", "ladder__badge ladder__badge--lock", "encrypted")); }
      if (item.hasAttribute("data-fail")) { li.classList.add("is-fail"); arrow.append(" ", el("span", "ladder__badge ladder__badge--fail", "refused")); }
      var track = el("span", "ladder__track");
      track.setAttribute("aria-hidden", "true");
      li.append(arrow, track);
      if (observer !== null && item.dataset.seen) {
        var seen = el("p", "ladder__seen");
        seen.append(el("strong", null, (observer || "Observer") + ": "), document.createTextNode(item.dataset.seen));
        li.append(seen);
      }
      item.classList.add("ladder__note");
      li.append(item);
      return li;
    });
    rows.forEach(function (r) { list.appendChild(r); });
    if (root.dataset.title) root.append(el("p", "ladder__title", root.dataset.title));
    root.append(head, list);
    if (!reveal) return;

    root.classList.add("ladder--reveal");
    var msgs = [];
    rows.forEach(function (r, i) { if (!r.classList.contains("ladder__row--divider")) msgs.push(i); });
    var caption = el("div", "ladder__caption");
    caption.setAttribute("aria-live", "polite");
    var controls = el("div", "ladder__controls");
    var prev = button("stepper__btn", "← Back");
    var count = el("span", "stepper__count");
    var all = button("stepper__btn", "Show all");
    var next = button("stepper__btn stepper__btn--primary", "Next →");
    controls.append(prev, count, all, next);
    root.append(caption, controls);
    var shown = 1;

    function render() {
      var allShown = shown >= msgs.length;
      var lastRow = allShown ? rows.length - 1 : msgs[shown - 1];
      rows.forEach(function (r, i) {
        r.hidden = i > lastRow;
        r.inert = i > lastRow;
        r.classList.toggle("is-current", !allShown && i === lastRow);
      });
      root.classList.toggle("is-all", allShown);
      count.textContent = Math.min(shown, msgs.length) + " / " + msgs.length;
      caption.textContent = "";
      if (!allShown) {
        var note = rows[lastRow].querySelector(".ladder__note");
        caption.append(el("strong", null, rows[lastRow].querySelector(".ladder__arrow").textContent + ". "));
        Array.prototype.forEach.call(note.childNodes, function (n) { caption.appendChild(n.cloneNode(true)); });
      } else {
        caption.textContent = "All messages shown. Each note is under its message.";
      }
      prev.disabled = shown <= 1;
      next.disabled = all.disabled = allShown;
    }
    function go(n) { shown = Math.max(1, Math.min(msgs.length, n)); render(); }
    prev.addEventListener("click", function () { go(shown - 1); });
    next.addEventListener("click", function () { go(shown + 1); });
    all.addEventListener("click", function () { go(msgs.length); });
    root.tabIndex = 0;
    root.addEventListener("keydown", function (e) {
      if (e.target.closest("input, textarea, select")) return;
      if (e.key === "ArrowRight") { go(shown + 1); e.preventDefault(); }
      if (e.key === "ArrowLeft") { go(shown - 1); e.preventDefault(); }
    });
    render();
  }

  /* --------------------------------------------------------------- bar chart */

  function initBarchart(root) {
    if (!once(root, "barchart")) return;
    var table = root.querySelector("table");
    if (!table || !table.tBodies.length) return;
    var holder = table.closest(".md-typeset__scrollwrap") || table;
    var heads = Array.prototype.map.call(table.tHead ? table.tHead.rows[0].cells : [], function (c) { return c.textContent.trim(); });
    var rows = Array.prototype.slice.call(table.tBodies[0].rows, 0, 12).map(function (tr) {
      var c = tr.cells;
      var over = c[3] ? c[3].textContent.trim() : "";
      return {
        label: c[0].textContent.trim(),
        text: c[1] ? c[1].textContent.trim() : "",
        v: c[1] ? num(c[1].textContent) : null,
        kind: c[2] ? c[2].textContent.trim().toLowerCase() : "",
        over: over,
        ov: num(over)
      };
    });
    var log = root.dataset.scale === "log";
    var marks = (root.dataset.mark || "").split(";").map(function (m) {
      var p = m.split("|");
      return { v: num(p[0]), label: (p[1] || "").trim() };
    }).filter(function (m) { return m.v != null; });
    var max = num(root.dataset.max) || Math.max.apply(null, rows.map(function (r) { return Math.max(r.v || 0, r.ov || 0); })
      .concat(marks.map(function (m) { return m.v; }), [1]));
    function frac(v) {
      if (v == null || v <= 0) return 0;
      var f = log ? (v <= 1 ? 0 : Math.log(v) / Math.log(max)) : v / max;
      return Math.max(0, Math.min(1, f));
    }

    var fig = el("div", "barchart__fig");
    fig.setAttribute("aria-hidden", "true");
    var plot = el("div", "barchart__plot");
    var overlay = el("div", "barchart__overlay");
    overlay.style.gridRow = "1 / " + (rows.length + 1);
    if (log) {
      for (var d = 10; d < max; d *= 10) {
        var g = el("span", "barchart__grid");
        g.style.setProperty("--v", frac(d));
        overlay.append(g);
      }
    }
    marks.forEach(function (m) {
      var line = el("span", "barchart__mark");
      line.style.setProperty("--v", frac(m.v));
      overlay.append(line);
    });
    plot.append(overlay);
    rows.forEach(function (r, i) {
      var lab = el("span", "barchart__label", r.label);
      var track = el("span", "barchart__track");
      lab.style.gridRow = track.style.gridRow = String(i + 1);
      var bar = el("span", "barchart__bar");
      bar.dataset.kind = r.kind;
      bar.style.setProperty("--v", Math.max(frac(r.v), r.v ? 0.006 : 0));
      track.append(bar, el("span", "barchart__val", r.v != null ? fmt(r.v) : r.text));
      if (r.over) {
        var ob = el("span", "barchart__over" + (r.ov == null ? " barchart__over--word" : ""));
        ob.style.setProperty("--o", r.ov == null ? 0 : frac(r.ov));
        track.append(ob, el("span", "barchart__overval", "→ " + (r.ov != null ? fmt(r.ov) : r.over)));
      }
      plot.append(lab, track);
    });
    if (marks.length) {
      var ml = el("div", "barchart__marklabels");
      ml.style.gridRow = String(rows.length + 1);
      ml.style.setProperty("--n", marks.length);
      marks.forEach(function (m, i) {
        var t = el("span", "barchart__marklabel", m.label + " (" + fmt(m.v) + ")");
        t.style.setProperty("--v", frac(m.v));
        t.style.setProperty("--i", i);
        if (frac(m.v) > 0.6) t.classList.add("is-right");
        ml.append(t);
      });
      plot.append(ml);
    }
    if (root.dataset.title) fig.append(el("p", "barchart__title", root.dataset.title));
    fig.append(plot);
    var unit = root.dataset.unit ? "Unit: " + root.dataset.unit + ". " : "";
    fig.append(el("p", "barchart__caption", unit + (log ? "Log scale: each faint grid line is ten times the last." : "Linear scale.")
      + (marks.length ? " Dashed lines are reference marks." : "")));

    var tableBox = el("div", "barchart__table crypto-sr");
    tableBox.append(holder);
    var bar = el("div", "barchart__controls");
    var showNums = button("stepper__btn", "Show the numbers");
    showNums.setAttribute("aria-expanded", "false");
    showNums.addEventListener("click", function () {
      var open = tableBox.classList.toggle("crypto-sr");
      showNums.setAttribute("aria-expanded", open ? "false" : "true");
      showNums.textContent = open ? "Show the numbers" : "Hide the numbers";
    });
    var live = el("p", "barchart__live crypto-sr");
    live.setAttribute("aria-live", "polite");
    if (root.dataset.overlay && rows.some(function (r) { return r.over; })) {
      var ovBtn = button("stepper__btn", root.dataset.overlay);
      ovBtn.setAttribute("aria-pressed", "false");
      ovBtn.addEventListener("click", function () {
        var on = root.classList.toggle("is-over");
        ovBtn.setAttribute("aria-pressed", on ? "true" : "false");
        live.textContent = on
          ? (heads[3] || root.dataset.overlay) + ": " + rows.filter(function (r) { return r.over; })
            .map(function (r) { return r.label + " " + r.over; }).join("; ") + "."
          : "Showing the values without the overlay.";
      });
      bar.append(ovBtn);
    }
    bar.append(showNums);
    root.append(fig, bar, live, tableBox);
  }

  /* ----------------------------------------------------------- policy matrix */

  var STATES = { preferred: "Preferred", allowed: "Allowed", deprioritised: "Deprioritised", "opt-in": "Opt-in", off: "Off", "n/a": "n/a" };

  function initMatrix(root) {
    if (!once(root, "matrix")) return;
    var table = root.querySelector("table");
    if (!table || !table.tBodies.length) return;
    var heads = table.tHead ? Array.prototype.slice.call(table.tHead.rows[0].cells) : [];
    var ncols = heads.length;
    var seen = {};
    var norm = function (t) { return t.replace(/\s+/g, " ").trim().toLowerCase(); };
    var src = root.querySelector(".matrix__src");
    var map = {};
    if (src) {
      Array.prototype.forEach.call(src.querySelectorAll("li"), function (li) {
        var s = li.querySelector("strong");
        if (s) map[norm(s.textContent)] = li;
      });
    }
    var used = 0;
    Array.prototype.slice.call(table.tBodies[0].rows).forEach(function (tr) {
      var cells = Array.prototype.slice.call(tr.cells);
      cells[0].setAttribute("role", "rowheader");
      cells.slice(1).forEach(function (td) {
        var word = norm(td.textContent.split(",")[0]);
        if (word === "deprioritized") word = "deprioritised";
        if (STATES[word]) { td.dataset.state = word === "n/a" ? "na" : word; seen[word] = true; }
        else if (window.console) console.warn("matrix: unknown state word", td.textContent.trim());
      });
      var key = norm(cells[0].textContent);
      var li = map[key];
      if (!li) {
        if (window.console) console.warn("matrix: no source item for row", cells[0].textContent.trim());
        return;
      }
      used++;
      var id = uid("src");
      var detail = el("tr", "matrix__detail");
      detail.id = id;
      detail.hidden = true;
      var td = el("td");
      td.colSpan = ncols || cells.length;
      while (li.firstChild) td.appendChild(li.firstChild);
      li.remove();
      detail.appendChild(td);
      tr.after(detail);
      var b = button("matrix__rowbtn");
      b.setAttribute("aria-expanded", "false");
      b.setAttribute("aria-controls", id);
      while (cells[0].firstChild) b.appendChild(cells[0].firstChild);
      b.append(el("span", "crypto-sr", ", show source"));
      var chev = el("span", "matrix__chev", "▸");
      chev.setAttribute("aria-hidden", "true");
      b.append(chev);
      cells[0].appendChild(b);
      b.addEventListener("click", function () {
        var open = detail.hidden;
        detail.hidden = !open;
        b.setAttribute("aria-expanded", open ? "true" : "false");
        tr.classList.toggle("is-open", open);
      });
    });
    if (src && used && !src.querySelector("li")) src.hidden = true;

    var top = el("div", "matrix__top");
    if (root.dataset.title) top.append(el("p", "matrix__title", root.dataset.title));
    var legend = el("ul", "matrix__legend");
    legend.setAttribute("aria-label", "Legend");
    Object.keys(STATES).forEach(function (k) {
      if (!seen[k]) return;
      var it = el("li", null, STATES[k]);
      it.dataset.state = k === "n/a" ? "na" : k;
      legend.append(it);
    });
    top.append(legend);
    if (used) top.append(el("p", "matrix__hint", "Tap a row name to see where its values come from."));
    if (root.hasAttribute("data-pick") && heads.length > 2) {
      var pick = el("div", "matrix__pick");
      pick.setAttribute("role", "group");
      pick.setAttribute("aria-label", "Choose one column to show");
      pick.append(el("span", "matrix__pick-k", "Show:"));
      var btns = heads.slice(1).map(function (h, j) {
        var b = button("matrix__pickbtn", h.textContent.trim());
        b.addEventListener("click", function () { choose(j + 2); });
        pick.append(b);
        return b;
      });
      var choose = function (n) {
        table.dataset.show = n;
        btns.forEach(function (b, j) { b.setAttribute("aria-pressed", j + 2 === n ? "true" : "false"); });
      };
      choose(2);
      top.append(pick);
    }
    root.insertBefore(top, root.firstChild);
  }

  /* ------------------------------------------------------------ Mosca slider */

  function initMosca(root) {
    if (!once(root, "mosca")) return;
    var max = Math.max(5, parseInt(root.dataset.max, 10) || 40);
    var v = {
      x: clamp(parseInt(root.dataset.x, 10) || 0),
      y: clamp(parseInt(root.dataset.y, 10) || 0),
      z: clamp(parseInt(root.dataset.z, 10) || 0)
    };
    function clamp(n) { return Math.max(0, Math.min(max, isFinite(n) ? n : 0)); }

    var worked = document.createElement("details");
    worked.className = "mosca__worked";
    worked.append(el("summary", null, "Worked example"));
    while (root.firstChild) worked.appendChild(root.firstChild);

    var inputs = el("div", "mosca__inputs");
    var defs = [
      ["x", "X: how long the data must stay secret"],
      ["y", "Y: how long your migration takes"],
      ["z", "Z: years until a large quantum computer (your assumption, not a prediction)"]
    ];
    var fields = {};
    defs.forEach(function (d) {
      var row = el("div", "mosca__row");
      var id = uid("mosca-" + d[0]);
      var label = el("label", "mosca__label", d[1]);
      label.htmlFor = id;
      var range = el("input", "mosca__range");
      range.type = "range";
      range.id = id;
      range.min = 0;
      range.max = max;
      range.step = 1;
      var box = el("input", "mosca__num");
      box.type = "number";
      box.min = 0;
      box.max = max;
      box.inputMode = "numeric";
      box.setAttribute("aria-label", d[1] + ", in years");
      row.append(label, range, box, el("span", "mosca__unit", "years"));
      inputs.append(row);
      fields[d[0]] = [range, box];
      range.addEventListener("input", function () { set(d[0], range.value); });
      box.addEventListener("input", function () { if (box.value !== "") set(d[0], box.value); });
    });

    var presets = el("div", "mosca__presets");
    (root.dataset.presets || "").split("|").forEach(function (p) {
      var m = p.match(/^(.+):(\d+),(\d+)$/);
      if (!m) return;
      var b = button("stepper__btn", m[1].trim());
      b.addEventListener("click", function () { v.x = clamp(+m[2]); v.y = clamp(+m[3]); render(); });
      presets.append(b);
    });

    var draw = el("div", "mosca__draw");
    draw.setAttribute("aria-hidden", "true");
    var yBar = el("span", "mosca__bar mosca__bar--y");
    var xBar = el("span", "mosca__bar mosca__bar--x");
    var exp = el("span", "mosca__bar mosca__bar--exposed");
    var zMark = el("span", "mosca__z");
    var axis = el("div", "mosca__axis");
    draw.append(yBar, xBar, exp, zMark, axis);
    var out = el("output", "mosca__verdict");
    out.setAttribute("role", "status");
    root.append(inputs);
    if (presets.children.length) root.append(presets);
    root.append(draw, out, worked);

    var timer;
    function set(k, val) { v[k] = clamp(parseInt(val, 10)); render(); }
    function render() {
      ["x", "y", "z"].forEach(function (k) {
        fields[k][0].value = v[k];
        fields[k][0].setAttribute("aria-valuetext", v[k] + " years");
        if (document.activeElement !== fields[k][1]) fields[k][1].value = v[k];
      });
      var end = v.x + v.y;
      var scale = Math.max(max, end);
      var exposed = Math.min(v.x, Math.max(0, end - v.z));
      var pct = function (n) { return (n / scale) * 100 + "%"; };
      yBar.style.left = "0";
      yBar.style.width = pct(v.y);
      yBar.textContent = v.y ? "Y " + v.y : "";
      xBar.style.left = pct(v.y);
      xBar.style.width = pct(v.x);
      xBar.textContent = v.x ? "X " + v.x : "";
      exp.style.left = pct(end - exposed);
      exp.style.width = pct(exposed);
      exp.textContent = exposed ? "exposed for " + exposed + " years" : "";
      zMark.style.left = pct(Math.min(v.z, scale));
      zMark.textContent = "Z " + v.z + ": your assumption";
      axis.textContent = "";
      [0, Math.round(scale / 2), scale].forEach(function (t) {
        var s = el("span", null, t === 0 ? "now" : t + " years");
        s.style.left = pct(t);
        axis.append(s);
      });
      clearTimeout(timer);
      timer = setTimeout(function () {
        out.textContent = exposed
          ? "X + Y = " + end + " years, which is more than Z = " + v.z + ". Data sent today over a classical-only link would be readable for the last "
            + exposed + " of its " + v.x + " years of required secrecy, if your Z is right."
          : "X + Y = " + end + " years, which is not more than Z = " + v.z + ". On these assumptions the data's secrecy ends before Z. Nobody knows Z, so test a smaller one too.";
      }, 250);
    }
    render();
  }

  /* ------------------------------------------------------------ crypto bench */

  var DEMO_KEY = new Uint8Array([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]);
  var DEMO_IV = new Uint8Array(16);
  var enc = new TextEncoder();
  function hex(buf) {
    return Array.prototype.map.call(new Uint8Array(buf), function (b) { return ("0" + b.toString(16)).slice(-2); }).join("");
  }
  function b64(bytes) {
    var s = "";
    bytes.forEach(function (b) { s += String.fromCharCode(b); });
    return btoa(s);
  }
  function xor(a, b) {
    var n = Math.min(a.length, b.length), r = new Uint8Array(n);
    for (var i = 0; i < n; i++) r[i] = a[i] ^ b[i];
    return r;
  }
  function printable(bytes) {
    return Array.prototype.map.call(bytes, function (b) { return b >= 32 && b < 127 ? String.fromCharCode(b) : "·"; }).join("");
  }
  function aes(name) { return crypto.subtle.importKey("raw", DEMO_KEY, { name: name }, false, ["encrypt", "decrypt"]); }

  function initBench(root) {
    if (!once(root, "bench")) return;
    var mode = root.dataset.mode;
    var head = el("p", "bench__title", root.dataset.title || "Try it in your browser");
    var live = el("div", "bench__live");
    var foot = el("p", "bench__foot", "Runs in your browser. Nothing is sent anywhere. Real keys belong on your VM, never in a web page.");
    var captured = el("div", "bench__captured");
    while (root.firstChild) captured.appendChild(root.firstChild);
    if (captured.childNodes.length) captured.insertBefore(el("p", "bench__k", "Same idea on Rocky (captured output):"), captured.firstChild);
    root.append(head, live, foot, captured);
    if (!(window.isSecureContext && window.crypto && crypto.subtle && window.TextEncoder)) {
      live.append(el("p", "bench__note", "The live demo needs a secure (https) page. The commands below give the same result on your VM."));
      return;
    }
    var builders = { encode: benchEncode, hash: benchHash, hmac: benchHmac, "ctr-reuse": benchCtr, "gcm-tamper": benchGcm };
    if (!builders[mode]) { live.append(el("p", "bench__note", "Unknown bench mode: " + mode)); return; }
    builders[mode](root, live);
  }

  function field(live, label, value) {
    var id = uid("bench");
    var l = el("label", "bench__label", label);
    l.htmlFor = id;
    var i = el("input", "bench__input");
    i.id = id;
    i.value = value || "";
    i.setAttribute("autocomplete", "off");
    i.setAttribute("autocapitalize", "off");
    i.setAttribute("autocorrect", "off");
    i.spellcheck = false;
    live.append(l, i);
    return i;
  }
  function output(live, label) {
    var row = el("div", "bench__row");
    row.append(el("span", "bench__k", label));
    var o = el("output", "bench__out");
    o.setAttribute("aria-live", "polite");
    row.append(o);
    live.append(row);
    return o;
  }
  function debounce(fn) {
    var t;
    return function () { clearTimeout(t); t = setTimeout(fn, 150); };
  }
  function grouped(h) { return h.replace(/(.{8})(?=.)/g, "$1 "); }

  function benchEncode(root, live) {
    var a = field(live, "Text", root.dataset.a);
    var o64 = output(live, "Base64 (encoding)");
    var ohex = output(live, "Hex (encoding)");
    var osha = output(live, "SHA-256 (hash)");
    var bar = el("div", "bench__controls");
    var dec = button("stepper__btn", "Decode the Base64");
    var nob = button("stepper__btn", "Decode the hash");
    nob.disabled = true;
    var said = el("p", "bench__note", "");
    said.setAttribute("aria-live", "polite");
    bar.append(dec, nob, el("span", "bench__note", "There is no way back from a hash."));
    live.append(bar, said);
    dec.addEventListener("click", function () {
      try {
        var bin = atob(o64.textContent);
        var bytes = Uint8Array.from(bin, function (c) { return c.charCodeAt(0); });
        said.textContent = "Decoded: " + new TextDecoder().decode(bytes);
      } catch (e) { said.textContent = "That is not valid Base64."; }
    });
    var run = function () {
      var bytes = enc.encode(a.value);
      o64.textContent = b64(bytes);
      ohex.textContent = hex(bytes);
      crypto.subtle.digest("SHA-256", bytes).then(function (d) { osha.textContent = hex(d); });
    };
    a.addEventListener("input", debounce(run));
    run();
  }

  function benchHash(root, live) {
    var a = field(live, "Input A", root.dataset.a);
    var b = field(live, "Input B", root.dataset.b);
    var idS = uid("bench");
    var ls = el("label", "bench__label", "Hash");
    ls.htmlFor = idS;
    var sel = el("select", "bench__input");
    sel.id = idS;
    ["SHA-256", "SHA-384", "SHA-512"].forEach(function (n) { sel.append(el("option", null, n)); });
    live.append(ls, sel);
    var count = el("p", "bench__count");
    count.setAttribute("aria-live", "polite");
    live.append(count);
    var oa = output(live, "Digest of A");
    var ob = output(live, "Digest of B");
    live.append(el("p", "bench__note", "Web Crypto has no SHA-3: run sha3-256 on your VM for that one."));
    oa.removeAttribute("aria-live");
    ob.removeAttribute("aria-live");
    var run = function () {
      Promise.all([crypto.subtle.digest(sel.value, enc.encode(a.value)), crypto.subtle.digest(sel.value, enc.encode(b.value))]).then(function (d) {
        var ha = hex(d[0]), hb = hex(d[1]), diff = 0;
        oa.textContent = grouped(ha);
        ob.textContent = "";
        for (var i = 0; i < hb.length; i++) {
          if (i && i % 8 === 0) ob.append(" ");
          if (ha[i] !== hb[i]) { diff++; ob.append(el("mark", null, hb[i])); } else ob.append(hb[i]);
        }
        count.textContent = diff + " of " + hb.length + " hex characters differ.";
      });
    };
    var d = debounce(run);
    a.addEventListener("input", d);
    b.addEventListener("input", d);
    sel.addEventListener("change", run);
    run();
  }

  function benchHmac(root, live) {
    var keys = (root.dataset.keys || "keyA|keyB").split("|");
    var m = field(live, "Message", root.dataset.a);
    var ka = field(live, "Key A", keys[0]);
    var kb = field(live, "Key B", keys[1] || "");
    var oa = output(live, "HMAC-SHA256 with key A");
    var ob = output(live, "HMAC-SHA256 with key B");
    var tag = function (k) {
      return crypto.subtle.importKey("raw", enc.encode(k || "\0"), { name: "HMAC", hash: "SHA-256" }, false, ["sign"])
        .then(function (key) { return crypto.subtle.sign("HMAC", key, enc.encode(m.value)); });
    };
    var run = function () {
      Promise.all([tag(ka.value), tag(kb.value)]).then(function (t) { oa.textContent = hex(t[0]); ob.textContent = hex(t[1]); });
    };
    var d = debounce(run);
    [m, ka, kb].forEach(function (i) { i.addEventListener("input", d); });
    run();
  }

  function benchCtr(root, live) {
    live.append(el("p", "bench__note", "Demo key, public on purpose: 000102030405060708090a0b0c0d0e0f. Counter starts at zero."));
    var p1 = field(live, "Message 1", root.dataset.a);
    var p2 = field(live, "Message 2", root.dataset.b);
    var fresh = el("input");
    fresh.type = "checkbox";
    fresh.id = uid("bench");
    var fl = el("label", "bench__toggle");
    fl.htmlFor = fresh.id;
    fl.append(fresh, document.createTextNode(" Use a fresh nonce for message 2"));
    live.append(fl);
    var o1 = output(live, "C1 (hex)");
    var o2 = output(live, "C2 (hex)");
    var ox = output(live, "C1 XOR C2 (hex)");
    var guess = field(live, "Your guess of message 1", root.dataset.a);
    var orec = output(live, "C1 XOR C2 XOR guess, read as text");
    var run = function () {
      var iv2 = new Uint8Array(16);
      if (fresh.checked) iv2[0] = 0x80;
      aes("AES-CTR").then(function (key) {
        return Promise.all([
          crypto.subtle.encrypt({ name: "AES-CTR", counter: DEMO_IV, length: 64 }, key, enc.encode(p1.value)),
          crypto.subtle.encrypt({ name: "AES-CTR", counter: iv2, length: 64 }, key, enc.encode(p2.value))
        ]);
      }).then(function (c) {
        var c1 = new Uint8Array(c[0]), c2 = new Uint8Array(c[1]), x = xor(c1, c2);
        o1.textContent = hex(c1);
        o2.textContent = hex(c2);
        ox.textContent = hex(x);
        orec.textContent = printable(xor(x, enc.encode(guess.value)));
      });
    };
    var d = debounce(run);
    [p1, p2, guess].forEach(function (i) { i.addEventListener("input", d); });
    fresh.addEventListener("change", run);
    run();
  }

  function benchGcm(root, live) {
    live.append(el("p", "bench__note", "Demo key, public on purpose: 000102030405060708090a0b0c0d0e0f. Fixed nonce, for the demo only."));
    var p = field(live, "Message", root.dataset.a);
    var bytesBox = el("div", "bench__bytes");
    bytesBox.setAttribute("role", "group");
    bytesBox.setAttribute("aria-label", "Ciphertext and tag bytes. Activate a byte to flip one bit.");
    live.append(el("p", "bench__k", "Ciphertext, then the 16-byte tag. Tap a byte to flip one bit:"), bytesBox);
    var bar = el("div", "bench__controls");
    var decBtn = button("stepper__btn stepper__btn--primary", "Decrypt");
    var reset = button("stepper__btn", "Undo flips");
    bar.append(decBtn, reset);
    live.append(bar);
    var res = output(live, "Result");
    var iv = DEMO_IV.slice(0, 12);
    var ct = new Uint8Array(0);
    var orig = ct;
    var draw = function () {
      bytesBox.textContent = "";
      var tagStart = ct.length - 16;
      Array.prototype.forEach.call(ct, function (b, i) {
        var v = ("0" + b.toString(16)).slice(-2);
        var btn = button("bench__byte" + (i >= tagStart ? " is-tag" : "") + (b !== orig[i] ? " is-flipped" : ""), v);
        btn.setAttribute("aria-label", "byte " + (i + 1) + (i >= tagStart ? " (tag)" : "") + ", value " + v + ", flip");
        btn.addEventListener("click", function () {
          ct[i] ^= 1;
          draw();
          var again = bytesBox.children[i];
          if (again) again.focus();
          res.textContent = "Byte " + (i + 1) + " flipped. Press Decrypt.";
        });
        bytesBox.append(btn);
      });
    };
    var encrypt = function () {
      aes("AES-GCM").then(function (key) {
        return crypto.subtle.encrypt({ name: "AES-GCM", iv: iv }, key, enc.encode(p.value));
      }).then(function (c) {
        orig = new Uint8Array(c);
        ct = orig.slice();
        draw();
        res.textContent = "";
      });
    };
    decBtn.addEventListener("click", function () {
      aes("AES-GCM").then(function (key) {
        return crypto.subtle.decrypt({ name: "AES-GCM", iv: iv }, key, ct);
      }).then(function (pt) {
        res.textContent = "Accepted: the tag matched. Plaintext: " + new TextDecoder().decode(pt);
      }, function () {
        res.textContent = "Rejected: the tag did not match. Nothing was decrypted.";
      });
    });
    reset.addEventListener("click", function () { ct = orig.slice(); draw(); res.textContent = ""; });
    p.addEventListener("input", debounce(encrypt));
    encrypt();
  }

  /* ------------------------------------------------------------------- boot */

  function init() {
    document.querySelectorAll(".ladder").forEach(initLadder);
    document.querySelectorAll(".barchart").forEach(initBarchart);
    document.querySelectorAll(".matrix").forEach(initMatrix);
    document.querySelectorAll(".mosca").forEach(initMosca);
    document.querySelectorAll(".cryptobench").forEach(initBench);
  }

  if (typeof window.document$ !== "undefined" && window.document$.subscribe) {
    window.document$.subscribe(init);
  } else if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
