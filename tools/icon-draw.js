// CorsaPlay-Symbol zeichnen (im Browser ausfuehren, z. B. in der Konsole einer beliebigen Seite):
// drawIcon(S) liefert ein Canvas S x S. PNGs speichern nach native/launcher/png/<S>.png, dann node tools/make-icon.js.
// Aufbau: rotes Quadrat mit runden Ecken und leichtem Glanz, wehende Zielflagge unten (ab 32 px),
// weisser Rahmen mit weissem Abspiel-Dreieck.
window.drawIcon = function (S) {
  const c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d');
  const rr = (X, Y, W, H, R) => { x.beginPath(); x.moveTo(X + R, Y); x.arcTo(X + W, Y, X + W, Y + H, R); x.arcTo(X + W, Y + H, X, Y + H, R); x.arcTo(X, Y + H, X, Y, R); x.arcTo(X, Y, X + W, Y, R); x.closePath(); };
  const m = S * 0.03, W = S - 2 * m;
  rr(m, m, W, W, W * 0.235); x.save(); x.clip();
  let g = x.createLinearGradient(0, 0, S * 0.35, S); g.addColorStop(0, '#ff5a4a'); g.addColorStop(0.5, '#e8111c'); g.addColorStop(1, '#8e0612'); x.fillStyle = g; x.fillRect(0, 0, S, S);
  g = x.createRadialGradient(S * 0.3, -S * 0.1, 0, S * 0.3, -S * 0.1, S * 0.9); g.addColorStop(0, 'rgba(255,255,255,0.30)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, S, S);
  // Zielflagge unten: wehendes Band
  if (S >= 32) {
    const top = S * 0.80, h = S * 0.20, rows = 3, cols = 9;
    x.save(); x.beginPath(); x.rect(0, top, S, h); x.clip();
    const qh = h * 0.5, q = S / cols, wave = (u) => Math.sin(u * Math.PI * 1.6) * S * 0.012;
    for (let r = 0; r < rows; r++) for (let i = 0; i < cols; i++) {
      const x0 = i * q, x1 = x0 + q, y0 = top + h * 0.06 + r * qh;
      x.beginPath(); x.moveTo(x0, y0 + wave(x0 / S)); x.lineTo(x1, y0 + wave(x1 / S)); x.lineTo(x1, y0 + qh + wave(x1 / S)); x.lineTo(x0, y0 + qh + wave(x0 / S)); x.closePath();
      x.fillStyle = (i + r) % 2 === 0 ? '#ffffff' : '#16161a'; x.fill();
    }
    x.restore();
  }
  x.restore();
  // weisser Rahmen (leichter Schatten) und Abspiel-Dreieck (ohne Schatten)
  const lw = Math.max(1.6, S * 0.062), fw = S * 0.54, f0 = (S - fw) / 2, fy = S < 32 ? (S - fw) / 2 : S * 0.15;
  x.save(); x.shadowColor = 'rgba(80,0,0,0.35)'; x.shadowBlur = S * 0.04; x.shadowOffsetY = S * 0.012;
  rr(f0, fy, fw, fw, fw * 0.28); x.lineWidth = lw; x.strokeStyle = '#fff'; x.stroke();
  const cx = f0 + fw / 2 + fw * 0.035, cy = fy + fw / 2, t = fw * 0.23;
  x.shadowColor = 'transparent'; x.beginPath(); x.moveTo(cx - t * 0.78, cy - t); x.lineTo(cx - t * 0.78, cy + t); x.lineTo(cx + t * 0.98, cy); x.closePath(); x.lineJoin = 'round'; x.lineWidth = S * 0.03; x.fillStyle = '#fff'; x.strokeStyle = '#fff'; x.fill(); x.stroke();
  x.restore();
  return c;
};
