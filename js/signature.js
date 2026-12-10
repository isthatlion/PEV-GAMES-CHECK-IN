/* Finger / mouse / stylus signature pad on a <canvas>. */
function SignaturePad(canvas) {
  const ctx = canvas.getContext('2d');
  let drawing = false;
  let empty = true;
  let last = null;
  let lastWidth = 0;

  function resize() {
    const r = canvas.getBoundingClientRect();
    // Phones fire resize when the address bar hides; only reset if the width really changed.
    if (Math.round(r.width) === lastWidth) return;
    lastWidth = Math.round(r.width);
    const d = window.devicePixelRatio || 1;
    canvas.width = r.width * d;
    canvas.height = r.height * d;
    ctx.setTransform(d, 0, 0, d, 0, 0);
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#111';
    ctx.fillStyle = '#111';
    empty = true;
    canvas.classList.remove('signed');
  }

  const pos = (e) => {
    const r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    canvas.setPointerCapture(e.pointerId);
    drawing = true;
    last = pos(e);
    ctx.beginPath();
    ctx.arc(last.x, last.y, 1.2, 0, Math.PI * 2);
    ctx.fill();
    empty = false;
    canvas.classList.add('signed');
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drawing) return;
    const p = pos(e);
    ctx.beginPath();
    ctx.moveTo(last.x, last.y);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    last = p;
  });
  const stop = () => (drawing = false);
  canvas.addEventListener('pointerup', stop);
  canvas.addEventListener('pointercancel', stop);

  window.addEventListener('resize', resize);
  resize();

  return {
    isEmpty: () => empty,
    clear() {
      lastWidth = 0;
      resize();
    },
    // Small white-background PNG so it stays light in storage.
    toDataURL() {
      const out = document.createElement('canvas');
      out.width = 600;
      out.height = Math.round((600 * canvas.height) / canvas.width);
      const o = out.getContext('2d');
      o.fillStyle = '#fff';
      o.fillRect(0, 0, out.width, out.height);
      o.drawImage(canvas, 0, 0, out.width, out.height);
      return out.toDataURL('image/png');
    },
    destroy: () => window.removeEventListener('resize', resize),
  };
}
