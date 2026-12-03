// Tiny dependency-free SVG charts: a multi-series line chart with a crosshair
// tooltip, and a horizontal bar chart with per-bar tooltips. Charts size
// themselves to their container and redraw when it resizes. All text that
// could come from user data goes in via textContent, never innerHTML.

const SVG_NS = "http://www.w3.org/2000/svg";
const FONT = '12px Roboto, "Google Sans Text", -apple-system, "Segoe UI", Arial, sans-serif';

let measureCtx;
function textWidth(str) {
  measureCtx ||= document.createElement("canvas").getContext("2d");
  measureCtx.font = FONT;
  return measureCtx.measureText(String(str)).width;
}

function svgEl(tag, attrs = {}, parent) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  if (parent) parent.appendChild(el);
  return el;
}

function svgText(parent, x, y, str, attrs = {}) {
  const t = svgEl("text", { x, y, ...attrs }, parent);
  t.textContent = str;
  return t;
}

// Clean axis ticks: 0..max split into roughly `count` steps of 1/2/5 x 10^n.
function niceTicks(max, count = 4) {
  if (!(max > 0)) return [0, 1];
  const raw = max / count;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw);
  const ticks = [];
  for (let v = 0; v <= max + step * 0.001; v += step) ticks.push(+v.toFixed(6));
  if (ticks[ticks.length - 1] < max) ticks.push(+(ticks[ticks.length - 1] + step).toFixed(6));
  return ticks;
}

// ---------- Tooltip ----------

function makeTooltip(wrap) {
  const tip = document.createElement("div");
  tip.className = "viz-tip";
  tip.setAttribute("role", "status");
  tip.hidden = true;
  wrap.appendChild(tip);
  return {
    show(x, y, title, rows) {
      tip.replaceChildren();
      const head = document.createElement("div");
      head.className = "viz-tip-title";
      head.textContent = title;
      tip.appendChild(head);
      rows.forEach((r) => {
        const row = document.createElement("div");
        row.className = "viz-tip-row";
        if (r.color) {
          const key = document.createElement("i");
          key.className = r.key === "box" ? "viz-key-box" : "viz-key-line";
          key.style.background = r.color;
          row.appendChild(key);
        }
        const val = document.createElement("b");
        val.textContent = r.value;
        row.appendChild(val);
        if (r.label) {
          const lab = document.createElement("span");
          lab.textContent = r.label;
          row.appendChild(lab);
        }
        tip.appendChild(row);
      });
      tip.hidden = false;
      const ww = wrap.clientWidth;
      const tw = tip.offsetWidth;
      let left = x + 14;
      if (left + tw > ww - 4) left = x - tw - 14;
      tip.style.left = `${Math.max(4, left)}px`;
      tip.style.top = `${Math.max(0, y - tip.offsetHeight / 2)}px`;
    },
    hide() {
      tip.hidden = true;
    },
  };
}

// ---------- Resize handling ----------

const observed = new WeakMap();
const ro = typeof ResizeObserver !== "undefined"
  ? new ResizeObserver((entries) => {
      for (const entry of entries) {
        const rec = observed.get(entry.target);
        if (!rec) continue;
        const w = Math.round(entry.contentRect.width);
        if (w && w !== rec.width) {
          rec.width = w;
          rec.draw();
        }
      }
    })
  : null;

const tracked = new Set();

function mount(el, draw) {
  // Views re-render wholesale, so drop observers for charts that have left the page.
  tracked.forEach((old) => {
    if (!old.isConnected) {
      ro?.unobserve(old);
      tracked.delete(old);
    }
  });
  const rec = { width: el.clientWidth, draw: () => draw(el.clientWidth) };
  observed.set(el, rec);
  tracked.add(el);
  ro?.observe(el);
  rec.draw();
}

// ---------- Legend ----------

export function legendHtml(items) {
  // items: [{label, color, kind: "line"|"box"}]; labels are trusted app strings.
  return `<div class="viz-legend">${items
    .map((i) => `<span><i class="${i.kind === "box" ? "viz-key-box" : "viz-key-line"}" style="background:${i.color}"></i>${i.label}</span>`)
    .join("")}</div>`;
}

// ---------- Line chart ----------

/**
 * opts: {
 *   labels: string[]                      x categories (e.g. week labels)
 *   tooltipTitles?: string[]              fuller label per x for the tooltip
 *   series: [{ name, color, values: (number|null)[] }]
 *   format?: (v) => string                value formatter
 *   yMax?: number                         fixed top of scale (e.g. 100 for %)
 *   target?: { value, label }             horizontal reference line
 *   height?: number
 *   ariaLabel: string
 * }
 */
