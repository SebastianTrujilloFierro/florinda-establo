// Florinda · Establo — gráficas ligeras en canvas (sin dependencias)

const PALETTE = ['#63e6b6', '#f8b75d', '#b9a0ff', '#7ee2a8', '#ff7b87', '#6fb7ff'];
const LIGHT_COLOR_MAP = {
  '#63e6b6': '#087e64', '#45f1de': '#087e64', '#7ee2a8': '#197f4a',
  '#f8b75d': '#a75c08', '#ffb454': '#a75c08',
  '#b9a0ff': '#6848bf', '#ff7b87': '#c02e3d', '#6fb7ff': '#216fa8'
};

function chartTheme() {
  const light = document.documentElement.dataset.theme === 'light';
  return light
    ? { light, axis: '#5b7368', grid: 'rgba(20, 62, 44, 0.12)', empty: '#5b7368', point: '#ffffff', glow: 0, area: 0.16 }
    : { light, axis: 'rgba(154, 179, 168, 0.72)', grid: 'rgba(99, 230, 182, 0.10)', empty: 'rgba(154,179,168,.8)', point: '#0b1a15', glow: 8, area: 0.22 };
}

function readableColor(color, theme) {
  if (!theme.light) return color;
  return LIGHT_COLOR_MAP[String(color || '').toLowerCase()] || color;
}

function setupCanvas(canvas) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  const rect = canvas.getBoundingClientRect();
  const w = Math.max(rect.width || canvas.clientWidth || 300, 120);
  const h = Math.max(rect.height || canvas.clientHeight || 200, 80);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, w, h };
}

function niceMax(value) {
  if (!value || value <= 0) return 10;
  const exp = Math.pow(10, Math.floor(Math.log10(value)));
  const f = value / exp;
  const nf = f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10;
  return nf * exp;
}

function drawGrid(ctx, w, h, pad, max, steps = 4, formatter = (v) => v, theme = chartTheme()) {
  ctx.save();
  ctx.font = '10px ui-monospace, monospace';
  ctx.fillStyle = theme.axis;
  ctx.strokeStyle = theme.grid;
  ctx.lineWidth = 1;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (let i = 0; i <= steps; i++) {
    const v = (max / steps) * i;
    const y = pad.t + (h - pad.t - pad.b) * (1 - i / steps);
    ctx.beginPath();
    ctx.moveTo(pad.l, y);
    ctx.lineTo(w - pad.r, y);
    ctx.stroke();
    ctx.fillText(formatter(v), pad.l - 7, y);
  }
  ctx.restore();
}

