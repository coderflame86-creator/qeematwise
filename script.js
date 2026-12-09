/* =========================================================
   QeematWise — Coming Soon interactions + 2 Mini-Games
   Game 1: Catch the Wise Deals
   Game 2: Wise Park Archery
   ========================================================= */
(() => {
  'use strict';

  /* ---------- EDIT THESE ---------- */
  const CONFIG = {
    launchDate: '2027-01-15T00:00:00+05:00', // launch date & time (with timezone)
    enableCatchGame: false,                   // set true to re-enable Game 1 selector
    unlockScore: 500,                         // points needed to win 10% OFF
    roundSeconds: 180,                        // Catch game duration (3 mins)
    archerySeconds: 120,                      // Archery game duration (2 mins)
    archeryLives: 3,                          // Archery lifelines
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
    const colors = ['#602D44', '#BB916F', '#8A4565', '#D6B190', '#431D2F', '#66BB6A', '#FFD166'];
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
     SHARED SPRITE DRAWERS (Products, Egg, Bird, Park Visitor)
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
  function drawApple(c, s) {
    // Stem
    c.strokeStyle = '#6D4C41'; c.lineWidth = Math.max(1.5, s * .14); c.lineCap = 'round';
    c.beginPath(); c.moveTo(0, -s * .68); c.quadraticCurveTo(s * .08, -s * 1.05, s * .22, -s * 1.12); c.stroke();
    // Leaf
    c.fillStyle = '#66BB6A';
    c.beginPath(); c.ellipse(s * .32, -s * .88, s * .26, s * .13, -.45, 0, Math.PI * 2); c.fill();
    // Apple body
    const g = c.createRadialGradient(-s * .28, -s * .28, s * .1, 0, s * .08, s * 1.05);
    g.addColorStop(0, '#FF6B6B'); g.addColorStop(0.55, '#E53935'); g.addColorStop(1, '#B71C1C');
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(0, -s * .66);
    c.bezierCurveTo(s * .55, -s * .95, s * 1.05, -s * .35, s * .82, s * .36);
    c.bezierCurveTo(s * .65, s * .92, s * .22, s * .95, 0, s * .76);
    c.bezierCurveTo(-s * .22, s * .95, -s * .65, s * .92, -s * .82, s * .36);
    c.bezierCurveTo(-s * 1.05, -s * .35, -s * .55, -s * .95, 0, -s * .66);
    c.closePath(); c.fill();
    // Gloss highlight
    c.fillStyle = 'rgba(255,255,255,.55)';
    c.beginPath(); c.ellipse(-s * .32, -s * .22, s * .15, s * .28, -.35, 0, Math.PI * 2); c.fill();
  }
  function drawBanana(c, s) {
    c.save();
    c.rotate(-0.15);
    // Curved banana body
    const g = c.createLinearGradient(-s, -s * .6, s, s * .6);
    g.addColorStop(0, '#FFF176'); g.addColorStop(0.55, '#FFD54F'); g.addColorStop(1, '#FBC02D');
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(-s * .85, -s * .55);
    c.quadraticCurveTo(-s * .05, s * .18, s * .86, -s * .45);
    c.quadraticCurveTo(s * .42, s * .95, -s * .58, s * .55);
    c.quadraticCurveTo(-s * .95, s * .22, -s * .85, -s * .55);
    c.closePath(); c.fill();
    c.strokeStyle = '#E6A100'; c.lineWidth = Math.max(1, s * .08); c.stroke();
    // Tips
    c.fillStyle = '#6D4C41';
    c.beginPath(); c.arc(-s * .84, -s * .54, s * .12, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.arc(s * .86, -s * .45, s * .1, 0, Math.PI * 2); c.fill();
    // Sheen
    c.strokeStyle = 'rgba(255,255,255,.65)'; c.lineWidth = Math.max(1.2, s * .12); c.lineCap = 'round';
    c.beginPath(); c.moveTo(-s * .48, s * .22); c.quadraticCurveTo(0, s * .42, s * .45, s * .05); c.stroke();
    c.restore();
  }
  function drawOrange(c, s) {
    // Tiny stem & leaf
    c.fillStyle = '#43A047';
    c.beginPath(); c.ellipse(s * .26, -s * .88, s * .26, s * .13, -.35, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#5D4037';
    c.fillRect(-s * .06, -s * 1.0, s * .12, s * .24);
    // Orange body
    const g = c.createRadialGradient(-s * .3, -s * .3, s * .1, 0, s * .08, s * 1.02);
    g.addColorStop(0, '#FFB74D'); g.addColorStop(0.55, '#FB8C00'); g.addColorStop(1, '#E65100');
    c.fillStyle = g;
    c.beginPath(); c.arc(0, s * .04, s * .86, 0, Math.PI * 2); c.fill();
    // Gloss & citrus dimples
    c.fillStyle = 'rgba(255,255,255,.5)';
    c.beginPath(); c.ellipse(-s * .32, -s * .26, s * .16, s * .26, -.45, 0, Math.PI * 2); c.fill();
    c.fillStyle = 'rgba(180,65,0,.32)';
    [[.32, .22], [.46, -.05], [.12, .45], [-.22, .42], [.42, .4]].forEach(([dx, dy]) => {
      c.beginPath(); c.arc(s * dx, s * dy, s * .045, 0, Math.PI * 2); c.fill();
    });
  }

  function drawPersonIcon(c, s) {
    // Mini park visitor icon for legend
    c.fillStyle = '#FFCEAA';
    c.beginPath(); c.arc(0, -s * .48, s * .34, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#4A2C2A';
    c.beginPath(); c.arc(0, -s * .56, s * .34, Math.PI, 0); c.fill();
    c.fillStyle = '#FF7043';
    rr(c, -s * .36, -s * .12, s * .72, s * .78, s * .25); c.fill();
    c.strokeStyle = '#3B4252'; c.lineWidth = Math.max(1.4, s * .16); c.lineCap = 'round';
    c.beginPath(); c.moveTo(-s * .14, s * .64); c.lineTo(-s * .2, s * .98); c.stroke();
    c.beginPath(); c.moveTo(s * .14, s * .64); c.lineTo(s * .2, s * .98); c.stroke();
  }

  function drawBird(c, b) {
    const s = b.s;
    const flap = Math.sin(b.wingPhase);
    c.save();
    c.translate(b.x, b.y + Math.sin(b.wingPhase * .5) * s * 0.15);
    if (b.dir < 0) c.scale(-1, 1);

    c.fillStyle = b.wingColor;
    c.beginPath();
    c.moveTo(-s * .75, 0);
    c.lineTo(-s * 1.25, -s * .32);
    c.lineTo(-s * 1.15, s * .18);
    c.closePath();
    c.fill();

    c.save();
    c.translate(-s * .1, -s * .15);
    c.rotate(-0.45 + flap * 0.55);
    c.fillStyle = b.wingColor;
    c.beginPath();
    c.ellipse(0, -s * .35, s * .28, s * .55, -0.25, 0, Math.PI * 2);
    c.fill();
    c.restore();

    c.fillStyle = b.bodyColor;
    c.beginPath(); c.ellipse(0, 0, s * .82, s * .52, 0, 0, Math.PI * 2); c.fill();

    c.fillStyle = 'rgba(255,255,255,.28)';
    c.beginPath(); c.ellipse(s * .08, s * .16, s * .52, s * .26, 0, 0, Math.PI * 2); c.fill();

    c.fillStyle = b.bodyColor;
    c.beginPath(); c.arc(s * .64, -s * .22, s * .38, 0, Math.PI * 2); c.fill();

    c.fillStyle = '#E59A38';
    c.beginPath();
    c.moveTo(s * .96, -s * .28); c.lineTo(s * 1.32, -s * .18); c.lineTo(s * .96, -s * .08);
    c.closePath(); c.fill();

    c.fillStyle = '#FFFFFF';
    c.beginPath(); c.arc(s * .76, -s * .28, s * .12, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#2B1520';
    c.beginPath(); c.arc(s * .79, -s * .28, s * .065, 0, Math.PI * 2); c.fill();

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

  function drawBirdIcon(c, s) {
    drawBird(c, { x: 0, y: 0, dir: 1, s: s * 0.78, wingPhase: 0.7, bodyColor: '#42A5F5', wingColor: '#1E88E5' });
  }

  const TYPES = {
    wallet: { pts: 10, weight: 30, draw: drawWallet,     color: '#7A4F30' },
    clutch: { pts: 10, weight: 30, draw: drawClutch,     color: '#602D44' },
    pencil: { pts: 5,  weight: 22, draw: drawPencil,     color: '#9B714F' },
    star:   { pts: 25, weight: 10, draw: drawStar,       color: '#C78A1F' },
    banana: { pts: 10, weight: 36, draw: drawBanana,     color: '#D48F00' },
    apple:  { pts: 15, weight: 36, draw: drawApple,      color: '#D32F2F' },
    orange: { pts: 20, weight: 28, draw: drawOrange,     color: '#E65100' },
    egg:    { pts: 0,  weight: 0,  draw: drawEgg,        color: '#D93B4E', bad: true },
    person: { pts: 0,  weight: 0,  draw: drawPersonIcon, color: '#D93B4E', bad: true },
    bird:   { pts: 0,  weight: 0,  draw: drawBirdIcon,   color: '#D93B4E', bad: true }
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
      if (TYPES[cv.dataset.type]) TYPES[cv.dataset.type].draw(c, 10);
    });
  }
  drawLegend();

  /* =========================================================
     SHARED GAME SHELL & UI REFERENCES
     ========================================================= */
  const canvas = $('#game');
  const ctx = canvas.getContext('2d');
  const wrap = $('#gameWrap');
  const overlay = $('#overlay');
  const ui = {
    gameTitle: $('#gameTitle'),
    score: $('#score'), best: $('#best'), combo: $('#combo'),
    timer: $('#timer'), lives: $('#lives'),
    legendEgg: $('#legendEgg'), legendPerson: $('#legendPerson'),
    switchGameBtn: $('#switchGameBtn'), pauseBtn: $('#pauseBtn'), finishBtn: $('#finishBtn'),
    ovSelect: $('#ovSelect'), ovDefault: $('#ovDefault'), ovClaim: $('#ovClaim'),
    title: $('#ovTitle'), text: $('#ovText'), start: $('#startBtn'), changeGameBtn: $('#changeGameBtn'),
    toast: $('#toast'), reward: $('#reward'),
    claimTitle: $('#claimTitle'), claimIntro: $('#claimIntro'),
    claimForm: $('#claimForm'), claimName: $('#claimName'), claimEmail: $('#claimEmail'),
    claimBtn: $('#claimBtn'), claimMsg: $('#claimMsg'),
    claimSuccess: $('#claimSuccess'), claimDoneMsg: $('#claimDoneMsg'),
    claimCodeRow: $('#claimCodeRow'), claimCodeText: $('#claimCodeText'),
    claimCopyBtn: $('#claimCopyBtn'), playAgainBtn: $('#playAgainBtn'), claimSwitchBtn: $('#claimSwitchBtn')
  };

  let W = 0, H = 0, S = 1;
  let activeGame = CONFIG.enableCatchGame ? 'catch' : 'archery'; // 'catch' | 'archery'
  let state = CONFIG.enableCatchGame ? 'select' : 'idle';        // 'select' | 'idle' | 'running' | 'paused' | 'finished'
  let score = 0, finalScore = 0, combo = 0, mult = 1;
  let timeLeft = CONFIG.enableCatchGame ? CONFIG.roundSeconds : CONFIG.archerySeconds;
  let lives = CONFIG.archeryLives;
  let last = 0, raf = 0, shake = 0, flash = 0, bagPulse = 0;
  let best = store.get('qw_best', 0);
  const keys = { left: false, right: false, up: false, down: false };
  let pops = [], sparks = [];

  const formatTime = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  ui.best.textContent = best;
  ui.timer.textContent = formatTime(timeLeft);

  function addPop(x, y, text, color) { pops.push({ x, y, text, color, life: .9 }); }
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
  function renderLives() {
    ui.lives.innerHTML = Array.from({ length: CONFIG.archeryLives }, (_, i) =>
      `<span class="${i < lives ? '' : 'lost'}">❤️</span>`
    ).join('');
  }
  let lastDisplayedSec = -1;
  function updateTimerDisplay(force = false) {
    const secs = Math.max(0, Math.ceil(timeLeft));
    if (!force && secs === lastDisplayedSec) return;
    lastDisplayedSec = secs;
    ui.timer.textContent = formatTime(secs);
    ui.timer.classList.toggle('low', state === 'running' && secs <= 15);
  }

  let toastTimer = 0;
  function toast(msg) {
    ui.toast.textContent = msg;
    ui.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => ui.toast.classList.remove('show'), 1850);
  }

  function addPoints(pts, x, y, color) {
    setCombo(combo + 1);
    const gained = pts * mult;
    score += gained;
    ui.score.textContent = score; bump(ui.score);
    bagPulse = 1;
    if (score > best) {
      best = score;
      store.set('qw_best', best);
      ui.best.textContent = best;
      bump(ui.best);
    }
    addPop(x, y - 10, `+${gained}`, color);
    burstSparks(x, y, color, 10);
    if (score >= CONFIG.unlockScore) {
      completeGame(true, 'win');
    }
  }

  function pickGoodieType() {
    const goodies = ['wallet', 'clutch', 'pencil', 'star'];
    let total = 0;
    goodies.forEach(k => { total += TYPES[k].weight; });
    let r = Math.random() * total;
    for (const k of goodies) { if ((r -= TYPES[k].weight) <= 0) return k; }
    return 'wallet';
  }

  function pickFruitType() {
    const fruits = ['apple', 'banana', 'orange'];
    let total = 0;
    fruits.forEach(k => { total += TYPES[k].weight; });
    let r = Math.random() * total;
    for (const k of fruits) { if ((r -= TYPES[k].weight) <= 0) return k; }
    return 'apple';
  }

  /* =========================================================
     GAME 1: CATCH THE WISE DEALS
     ========================================================= */
  const player = { x: 0, tx: 0, vx: 0, tilt: 0, y: 0, w: 96, h: 80, mode: 'pointer' };
  let items = [], birds = [], spawnIn = 0;

  function createBird(startOnScreen = false) {
    const dir = Math.random() < .5 ? 1 : -1;
    const pal = BIRD_PALETTES[(Math.random() * BIRD_PALETTES.length) | 0];
    const s = 19 * S;
    const x = startOnScreen ? (W * .12 + Math.random() * W * .76) : (dir > 0 ? -s * 2 : W + s * 2);
    return {
      x, y: (26 + Math.random() * 52) * S, dir,
      speed: (95 + Math.random() * 75) * S, s,
      wingPhase: Math.random() * Math.PI * 2,
      dropTimer: 0.45 + Math.random() * 1.1,
      bodyColor: pal.body, wingColor: pal.wing
    };
  }

  function seedCatchDemo() {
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

  function spawnGoodie() {
    const type = pickGoodieType();
    const s = (type === 'pencil' ? 25 : 21) * S;
    items.push({
      type, s,
      x: s + Math.random() * (W - 2 * s), y: -s * 1.5, vx: 0,
      vy: (155 + Math.random() * 85 + Math.min(130, score * .28)) * S,
      rot: (Math.random() - .5) * 1.2, vr: (Math.random() - .5) * 4.2
    });
  }

  function dropEggFromBird(bird) {
    const s = 19 * S;
    items.push({
      type: 'egg', s,
      x: clamp(bird.x, s + 6, W - s - 6), y: bird.y + 12 * S,
      vx: bird.dir * 22 * S,
      vy: (170 + Math.random() * 75 + Math.min(140, score * .25)) * S,
      rot: (Math.random() - .5) * .35, vr: (Math.random() - .5) * 2.2
    });
  }

  function updateCatch(dtSec) {
    timeLeft = Math.max(0, timeLeft - dtSec);
    updateTimerDisplay();
    if (timeLeft <= 0) {
      completeGame(score >= CONFIG.unlockScore, 'time');
      return;
    }

    spawnIn -= dtSec;
    if (spawnIn <= 0) {
      spawnGoodie();
      spawnIn = Math.max(0.36, 0.78 - score * 0.0007) * (0.75 + Math.random() * 0.45);
    }

    const targetBirds = score >= 300 ? 5 : score >= 140 ? 4 : 3;
    while (birds.length < targetBirds) birds.push(createBird(false));
    birds.forEach(b => {
      b.x += b.dir * b.speed * dtSec;
      b.wingPhase += 12 * dtSec;
      if (b.dir > 0 && b.x > W + b.s * 2.5) { b.x = -b.s * 2.2; b.y = (26 + Math.random() * 52) * S; }
      else if (b.dir < 0 && b.x < -b.s * 2.5) { b.x = W + b.s * 2.2; b.y = (26 + Math.random() * 52) * S; }
      b.dropTimer -= dtSec;
      if (b.dropTimer <= 0 && b.x > 26 * S && b.x < W - 26 * S) {
        dropEggFromBird(b);
        const minGap = Math.max(0.75, 1.35 - score * 0.001);
        b.dropTimer = minGap + Math.random() * 0.95;
      }
    });

    const prevX = player.x;
    const minX = player.w / 2, maxX = W - player.w / 2;
    if (keys.left || keys.right) player.mode = 'keys';
    if (player.mode === 'keys') {
      const dir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
      const maxSpeed = 430 * S, accel = 2200 * S, friction = 2600 * S;
      if (dir !== 0) player.vx = clamp(player.vx + dir * accel * dtSec, -maxSpeed, maxSpeed);
      else if (Math.abs(player.vx) <= friction * dtSec) player.vx = 0;
      else player.vx -= Math.sign(player.vx) * friction * dtSec;
      player.x = clamp(player.x + player.vx * dtSec, minX, maxX);
      if (player.x === minX || player.x === maxX) player.vx = 0;
      player.tx = player.x;
    } else {
      player.tx = clamp(player.tx, minX, maxX);
      player.x += (player.tx - player.x) * (1 - Math.exp(-15 * dtSec));
      player.vx = (player.x - prevX) / Math.max(dtSec, 0.001);
    }
    const targetTilt = clamp(player.vx * 0.00028, -0.14, 0.14);
    player.tilt += (targetTilt - player.tilt) * (1 - Math.exp(-14 * dtSec));

    const rimTop = player.y + player.h * .08, rimBot = player.y + player.h * .5;
    for (let i = items.length - 1; i >= 0; i--) {
      const it = items[i];
      it.x += (it.vx || 0) * dtSec; it.y += it.vy * dtSec; it.rot += it.vr * dtSec;
      if (it.x < it.s) { it.x = it.s; it.vx = Math.abs(it.vx || 0); }
      if (it.x > W - it.s) { it.x = W - it.s; it.vx = -Math.abs(it.vx || 0); }
      if (it.y + it.s * .6 >= rimTop && it.y - it.s * .6 <= rimBot &&
          Math.abs(it.x - player.x) < player.w * .48 + it.s * .22) {
        items.splice(i, 1);
        const t = TYPES[it.type];
        if (t.bad) {
          score = Math.max(0, score - 10);
          ui.score.textContent = score; bump(ui.score);
          setCombo(0); shake = 16; flash = 1; bagPulse = -1;
          wrap.classList.remove('shake'); void wrap.offsetWidth; wrap.classList.add('shake');
          addPop(it.x, it.y, '-10 🥚', '#D93B4E');
          burstSparks(it.x, it.y, '#F5C43D', 12);
          burstSparks(it.x, it.y, '#FFFFFF', 10);
          toast('🥚 Splat! −10 points');
          if (navigator.vibrate) navigator.vibrate(90);
        } else {
          addPoints(t.pts, it.x, it.y, t.color);
          if (state !== 'running') return;
        }
        continue;
      }
      if (it.y - it.s > H) {
        items.splice(i, 1);
        if (!TYPES[it.type].bad && combo > 0) setCombo(0);
      }
    }
  }

  function drawBag(x, y, w, h) {
    ctx.save();
    ctx.translate(x, y + h * .5);
    ctx.rotate(player.tilt);
    ctx.translate(0, -h * .5);
    ctx.fillStyle = 'rgba(67,29,47,.16)';
    ctx.beginPath(); ctx.ellipse(0, h + 6 * S, w * .45, 6 * S, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#BB916F'; ctx.lineWidth = w * .075; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, h * .2, w * .24, Math.PI, 0); ctx.stroke();
    const g = ctx.createLinearGradient(0, h * .2, 0, h);
    g.addColorStop(0, '#723551'); g.addColorStop(1, '#4B2135');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-w * .5, h * .2); ctx.lineTo(w * .5, h * .2);
    ctx.lineTo(w * .43, h); ctx.lineTo(-w * .43, h); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#BB916F'; ctx.fillRect(-w * .5, h * .2, w, h * .11);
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

  function renderCatch() {
    ctx.fillStyle = 'rgba(96,45,68,.08)';
    ctx.fillRect(0, H - 8 * S, W, 8 * S);
    items.forEach(it => {
      ctx.save();
      ctx.translate(it.x, it.y); ctx.rotate(it.rot);
      if (TYPES[it.type].bad) { ctx.shadowColor = 'rgba(217,59,78,.45)'; ctx.shadowBlur = 10; }
      else { ctx.shadowColor = 'rgba(96,45,68,.22)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 4; }
      TYPES[it.type].draw(ctx, it.s);
      ctx.restore();
    });
    birds.forEach(b => drawBird(ctx, b));
    drawBag(player.x, player.y, player.w, player.h);
  }

  /* =========================================================
     GAME 2: WISE PARK ARCHERY
     ========================================================= */
  const SHIRT_COLORS = ['#FF7043', '#42A5F5', '#AB47BC', '#EC407A', '#FFA726', '#26A69A'];
  const HAIR_COLORS  = ['#3E2723', '#5D4037', '#263238', '#8D6E63', '#4E342E'];
  const BALLOON_COLS = ['#FF5252', '#FFD740', '#40C4FF', '#FF80AB'];
  const PARK_BIRD_PALETTES = [
    { body: '#42A5F5', wing: '#1E88E5' }, // bluebird
    { body: '#FFB300', wing: '#FB8C00' }, // canary
    { body: '#EF5350', wing: '#C62828' }, // robin
    { body: '#26A69A', wing: '#00897B' }  // parakeet
  ];

  const archery = {
    bowX: 0, bowY: 0,
    angle: -0.32, targetAngle: -0.32,
    charging: false,
    charge: 0,        // 0..1 while holding
    chargeDir: 1,     // oscillates if held past 100%
    lastPower: 0.55,
    wind: 0,          // horizontal wind acceleration (-70..+70 * S)
    windTimer: 12,
    cooldown: 0,
    time: 0,
    clouds: [],
    mountain: null,
    trees: [],
    fruits: [],
    arrows: [],
    people: [],
    parkBirds: [],
    personRespawn: 0,
    birdRespawn: 0,
    bgCanvas: null,
    bgDirty: true
  };

  function setupArcheryScene() {
    archery.bowX = Math.max(46 * S, W * 0.11);
    archery.bowY = H * 0.64;
    archery.clouds = [
      { x: W * .18, y: H * .14, s: 26 * S, sp: 11 * S },
      { x: W * .52, y: H * .10, s: 32 * S, sp: 8 * S },
      { x: W * .82, y: H * .16, s: 22 * S, sp: 13 * S }
    ];
    // 2 lush layered park trees on the right (slightly lower so visitors pass right near lower branches)
    archery.trees = [
      { x: W * 0.69, trunkBaseY: H * 0.75, trunkW: 26 * S, canopyY: H * 0.39, r: Math.min(W * 0.145, H * 0.23) },
      { x: W * 0.87, trunkBaseY: H * 0.77, trunkW: 28 * S, canopyY: H * 0.42, r: Math.min(W * 0.145, H * 0.23) }
    ];
    // Mountain obstacle between archer (left) and trees (right) — blocks direct flat shots
    archery.mountain = {
      x: W * 0.36,
      leftX: W * 0.22,
      rightX: W * 0.50,
      baseY: H * 0.73,
      peakY: H * 0.37
    };

    // 9 hanging product-fruit slots (including lower branches right above park visitors)
    const slots = [
      { t: 0, dx: -0.58, dy: -0.18 },
      { t: 0, dx:  0.02, dy: -0.40 },
      { t: 0, dx:  0.54, dy: -0.14 },
      { t: 0, dx: -0.30, dy:  0.34 },
      { t: 0, dx:  0.30, dy:  0.38 },
      { t: 1, dx: -0.46, dy: -0.24 },
      { t: 1, dx:  0.12, dy: -0.36 },
      { t: 1, dx:  0.42, dy:  0.22 },
      { t: 1, dx: -0.18, dy:  0.36 }
    ];
    archery.fruits = slots.map((sl, idx) => {
      const tr = archery.trees[sl.t];
      return {
        treeIdx: sl.t, dx: sl.dx, dy: sl.dy,
        x: tr.x + sl.dx * tr.r,
        y: tr.canopyY + sl.dy * tr.r,
        type: pickFruitType(),
        alive: true,
        grow: 1,
        respawn: 0,
        swayPhase: idx * 1.1
      };
    });

    archery.arrows = [];
    archery.people = [];
    const activities = ['jog', 'balloon', 'walk', 'ball', 'jog', 'wave'];
    for (let i = 0; i < 6; i++) {
      archery.people.push(createParkPerson(activities[i], true, i));
    }
    archery.people.sort((a, b) => a.y - b.y);
    archery.parkBirds = [];
    for (let i = 0; i < 4; i++) {
      archery.parkBirds.push(createParkBird(true, i));
    }
    archery.wind = (Math.random() < .5 ? -1 : 1) * (12 + Math.random() * 20);
    archery.windTimer = 18;
    archery.personRespawn = 0;
    archery.birdRespawn = 0;
    archery.bgDirty = true;
  }

  function createParkBird(onScreen = false, idx = 0) {
    const dir = idx % 2 === 0 ? 1 : -1;
    const pal = PARK_BIRD_PALETTES[(Math.random() * PARK_BIRD_PALETTES.length) | 0];
    const s = (14 + Math.random() * 3.5) * S;
    const x = onScreen
      ? (W * 0.26 + Math.random() * W * 0.64)
      : (dir > 0 ? -s * 2 : W + s * 2);
    const y = H * (0.14 + (idx % 4) * 0.062 + Math.random() * 0.02);
    return {
      x, y, dir,
      speed: (72 + Math.random() * 54) * S,
      s,
      wingPhase: Math.random() * Math.PI * 2,
      bobAmp: (5 + Math.random() * 5) * S,
      bodyColor: pal.body,
      wingColor: pal.wing
    };
  }

  function createParkPerson(activity, onScreen = false, idx = 0) {
    const acts = ['jog', 'walk', 'balloon', 'ball', 'wave'];
    const act = activity || acts[(Math.random() * acts.length) | 0];
    const minX = W * 0.52;
    const maxX = W * 0.94;
    const dir = Math.random() < .5 ? 1 : -1;
    const x = onScreen
      ? (minX + ((idx + 0.5) / 6) * (maxX - minX))
      : (Math.random() < .5 ? W + 24 * S : W * 0.52);
    const lanes = [0.66, 0.70, 0.74, 0.78, 0.72, 0.76];
    const laneY = H * (lanes[idx % lanes.length] + (Math.random() - 0.5) * 0.02);
    const speed = act === 'jog' ? (58 + Math.random() * 26) * S
      : (act === 'walk' || act === 'balloon') ? (36 + Math.random() * 24) * S
      : 0;
    return {
      x, y: laneY,
      dir: onScreen ? dir : -1,
      speed,
      act,
      phase: Math.random() * Math.PI * 2,
      shirt: SHIRT_COLORS[(Math.random() * SHIRT_COLORS.length) | 0],
      hair: HAIR_COLORS[(Math.random() * HAIR_COLORS.length) | 0],
      balloon: BALLOON_COLS[(Math.random() * BALLOON_COLS.length) | 0],
      scale: (0.94 + Math.random() * 0.18) * S
    };
  }

  function updateArcheryLayout() {
    if (!archery.trees.length) return;
    archery.bowX = Math.max(46 * S, W * 0.11);
    archery.bowY = H * 0.64;
    archery.trees[0].x = W * 0.69; archery.trees[0].trunkBaseY = H * 0.75;
    archery.trees[0].canopyY = H * 0.39; archery.trees[0].r = Math.min(W * 0.145, H * 0.23);
    archery.trees[0].trunkW = 26 * S;
    archery.trees[1].x = W * 0.87; archery.trees[1].trunkBaseY = H * 0.77;
    archery.trees[1].canopyY = H * 0.42; archery.trees[1].r = Math.min(W * 0.145, H * 0.23);
    archery.trees[1].trunkW = 28 * S;
    if (archery.mountain) {
      archery.mountain.x = W * 0.36;
      archery.mountain.leftX = W * 0.22;
      archery.mountain.rightX = W * 0.50;
      archery.mountain.baseY = H * 0.73;
      archery.mountain.peakY = H * 0.37;
    }
    archery.fruits.forEach(f => {
      const tr = archery.trees[f.treeIdx];
      f.x = tr.x + f.dx * tr.r;
      f.y = tr.canopyY + f.dy * tr.r;
    });
    archery.bgDirty = true;
  }

  function archeryGravity() { return 480 * S; }
  function archerySpeed(pwr) { return (360 + pwr * 560) * S; }

  function aimArcheryAt(px, py) {
    const dx = Math.max(24, px - archery.bowX);
    const dy = py - archery.bowY;
    archery.targetAngle = clamp(Math.atan2(dy, dx), -1.32, 0.25);
  }

  function mountainSurfaceY(x) {
    const m = archery.mountain;
    if (!m || x < m.leftX || x > m.rightX) return Infinity;
    const t = x <= m.x
      ? (x - m.leftX) / Math.max(1, m.x - m.leftX)
      : (m.rightX - x) / Math.max(1, m.rightX - m.x);
    return m.baseY - t * (m.baseY - m.peakY);
  }

  function startBowCharge() {
    if (state !== 'running' || activeGame !== 'archery' || archery.cooldown > 0 || archery.charging) return;
    archery.charging = true;
    archery.charge = 0.12;
    archery.chargeDir = 1;
  }

  function releaseBowShot() {
    if (state !== 'running' || activeGame !== 'archery' || !archery.charging) return;
    const pwr = clamp(archery.charge, 0.15, 1.0);
    archery.charging = false;
    archery.lastPower = pwr;
    archery.charge = 0;

    const sp = archerySpeed(pwr);
    const ang = archery.angle;
    archery.arrows.push({
      x: archery.bowX + Math.cos(ang) * 26 * S,
      y: archery.bowY + Math.sin(ang) * 26 * S,
      vx: Math.cos(ang) * sp,
      vy: Math.sin(ang) * sp,
      ang
    });
    archery.cooldown = 0.34;
    burstSparks(archery.bowX + Math.cos(ang) * 22 * S, archery.bowY + Math.sin(ang) * 22 * S, '#BB916F', 5);
  }

  function updateArchery(dtSec) {
    timeLeft = Math.max(0, timeLeft - dtSec);
    updateTimerDisplay();
    if (timeLeft <= 0) {
      completeGame(score >= CONFIG.unlockScore, 'time');
      return;
    }

    archery.time += dtSec;
    archery.cooldown = Math.max(0, archery.cooldown - dtSec);

    // Charge power meter while holding button / touch / Space (smooth moderate pace)
    if (archery.charging) {
      archery.charge += archery.chargeDir * 0.85 * dtSec;
      if (archery.charge >= 1) {
        archery.charge = 1;
        archery.chargeDir = -1;
      } else if (archery.charge <= 0.18) {
        archery.charge = 0.18;
        archery.chargeDir = 1;
      }
    }

    // Gentle park breeze
    archery.windTimer -= dtSec;
    if (archery.windTimer <= 0) {
      archery.wind = (Math.random() < .5 ? -1 : 1) * (12 + Math.random() * 20);
      archery.windTimer = 16 + Math.random() * 6;
    }

    // Keyboard aim
    if (keys.up)   archery.targetAngle = clamp(archery.targetAngle - 1.35 * dtSec, -1.22, 0.32);
    if (keys.down) archery.targetAngle = clamp(archery.targetAngle + 1.35 * dtSec, -1.22, 0.32);
    archery.angle += (archery.targetAngle - archery.angle) * (1 - Math.exp(-16 * dtSec));

    // Clouds drift with wind
    archery.clouds.forEach(cl => {
      cl.x += (cl.sp + archery.wind * 0.25 * S) * dtSec;
      if (cl.x > W + cl.s * 2.5) cl.x = -cl.s * 2.5;
      if (cl.x < -cl.s * 2.5) cl.x = W + cl.s * 2.5;
    });

    // Fruits sway gently & regrow at moderate pace
    archery.fruits.forEach(f => {
      f.swayPhase += 2.6 * dtSec;
      if (!f.alive) {
        f.respawn -= dtSec;
        if (f.respawn <= 0) {
          f.type = pickFruitType();
          f.alive = true;
          f.grow = 0.05;
        }
      } else if (f.grow < 1) {
        f.grow = Math.min(1, f.grow + 3.0 * dtSec);
      }
    });

    // Park visitors walking / jogging / activities on the right side of the mountain
    const minPX = W * 0.51, maxPX = W * 0.95;
    archery.people.forEach(p => {
      p.phase += (p.act === 'jog' ? 9 : p.speed > 0 ? 6.5 : 4.2) * dtSec;
      if (p.speed > 0) {
        p.x += p.dir * p.speed * dtSec;
        if (p.x < minPX) { p.x = minPX; p.dir = 1; }
        if (p.x > maxPX) { p.x = maxPX; p.dir = -1; }
      }
    });
    if (archery.people.length < 5) {
      archery.personRespawn -= dtSec;
      if (archery.personRespawn <= 0) {
        archery.people.push(createParkPerson(null, false, archery.people.length));
        archery.people.sort((a, b) => a.y - b.y);
        archery.personRespawn = 2.4;
      }
    }

    // Friendly park birds flying across the arrow trajectory
    archery.parkBirds.forEach(b => {
      b.x += b.dir * b.speed * dtSec;
      b.wingPhase += 12.5 * dtSec;
      if (b.dir > 0 && b.x > W + b.s * 2.5) {
        b.x = -b.s * 2.2;
        b.y = H * (0.14 + Math.random() * 0.22);
      } else if (b.dir < 0 && b.x < -b.s * 2.5) {
        b.x = W + b.s * 2.2;
        b.y = H * (0.14 + Math.random() * 0.22);
      }
    });
    if (archery.parkBirds.length < 4) {
      archery.birdRespawn -= dtSec;
      if (archery.birdRespawn <= 0) {
        archery.parkBirds.push(createParkBird(false, archery.parkBirds.length));
        archery.birdRespawn = 2.6;
      }
    }

    function applyArcheryPenalty(px, py, label, toastLabel) {
      score = Math.max(0, score - 50);
      ui.score.textContent = score; bump(ui.score);
      setCombo(0);
      lives = Math.max(0, lives - 1);
      renderLives();
      shake = 20; flash = 1;
      wrap.classList.remove('shake'); void wrap.offsetWidth; wrap.classList.add('shake');
      addPop(px, py - 10, label, '#D93B4E');
      burstSparks(px, py, '#FFFFFF', 14);
      burstSparks(px, py, '#FFD166', 10);
      toast(`${toastLabel} −50 pts (${lives} ❤️ left)`);
      if (navigator.vibrate) navigator.vibrate(120);
      if (lives <= 0) {
        completeGame(score >= CONFIG.unlockScore, 'lives');
        return true;
      }
      return false;
    }

    // Arrows physics & collisions (gravity + subtle park wind)
    const g = archeryGravity();
    const wx = archery.wind * S;
    for (let i = archery.arrows.length - 1; i >= 0; i--) {
      const a = archery.arrows[i];
      a.vx += wx * dtSec;
      a.vy += g * dtSec;
      a.x += a.vx * dtSec;
      a.y += a.vy * dtSec;
      a.ang = Math.atan2(a.vy, a.vx);

      const tipX = a.x + Math.cos(a.ang) * 16 * S;
      const tipY = a.y + Math.sin(a.ang) * 16 * S;

      // 0. Check collision with the mountain obstacle between archer and trees
      if (tipY >= mountainSurfaceY(tipX)) {
        archery.arrows.splice(i, 1);
        if (combo > 0) setCombo(0);
        burstSparks(tipX, tipY, '#A1887F', 8);
        burstSparks(tipX, tipY, '#E0D5C8', 5);
        addPop(tipX, tipY - 8, '⛰️ Blocked!', '#5E7B62');
        continue;
      }

      // 1. Check hit on friendly park birds
      let hit = false;
      for (let bIdx = archery.parkBirds.length - 1; bIdx >= 0; bIdx--) {
        const b = archery.parkBirds[bIdx];
        const by = b.y + Math.sin(b.wingPhase * .5) * b.bobAmp;
        if (Math.hypot(tipX - b.x, tipY - by) <= b.s * 0.95) {
          archery.arrows.splice(i, 1);
          archery.parkBirds.splice(bIdx, 1);
          archery.birdRespawn = 2.6;
          burstSparks(b.x, by, b.bodyColor, 12);
          if (applyArcheryPenalty(b.x, by, 'Bird! −50', '🐦 Hit a friendly bird!')) return;
          hit = true;
          break;
        }
      }
      if (hit) continue;

      // 2. Check hit on park visitors
      for (let j = archery.people.length - 1; j >= 0; j--) {
        const p = archery.people[j];
        const px = p.x;
        const py = p.y - 23 * p.scale;
        if (Math.abs(tipX - px) <= 17 * p.scale && Math.abs(tipY - py) <= 26 * p.scale) {
          archery.arrows.splice(i, 1);
          archery.people.splice(j, 1);
          archery.personRespawn = 2.4;
          if (applyArcheryPenalty(px, py, 'Oops! −50', '🙈 Hit a park visitor!')) return;
          hit = true;
          break;
        }
      }
      if (hit) continue;

      // 3. Check hit on tree product-fruits (moderate hitbox & respawn)
      for (const f of archery.fruits) {
        if (!f.alive || f.grow < 0.5) continue;
        const fx = f.x + Math.sin(f.swayPhase) * 3.5 * S;
        const fy = f.y + Math.cos(f.swayPhase * 0.8) * 2.2 * S;
        const hitR = 20 * S;
        if (Math.hypot(tipX - fx, tipY - fy) <= hitR) {
          f.alive = false;
          f.respawn = 1.9 + Math.random() * 1.1;
          archery.arrows.splice(i, 1);
          const t = TYPES[f.type];
          addPoints(t.pts, fx, fy, t.color);
          hit = true;
          if (state !== 'running') return;
          break;
        }
      }
      if (hit) continue;

      // 4. Remove off-screen arrows (missed)
      if (a.x > W + 40 || a.x < -40 || a.y > H + 30 || a.y < -120) {
        archery.arrows.splice(i, 1);
        if (combo > 0) setCombo(0);
      }
    }
  }

  function drawParkCloud(x, y, s) {
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.beginPath();
    ctx.arc(x, y, s * .65, 0, Math.PI * 2);
    ctx.arc(x + s * .55, y - s * .15, s * .75, 0, Math.PI * 2);
    ctx.arc(x + s * 1.15, y, s * .6, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawMountain(c) {
    const m = archery.mountain;
    if (!m) return;
    c.save();

    // Sunlit left slope
    c.fillStyle = '#8AA882';
    c.beginPath();
    c.moveTo(m.leftX, m.baseY);
    c.lineTo(m.x, m.peakY);
    c.lineTo(m.x + (m.rightX - m.x) * 0.12, m.baseY);
    c.closePath();
    c.fill();

    // Shaded right slope
    c.fillStyle = '#628064';
    c.beginPath();
    c.moveTo(m.x, m.peakY);
    c.lineTo(m.rightX, m.baseY);
    c.lineTo(m.x + (m.rightX - m.x) * 0.06, m.baseY);
    c.closePath();
    c.fill();

    // Soft snow / rocky peak cap
    const capT = 0.26;
    const capL = m.x - (m.x - m.leftX) * capT;
    const capR = m.x + (m.rightX - m.x) * capT;
    const capY = m.peakY + (m.baseY - m.peakY) * capT;
    c.fillStyle = '#F7F4EC';
    c.beginPath();
    c.moveTo(m.x, m.peakY);
    c.lineTo(capR, capY);
    c.lineTo(m.x + (capR - m.x) * 0.35, capY - 6 * S);
    c.lineTo(m.x, capY + 5 * S);
    c.lineTo(m.x - (m.x - capL) * 0.4, capY - 5 * S);
    c.lineTo(capL, capY);
    c.closePath();
    c.fill();

    // Small decorative shrubs at the mountain base
    c.fillStyle = '#4B9E4E';
    c.beginPath();
    c.arc(m.leftX + 12 * S, m.baseY, 12 * S, Math.PI, 0);
    c.arc(m.leftX + 26 * S, m.baseY, 9 * S, Math.PI, 0);
    c.arc(m.rightX - 16 * S, m.baseY, 13 * S, Math.PI, 0);
    c.arc(m.rightX - 4 * S, m.baseY, 9 * S, Math.PI, 0);
    c.fill();

    c.restore();
  }

  function drawParkTree(c, tr) {
    // Trunk
    c.fillStyle = '#8D6E63';
    rr(c, tr.x - tr.trunkW * .5, tr.canopyY + tr.r * .25, tr.trunkW, tr.trunkBaseY - (tr.canopyY + tr.r * .25), 6 * S);
    c.fill();
    c.fillStyle = '#A1887F';
    c.fillRect(tr.x - tr.trunkW * .25, tr.canopyY + tr.r * .35, tr.trunkW * .22, tr.trunkBaseY - (tr.canopyY + tr.r * .45));

    // Layered natural fluffy canopy
    const r = tr.r;
    c.fillStyle = '#3E9B47';
    c.beginPath();
    c.arc(tr.x - r * .46, tr.canopyY + r * .14, r * .62, 0, Math.PI * 2);
    c.arc(tr.x + r * .48, tr.canopyY + r * .14, r * .6, 0, Math.PI * 2);
    c.arc(tr.x, tr.canopyY - r * .22, r * .72, 0, Math.PI * 2);
    c.fill();

    c.fillStyle = '#56B85A';
    c.beginPath();
    c.arc(tr.x - r * .34, tr.canopyY + r * .02, r * .52, 0, Math.PI * 2);
    c.arc(tr.x + r * .34, tr.canopyY + r * .04, r * .5, 0, Math.PI * 2);
    c.arc(tr.x, tr.canopyY - r * .18, r * .6, 0, Math.PI * 2);
    c.fill();

    c.fillStyle = '#74CC72';
    c.beginPath();
    c.arc(tr.x - r * .16, tr.canopyY - r * .28, r * .32, 0, Math.PI * 2);
    c.arc(tr.x + r * .24, tr.canopyY - r * .14, r * .26, 0, Math.PI * 2);
    c.fill();
  }

  function buildArcheryBg() {
    if (!W || !H) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    if (!archery.bgCanvas) archery.bgCanvas = document.createElement('canvas');
    archery.bgCanvas.width = Math.round(W * dpr);
    archery.bgCanvas.height = Math.round(H * dpr);
    const bg = archery.bgCanvas.getContext('2d');
    bg.setTransform(dpr, 0, 0, dpr, 0, 0);

    // 1. Sunny natural park sky
    const sky = bg.createLinearGradient(0, 0, 0, H * 0.72);
    sky.addColorStop(0, '#AEE2FF');
    sky.addColorStop(0.6, '#DCF5FF');
    sky.addColorStop(1, '#FFFDF2');
    bg.fillStyle = sky;
    bg.fillRect(0, 0, W, H);

    // Warm sun
    const sunX = W * 0.16, sunY = H * 0.16;
    bg.fillStyle = 'rgba(255, 224, 102, 0.25)';
    bg.beginPath(); bg.arc(sunX, sunY, 44 * S, 0, Math.PI * 2); bg.fill();
    bg.fillStyle = '#FFE066';
    bg.beginPath(); bg.arc(sunX, sunY, 24 * S, 0, Math.PI * 2); bg.fill();

    // Distant rolling hills
    bg.fillStyle = '#A8E088';
    bg.beginPath();
    bg.moveTo(0, H * 0.68);
    bg.quadraticCurveTo(W * 0.26, H * 0.52, W * 0.55, H * 0.65);
    bg.quadraticCurveTo(W * 0.80, H * 0.54, W, H * 0.64);
    bg.lineTo(W, H); bg.lineTo(0, H); bg.closePath(); bg.fill();

    // Foreground park lawn
    const grass = bg.createLinearGradient(0, H * 0.66, 0, H);
    grass.addColorStop(0, '#72C964');
    grass.addColorStop(1, '#54AC4D');
    bg.fillStyle = grass;
    bg.fillRect(0, H * 0.68, W, H * 0.32);

    // Warm sandy park walking path on the right
    bg.fillStyle = '#F2E0BD';
    bg.beginPath();
    bg.ellipse(W * 0.74, H * 0.84, W * 0.32, H * 0.11, -0.04, 0, Math.PI * 2);
    bg.fill();

    // Cute minimalist park bench near trees
    const bx = W * 0.54, by = H * 0.73;
    bg.fillStyle = '#8D6E63';
    bg.fillRect(bx - 22 * S, by - 8 * S, 44 * S, 5 * S);
    bg.fillRect(bx - 20 * S, by - 15 * S, 40 * S, 4 * S);
    bg.fillStyle = '#5D4037';
    bg.fillRect(bx - 18 * S, by - 8 * S, 4 * S, 13 * S);
    bg.fillRect(bx + 14 * S, by - 8 * S, 4 * S, 13 * S);

    // Tiny wildflowers
    const flowers = [[.24,.77,'#FF8FAB'],[.33,.83,'#FFD166'],[.41,.74,'#FFFFFF'],[.60,.90,'#FFD166'],[.88,.92,'#FF8FAB']];
    flowers.forEach(([fx, fy, col]) => {
      bg.fillStyle = col;
      bg.beginPath(); bg.arc(W * fx, H * fy, 3.2 * S, 0, Math.PI * 2); bg.fill();
    });

    // Static mountain & trees baked into background canvas
    drawMountain(bg);
    archery.trees.forEach(tr => drawParkTree(bg, tr));
    archery.bgDirty = false;
  }

  function drawParkPerson(p) {
    const sc = p.scale;
    const walkSwing = p.speed > 0 ? Math.sin(p.phase) * 7 * sc : 0;
    ctx.save();
    ctx.translate(p.x, p.y);

    // Shadow
    ctx.fillStyle = 'rgba(46, 98, 46, 0.22)';
    ctx.beginPath(); ctx.ellipse(0, 2 * sc, 13 * sc, 4 * sc, 0, 0, Math.PI * 2); ctx.fill();

    // Legs
    ctx.strokeStyle = '#37474F';
    ctx.lineWidth = 4.2 * sc;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-4 * sc, -14 * sc); ctx.lineTo(-4 * sc - walkSwing * .6, 0); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(4 * sc, -14 * sc); ctx.lineTo(4 * sc + walkSwing * .6, 0); ctx.stroke();

    // Torso
    ctx.fillStyle = p.shirt;
    rr(ctx, -9.5 * sc, -32 * sc, 19 * sc, 20 * sc, 7 * sc);
    ctx.fill();

    // Arms (activity-specific)
    ctx.strokeStyle = '#FFCEAA';
    ctx.lineWidth = 3.8 * sc;
    if (p.act === 'wave') {
      const waveY = -36 * sc + Math.sin(p.phase * 1.6) * 5 * sc;
      ctx.beginPath(); ctx.moveTo(-8 * sc, -26 * sc); ctx.lineTo(-14 * sc, -17 * sc); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(8 * sc, -26 * sc); ctx.lineTo(15 * sc, waveY); ctx.stroke();
    } else if (p.act === 'balloon') {
      ctx.beginPath(); ctx.moveTo(-8 * sc, -26 * sc); ctx.lineTo(-13 * sc, -17 * sc + walkSwing * .3); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(8 * sc, -26 * sc); ctx.lineTo(14 * sc, -30 * sc); ctx.stroke();
      // Balloon string & balloon
      const bx = 17 * sc + Math.sin(p.phase * .8) * 3 * sc;
      const by = -58 * sc + Math.cos(p.phase * .8) * 2 * sc;
      ctx.strokeStyle = 'rgba(90,90,90,.55)'; ctx.lineWidth = 1.2 * sc;
      ctx.beginPath(); ctx.moveTo(14 * sc, -30 * sc); ctx.lineTo(bx, by + 9 * sc); ctx.stroke();
      ctx.fillStyle = p.balloon;
      ctx.beginPath(); ctx.ellipse(bx, by, 7.5 * sc, 9.5 * sc, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.55)';
      ctx.beginPath(); ctx.ellipse(bx - 2.5 * sc, by - 3 * sc, 2 * sc, 3.2 * sc, -.3, 0, Math.PI * 2); ctx.fill();
    } else if (p.act === 'ball') {
      const bounce = Math.abs(Math.sin(p.phase)) * 12 * sc;
      ctx.beginPath(); ctx.moveTo(-8 * sc, -26 * sc); ctx.lineTo(-13 * sc, -18 * sc); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(8 * sc, -26 * sc); ctx.lineTo(14 * sc, -20 * sc - bounce * .25); ctx.stroke();
      ctx.fillStyle = '#FFCA28';
      ctx.beginPath(); ctx.arc(17 * sc, -4 * sc - bounce, 5 * sc, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#EF6C00'; ctx.lineWidth = 1.2 * sc; ctx.stroke();
    } else {
      ctx.beginPath(); ctx.moveTo(-8 * sc, -26 * sc); ctx.lineTo(-13 * sc, -17 * sc - walkSwing * .4); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(8 * sc, -26 * sc); ctx.lineTo(13 * sc, -17 * sc + walkSwing * .4); ctx.stroke();
    }

    // Head
    ctx.fillStyle = '#FFCEAA';
    ctx.beginPath(); ctx.arc(0, -40 * sc, 8.8 * sc, 0, Math.PI * 2); ctx.fill();
    // Hair cap
    ctx.fillStyle = p.hair;
    ctx.beginPath(); ctx.arc(0, -41.5 * sc, 8.8 * sc, Math.PI * 1.05, Math.PI * 1.95); ctx.fill();
    // Eyes & smile
    ctx.fillStyle = '#2B1520';
    ctx.beginPath(); ctx.arc(-2.8 * sc, -40.5 * sc, 1.2 * sc, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(2.8 * sc, -40.5 * sc, 1.2 * sc, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#7A4030'; ctx.lineWidth = 1.2 * sc;
    ctx.beginPath(); ctx.arc(0, -38.5 * sc, 2.8 * sc, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();

    ctx.restore();
  }

  function drawArcherBow() {
    const bx = archery.bowX, by = archery.bowY;
    // Cute grassy mound on the left
    ctx.fillStyle = '#5BB756';
    ctx.beginPath(); ctx.ellipse(bx, H * 0.84, 58 * S, 26 * S, 0, 0, Math.PI * 2); ctx.fill();

    // Cute kid archer standing behind the bow
    ctx.save();
    ctx.translate(bx - 16 * S, by + 22 * S);
    ctx.fillStyle = '#602D44';
    rr(ctx, -10 * S, -22 * S, 20 * S, 24 * S, 7 * S); ctx.fill();
    ctx.fillStyle = '#FFCEAA';
    ctx.beginPath(); ctx.arc(0, -31 * S, 9.5 * S, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#BB916F';
    ctx.beginPath(); ctx.arc(0, -33 * S, 9.6 * S, Math.PI, 0); ctx.fill();
    ctx.fillRect(-10 * S, -35 * S, 22 * S, 3 * S);
    ctx.fillStyle = '#2B1520';
    ctx.beginPath(); ctx.arc(3.5 * S, -31 * S, 1.4 * S, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // Arrow aim assistant dots (reflects live power & wind while aiming/charging)
    if (state === 'running') {
      const pwr = archery.charging ? archery.charge : archery.lastPower;
      const sp = archerySpeed(pwr), g = archeryGravity(), wx = archery.wind * S, ang = archery.angle;
      const sx = bx + Math.cos(ang) * 26 * S, sy = by + Math.sin(ang) * 26 * S;
      ctx.fillStyle = archery.charging ? 'rgba(96, 45, 68, 0.62)' : 'rgba(96, 45, 68, 0.34)';
      for (let k = 1; k <= 8; k++) {
        const t = k * 0.07;
        const px = sx + Math.cos(ang) * sp * t + 0.5 * wx * t * t;
        const py = sy + Math.sin(ang) * sp * t + 0.5 * g * t * t;
        ctx.globalAlpha = (archery.charging ? 0.85 : 0.55) - k * 0.06;
        ctx.beginPath(); ctx.arc(px, py, (3.6 - k * 0.22) * S, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    // Rotating Bow
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(archery.angle);

    // Bowstring (pulls visibly further back as power charges!)
    const pull = archery.cooldown > 0 ? 0 : (archery.charging ? (4 + archery.charge * 18) * S : 4 * S);
    ctx.strokeStyle = '#FFF8F0'; ctx.lineWidth = 2 * S;
    ctx.beginPath();
    ctx.moveTo(4 * S, -24 * S);
    ctx.lineTo(-4 * S - pull, 0);
    ctx.lineTo(4 * S, 24 * S);
    ctx.stroke();

    // Bow arc
    ctx.strokeStyle = '#7A4F30'; ctx.lineWidth = 5 * S; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(-4 * S, 0, 26 * S, -Math.PI * 0.42, Math.PI * 0.42);
    ctx.stroke();

    // Plum grip
    ctx.strokeStyle = '#602D44'; ctx.lineWidth = 6 * S;
    ctx.beginPath(); ctx.moveTo(21 * S, -6 * S); ctx.lineTo(21 * S, 6 * S); ctx.stroke();

    // Ready arrow on bow
    if (archery.cooldown <= 0) {
      drawArrowShape(ctx, 8 * S - pull, 0, 0);
    }
    ctx.restore();

    // Arrow Speed / Power Gauge right below the archer
    const barW = 74 * S, barH = 11 * S;
    const barX = clamp(bx - barW * 0.5, 10 * S, W - barW - 10 * S);
    const barY = by + 44 * S;
    const displayPwr = archery.charging ? archery.charge : archery.lastPower;

    ctx.save();
    ctx.fillStyle = 'rgba(43, 21, 32, 0.72)';
    rr(ctx, barX - 2, barY - 2, barW + 4, barH + 4, 7 * S);
    ctx.fill();

    const pGrad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
    pGrad.addColorStop(0, '#66BB6A');
    pGrad.addColorStop(0.55, '#FFD166');
    pGrad.addColorStop(1, '#EF5350');
    ctx.fillStyle = pGrad;
    ctx.globalAlpha = archery.charging ? 1 : 0.45;
    rr(ctx, barX, barY, Math.max(4, barW * displayPwr), barH, 5 * S);
    ctx.fill();
    ctx.globalAlpha = 1;

    ctx.fillStyle = '#FFFFFF';
    ctx.font = `700 ${10 * S}px Fredoka, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(archery.charging ? `⚡ ${Math.round(archery.charge * 100)}%` : 'HOLD TO CHARGE', barX + barW * 0.5, barY + barH + 4 * S);
    ctx.restore();

    // Subtle Wind indicator in top-left sky
    const windLvl = Math.max(1, Math.min(3, Math.round(Math.abs(archery.wind) / 24)));
    const windArrow = archery.wind >= 0 ? '→'.repeat(windLvl) : '←'.repeat(windLvl);
    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
    rr(ctx, 12 * S, 12 * S, 96 * S, 24 * S, 12 * S);
    ctx.fill();
    ctx.fillStyle = '#431D2F';
    ctx.font = `600 ${11.5 * S}px Fredoka, sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`🍃 Wind ${windArrow}`, 20 * S, 24 * S);
    ctx.restore();
  }

  function drawArrowShape(c, x, y, ang) {
    c.save();
    c.translate(x, y);
    c.rotate(ang);
    // Shaft
    c.strokeStyle = '#8D6E63'; c.lineWidth = 2.8 * S; c.lineCap = 'round';
    c.beginPath(); c.moveTo(-16 * S, 0); c.lineTo(14 * S, 0); c.stroke();
    // Fletching feathers (brand plum + tan)
    c.fillStyle = '#602D44';
    c.beginPath();
    c.moveTo(-16 * S, 0); c.lineTo(-22 * S, -5.5 * S); c.lineTo(-12 * S, -1.5 * S); c.closePath(); c.fill();
    c.fillStyle = '#BB916F';
    c.beginPath();
    c.moveTo(-16 * S, 0); c.lineTo(-22 * S, 5.5 * S); c.lineTo(-12 * S, 1.5 * S); c.closePath(); c.fill();
    // Arrowhead
    c.fillStyle = '#431D2F';
    c.beginPath();
    c.moveTo(18 * S, 0); c.lineTo(10 * S, -4.5 * S); c.lineTo(12 * S, 0); c.lineTo(10 * S, 4.5 * S);
    c.closePath(); c.fill();
    c.restore();
  }

  function renderArchery() {
    // 1. Blit pre-rendered static park scene (sky, sun, hills, lawn, path, bench, mountain, trees)
    if (archery.bgDirty || !archery.bgCanvas) buildArcheryBg();
    ctx.drawImage(archery.bgCanvas, 0, 0, W, H);

    // 2. Drifting clouds
    archery.clouds.forEach(cl => drawParkCloud(cl.x, cl.y, cl.s));

    // 3. Hanging fruits on trees (no expensive shadowBlur per frame)
    archery.fruits.forEach(f => {
      if (!f.alive) return;
      const fx = f.x + Math.sin(f.swayPhase) * 3.5 * S;
      const fy = f.y + Math.cos(f.swayPhase * 0.8) * 2.2 * S;
      ctx.strokeStyle = '#6D4C41'; ctx.lineWidth = 2 * S;
      ctx.beginPath(); ctx.moveTo(f.x, f.y - 16 * S); ctx.lineTo(fx, fy - 4 * S); ctx.stroke();

      ctx.save();
      ctx.translate(fx, fy);
      ctx.scale(f.grow, f.grow);
      ctx.rotate(Math.sin(f.swayPhase) * 0.12);
      const sz = (f.type === 'banana' ? 19 : 17) * S;
      TYPES[f.type].draw(ctx, sz);
      ctx.restore();
    });

    // 4. Park visitors (pre-sorted by Y)
    archery.people.forEach(drawParkPerson);

    // 5. Friendly park birds flying across the sky in front of the trees
    archery.parkBirds.forEach(b => {
      const savedY = b.y;
      b.y = savedY + Math.sin(b.wingPhase * .5) * b.bobAmp;
      drawBird(ctx, b);
      b.y = savedY;
    });

    // 6. Left-side archer & bow
    drawArcherBow();

    // 7. Flying arrows
    archery.arrows.forEach(a => drawArrowShape(ctx, a.x, a.y, a.ang));
  }

  /* =========================================================
     MASTER LOOP, RESIZE, MODE SWITCHING & COMPLETION
     ========================================================= */
  function resize() {
    const r = wrap.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const oldW = W || r.width;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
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

    if (archery.trees.length) updateArcheryLayout();
    if (state !== 'running') render();
  }

  function render() {
    ctx.save();
    ctx.clearRect(0, 0, W, H);
    if (shake > 0) ctx.translate((Math.random() - .5) * shake * .6, (Math.random() - .5) * shake * .6);

    if (activeGame === 'archery') renderArchery();
    else renderCatch();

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
      ctx.fillStyle = `rgba(217,59,78,${flash * .22})`;
      ctx.fillRect(0, 0, W, H);
    }
  }

  function loop(t) {
    if (state !== 'running') return;
    const dtSec = Math.min(0.05, Math.max(0.001, (t - last) / 1000));
    last = t;

    if (activeGame === 'archery') updateArchery(dtSec);
    else updateCatch(dtSec);

    pops.forEach(p => { p.y -= 55 * S * dtSec; p.life -= dtSec; });
    pops = pops.filter(p => p.life > 0);
    sparks.forEach(p => { p.x += p.vx * dtSec; p.y += p.vy * dtSec; p.vy += 420 * S * dtSec; p.life -= dtSec; });
    sparks = sparks.filter(p => p.life > 0);
    shake = Math.max(0, shake - 60 * dtSec);
    flash = Math.max(0, flash - 2.8 * dtSec);
    if (bagPulse > 0) bagPulse = Math.max(0, bagPulse - 4.5 * dtSec);
    else if (bagPulse < 0) bagPulse = Math.min(0, bagPulse + 4.5 * dtSec);

    render();
    if (state === 'running') raf = requestAnimationFrame(loop);
  }

  function showGameSelector() {
    if (!CONFIG.enableCatchGame) {
      startSelectedGame('archery');
      return;
    }
    state = 'select';
    cancelAnimationFrame(raf);
    keys.left = keys.right = keys.up = keys.down = false;
    ui.gameTitle.textContent = 'Wise Games Arcade 🎮';
    ui.ovSelect.hidden = false;
    ui.ovDefault.hidden = true;
    ui.ovClaim.hidden = true;
    overlay.classList.remove('hidden');
    render();
  }

  function applyGameUI(mode) {
    const isArchery = mode === 'archery';
    ui.gameTitle.textContent = isArchery ? 'Wise Park Archery 🏹' : 'Catch the Wise Deals 🛍️';
    ui.timer.hidden = false;
    ui.lives.hidden = !isArchery;
    $$('.legend-catch').forEach(el => { el.hidden = isArchery; });
    $$('.legend-archery').forEach(el => { el.hidden = !isArchery; });
    ui.legendEgg.hidden = isArchery;
    ui.legendPerson.hidden = !isArchery;
    ui.switchGameBtn.hidden = !CONFIG.enableCatchGame;
    ui.changeGameBtn.hidden = !CONFIG.enableCatchGame;
    ui.claimSwitchBtn.hidden = !CONFIG.enableCatchGame;
    canvas.classList.toggle('mode-archery', isArchery);
  }

  function startSelectedGame(mode) {
    activeGame = mode || activeGame;
    applyGameUI(activeGame);

    pops = []; sparks = [];
    score = 0; mult = 1; bagPulse = 0; shake = 0; flash = 0;
    setCombo(0);
    ui.score.textContent = 0;

    if (activeGame === 'archery') {
      lives = CONFIG.archeryLives;
      renderLives();
      timeLeft = CONFIG.archerySeconds;
      updateTimerDisplay(true);
      archery.angle = archery.targetAngle = -0.68;
      archery.charging = false;
      archery.charge = 0;
      archery.lastPower = 0.65;
      archery.cooldown = 0.15;
      setupArcheryScene();
      toast('🏹 Arc your arrows OVER the mountain — hold & release to charge!');
    } else {
      items = []; birds = [];
      timeLeft = CONFIG.roundSeconds;
      updateTimerDisplay();
      spawnIn = 0.35;
      player.x = player.tx = W / 2;
      player.vx = 0; player.tilt = 0;
      for (let i = 0; i < 3; i++) birds.push(createBird(false));
    }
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
    keys.left = keys.right = keys.up = keys.down = false;
    ui.ovSelect.hidden = true;
    ui.ovClaim.hidden = true;
    ui.ovDefault.hidden = false;
    ui.title.textContent = 'Paused ⏸';
    ui.text.innerHTML = `Current score: <b>${score}</b> / ${CONFIG.unlockScore} &nbsp;•&nbsp; Best: <b>${best}</b>`;
    ui.start.textContent = '▶ Resume';
    overlay.classList.remove('hidden');
  }

  function completeGame(won, reason = 'finish') {
    state = 'finished';
    finalScore = score;
    archery.charging = false;
    archery.charge = 0;
    cancelAnimationFrame(raf);
    keys.left = keys.right = keys.up = keys.down = false;
    updateTimerDisplay(true);
    render();

    if (won) {
      burstAt(wrap, 150, 1.2);
      toast('🎉 500 Points! You won 10% OFF!');
      ui.claimTitle.textContent = '🎉 500 Points! You Won 10% OFF!';
      ui.claimIntro.innerHTML = 'Enter your name and email to save your win and unlock your <b>10% discount code</b>.';
      ui.claimBtn.textContent = 'Save & Unlock 10% Code';
    } else {
      const heading = reason === 'lives' ? 'Game Over! 🏹' : 'Game Complete! 🛍️';
      const sub = reason === 'lives'
        ? `All 3 lifelines used! Final score: <b>${score}</b>. Enter your name &amp; email to save your score — reach <b>${CONFIG.unlockScore}</b> for <b>10% OFF</b>!`
        : `You scored <b>${score}</b> points! Enter your name &amp; email to save your score — reach <b>${CONFIG.unlockScore}</b> to win <b>10% OFF</b>.`;
      toast(`${heading} Score: ${score}`);
      ui.claimTitle.textContent = heading;
      ui.claimIntro.innerHTML = sub;
      ui.claimBtn.textContent = 'Save My Score';
    }

    ui.ovSelect.hidden = true;
    ui.ovDefault.hidden = true;
    ui.ovClaim.hidden = false;
    ui.claimForm.hidden = false;
    ui.claimSuccess.hidden = true;
    ui.claimMsg.textContent = '';
    ui.claimMsg.className = 'form-msg';
    overlay.classList.remove('hidden');
    setTimeout(() => ui.claimName.focus(), 120);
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

  // Game selector & HUD button events
  $$('.game-choice').forEach(btn => {
    btn.addEventListener('click', () => startSelectedGame(btn.dataset.game));
    btn.addEventListener('pointerenter', () => {
      if (state === 'select' && activeGame !== btn.dataset.game) {
        activeGame = btn.dataset.game;
        render();
      }
    });
  });
  ui.start.addEventListener('click', () => (state === 'paused' ? run() : startSelectedGame(activeGame)));
  ui.playAgainBtn.addEventListener('click', () => startSelectedGame(activeGame));
  ui.switchGameBtn.addEventListener('click', showGameSelector);
  ui.changeGameBtn.addEventListener('click', showGameSelector);
  ui.claimSwitchBtn.addEventListener('click', showGameSelector);
  ui.pauseBtn.addEventListener('click', () => {
    if (state === 'running') pause();
    else if (state === 'paused') run();
  });
  ui.finishBtn.addEventListener('click', () => {
    if (state === 'running' || state === 'paused') {
      completeGame(score >= CONFIG.unlockScore, 'finish');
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
    fd.append('score', String(finalScore));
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

  // Pointer & mobile touch controls for both games
  const pointerPos = e => {
    const r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  canvas.addEventListener('pointermove', e => {
    if (state !== 'running') return;
    const p = pointerPos(e);
    if (activeGame === 'archery') {
      aimArcheryAt(p.x, p.y);
    } else {
      player.mode = 'pointer';
      player.tx = p.x;
    }
  });
  canvas.addEventListener('pointerdown', e => {
    if (state !== 'running') return;
    const p = pointerPos(e);
    if (activeGame === 'archery') {
      aimArcheryAt(p.x, p.y);
      archery.angle = archery.targetAngle;
      startBowCharge();
      if (canvas.setPointerCapture) canvas.setPointerCapture(e.pointerId);
    } else {
      player.mode = 'pointer';
      player.tx = p.x;
      if (canvas.setPointerCapture) canvas.setPointerCapture(e.pointerId);
    }
  });
  addEventListener('pointerup', () => {
    if (state === 'running' && activeGame === 'archery' && archery.charging) {
      releaseBowShot();
    }
  });
  addEventListener('pointercancel', () => {
    archery.charging = false;
    archery.charge = 0;
  });

  // Keyboard controls for both games
  addEventListener('keydown', e => {
    if (state !== 'running') return;
    if (activeGame === 'archery') {
      if (['ArrowUp', 'w', 'W'].includes(e.key)) { keys.up = true; e.preventDefault(); }
      if (['ArrowDown', 's', 'S'].includes(e.key)) { keys.down = true; e.preventDefault(); }
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        if (!e.repeat) startBowCharge();
      }
      if (['p', 'P', 'Escape'].includes(e.key)) { archery.charging = false; pause(); }
    } else {
      if (['ArrowLeft', 'a', 'A'].includes(e.key)) { keys.left = true; player.mode = 'keys'; e.preventDefault(); }
      if (['ArrowRight', 'd', 'D'].includes(e.key)) { keys.right = true; player.mode = 'keys'; e.preventDefault(); }
      if (['p', 'P', 'Escape'].includes(e.key)) pause();
    }
  });
  addEventListener('keyup', e => {
    if (['ArrowLeft', 'a', 'A'].includes(e.key)) keys.left = false;
    if (['ArrowRight', 'd', 'D'].includes(e.key)) keys.right = false;
    if (['ArrowUp', 'w', 'W'].includes(e.key)) keys.up = false;
    if (['ArrowDown', 's', 'S'].includes(e.key)) keys.down = false;
    if ((e.key === ' ' || e.key === 'Enter') && state === 'running' && activeGame === 'archery' && archery.charging) {
      releaseBowShot();
    }
  });

  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(wrap);
  else addEventListener('resize', resize);
  resize();
  seedCatchDemo();
  setupArcheryScene();
  applyGameUI(activeGame);
  renderLives();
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
