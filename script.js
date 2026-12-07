/* =========================================================
   QeematWise — Coming Soon interactions
   ========================================================= */
(() => {
  'use strict';

  /* ---------- EDIT THESE ---------- */
  const CONFIG = {
    launchDate: '2027-01-15T00:00:00+05:00', // launch date & time (with timezone)
    unlockScore: 500,                         // points needed to win 10% OFF
    roundSeconds: 180,                        // round duration in seconds (3 mins)
    discountCode: 'WISE10',                   // 10% discount code
    subscribeEndpoint: 'subscribe.php',       // notify-me email form endpoint
    claimEndpoint: 'claim_reward.php'         // player name + email DB endpoint
  };

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* ignore */ } }
  };

  $('#year').textContent = new Date().getFullYear();
  $('#unlockScoreText').textContent = CONFIG.unlockScore;

  /* =========================================================
     CONFETTI (full-screen overlay, brand colors)
     ========================================================= */
  const confetti = (() => {
    const c = $('#confetti');
    const cx = c.getContext('2d');
    const colors = ['#602D44', '#BB916F', '#8A4565', '#D6B190', '#431D2F', '#E6C9AE'];
    let parts = [], running = false, dpr = 1;

    function size() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      c.width = innerWidth * dpr; c.height = innerHeight * dpr;
      cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    size();
    addEventListener('resize', size);

    function burst(x, y, n = 80, power = 1) {
      if (reduceMotion) n = Math.min(n, 20);
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = (2 + Math.random() * 7) * power;
        parts.push({
          x, y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 4 * power,
          life: 70 + Math.random() * 50,
          color: colors[(Math.random() * colors.length) | 0],
          w: 6 + Math.random() * 6, h: 4 + Math.random() * 4,
          rot: Math.random() * 6, vr: (Math.random() - .5) * .4,
          round: Math.random() < .3
        });
      }
      if (!running) { running = true; requestAnimationFrame(step); }
    }

    function step() {
      cx.clearRect(0, 0, innerWidth, innerHeight);
      parts.forEach(p => {
        p.vy += .22; p.vx *= .985; p.x += p.vx; p.y += p.vy; p.rot += p.vr; p.life--;
        cx.save();
        cx.globalAlpha = clamp(p.life / 30, 0, 1);
        cx.translate(p.x, p.y); cx.rotate(p.rot);
        cx.fillStyle = p.color;
        if (p.round) { cx.beginPath(); cx.arc(0, 0, p.h / 1.5, 0, Math.PI * 2); cx.fill(); }
        else cx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        cx.restore();
      });
      parts = parts.filter(p => p.life > 0 && p.y < innerHeight + 40);
      if (parts.length) requestAnimationFrame(step);
      else { running = false; cx.clearRect(0, 0, innerWidth, innerHeight); }
    }
    return { burst };
  })();

  const burstAt = (el, n, power) => {
    const r = el.getBoundingClientRect();
    confetti.burst(r.left + r.width / 2, r.top + r.height / 2, n, power);
  };

  /* =========================================================
     COUNTDOWN
     ========================================================= */
  const launch = new Date(CONFIG.launchDate).getTime();
  const cd = { d: $('#cd-days'), h: $('#cd-hours'), m: $('#cd-mins'), s: $('#cd-secs') };
  let cdTimer = null;

  function setCd(el, val) {
    const v = String(val).padStart(2, '0');
    if (el.textContent !== v) {
      el.textContent = v;
      el.classList.remove('tick'); void el.offsetWidth; el.classList.add('tick');
    }
  }
  function updateCountdown() {
    const left = launch - Date.now();
    let diff = Math.max(0, left);
    const d = Math.floor(diff / 864e5); diff %= 864e5;
    const h = Math.floor(diff / 36e5); diff %= 36e5;
    const m = Math.floor(diff / 6e4);
    const s = Math.floor((diff % 6e4) / 1000);
    setCd(cd.d, d); setCd(cd.h, h); setCd(cd.m, m); setCd(cd.s, s);
    if (left <= 0) {
      clearInterval(cdTimer);
      $('#liveMsg').hidden = false;
    }
  }
  updateCountdown();
  cdTimer = setInterval(updateCountdown, 1000);

  /* =========================================================
     TOP PRODUCT AREA POINTERS — peek popover + sync interest
     ========================================================= */
  const pointerItems = $$('.pointer-item');
  function closeAllPointers() {
    pointerItems.forEach(item => {
      item.classList.remove('open');
      $('.pointer-btn', item).setAttribute('aria-expanded', 'false');
    });
  }
  pointerItems.forEach(item => {
    const btn = $('.pointer-btn', item);
    btn.addEventListener('click', e => {
      e.stopPropagation();
      const willOpen = !item.classList.contains('open');
      closeAllPointers();
      if (willOpen) {
        item.classList.add('open');
        btn.setAttribute('aria-expanded', 'true');
        burstAt(btn, 22, .6);
        const interest = btn.dataset.interest;
        const cb = $(`input[name="interests[]"][value="${interest}"]`);
        if (cb && !cb.checked) cb.checked = true;
      }
    });
  });
  document.addEventListener('click', e => {
    if (!e.target.closest('.pointer-item')) closeAllPointers();
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') closeAllPointers();
  });

  /* =========================================================
     GAME — Catch the Wise Deals
     ========================================================= */
  function rr(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }

  function drawWallet(c, s) {
    c.fillStyle = '#7A4F30'; rr(c, -s, -s * .7, s * 2, s * 1.4, s * .22); c.fill();
    c.lineWidth = Math.max(1, s * .08); c.strokeStyle = '#4E2F1A'; c.stroke();
    c.setLineDash([s * .14, s * .1]); c.strokeStyle = '#DFC0A3'; c.lineWidth = Math.max(1, s * .05);
    rr(c, -s * .82, -s * .52, s * 1.64, s * 1.04, s * .14); c.stroke(); c.setLineDash([]);
    c.fillStyle = '#5B371E'; rr(c, s * .05, -s * .36, s * .95, s * .72, s * .16); c.fill();
    c.fillStyle = '#BB916F'; c.beginPath(); c.arc(s * .42, 0, s * .13, 0, Math.PI * 2); c.fill();
  }
  function drawClutch(c, s) {
    c.fillStyle = '#9E4B72'; rr(c, -s, -s * .55, s * 2, s * 1.15, s * .28); c.fill();
    c.fillStyle = '#602D44'; c.beginPath();
    c.moveTo(-s * .96, -s * .45); c.quadraticCurveTo(0, s * .45, s * .96, -s * .45); c.closePath(); c.fill();
    c.fillStyle = '#BB916F'; c.beginPath(); c.arc(0, s * .02, s * .15, 0, Math.PI * 2); c.fill();
    c.fillStyle = 'rgba(255,255,255,.55)';
    c.beginPath(); c.arc(-s * .6, s * .32, s * .07, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.arc(s * .66, s * .3, s * .05, 0, Math.PI * 2); c.fill();
  }
  function drawPencil(c, s) {
    c.fillStyle = '#E08FA6'; rr(c, -s, -s * .24, s * .32, s * .48, s * .1); c.fill();
    c.fillStyle = '#C7C2C8'; c.fillRect(-s * .72, -s * .24, s * .16, s * .48);
    c.fillStyle = '#D9A760'; c.fillRect(-s * .56, -s * .24, s * 1.06, s * .48);
    c.fillStyle = '#BB916F'; c.fillRect(-s * .56, -s * .06, s * 1.06, s * .12);
    c.fillStyle = '#F2D6B8'; c.beginPath();
    c.moveTo(s * .5, -s * .24); c.lineTo(s, 0); c.lineTo(s * .5, s * .24); c.closePath(); c.fill();
    c.fillStyle = '#602D44'; c.beginPath();
    c.moveTo(s * .82, -s * .086); c.lineTo(s, 0); c.lineTo(s * .82, s * .086); c.closePath(); c.fill();
  }
  function starPath(c, R, r) {
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const rad = i % 2 ? r : R;
      const a = -Math.PI / 2 + i * Math.PI / 5;
      c.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    c.closePath();
  }
  function drawStar(c, s) {
    c.fillStyle = '#fff'; starPath(c, s * 1.1, s * .55); c.fill();
    c.fillStyle = '#E0A93E'; starPath(c, s * .9, s * .44); c.fill();
    c.fillStyle = '#431D2F';
    c.beginPath(); c.arc(-s * .16, -s * .05, s * .07, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.arc(s * .16, -s * .05, s * .07, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#431D2F'; c.lineWidth = Math.max(1, s * .07); c.lineCap = 'round';
    c.beginPath(); c.arc(0, s * .04, s * .16, Math.PI * .15, Math.PI * .85); c.stroke();
    c.fillStyle = 'rgba(217,59,78,.45)';
    c.beginPath(); c.arc(-s * .3, s * .1, s * .07, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.arc(s * .3, s * .1, s * .07, 0, Math.PI * 2); c.fill();
  }
  function drawEgg(c, s) {
    c.beginPath();
    c.moveTo(0, -s * 1.05);
    c.bezierCurveTo(s * .62, -s * 1.05, s * .86, -s * .15, s * .78, s * .42);
    c.bezierCurveTo(s * .72, s * .88, s * .38, s * 1.05, 0, s * 1.05);
    c.bezierCurveTo(-s * .38, s * 1.05, -s * .72, s * .88, -s * .78, s * .42);
    c.bezierCurveTo(-s * .86, -s * .15, -s * .62, -s * 1.05, 0, -s * 1.05);
    c.closePath();

    const g = c.createRadialGradient(-s * .25, -s * .35, s * .1, 0, s * .1, s * 1.15);
    g.addColorStop(0, '#FFFFFF');
    g.addColorStop(0.55, '#F9E8D2');
    g.addColorStop(1, '#D8B18B');
    c.fillStyle = g;
    c.fill();
    c.lineWidth = Math.max(1.2, s * .09);
    c.strokeStyle = '#9E4B4B';
    c.stroke();

    c.fillStyle = 'rgba(255,255,255,.8)';
    c.beginPath();
    c.ellipse(-s * .24, -s * .32, s * .14, s * .28, -.35, 0, Math.PI * 2);
    c.fill();

    c.strokeStyle = '#B83242';
    c.lineWidth = Math.max(1, s * .07);
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.beginPath();
    c.moveTo(-s * .28, s * .1);
    c.lineTo(-s * .06, s * .24);
    c.lineTo(s * .1, s * .08);
    c.lineTo(s * .3, s * .26);
    c.stroke();
  }

  function drawBird(c, b) {
    const s = b.s;
    const flap = Math.sin(b.wingPhase);
    c.save();
    c.translate(b.x, b.y + Math.sin(b.wingPhase * .5) * 3 * S);
    if (b.dir < 0) c.scale(-1, 1);

    // tail feathers
    c.fillStyle = b.wingColor;
    c.beginPath();
    c.moveTo(-s * .75, 0);
    c.lineTo(-s * 1.25, -s * .32);
    c.lineTo(-s * 1.15, s * .18);
    c.closePath();
    c.fill();

    // back wing
    c.save();
    c.translate(-s * .1, -s * .15);
    c.rotate(-0.45 + flap * 0.55);
    c.fillStyle = b.wingColor;
    c.beginPath();
    c.ellipse(0, -s * .35, s * .28, s * .55, -0.25, 0, Math.PI * 2);
    c.fill();
    c.restore();

    // body
    c.fillStyle = b.bodyColor;
    c.beginPath();
    c.ellipse(0, 0, s * .82, s * .52, 0, 0, Math.PI * 2);
    c.fill();

    // belly highlight
    c.fillStyle = 'rgba(255,255,255,.28)';
    c.beginPath();
    c.ellipse(s * .08, s * .16, s * .52, s * .26, 0, 0, Math.PI * 2);
    c.fill();

    // head
    c.fillStyle = b.bodyColor;
    c.beginPath();
    c.arc(s * .64, -s * .22, s * .38, 0, Math.PI * 2);
    c.fill();

    // beak
    c.fillStyle = '#E59A38';
    c.beginPath();
    c.moveTo(s * .96, -s * .28);
    c.lineTo(s * 1.32, -s * .18);
    c.lineTo(s * .96, -s * .08);
    c.closePath();
    c.fill();

    // eye
    c.fillStyle = '#FFFFFF';
    c.beginPath();
    c.arc(s * .76, -s * .28, s * .12, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#2B1520';
    c.beginPath();
    c.arc(s * .79, -s * .28, s * .065, 0, Math.PI * 2);
    c.fill();

    // front wing
    c.save();
    c.translate(-s * .04, -s * .04);
    c.rotate(0.25 - flap * 0.7);
    c.fillStyle = b.wingColor;
    c.beginPath();
    c.ellipse(0, -s * .26, s * .34, s * .56, 0.2, 0, Math.PI * 2);
    c.fill();
    c.restore();

    c.restore();
  }

  const TYPES = {
    wallet: { pts: 10, weight: 30, draw: drawWallet, color: '#7A4F30' },
    clutch: { pts: 10, weight: 30, draw: drawClutch, color: '#602D44' },
    pencil: { pts: 5,  weight: 22, draw: drawPencil, color: '#9B714F' },
    star:   { pts: 25, weight: 10, draw: drawStar,   color: '#C78A1F' },
    egg:    { pts: 0,  weight: 0,  draw: drawEgg,    color: '#D93B4E', bad: true }
  };

  const BIRD_PALETTES = [
    { body: '#602D44', wing: '#431D2F' },
    { body: '#8A4565', wing: '#602D44' },
    { body: '#9B714F', wing: '#704D32' }
  ];

  function drawLegend() {
    $$('.legend-icon').forEach(cv => {
      const sz = 26;
      const d = Math.min(window.devicePixelRatio || 1, 2);
      cv.width = sz * d; cv.height = sz * d;
      const c = cv.getContext('2d');
      c.setTransform(d, 0, 0, d, 0, 0);
      c.clearRect(0, 0, sz, sz);
      c.translate(sz / 2, sz / 2);
      if (cv.dataset.type === 'pencil') c.rotate(-.6);
      TYPES[cv.dataset.type].draw(c, 10);
    });
  }
  drawLegend();

  const canvas = $('#game');
  const ctx = canvas.getContext('2d');
  const wrap = $('#gameWrap');
  const overlay = $('#overlay');
  const ui = {
    score: $('#score'), best: $('#best'), combo: $('#combo'), timer: $('#timer'),
    pauseBtn: $('#pauseBtn'), finishBtn: $('#finishBtn'),
    ovDefault: $('#ovDefault'), ovClaim: $('#ovClaim'),
    title: $('#ovTitle'), text: $('#ovText'), start: $('#startBtn'),
    toast: $('#toast'), reward: $('#reward'),
    claimTitle: $('#claimTitle'), claimIntro: $('#claimIntro'),
    claimForm: $('#claimForm'), claimName: $('#claimName'), claimEmail: $('#claimEmail'),
    claimBtn: $('#claimBtn'), claimMsg: $('#claimMsg'),
    claimSuccess: $('#claimSuccess'), claimDoneMsg: $('#claimDoneMsg'),
    claimCodeRow: $('#claimCodeRow'), claimCodeText: $('#claimCodeText'),
    claimCopyBtn: $('#claimCopyBtn'), playAgainBtn: $('#playAgainBtn')
  };

  let W = 0, H = 0, S = 1;
  const player = {
    x: 0, tx: 0, vx: 0, tilt: 0, y: 0, w: 96, h: 80,
    mode: 'pointer' // 'pointer' | 'keys'
  };
  let items = [], birds = [], pops = [], sparks = [];
  let state = 'idle'; // idle | running | paused | finished
  let score = 0, combo = 0, mult = 1, spawnIn = 0, timeLeft = CONFIG.roundSeconds;
  let last = 0, raf = 0, shake = 0, flash = 0, bagPulse = 0;
  let best = store.get('qw_best', 0);
  const keys = { left: false, right: false };
  ui.best.textContent = best;
  const formatTime = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  ui.timer.textContent = formatTime(CONFIG.roundSeconds);

  function resize() {
    const r = wrap.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const oldW = W || r.width;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = r.width; H = r.height;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    S = clamp(Math.min(W / 680, H / 460), .72, 1.15);
    player.w = 94 * S; player.h = 78 * S;
    player.y = H - player.h - 14 * S;
    const k = W / oldW;
    player.x = player.x ? clamp(player.x * k, player.w / 2, W - player.w / 2) : W / 2;
    player.tx = player.tx ? clamp(player.tx * k, player.w / 2, W - player.w / 2) : W / 2;
    items.forEach(it => { it.x *= k; });
    birds.forEach(b => { b.x *= k; b.s = 19 * S; });
    if (state !== 'running') render();
  }

  function createBird(startOnScreen = false) {
    const dir = Math.random() < .5 ? 1 : -1;
    const pal = BIRD_PALETTES[(Math.random() * BIRD_PALETTES.length) | 0];
    const s = 19 * S;
    const x = startOnScreen
      ? (W * .12 + Math.random() * W * .76)
      : (dir > 0 ? -s * 2 : W + s * 2);
    return {
      x,
      y: (26 + Math.random() * 52) * S,
      dir,
      speed: (95 + Math.random() * 75) * S, // px/sec
      s,
      wingPhase: Math.random() * Math.PI * 2,
      dropTimer: 0.45 + Math.random() * 1.1, // seconds until next egg drop
      bodyColor: pal.body,
      wingColor: pal.wing
    };
  }

  function seedDemo() {
    birds = [
      { ...createBird(true), x: W * .24, y: 38 * S, dir: 1 },
      { ...createBird(true), x: W * .72, y: 54 * S, dir: -1 }
    ];
    const demo = [
      ['wallet', .16, .42, -.2], ['egg', .24, .32, .1], ['clutch', .50, .36, .15],
      ['star', .66, .44, 0], ['egg', .72, .36, -.12], ['pencil', .34, .62, -.7],
      ['clutch', .84, .58, -.1]
    ];
    items = demo.map(([type, x, y, rot]) => ({ type, x: W * x, y: H * y, s: 21 * S, vy: 0, vx: 0, vr: 0, rot }));
  }

  function pickGoodieType() {
    const goodies = ['wallet', 'clutch', 'pencil', 'star'];
    let total = 0;
    goodies.forEach(k => { total += TYPES[k].weight; });
    let r = Math.random() * total;
    for (const k of goodies) { if ((r -= TYPES[k].weight) <= 0) return k; }
    return 'wallet';
  }

  function spawnGoodie() {
    const type = pickGoodieType();
    const s = (type === 'pencil' ? 25 : 21) * S;
    items.push({
      type, s,
      x: s + Math.random() * (W - 2 * s),
      y: -s * 1.5,
      vx: 0,
      vy: (155 + Math.random() * 85 + Math.min(130, score * .28)) * S, // px/sec
      rot: (Math.random() - .5) * 1.2,
      vr: (Math.random() - .5) * 4.2
    });
  }

  function dropEggFromBird(bird) {
    const s = 19 * S;
    items.push({
      type: 'egg',
      s,
      x: clamp(bird.x, s + 6, W - s - 6),
      y: bird.y + 12 * S,
      vx: bird.dir * 22 * S,
      vy: (170 + Math.random() * 75 + Math.min(140, score * .25)) * S, // px/sec
      rot: (Math.random() - .5) * .35,
      vr: (Math.random() - .5) * 2.2
    });
  }

  function addPop(x, y, text, color) { pops.push({ x, y, text, color, life: .85 }); }
  function burstSparks(x, y, color, n = 10) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, sp = (80 + Math.random() * 190) * S;
      sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 90 * S, life: .55 + Math.random() * .3, color });
    }
  }
  function bump(el) { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
  function setCombo(n) {
    combo = n;
    const newMult = Math.min(3, 1 + Math.floor(combo / 5));
    if (newMult > mult) toast(`🔥 Combo x${newMult}!`);
    mult = newMult;
    ui.combo.textContent = `x${mult}`;
    ui.combo.classList.toggle('hot', mult > 1);
  }

  let toastTimer = 0;
  function toast(msg) {
    ui.toast.textContent = msg;
    ui.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => ui.toast.classList.remove('show'), 1800);
  }

  function onCatch(it) {
    const t = TYPES[it.type];
    if (t.bad) {
      score = Math.max(0, score - 10);
      ui.score.textContent = score; bump(ui.score);
      setCombo(0);
      shake = 16; flash = 1; bagPulse = -1;
      wrap.classList.remove('shake'); void wrap.offsetWidth; wrap.classList.add('shake');
      addPop(it.x, it.y, '-10 🥚', '#D93B4E');
      burstSparks(it.x, it.y, '#F5C43D', 12);
      burstSparks(it.x, it.y, '#FFFFFF', 10);
      toast('🥚 Splat! −10 points');
      if (navigator.vibrate) navigator.vibrate(90);
      return;
    }
    setCombo(combo + 1);
    const gained = t.pts * mult;
    score += gained;
    ui.score.textContent = score; bump(ui.score);
    bagPulse = 1;
    if (score > best) {
      best = score;
      store.set('qw_best', best);
      ui.best.textContent = best;
      bump(ui.best);
    }
    addPop(it.x, it.y - 10, `+${gained}`, t.color);
    burstSparks(it.x, it.y, t.color, 10);
    if (score >= CONFIG.unlockScore) {
      completeGame(true);
    }
  }

  function updateTimerDisplay() {
    const secs = Math.max(0, Math.ceil(timeLeft));
    ui.timer.textContent = formatTime(secs);
    ui.timer.classList.toggle('low', state === 'running' && secs <= 15);
  }

  function update(dtSec) {
    // 0. Round timer
    timeLeft = Math.max(0, timeLeft - dtSec);
    updateTimerDisplay();
    if (timeLeft <= 0) {
      completeGame(score >= CONFIG.unlockScore);
      return;
    }

    // 1. Spawn goodies
    spawnIn -= dtSec;
    if (spawnIn <= 0) {
      spawnGoodie();
      spawnIn = Math.max(0.36, 0.78 - score * 0.0007) * (0.75 + Math.random() * 0.45);
    }

    // 2. Maintain & update flying birds that drop eggs
    const targetBirds = score >= 300 ? 5 : score >= 140 ? 4 : 3;
    while (birds.length < targetBirds) {
      birds.push(createBird(false));
    }
    birds.forEach(b => {
      b.x += b.dir * b.speed * dtSec;
      b.wingPhase += 12 * dtSec;
      // Wrap bird around when it flies off-screen
      if (b.dir > 0 && b.x > W + b.s * 2.5) {
        b.x = -b.s * 2.2;
        b.y = (26 + Math.random() * 52) * S;
      } else if (b.dir < 0 && b.x < -b.s * 2.5) {
        b.x = W + b.s * 2.2;
        b.y = (26 + Math.random() * 52) * S;
      }
      // Drop eggs when bird is over the playfield
      b.dropTimer -= dtSec;
      if (b.dropTimer <= 0 && b.x > 26 * S && b.x < W - 26 * S) {
        dropEggFromBird(b);
        const minGap = Math.max(0.75, 1.35 - score * 0.001);
        b.dropTimer = minGap + Math.random() * 0.95;
      }
    });

    // 3. Silky-smooth basket physics (consistent for keyboard, mouse, and mobile touch)
    const prevX = player.x;
    const minX = player.w / 2;
    const maxX = W - player.w / 2;

    if (keys.left || keys.right) {
      player.mode = 'keys';
    }
    if (player.mode === 'keys') {
      const dir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
      const maxSpeed = 430 * S;
      const accel = 2200 * S;
      const friction = 2600 * S;
      if (dir !== 0) {
        player.vx = clamp(player.vx + dir * accel * dtSec, -maxSpeed, maxSpeed);
      } else if (Math.abs(player.vx) <= friction * dtSec) {
        player.vx = 0;
      } else {
        player.vx -= Math.sign(player.vx) * friction * dtSec;
      }
      player.x = clamp(player.x + player.vx * dtSec, minX, maxX);
      if (player.x === minX || player.x === maxX) player.vx = 0;
      player.tx = player.x;
    } else {
      // Frame-rate-independent exponential smoothing for mouse & mobile touch
      player.tx = clamp(player.tx, minX, maxX);
      const smooth = 1 - Math.exp(-15 * dtSec);
      player.x += (player.tx - player.x) * smooth;
      player.vx = (player.x - prevX) / Math.max(dtSec, 0.001);
    }

    const targetTilt = clamp(player.vx * 0.00028, -0.14, 0.14);
    player.tilt += (targetTilt - player.tilt) * (1 - Math.exp(-14 * dtSec));

    // 4. Update falling items & collisions
    const rimTop = player.y + player.h * .08;
    const rimBot = player.y + player.h * .5;
    for (let i = items.length - 1; i >= 0; i--) {
      const it = items[i];
      it.x += (it.vx || 0) * dtSec;
      it.y += it.vy * dtSec;
      it.rot += it.vr * dtSec;
      if (it.x < it.s) { it.x = it.s; it.vx = Math.abs(it.vx || 0); }
      if (it.x > W - it.s) { it.x = W - it.s; it.vx = -Math.abs(it.vx || 0); }

      if (it.y + it.s * .6 >= rimTop && it.y - it.s * .6 <= rimBot &&
          Math.abs(it.x - player.x) < player.w * .48 + it.s * .22) {
        items.splice(i, 1);
        onCatch(it);
        if (state !== 'running') return;
        continue;
      }
      if (it.y - it.s > H) {
        items.splice(i, 1);
        if (!TYPES[it.type].bad && combo > 0) setCombo(0);
      }
    }

    // 5. Particles & screen feedback
    pops.forEach(p => { p.y -= 55 * S * dtSec; p.life -= dtSec; });
    pops = pops.filter(p => p.life > 0);
    sparks.forEach(p => { p.x += p.vx * dtSec; p.y += p.vy * dtSec; p.vy += 420 * S * dtSec; p.life -= dtSec; });
    sparks = sparks.filter(p => p.life > 0);
    shake = Math.max(0, shake - 60 * dtSec);
    flash = Math.max(0, flash - 2.8 * dtSec);
    if (bagPulse > 0) bagPulse = Math.max(0, bagPulse - 4.5 * dtSec);
    else if (bagPulse < 0) bagPulse = Math.min(0, bagPulse + 4.5 * dtSec);
  }

  function drawBag(x, y, w, h) {
    ctx.save();
    ctx.translate(x, y + h * .5);
    ctx.rotate(player.tilt);
    ctx.translate(0, -h * .5);

    // shadow
    ctx.fillStyle = 'rgba(67,29,47,.16)';
    ctx.beginPath(); ctx.ellipse(0, h + 6 * S, w * .45, 6 * S, 0, 0, Math.PI * 2); ctx.fill();
    // handle
    ctx.strokeStyle = '#BB916F'; ctx.lineWidth = w * .075; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, h * .2, w * .24, Math.PI, 0); ctx.stroke();
    // body (brand plum gradient)
    const g = ctx.createLinearGradient(0, h * .2, 0, h);
    g.addColorStop(0, '#723551'); g.addColorStop(1, '#4B2135');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-w * .5, h * .2); ctx.lineTo(w * .5, h * .2);
    ctx.lineTo(w * .43, h); ctx.lineTo(-w * .43, h); ctx.closePath(); ctx.fill();
    // tan trim rim
    ctx.fillStyle = '#BB916F'; ctx.fillRect(-w * .5, h * .2, w, h * .11);
    // live incremental score inside basket
    const scoreStr = String(score);
    const pulseScale = 1 + bagPulse * .18;
    const fontSize = scoreStr.length >= 4 ? h * .28 : scoreStr.length === 3 ? h * .34 : h * .4;
    ctx.save();
    ctx.translate(0, h * .66);
    ctx.scale(pulseScale, pulseScale);
    ctx.fillStyle = bagPulse < 0 ? '#FFB3BA' : '#FAF6F2';
    ctx.font = `700 ${fontSize}px Fredoka, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(scoreStr, 0, 0);
    ctx.restore();
    ctx.restore();
  }

  function render() {
    ctx.save();
    ctx.clearRect(0, 0, W, H);
    if (shake > 0) ctx.translate((Math.random() - .5) * shake * .6, (Math.random() - .5) * shake * .6);

    // shelf
    ctx.fillStyle = 'rgba(96,45,68,.08)';
    ctx.fillRect(0, H - 8 * S, W, 8 * S);

    // falling items
    items.forEach(it => {
      ctx.save();
      ctx.translate(it.x, it.y); ctx.rotate(it.rot);
      if (TYPES[it.type].bad) { ctx.shadowColor = 'rgba(217,59,78,.45)'; ctx.shadowBlur = 10; }
      else { ctx.shadowColor = 'rgba(96,45,68,.22)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 4; }
      TYPES[it.type].draw(ctx, it.s);
      ctx.restore();
    });

    // flying birds across the top
    birds.forEach(b => drawBird(ctx, b));

    // basket
    drawBag(player.x, player.y, player.w, player.h);

    sparks.forEach(p => {
      ctx.globalAlpha = clamp(p.life / .45, 0, 1);
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, 3 * S, 0, Math.PI * 2); ctx.fill();
    });
    ctx.globalAlpha = 1;

    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    pops.forEach(p => {
      ctx.globalAlpha = clamp(p.life / .4, 0, 1);
      ctx.font = `700 ${21 * S}px Fredoka, sans-serif`;
      ctx.lineWidth = 4; ctx.strokeStyle = '#fff';
      ctx.strokeText(p.text, p.x, p.y);
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, p.x, p.y);
    });
    ctx.globalAlpha = 1;
    ctx.restore();

    if (flash > 0) {
      ctx.fillStyle = `rgba(217,59,78,${flash * .2})`;
      ctx.fillRect(0, 0, W, H);
    }
  }

  function loop(t) {
    if (state !== 'running') return;
    const dtSec = Math.min(0.05, Math.max(0.001, (t - last) / 1000));
    last = t;
    update(dtSec);
    render();
    if (state === 'running') raf = requestAnimationFrame(loop);
  }

  function showOverlay(title, html, btn) {
    ui.ovClaim.hidden = true;
    ui.ovDefault.hidden = false;
    ui.title.textContent = title;
    ui.text.innerHTML = html;
    ui.start.textContent = btn;
    overlay.classList.remove('hidden');
  }

  function completeGame(won) {
    state = 'finished';
    cancelAnimationFrame(raf);
    keys.left = keys.right = false;
    updateTimerDisplay();
    render();

    if (won) {
      burstAt(wrap, 150, 1.2);
      toast('🎉 500 Points! You won 10% OFF!');
      ui.claimTitle.textContent = '🎉 500 Points! You Won 10% OFF!';
      ui.claimIntro.innerHTML = 'Enter your name and email to save your win and unlock your <b>10% discount code</b>.';
      ui.claimBtn.textContent = 'Save & Unlock 10% Code';
    } else {
      toast(`Game complete! Final score: ${score}`);
      ui.claimTitle.textContent = 'Game Complete! 🛍️';
      ui.claimIntro.innerHTML = `You scored <b>${score}</b> points! Enter your name and email to save your score — reach <b>${CONFIG.unlockScore}</b> to win <b>10% OFF</b>.`;
      ui.claimBtn.textContent = 'Save My Score';
    }

    ui.ovDefault.hidden = true;
    ui.ovClaim.hidden = false;
    ui.claimForm.hidden = false;
    ui.claimSuccess.hidden = true;
    ui.claimMsg.textContent = '';
    ui.claimMsg.className = 'form-msg';
    overlay.classList.remove('hidden');
    setTimeout(() => ui.claimName.focus(), 120);
  }

  function startGame() {
    items = []; birds = []; pops = []; sparks = [];
    score = 0; mult = 1; bagPulse = 0;
    timeLeft = CONFIG.roundSeconds;
    setCombo(0);
    ui.score.textContent = 0;
    updateTimerDisplay();
    spawnIn = 0.35;
    player.x = player.tx = W / 2;
    player.vx = 0; player.tilt = 0;
    for (let i = 0; i < 3; i++) birds.push(createBird(false));
    run();
  }
  function run() {
    overlay.classList.add('hidden');
    state = 'running';
    canvas.focus({ preventScroll: true });
    last = performance.now();
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(loop);
  }
  function pause() {
    if (state !== 'running') return;
    state = 'paused';
    cancelAnimationFrame(raf);
    keys.left = keys.right = false;
    showOverlay('Paused ⏸', `Current score: <b>${score}</b> / ${CONFIG.unlockScore} &nbsp;•&nbsp; Best: <b>${best}</b>`, '▶ Resume');
  }

  function showReward(code) {
    const c = code || CONFIG.discountCode;
    $('#codeText').textContent = c;
    ui.reward.hidden = false;
  }
  if (store.get('qw_unlocked_500', false)) showReward(store.get('qw_code', CONFIG.discountCode));

  function wireCopy(button, getCode) {
    button.addEventListener('click', () => {
      const code = getCode();
      const done = () => { button.textContent = 'Copied! ✓'; setTimeout(() => (button.textContent = 'Copy'), 1800); };
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(code).then(done).catch(() => fallbackCopy(code, done));
      } else fallbackCopy(code, done);
    });
  }
  function fallbackCopy(code, done) {
    const ta = document.createElement('textarea');
    ta.value = code; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); done(); } catch { /* ignore */ }
    ta.remove();
  }
  wireCopy($('#copyBtn'), () => $('#codeText').textContent);
  wireCopy(ui.claimCopyBtn, () => ui.claimCodeText.textContent);

  ui.start.addEventListener('click', () => (state === 'paused' ? run() : startGame()));
  ui.playAgainBtn.addEventListener('click', startGame);
  ui.pauseBtn.addEventListener('click', () => (state === 'running' ? pause() : state === 'paused' ? run() : state === 'idle' ? startGame() : null));
  ui.finishBtn.addEventListener('click', () => {
    if (state === 'running' || state === 'paused') {
      completeGame(score >= CONFIG.unlockScore);
    }
  });

  // Completion form (saves name + email + score to MySQL DB every time)
  ui.claimForm.addEventListener('submit', async e => {
    e.preventDefault();
    const name = ui.claimName.value.trim();
    const email = ui.claimEmail.value.trim();
    if (name.length < 2) {
      ui.claimMsg.textContent = 'Please enter your name.';
      ui.claimMsg.className = 'form-msg err';
      ui.claimName.focus();
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      ui.claimMsg.textContent = 'Please enter a valid email address.';
      ui.claimMsg.className = 'form-msg err';
      ui.claimEmail.focus();
      return;
    }
    ui.claimBtn.disabled = true;
    const orig = ui.claimBtn.textContent;
    ui.claimBtn.textContent = 'Saving…';
    ui.claimMsg.textContent = '';

    const fd = new FormData(ui.claimForm);
    fd.append('score', String(score));
    try {
      const res = await fetch(CONFIG.claimEndpoint, { method: 'POST', body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) throw new Error(data.message || 'Could not save your details.');

      ui.claimDoneMsg.textContent = data.message || 'Your score has been saved!';
      if (data.won && data.code) {
        store.set('qw_unlocked_500', true);
        store.set('qw_code', data.code);
        showReward(data.code);
        ui.claimCodeText.textContent = data.code;
        ui.claimCodeRow.hidden = false;
        burstAt(ui.ovClaim, 110, 1.1);
      } else {
        ui.claimCodeRow.hidden = true;
        burstAt(ui.ovClaim, 55, .8);
      }
      ui.claimForm.hidden = true;
      ui.claimSuccess.hidden = false;
    } catch (err) {
      ui.claimMsg.textContent = err.message && err.message !== 'Failed to fetch'
        ? err.message
        : "Couldn't reach the server. Please try again.";
      ui.claimMsg.className = 'form-msg err';
    } finally {
      ui.claimBtn.disabled = false;
      ui.claimBtn.textContent = orig;
    }
  });

  // Pointer & mobile touch controls
  const pointerX = e => e.clientX - canvas.getBoundingClientRect().left;
  canvas.addEventListener('pointermove', e => {
    if (state !== 'running') return;
    player.mode = 'pointer';
    player.tx = pointerX(e);
  });
  canvas.addEventListener('pointerdown', e => {
    if (state !== 'running') return;
    player.mode = 'pointer';
    player.tx = pointerX(e);
    if (canvas.setPointerCapture) canvas.setPointerCapture(e.pointerId);
  });

  addEventListener('keydown', e => {
    if (state === 'running') {
      if (['ArrowLeft', 'a', 'A'].includes(e.key)) { keys.left = true; player.mode = 'keys'; e.preventDefault(); }
      if (['ArrowRight', 'd', 'D'].includes(e.key)) { keys.right = true; player.mode = 'keys'; e.preventDefault(); }
      if (['p', 'P', 'Escape'].includes(e.key)) pause();
    }
  });
  addEventListener('keyup', e => {
    if (['ArrowLeft', 'a', 'A'].includes(e.key)) keys.left = false;
    if (['ArrowRight', 'd', 'D'].includes(e.key)) keys.right = false;
  });

  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(wrap);
  else addEventListener('resize', resize);
  resize();
  seedDemo();
  render();
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => { drawLegend(); if (state !== 'running') render(); });
  }

  /* =========================================================
     NOTIFY FORM
     ========================================================= */
  const form = $('#notifyForm');
  const msg = $('#formMsg');
  const btn = $('#notifyBtn');

  function setMsg(text, type) {
    msg.textContent = text;
    msg.className = `form-msg ${type || ''}`;
  }

  form.addEventListener('submit', async e => {
    e.preventDefault();
    const email = form.email.value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      setMsg('Please enter a valid email address.', 'err');
      form.email.focus();
      return;
    }
    btn.disabled = true;
    const label = btn.textContent;
    btn.textContent = 'Sending…';
    setMsg('');
    try {
      const res = await fetch(CONFIG.subscribeEndpoint, { method: 'POST', body: new FormData(form) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) throw new Error(data.message || 'Something went wrong. Please try again.');
      setMsg(data.message || "You're on the list! 🎉", 'ok');
      form.reset();
      burstAt(btn, 90, 1);
    } catch (err) {
      setMsg(err.message && err.message !== 'Failed to fetch'
        ? err.message
        : "Couldn't reach the server. Please try again in a moment.", 'err');
    } finally {
      btn.disabled = false;
      btn.textContent = label;
    }
  });
})();