export function lineChart(el, opts) {
  const fmt = opts.format || ((v) => String(Math.round(v)));
  const n = opts.labels.length;
  el.classList.add("viz");

  mount(el, (W) => {
    el.replaceChildren();
    if (!W) return;
    const H = opts.height || 220;
    const all = opts.series.flatMap((s) => s.values).filter((v) => v != null);
    const ticks = niceTicks(opts.yMax ?? Math.max(1, ...all, opts.target?.value ?? 0));
    const yTop = ticks[ticks.length - 1];

    // End labels need room on the right; drop them on narrow charts (legend + tooltip carry identity).
    const endLabels = opts.series.map((s) => {
      const last = [...s.values].reverse().find((v) => v != null);
      return last == null ? "" : fmt(last);
    });
    const showEnd = W >= 420;
    const padR = showEnd ? Math.max(...endLabels.map(textWidth)) + 16 : 10;
    const padL = Math.max(...ticks.map((t) => textWidth(fmt(t)))) + 10;
    const padT = 10;
    const padB = 26;
    const pw = Math.max(10, W - padL - padR);
    const ph = H - padT - padB;
    const x = (i) => padL + (n === 1 ? pw / 2 : (i / (n - 1)) * pw);
    const y = (v) => padT + ph - (v / yTop) * ph;

    const svg = svgEl("svg", { width: W, height: H, viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": opts.ariaLabel, tabindex: "0", class: "viz-svg" }, el);

    // Grid + y ticks
    ticks.forEach((t) => {
      svgEl("line", { x1: padL, x2: padL + pw, y1: y(t), y2: y(t), class: t === 0 ? "viz-baseline" : "viz-grid" }, svg);
      svgText(svg, padL - 8, y(t) + 4, fmt(t), { class: "viz-tick", "text-anchor": "end" });
    });

    // X labels, thinned so they never collide
    const every = Math.max(1, Math.ceil(n / Math.max(1, Math.floor(pw / 52))));
    opts.labels.forEach((lab, i) => {
      if ((n - 1 - i) % every !== 0) return;
      svgText(svg, x(i), H - 8, lab, { class: "viz-tick", "text-anchor": "middle" });
    });

    // Target reference line
    if (opts.target) {
      const ty = y(opts.target.value);
      // Unlabelled in the plot (a label here collides with data near the target);
      // the card subtitle names it and the tooltip repeats it.
      svgEl("line", { x1: padL, x2: padL + pw, y1: ty, y2: ty, class: "viz-target" }, svg);
    }

    // Lines (null values break the line) + end dots
    opts.series.forEach((s) => {
      let d = "";
      let pen = false;
      s.values.forEach((v, i) => {
        if (v == null) return (pen = false);
        d += `${pen ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`;
        pen = true;
      });
      svgEl("path", { d, fill: "none", style: `stroke:${s.color}`, "stroke-width": 2, "stroke-linejoin": "round", "stroke-linecap": "round" }, svg);
      const lastIdx = s.values.map((v, i) => (v == null ? -1 : i)).filter((i) => i >= 0).pop();
      if (lastIdx != null) svgEl("circle", { cx: x(lastIdx), cy: y(s.values[lastIdx]), r: 4, style: `fill:${s.color}`, class: "viz-dot" }, svg);
    });

    // Direct end labels (value only; the legend names the series). Skip if two would collide.
    if (showEnd) {
      const pos = opts.series
        .map((s, si) => {
          const lastIdx = s.values.map((v, i) => (v == null ? -1 : i)).filter((i) => i >= 0).pop();
          return lastIdx == null ? null : { si, x: x(lastIdx), y: y(s.values[lastIdx]) };
        })
        .filter(Boolean);
      const collide = pos.some((a, i) => pos.some((b, j) => i < j && Math.abs(a.y - b.y) < 14));
      if (!collide) pos.forEach((p) => svgText(svg, p.x + 10, p.y + 4, endLabels[p.si], { class: "viz-end-label" }));
    }

    // Crosshair layer
    const cross = svgEl("line", { y1: padT, y2: padT + ph, class: "viz-crosshair", visibility: "hidden" }, svg);
    const hoverDots = opts.series.map((s) => svgEl("circle", { r: 4, style: `fill:${s.color}`, class: "viz-dot", visibility: "hidden" }, svg));
    const tip = makeTooltip(el);
    let current = -1;

    function showAt(i) {
      current = i;
      cross.setAttribute("x1", x(i));
      cross.setAttribute("x2", x(i));
      cross.setAttribute("visibility", "visible");
      const ys = [];
      opts.series.forEach((s, si) => {
        const v = s.values[i];
        if (v == null) return hoverDots[si].setAttribute("visibility", "hidden");
        hoverDots[si].setAttribute("cx", x(i));
        hoverDots[si].setAttribute("cy", y(v));
        hoverDots[si].setAttribute("visibility", "visible");
        ys.push(y(v));
      });
      tip.show(
        x(i),
        ys.length ? Math.min(...ys) : padT + ph / 2,
        opts.tooltipTitles?.[i] || opts.labels[i],
        [
          ...opts.series.map((s) => ({ color: s.color, value: s.values[i] == null ? "—" : fmt(s.values[i]), label: s.name })),
          ...(opts.target ? [{ value: fmt(opts.target.value), label: "target" }] : []),
        ]
      );
    }
    function hide() {
      current = -1;
      cross.setAttribute("visibility", "hidden");
      hoverDots.forEach((d) => d.setAttribute("visibility", "hidden"));
      tip.hide();
    }

    const hit = svgEl("rect", { x: padL - 12, y: 0, width: pw + 24, height: H, fill: "transparent" }, svg);
    hit.addEventListener("pointermove", (e) => {
      const rect = svg.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const i = n === 1 ? 0 : Math.round(((px - padL) / pw) * (n - 1));
      showAt(Math.max(0, Math.min(n - 1, i)));
    });
    hit.addEventListener("pointerleave", hide);
    svg.addEventListener("keydown", (e) => {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      e.preventDefault();
      const next = current < 0 ? n - 1 : current + (e.key === "ArrowRight" ? 1 : -1);
      showAt(Math.max(0, Math.min(n - 1, next)));
    });
    svg.addEventListener("focus", () => showAt(n - 1));
    svg.addEventListener("blur", hide);
  });
}

// ---------- Horizontal bar chart ----------

/**
 * opts: {
 *   rows: [{ label, value, valueLabel, tooltip?: [{value,label}], target?: number }]
 *   color: string                         CSS color for the bars (single series)
 *   max?: number                          scale max (defaults to largest value/target)
 *   targetLabel?: string                  name for row targets in tooltips
 *   ariaLabel: string
 * }
 */
export function barChart(el, opts) {
  el.classList.add("viz");
  const rowH = 34;
  const thick = 14;

  mount(el, (W) => {
    el.replaceChildren();
    if (!W) return;
    const rows = opts.rows;
    const H = rows.length * rowH + 4;
    const labelW = Math.min(W * 0.4, Math.max(...rows.map((r) => textWidth(r.label))) + 12);
    const valueW = Math.max(...rows.map((r) => textWidth(r.valueLabel))) + 10;
    const x0 = labelW;
    const pw = Math.max(10, W - x0 - valueW);
    const max = opts.max ?? Math.max(1, ...rows.map((r) => Math.max(r.value || 0, r.target || 0)));
    const sx = (v) => (v / max) * pw;

    const svg = svgEl("svg", { width: W, height: H, viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": opts.ariaLabel, class: "viz-svg" }, el);
    svgEl("line", { x1: x0, x2: x0, y1: 0, y2: H, class: "viz-baseline" }, svg);
    const tip = makeTooltip(el);

    rows.forEach((r, i) => {
      const cy = i * rowH + rowH / 2 + 2;
      const g = svgEl("g", { class: "viz-bar-row", tabindex: "0", role: "img", "aria-label": `${r.label}: ${r.valueLabel}` }, svg);
      // Hit target: the whole row, not just the painted bar.
      svgEl("rect", { x: 0, y: cy - rowH / 2, width: W, height: rowH, fill: "transparent" }, g);
      svgText(g, x0 - 10, cy + 4, r.label, { class: "viz-cat-label", "text-anchor": "end" });

      const w = sx(r.value || 0);
      if (w > 0) {
        const rad = Math.min(4, w);
        const top = cy - thick / 2;
        // Square at the baseline, 4px rounded data-end.
        const d = `M${x0},${top}H${x0 + w - rad}Q${x0 + w},${top} ${x0 + w},${top + rad}V${top + thick - rad}Q${x0 + w},${top + thick} ${x0 + w - rad},${top + thick}H${x0}Z`;
        svgEl("path", { d, style: `fill:${opts.color}`, class: "viz-bar" }, g);
      }
      let labelX = x0 + w + 6;
      if (r.target) {
        const tx = x0 + sx(r.target);
        svgEl("line", { x1: tx, x2: tx, y1: cy - thick / 2 - 4, y2: cy + thick / 2 + 4, class: "viz-target-tick" }, g);
        // Keep the value clear of the target tick when the tick sits just past the bar.
        if (tx >= x0 + w && tx < labelX + textWidth(r.valueLabel) + 4) labelX = tx + 6;
      }
      svgText(g, labelX, cy + 4, r.valueLabel, { class: "viz-value-label" });

      const show = () => {
        const rect = svg.getBoundingClientRect();
        const wrapRect = el.getBoundingClientRect();
        tip.show(x0 + w, cy + (rect.top - wrapRect.top), r.label, r.tooltip || [{ value: r.valueLabel, color: opts.color, key: "box" }]);
      };
      g.addEventListener("pointerenter", show);
      g.addEventListener("pointerleave", () => tip.hide());
      g.addEventListener("focus", show);
      g.addEventListener("blur", () => tip.hide());
    });
  });
}

// ---------- Grouped column chart ----------

/**
 * opts: {
 *   labels: string[]                      x categories (e.g. week labels)
 *   tooltipTitles?: string[]
 *   series: [{ name, color, values: number[] }]   2–3 series, side by side in each group
 *   height?: number
 *   ariaLabel: string
 * }
 * Hover/focus works per group: the tooltip lists every series for that week.
 */
export function columnChart(el, opts) {
  el.classList.add("viz");
  const n = opts.labels.length;
  const k = opts.series.length;

  mount(el, (W) => {
    el.replaceChildren();
    if (!W) return;
    const H = opts.height || 220;
    const all = opts.series.flatMap((s) => s.values);
    const ticks = niceTicks(Math.max(1, ...all));
    const yTop = ticks[ticks.length - 1];
    const padL = Math.max(...ticks.map((t) => textWidth(t))) + 10;
    const padR = 4;
    const padT = 18; // room for the value labels on the latest group's caps
    const padB = 26;
    const pw = Math.max(10, W - padL - padR);
    const ph = H - padT - padB;
    const slot = pw / n;
    const gap = 2; // surface gap between the touching bars of a group
    const barW = Math.max(3, Math.min(24, (slot * 0.7 - gap * (k - 1)) / k));
    const groupW = barW * k + gap * (k - 1);
    const y = (v) => padT + ph - (v / yTop) * ph;

    const svg = svgEl("svg", { width: W, height: H, viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": opts.ariaLabel, class: "viz-svg" }, el);
    ticks.forEach((t) => {
      if (t !== 0) svgEl("line", { x1: padL, x2: padL + pw, y1: y(t), y2: y(t), class: "viz-grid" }, svg);
      svgText(svg, padL - 8, y(t) + 4, t, { class: "viz-tick", "text-anchor": "end" });
    });

    const every = Math.max(1, Math.ceil(n / Math.max(1, Math.floor(pw / 52))));
    const tip = makeTooltip(el);

    opts.labels.forEach((lab, i) => {
      const cx = padL + slot * i + slot / 2;
      const gx = cx - groupW / 2;
      const g = svgEl("g", { class: "viz-bar-row", tabindex: "0", role: "img", "aria-label": `${opts.tooltipTitles?.[i] || lab}: ${opts.series.map((s) => `${s.values[i]} ${s.name}`).join(", ")}` }, svg);
      // Hit target: the full column slot, top to bottom.
      svgEl("rect", { x: padL + slot * i, y: 0, width: slot, height: H, fill: "transparent" }, g);

      opts.series.forEach((s, si) => {
        const v = s.values[i] || 0;
        const h = (v / yTop) * ph;
        if (h <= 0) return;
        const bx = gx + si * (barW + gap);
        const top = padT + ph - h;
        const rad = Math.min(4, h, barW / 2);
        // 4px rounded data-end on top, square at the baseline.
        const d = `M${bx},${padT + ph}V${top + rad}Q${bx},${top} ${bx + rad},${top}H${bx + barW - rad}Q${bx + barW},${top} ${bx + barW},${top + rad}V${padT + ph}Z`;
        svgEl("path", { d, style: `fill:${s.color}`, class: "viz-bar" }, g);
        // Label only the latest group's caps (selective labelling).
        if (i === n - 1) svgText(g, bx + barW / 2, top - 5, v, { class: "viz-value-label", "text-anchor": "middle" });
      });

      if ((n - 1 - i) % every === 0) svgText(svg, cx, H - 8, lab, { class: "viz-tick", "text-anchor": "middle" });

      const show = () => {
        const maxV = Math.max(...opts.series.map((s) => s.values[i] || 0));
        tip.show(cx + groupW / 2, y(maxV), opts.tooltipTitles?.[i] || lab, opts.series.map((s) => ({ color: s.color, key: "box", value: String(s.values[i] ?? 0), label: s.name })));
      };
      g.addEventListener("pointerenter", show);
      g.addEventListener("pointerleave", () => tip.hide());
      g.addEventListener("focus", show);
      g.addEventListener("blur", () => tip.hide());
    });

    svgEl("line", { x1: padL, x2: padL + pw, y1: y(0), y2: y(0), class: "viz-baseline" }, svg);
  });
}