/** Gráfica de líneas. data: [{name, color?, values:number[]}] */
export function lineChart(canvas, { labels = [], series = [], yFormat = (v) => Math.round(v), height } = {}) {
  if (!canvas) return;
  if (height) canvas.style.height = `${height}px`;
  const { ctx, w, h } = setupCanvas(canvas);
  const theme = chartTheme();
  ctx.clearRect(0, 0, w, h);
  const pad = { l: 44, r: 22, t: 14, b: 26 };
  const all = series.flatMap((s) => s.values || []).filter((v) => Number.isFinite(v));
  if (!all.length || !labels.length) {
    ctx.fillStyle = theme.empty;
    ctx.font = '12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Sin datos para graficar todavía', w / 2, h / 2);
    return;
  }
  const max = niceMax(Math.max(...all, 0));
  drawGrid(ctx, w, h, pad, max, 4, yFormat, theme);
  const plotW = w - pad.l - pad.r;
  const plotH = h - pad.t - pad.b;
  const n = Math.max(labels.length, 1);
  const xAt = (i) => pad.l + (n === 1 ? plotW / 2 : (plotW * i) / (n - 1));
  const yAt = (v) => pad.t + plotH * (1 - (Number(v) || 0) / max);

  // etiquetas X (máximo ~6)
  ctx.save();
  ctx.font = '9.5px ui-monospace, monospace';
  ctx.fillStyle = theme.axis;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  const step = Math.max(1, Math.ceil(n / 6));
  for (let i = 0; i < n; i += step) {
    ctx.fillText(String(labels[i] ?? ''), xAt(i), h - pad.b + 8);
  }
  const lastDrawn = Math.floor((n - 1) / step) * step;
  if (lastDrawn !== n - 1 && xAt(n - 1) - xAt(lastDrawn) >= 34) {
    ctx.fillText(String(labels[n - 1] ?? ''), xAt(n - 1), h - pad.b + 8);
  }
  ctx.restore();

  series.forEach((s, si) => {
    const color = readableColor(s.color || PALETTE[si % PALETTE.length], theme);
    const vals = s.values || [];
    if (!vals.length) return;
    // área
    if (s.fill !== false) {
      const grad = ctx.createLinearGradient(0, pad.t, 0, h - pad.b);
      grad.addColorStop(0, hexToRgba(color, theme.area));
      grad.addColorStop(1, hexToRgba(color, 0));
      ctx.beginPath();
      vals.forEach((v, i) => {
        const x = xAt(i);
        const y = yAt(v);
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      });
      ctx.lineTo(xAt(vals.length - 1), h - pad.b);
      ctx.lineTo(xAt(0), h - pad.b);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();
    }
    // línea
    ctx.beginPath();
    vals.forEach((v, i) => {
      const x = xAt(i);
      const y = yAt(v);
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.shadowColor = hexToRgba(color, 0.45);
    ctx.shadowBlur = theme.glow;
    ctx.stroke();
    ctx.shadowBlur = 0;
    // puntos si hay pocos
    if (vals.length <= 20) {
      vals.forEach((v, i) => {
        ctx.beginPath();
        ctx.arc(xAt(i), yAt(v), 2.7, 0, Math.PI * 2);
        ctx.fillStyle = theme.point;
        ctx.fill();
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.7;
        ctx.stroke();
      });
    }
  });
}

/** Gráfica de barras. data: number[] */
export function barChart(canvas, { labels = [], data = [], color = '#63e6b6', yFormat = (v) => Math.round(v) } = {}) {
  if (!canvas) return;
  const { ctx, w, h } = setupCanvas(canvas);
  const theme = chartTheme();
  ctx.clearRect(0, 0, w, h);
  const pad = { l: 44, r: 22, t: 14, b: 26 };
  const vals = (data || []).map((v) => Number(v) || 0);
  if (!vals.length) {
    ctx.fillStyle = theme.empty;
    ctx.font = '12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Sin datos todavía', w / 2, h / 2);
    return;
  }
  const max = niceMax(Math.max(...vals, 0));
  drawGrid(ctx, w, h, pad, max, 4, yFormat, theme);
  const plotW = w - pad.l - pad.r;
  const plotH = h - pad.t - pad.b;
  const n = vals.length;
  const gap = n > 30 ? 1 : n > 14 ? 2 : 5;
  const bw = Math.max(2, (plotW - gap * (n - 1)) / n);
  const base = h - pad.b;
  const barColor = readableColor(color, theme);

  vals.forEach((v, i) => {
    const x = pad.l + i * (bw + gap);
    const bh = Math.max(1.5, (plotH * v) / max);
    const grad = ctx.createLinearGradient(0, base - bh, 0, base);
    grad.addColorStop(0, barColor);
    grad.addColorStop(1, hexToRgba(barColor, 0.28));
    ctx.fillStyle = grad;
    roundRect(ctx, x, base - bh, bw, bh, Math.min(3, bw / 2));
    ctx.fill();
  });

  ctx.save();
  ctx.font = '9.5px ui-monospace, monospace';
  ctx.fillStyle = theme.axis;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  const step = Math.max(1, Math.ceil(n / 6));
  for (let i = 0; i < n; i += step) {
    const x = pad.l + i * (bw + gap) + bw / 2;
    ctx.fillText(String(labels[i] ?? ''), x, h - pad.b + 8);
  }
  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, 0);
  ctx.arcTo(x, y + h, x, y, 0);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function hexToRgba(hex, alpha) {
  const h = String(hex || '').replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h.padEnd(6, '0').slice(0, 6);
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/** Re-renderiza gráficas al cambiar el tamaño de la ventana. */
export function responsiveCharts(renderFn) {
  let raf = null;
  const onResize = () => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => renderFn());
  };
  window.addEventListener('resize', onResize);
  return () => window.removeEventListener('resize', onResize);
}
