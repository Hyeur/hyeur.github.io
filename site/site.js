/* Portfolio player. Colours come from the measured spectrum of each file. */
(() => {
  const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', IX = {}; [...A].forEach((c, i) => IX[c] = i);
  const lut = dark => Array.from({ length: 64 }, (_, i) => {
    const t = i / 63, h = (22 + 296 * t) * Math.PI / 180, L = (dark ? .74 : .57) + (dark ? .06 : .05) * Math.sin(t * Math.PI), C = .19;
    const a = C * Math.cos(h), b = C * Math.sin(h), l = (L + .3963377774 * a + .2158037573 * b) ** 3, m = (L - .1055613458 * a - .0638541728 * b) ** 3, s = (L - .0894841775 * a - 1.291485548 * b) ** 3;
    return 'rgb(' + [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s].map(v => Math.round(255 * Math.max(0, Math.min(1, v <= .0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - .055)))) + ')';
  });
  const LUT = [lut(0), lut(1)];
  let ctx, cur = null, seq = false, raf = 0, root = document, ro;
  const players = new Map(), fmt = s => { s = Math.max(0, s); return Math.floor(s / 60) + ':' + (s % 60).toFixed(1).padStart(4, '0'); };

  function draw(rg) {
    const cv = rg.querySelector('canvas'), d = rg.dataset.peaks, box = cv.parentNode.getBoundingClientRect();
    if (!d || !box.width) return;
    const k = Math.min(3, window.devicePixelRatio || 1), W = Math.round(box.width * k), H = Math.round(box.height * k), n = d.length / 3;
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    const g = cv.getContext('2d'), pal = LUT[rg.closest('.dark') ? 1 : 0], mid = H / 2, amp = H * .46, p = rg._pos ?? -1;
    g.clearRect(0, 0, W, H);
    const step = Math.max(1, Math.round(k));
    for (let x = 0; x < W; x += step) {
      const a = Math.floor(x * n / W), b = Math.max(a + 1, Math.ceil((x + step) * n / W)); let hi = 0, lo = 0, h = 0;
      for (let c = a; c < b && c < n; c++) { hi = Math.max(hi, IX[d[c * 3]]); lo = Math.max(lo, IX[d[c * 3 + 1]]); h = IX[d[c * 3 + 2]]; }
      const u = (hi / 63) ** .72 * amp, v = (lo / 63) ** .72 * amp;
      g.globalAlpha = p >= 0 && x / W > p ? .38 : 1; g.fillStyle = pal[h]; g.fillRect(x, mid - Math.max(u, k * .5), step, Math.max(u + v, k));
    }
  }
  const same = rg => [...root.querySelectorAll('.rg')].filter(r => r.dataset.src === rg.dataset.src);
  const line = rg => { const i = rg.querySelector('.wv i'); if (i) i.style.transform = `translateX(${(rg._pos || 0) * i.parentNode.clientWidth}px)`; draw(rg); };

  function media(rg) {
    const src = rg.dataset.src;
    if (!players.has(src)) {
      const a = new Audio(); a.preload = 'auto';
      let gain = 1; const db = parseFloat(rg.dataset.gain);
      if (Number.isFinite(db) && db) gain = 10 ** (db / 20);
      const direct = new URL(src, location.href).origin !== location.origin && !src.startsWith('blob:');
      if (direct) a.crossOrigin = 'anonymous';
      a.src = src;
      if (gain !== 1) try { ctx ||= new (window.AudioContext || window.webkitAudioContext)(); const g = ctx.createGain(); g.gain.value = gain; ctx.createMediaElementSource(a).connect(g).connect(ctx.destination); } catch { a.volume = Math.min(1, gain); }
      a.addEventListener('ended', () => next(rg.dataset.src));
      a.addEventListener('error', () => { if (cur && cur.dataset.src === src) { const n = root.querySelector('.now'); if (n) n.textContent = document.documentElement.lang === 'vi' ? 'Không tải được âm thanh' : 'This sound could not be loaded'; stop(); } });
      players.set(src, a);
    }
    return players.get(src);
  }
  function stop(reset) {
    seq = false; cancelAnimationFrame(raf);
    if (cur) { media(cur).pause(); if (reset) media(cur).currentTime = 0; }
    ui();
  }
  function ui() {
    const live = cur && !media(cur).paused;
    root.querySelectorAll('.rg').forEach(r => {
      const on = cur === r; r.classList.toggle('on', on); r.classList.toggle('go', on && live);
      if (!on && r._pos !== undefined) { r._pos = undefined; draw(r); }
      r.setAttribute('aria-pressed', on && live ? 'true' : 'false');
      const pr = r.closest('.pr'); if (pr) { pr.classList.toggle('on', on); pr.classList.toggle('go', on && live); }
    });
    const reel = root.querySelector('.reel'); if (reel) reel.classList.toggle('playing', !!(live && reel.contains(cur)));
  }
  function tick() {
    if (!cur) return; const a = media(cur), d = a.duration || +cur.dataset.dur || 1;
    cur._pos = Math.min(1, a.currentTime / d); line(cur);
    const now = root.querySelector('.now'); if (now && cur.closest('.reel')) now.textContent = `${cur.dataset.name}  ${fmt(a.currentTime)} / ${fmt(d)}`;
    if (!a.paused) raf = requestAnimationFrame(tick);
  }
  async function start(rg, at) {
    root.querySelectorAll('video').forEach(v => v.pause());
    if (cur && cur !== rg) media(cur).pause();
    cur = rg; const a = media(rg);
    if (ctx && ctx.state === 'suspended') ctx.resume();
    if (at !== undefined) { const go = () => a.currentTime = at * (a.duration || +rg.dataset.dur); a.readyState ? go() : a.addEventListener('loadedmetadata', go, { once: true }); }
    try { await a.play(); } catch (e) { if (e.name !== 'AbortError') console.warn(e.message); }
    if (cur === rg) { ui(); cancelAnimationFrame(raf); tick(); }
  }
  function next(src) {
    if (!cur || cur.dataset.src !== src) return;
    const all = [...root.querySelectorAll('.reel .rg')], i = all.indexOf(cur);
    if (seq && i >= 0 && all[i + 1]) { const r = all[i + 1]; media(r).currentTime = 0; start(r); }
    else { const r = cur; stop(true); r._pos = undefined; draw(r); cur = null; const n = root.querySelector('.now'); if (n) n.textContent = n.dataset.idle; ui(); }
  }
  const toggle = rg => { if (cur === rg && !media(rg).paused) stop(); else start(rg); };

  /* A video's own soundtrack, drawn under it. It is the scrubber too. */
  function track(tk) {
    const v = tk.previousElementSibling; let on = 0, wired = false; if (v?.tagName !== 'VIDEO' || tk.tagName !== 'BUTTON') return;
    const len = () => v.duration || +tk.dataset.dur, sync = () => { tk._pos = v.paused && !on ? undefined : Math.min(1, v.currentTime / len()); tk.classList.toggle('on', tk._pos !== undefined); line(tk); }, run = () => { sync(); if (!v.paused && v.isConnected) requestAnimationFrame(run); };
    v.addEventListener('play', () => {
      on = 1; const db = parseFloat(tk.dataset.gain);
      if (!wired && db && (v.src.startsWith('blob:') || new URL(v.src, location.href).origin === location.origin)) { wired = true; try { ctx ||= new (window.AudioContext || window.webkitAudioContext)(); const g = ctx.createGain(); g.gain.value = 10 ** (db / 20); ctx.createMediaElementSource(v).connect(g).connect(ctx.destination); } catch { /* plays at its own level */ } }
      if (ctx && ctx.state === 'suspended') ctx.resume(); run();
    });
    v.addEventListener('seeked', () => on && sync());
    tk.addEventListener('click', e => { on = 1; const w = tk.getBoundingClientRect(); if (!e.detail && !v.paused) return v.pause(); if (e.detail) v.currentTime = Math.max(0, Math.min(.999, (e.clientX - w.left) / w.width)) * len(); if (v.paused) v.play().catch(() => { }); });
    tk.addEventListener('keydown', e => { if (!/^Arrow(Left|Right)$/.test(e.key)) return; e.preventDefault(); on = 1; v.currentTime = Math.max(0, Math.min(len() - .05, v.currentTime + (e.key === 'ArrowRight' ? 2 : -2))); });
  }

  function mount(el = document) {
    if (cur) { media(cur).pause(); cur = null; } cancelAnimationFrame(raf);
    // The showreel shows a chosen still, but plays from the start unless the visitor has moved it.
    el.querySelectorAll('video[data-still]').forEach(v => v.addEventListener('play', () => { if (Math.abs(v.currentTime - v.dataset.still) < .15) v.currentTime = 0; }, { once: true }));
    root = el; const doc = el.ownerDocument || el;
    if (ro) ro.disconnect(); ro = new ResizeObserver(es => es.forEach(e => draw(e.target.closest('.rg,.tk'))));
    el.querySelectorAll('.rg').forEach(rg => { ro.observe(rg.querySelector('.wv')); draw(rg); });
    el.querySelectorAll('.tk').forEach(tk => { ro.observe(tk.querySelector('.wv')); draw(tk); track(tk); });
    el.querySelectorAll('.key b').forEach(b => b.style.background = `linear-gradient(90deg,${LUT[0].filter((_, i) => i % 7 === 0).join()})`);
    el.querySelectorAll('video').forEach(v => v.addEventListener('play', () => { stop(); el.querySelectorAll('video').forEach(o => o !== v && o.pause()); }));
    if (doc._bound) return; doc._bound = true;
    doc.addEventListener('click', e => {
      if (e.defaultPrevented) return;
      const t = e.target;
      if (t.closest('.play')) { const all = [...root.querySelectorAll('.reel .rg')]; if (cur && all.includes(cur) && !media(cur).paused) stop(); else if (all.length) { const r = cur && all.includes(cur) ? cur : all[0]; start(r); seq = true; } return; }
      const sw = t.closest('.sw button');
      if (sw) {
        const ab = sw.closest('.ab'), ps = [...ab.querySelectorAll('.pr')], i = [...sw.parentNode.children].indexOf(sw), was = ps.findIndex(p => !p.hidden);
        if (i === was) return;
        const from = ps[was].querySelector('.rg'), to = ps[i].querySelector('.rg'), live = cur === from && !media(from).paused, at = from._pos;
        [...sw.parentNode.children].forEach((b, j) => b.setAttribute('aria-pressed', j === i)); ps.forEach((p, j) => p.hidden = j !== i); draw(to);
        if (live) start(to, Math.min(.999, at * (+from.dataset.dur) / (+to.dataset.dur))); return;
      }
      const pb = t.closest('.pb'); if (pb) return toggle(pb.closest('.pr').querySelector('.rg'));
      const rg = t.closest('.rg');
      if (rg) { if (!e.detail) return toggle(rg); const w = rg.querySelector('.wv').getBoundingClientRect(); const inside = e.clientY >= w.top && e.clientX >= w.left; seq = false; if (cur === rg && inside) start(rg, (e.clientX - w.left) / w.width); else toggle(rg); }
    });
    doc.addEventListener('keydown', e => {
      const rg = e.target.closest && e.target.closest('.rg'); if (!rg || !/^Arrow(Left|Right)$/.test(e.key)) return;
      e.preventDefault(); const a = media(rg), d = a.duration || +rg.dataset.dur; if (cur === rg) { a.currentTime = Math.max(0, Math.min(d - .01, a.currentTime + (e.key === 'ArrowRight' ? 1 : -1) * Math.max(.1, d / 20))); tick(); }
    });
  }
  window.Site = { mount, stop, draw, LUT };
  if (!window.__STUDIO__) { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => mount()); else mount(); }
})();
