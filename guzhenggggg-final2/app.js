(() => {
  'use strict';

  const canvas = document.getElementById('scene');
  const ctx = canvas.getContext('2d', { alpha: true });
  const video = document.getElementById('camera');
  const cameraBtn = document.getElementById('cameraBtn');
  const playBtn = document.getElementById('playBtn');
  const resetBtn = document.getElementById('resetBtn');
  const songBtn = document.getElementById('songBtn');
  const songPage = document.getElementById('songPage');
  const closeSongPage = document.getElementById('closeSongPage');
  const songChoices = document.getElementById('songChoices');
  const startSong = document.getElementById('startSong');
  const currentSongLabel = document.getElementById('currentSongLabel');
  const progressLabel = document.getElementById('progressLabel');
  const completePage = document.getElementById('completePage');
  const completeTitle = document.getElementById('completeTitle');
  const completeText = document.getElementById('completeText');
  const completeReset = document.getElementById('completeReset');
  const completeChoose = document.getElementById('completeChoose');
  const aboutBtn = document.getElementById('aboutBtn');
  const aboutPage = document.getElementById('aboutPage');
  const closeAbout = document.getElementById('closeAbout');
  const volumeControl = document.getElementById('volume');

  let W = 0, H = 0, DPR = 1;
  let stars = [], ripples = [], glints = [];
  let audioCtx = null, masterGain = null, hands = null, frameId = null;
  let cameraOn = false, demoTimer = null, lastFingerPoints = [];
  let lastTrigger = { left: -Infinity, right: -Infinity };
  let cameraStarting = false, lastVideoTime = -1, cameraGeneration = 0;
  const status = document.getElementById("trackingStatus");
  const HANDS_BASE = "https://cdn.jsdelivr.net/npm/@mediapipe/hands@0.4.1675469240/";
  let pointer = null, stepIndex = 0, nowTime = 0;
  const STRING_COUNT = 21;
  const stringState = [];

  // Standard D-pentatonic guzheng tuning from D2 to D6 (MIDI 38..86).
  // The visual rows run from the treble register at the top to the bass register at the bottom.
  const tuningLowToHigh = [38, 40, 42, 45, 47, 50, 52, 54, 57, 59, 62, 64, 66, 69, 71, 74, 76, 78, 81, 83, 86];
  const strings = tuningLowToHigh.slice().reverse().map((midi, index) => ({
    index, midi, y: 0, phase: Math.random() * Math.PI * 2, pluck: 0, energy: 0
  }));

  // Water-glass palette: noticeable color, but softened with pearl-like highlights.
  const waterPalette = [
    { deep: '#168f9c', mid: '#53e4d7', light: '#e0fff5', tint: '#8cefe0' },
    { deep: '#416dd1', mid: '#77bdff', light: '#eefaff', tint: '#9caaff' },
    { deep: '#a44fa9', mid: '#e69bdd', light: '#fff0fd', tint: '#c5a4ff' },
    { deep: '#bc5d75', mid: '#ff9db6', light: '#fff0ea', tint: '#ffc5d4' },
    { deep: '#b77a35', mid: '#f2ca78', light: '#fff8d9', tint: '#ffe7a3' },
    { deep: '#378e67', mid: '#8ee5ad', light: '#efffe8', tint: '#b3f0c9' },
    { deep: '#6853c5', mid: '#b4a0ff', light: '#f9f1ff', tint: '#d7c4ff' }
  ];

  // Compact demonstration arrangement inspired by the uploaded numbered score.
  // Each step may ask for the left hand, right hand, or both at once.
  // A following step is revealed only after all notes in the current step are played.
  const baseScore = [
    { l: [15, .29], r: [7, .72] },
    { l: null,       r: [6, .83] },
    { l: [17, .19], r: [9, .64] },
    { l: [13, .39], r: null },
    { l: null,       r: [10, .77] },
    { l: [16, .31], r: [8, .69] },
    { l: [18, .22], r: null },
    { l: null,       r: [5, .86] },
    { l: [14, .42], r: [9, .61] },
    { l: null,       r: [7, .75] },
    { l: [17, .24], r: [11, .66] },
    { l: [15, .36], r: null },
    { l: null,       r: [8, .81] },
    { l: [18, .17], r: [10, .71] },
    { l: [13, .32], r: null },
    { l: null,       r: [6, .62] },
    { l: [16, .40], r: [9, .78] },
    { l: [19, .21], r: null },
    { l: null,       r: [7, .67] },
    { l: [15, .34], r: [11, .82] }
  ];

  let score = baseScore.map(step => ({ ...step }));
  let selectedSong = 'blue-and-white';
  let selectedDifficulty = 'easy';
  const difficultySettings = {
    easy: { label: '入门', interval: 1050, hitScale: 1.18 },
    normal: { label: '标准', interval: 820, hitScale: 1 },
    hard: { label: '进阶', interval: 610, hitScale: .82 }
  };
  const songCatalog = [
    { id: 'blue-and-white', title: '青花瓷', detail: '青蓝水墨 · 20 个乐句', theme: 'porcelain', score: baseScore },
    { id: 'moonlit-river', title: '春江花月夜', detail: '月色版 · 20 个乐句', score: [
      {l:[10,.22],r:[5,.68]},{l:[12,.28],r:[7,.76]},{l:[14,.34],r:[9,.61]},{l:[12,.42],r:null},{l:null,r:[8,.72]},
      {l:[15,.3],r:[10,.8]},{l:[17,.22],r:null},{l:null,r:[6,.66]},{l:[14,.38],r:[8,.74]},{l:null,r:[11,.58]},
      {l:[16,.25],r:[9,.82]},{l:[18,.32],r:null},{l:null,r:[7,.7]},{l:[15,.4],r:[10,.63]},{l:[13,.2],r:null},
      {l:null,r:[8,.77]},{l:[17,.35],r:[11,.66]},{l:[19,.24],r:null},{l:null,r:[9,.73]},{l:[16,.31],r:[12,.84]}
    ], theme: 'moon' },
    { id: 'mountain-flow', title: '高山流水', detail: '山水版 · 20 个乐句', score: [
      {l:[18,.18],r:[3,.8]},{l:null,r:[5,.7]},{l:[16,.26],r:[7,.64]},{l:[14,.36],r:null},{l:null,r:[9,.78]},
      {l:[12,.3],r:[6,.86]},{l:[10,.22],r:null},{l:null,r:[4,.68]},{l:[15,.43],r:[8,.58]},{l:null,r:[10,.75]},
      {l:[17,.2],r:[6,.65]},{l:[13,.34],r:null},{l:null,r:[8,.82]},{l:[11,.28],r:[5,.69]},{l:[9,.4],r:null},
      {l:null,r:[7,.6]},{l:[14,.33],r:[9,.8]},{l:[18,.2],r:null},{l:null,r:[4,.73]},{l:[16,.38],r:[6,.86]}
    ], theme: 'mountain' }
  ];

  function buildSongScore(song) {
    return song.score.map(step => {
      const note = value => value ? [value[0], value[1]] : null;
      return { l: note(step.l), r: note(step.r) };
    });
  }

  function completedNotes() {
    return score.reduce((total, step) => total + (step.hitL ? 1 : 0) + (step.hitR ? 1 : 0), 0);
  }

  function updateHud() {
    const song = songCatalog.find(item => item.id === selectedSong);
    currentSongLabel.textContent = `${song.title} · ${difficultySettings[selectedDifficulty].label}`;
    progressLabel.textContent = `进度 ${completedNotes()} / ${score.reduce((total, step) => total + (step.l ? 1 : 0) + (step.r ? 1 : 0), 0)}`;
  }

  function activeTheme() {
    return songCatalog.find(item => item.id === selectedSong)?.theme || 'porcelain';
  }

  function showComplete() {
    const song = songCatalog.find(item => item.id === selectedSong);
    completeTitle.textContent = song.title;
    completeText.textContent = `已完成 ${completedNotes()} 个音符 · ${difficultySettings[selectedDifficulty].label}难度`;
    completePage.hidden = false;
  }

  function renderSongChoices() {
    songChoices.innerHTML = songCatalog.map(song => `<button type="button" class="song-choice${song.id === selectedSong ? ' selected' : ''}" data-song="${song.id}"><strong>${song.title}</strong><span>${song.detail}</span></button>`).join('');
    songChoices.querySelectorAll('[data-song]').forEach(button => button.addEventListener('click', () => {
      selectedSong = button.dataset.song;
      renderSongChoices();
    }));
  }

  function openSongPage() { renderSongChoices(); songPage.hidden = false; }
  function closeSongSelection() { songPage.hidden = true; }
  songBtn.addEventListener('click', openSongPage);
  closeSongPage.addEventListener('click', closeSongSelection);
  songPage.addEventListener('click', event => { if (event.target === songPage) closeSongSelection(); });
  document.querySelectorAll('.difficulty').forEach(button => button.addEventListener('click', () => {
    selectedDifficulty = button.dataset.difficulty;
    document.querySelectorAll('.difficulty').forEach(item => item.classList.toggle('active', item === button));
  }));
  startSong.addEventListener('click', () => {
    score = buildSongScore(songCatalog.find(song => song.id === selectedSong));
    resetScore();
    const song = songCatalog.find(item => item.id === selectedSong);
    status.textContent = `${song.title} · ${difficultySettings[selectedDifficulty].label} · 用食指指尖碰触红点`;
    updateHud();
    closeSongSelection();
  });
  completeReset.addEventListener('click', () => { completePage.hidden = true; resetScore(); });
  completeChoose.addEventListener('click', () => { completePage.hidden = true; openSongPage(); });
  aboutBtn.addEventListener('click', () => { aboutPage.hidden = false; });
  closeAbout.addEventListener('click', () => { aboutPage.hidden = true; });
  aboutPage.addEventListener('click', event => { if (event.target === aboutPage) aboutPage.hidden = true; });

  function currentStep() { return score[stepIndex] || null; }

  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    canvas.style.width = `${W}px`;
    canvas.style.height = `${H}px`;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    stars = Array.from({ length: Math.max(95, Math.floor(W * H / 1450)) }, () => ({
      x: Math.random() * W,
      y: Math.random() * H,
      r: Math.random() * 1.15 + .16,
      alpha: Math.random() * .62 + .12,
      phase: Math.random() * Math.PI * 2,
      speed: Math.random() * .012 + .003
    }));
    // Use the entire screen height for all 21 strings, not a compressed middle band.
    const top = 2;
    const bottom = H - 2;
    const gap = (bottom - top) / (STRING_COUNT - 1);
    strings.forEach((s, i) => { s.y = top + i * gap; });
  }

  function ensureAudio() {
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      masterGain = audioCtx.createGain();
      masterGain.gain.value = Number(volumeControl.value) / 100;
      masterGain.connect(audioCtx.destination);
    }
    if (audioCtx.state === 'suspended') audioCtx.resume();
  }

  volumeControl.addEventListener('input', () => {
    if (masterGain && audioCtx) masterGain.gain.setTargetAtTime(Number(volumeControl.value) / 100, audioCtx.currentTime, .035);
  });

  // A softly plucked string approximation. Replace the oscillator source with licensed recordings
  // for sample-accurate real-instrument timbre.
  function playString(index, velocity = .66, side = 'right') {
    const s = strings[index];
    if (!s) return;
    ensureAudio();
    const frequency = 440 * Math.pow(2, (s.midi - 69) / 12);
    const t = audioCtx.currentTime;
    const partials = [1, 2.005, 3.01, 4.08, 5.42];
    const levels = [.22, .075, .04, .022, .012];
    partials.forEach((partial, k) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      const filter = audioCtx.createBiquadFilter();
      osc.type = k === 0 ? 'triangle' : 'sine';
      osc.frequency.value = frequency * partial;
      filter.type = 'lowpass';
      filter.frequency.value = Math.min(7000, 3600 / (1 + k * .44));
      const amp = Math.max(.001, velocity * levels[k]);
      gain.gain.setValueAtTime(.0001, t);
      gain.gain.exponentialRampToValueAtTime(amp, t + .009 + k * .001);
      gain.gain.exponentialRampToValueAtTime(.0001, t + [2.6, 1.9, 1.35, .95, .68][k]);
      osc.connect(filter); filter.connect(gain); gain.connect(masterGain);
      osc.start(t); osc.stop(t + 2.7);
    });
    s.pluck = 1;
    s.energy = velocity;
    const step = currentStep();
    const target = step?.[side === 'left' ? 'l' : 'r'];
    const x = target ? target[1] * W : (side === 'left' ? W * .28 : W * .72);
    addWaterRipple(x, s.y, velocity, index, side);
  }

  function addWaterRipple(x, y, velocity, stringIndex, side) {
    const paletteIndex = (stringIndex * 3 + Math.round(velocity * 7) + (side === 'left' ? 2 : 0)) % waterPalette.length;
    const color = waterPalette[paletteIndex];
    // Water rings are deliberately broad. They grow far beyond the tiny point and can overlap.
    ripples.push({
      x, y, color, side, age: 0,
      duration: 2450 + velocity * 500,
      maxRadius: Math.max(180, Math.min(W * .47, H * .54)) * (.78 + velocity * .58),
      strength: .58 + velocity * .42,
      phase: Math.random() * Math.PI * 2,
      seed: Math.random() * 100,
      vertical: .57 + Math.random() * .12
    });
    // Small, luminous droplets provide a little surface sparkle rather than confetti.
    for (let i = 0; i < 14; i++) {
      const a = Math.random() * Math.PI * 2;
      const speed = .35 + Math.random() * 1.55;
      glints.push({
        x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed * .55,
        life: .65 + Math.random() * .55, size: .55 + Math.random() * 1.35,
        color: i % 3 === 0 ? color.light : color.mid
      });
    }
  }

  function drawStars(time) {
    for (const s of stars) {
      s.phase += s.speed;
      ctx.globalAlpha = s.alpha * (.68 + .32 * Math.sin(s.phase));
      ctx.fillStyle = '#f7f0e5';
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawThemeBackdrop(time) {
    const total = score.reduce((sum, step) => sum + (step.l ? 1 : 0) + (step.r ? 1 : 0), 0);
    const reveal = Math.min(1, completedNotes() / Math.max(1, total));
    ctx.save();
    if (activeTheme() === 'moon') {
      const moonX = W * .78, moonY = H * .2, moonR = Math.min(W, H) * (.08 + reveal * .035);
      const glow = ctx.createRadialGradient(moonX, moonY, 0, moonX, moonY, moonR * 2.8);
      glow.addColorStop(0, `rgba(255,239,186,${.22 + reveal * .2})`); glow.addColorStop(1, 'rgba(255,239,186,0)');
      ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(moonX, moonY, moonR * 2.8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = `rgba(250,239,190,${.45 + reveal * .32})`; ctx.beginPath(); ctx.arc(moonX, moonY, moonR, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = `rgba(117,181,205,${.12 + reveal * .22})`; ctx.lineWidth = 1;
      for (let i = 1; i < 7; i++) { ctx.beginPath(); ctx.ellipse(W*.5, H*.82, W*(.12+i*.09), H*(.018+i*.009), 0, 0, Math.PI*2); ctx.stroke(); }
    } else if (activeTheme() === 'mountain') {
      const a = .14 + reveal * .25;
      ctx.fillStyle = `rgba(74,108,107,${a})`; ctx.beginPath(); ctx.moveTo(0,H*.72); ctx.lineTo(W*.23,H*.36); ctx.lineTo(W*.43,H*.72); ctx.lineTo(W*.65,H*.28); ctx.lineTo(W,H*.72); ctx.closePath(); ctx.fill();
      ctx.fillStyle = `rgba(28,57,66,${a + .08})`; ctx.beginPath(); ctx.moveTo(0,H*.8); ctx.lineTo(W*.36,H*.48); ctx.lineTo(W*.56,H*.76); ctx.lineTo(W*.8,H*.43); ctx.lineTo(W,H*.78); ctx.lineTo(W,H); ctx.lineTo(0,H); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = `rgba(185,224,210,${.08 + reveal * .17})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(W*.48,H*.53); ctx.bezierCurveTo(W*.45,H*.68,W*.58,H*.69,W*.55,H); ctx.stroke();
    } else {
      ctx.strokeStyle = `rgba(104,192,206,${.06 + reveal * .12})`; ctx.lineWidth = 1.2;
      for (let i = 0; i < 5; i++) { const x = W * (.14 + i * .18); ctx.beginPath(); ctx.arc(x, H*.2 + Math.sin(time*.0003+i)*12, 34 + i*8, 0, Math.PI*2); ctx.stroke(); }
      ctx.fillStyle = `rgba(54,128,151,${.06 + reveal * .1})`; ctx.beginPath(); ctx.ellipse(W*.5,H*.48,W*.4,H*.18,0,0,Math.PI*2); ctx.fill();
    }
    ctx.restore();
  }

  function drawStrings(time) {
    // The fine rows continue from one screen edge to the other, including behind the controls.
    for (let i = 0; i < strings.length; i++) {
      const s = strings[i];
      const energy = s.pluck;
      const amplitude = energy * Math.min(10, H * .012);
      const lineY = s.y;
      ctx.beginPath();
      for (let x = 0; x <= W; x += 5) {
        const envelope = Math.sin(Math.PI * x / Math.max(1, W));
        const vibration = Math.sin(x * .046 + time * .026 + s.phase) * amplitude * envelope;
        const yy = lineY + vibration;
        if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
      }
      const isAnchor = i % 5 === 0;
      ctx.strokeStyle = isAnchor ? 'rgba(222, 197, 137, .58)' : 'rgba(205, 212, 226, .43)';
      ctx.lineWidth = isAnchor ? 1.05 : .76;
      if (energy > .1) {
        ctx.shadowBlur = 9 + energy * 15;
        ctx.shadowColor = s.energy > .7 ? '#bdebf0' : '#dfc99f';
      }
      ctx.stroke();
      ctx.shadowBlur = 0;
      s.pluck *= .956;
      s.energy *= .94;
    }
  }

  function buildIrregularRing(x, y, radius, vertical, phase, seed, width = 1) {
    const segments = 112;
    ctx.beginPath();
    for (let i = 0; i <= segments; i++) {
      const a = (i / segments) * Math.PI * 2;
      const irregular = 1
        + .025 * Math.sin(a * 3 + phase + seed * .2)
        + .018 * Math.sin(a * 7 - phase * 1.7 + seed)
        + .009 * Math.sin(a * 13 + phase * .7 + seed * .37)
        + .006 * Math.cos(a * 19 - phase + seed * .11);
      const r = radius * irregular;
      const px = x + Math.cos(a) * r;
      const py = y + Math.sin(a) * r * vertical;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  function drawWaterRipple(w, dt) {
    w.age += dt;
    const progress = Math.min(1, w.age / w.duration);
    // Ease outward like a wave spreading through a shallow water surface.
    const eased = 1 - Math.pow(1 - progress, 1.22);
    const baseR = eased * w.maxRadius;
    const fade = Math.pow(1 - progress, 1.12) * w.strength;
    if (fade < .008) return;

    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const waveColors = [w.color.deep, w.color.mid, w.color.light, w.color.tint];
    const offsets = [0, .115, .245, .385, .53, .68, .82, .95];
    offsets.forEach((offset, i) => {
      const r = Math.max(1, baseR * offset + 2.5);
      const alpha = fade * ([.62, .85, .54, .74, .47, .63, .34, .48][i]);
      const width = (i % 3 === 1 ? 3.8 : 1.7) * (1 + w.strength * .45) * (1 - progress * .2);
      const grad = ctx.createLinearGradient(w.x - r, w.y - r * .4, w.x + r, w.y + r * .5);
      grad.addColorStop(0, waveColors[(i + 0) % waveColors.length]);
      grad.addColorStop(.38, waveColors[(i + 1) % waveColors.length]);
      grad.addColorStop(.7, waveColors[(i + 2) % waveColors.length]);
      grad.addColorStop(1, waveColors[(i + 3) % waveColors.length]);
      buildIrregularRing(w.x, w.y, r, w.vertical, w.phase + i * .31 + progress * 2.2, w.seed + i * .73);
      ctx.strokeStyle = grad;
      ctx.globalAlpha = alpha * .68;
      ctx.lineWidth = width * 2.2;
      ctx.shadowBlur = 18 * fade;
      ctx.shadowColor = w.color.mid;
      ctx.stroke();
      // Thin porcelain-like specular edge riding alongside the wider colored band.
      buildIrregularRing(w.x + 1.2, w.y - 1.2, Math.max(1, r - 2.2), w.vertical, w.phase + i * .31 + progress * 2.2, w.seed + i * .73);
      ctx.globalAlpha = alpha * .76;
      ctx.lineWidth = Math.max(.55, width * .48);
      ctx.strokeStyle = waveColors[(i + 2) % waveColors.length];
      ctx.shadowBlur = 5 * fade;
      ctx.stroke();
    });

    // A few broken crescent highlights make the rings feel like reflected water, not perfect UI circles.
    for (let i = 0; i < 5; i++) {
      const r = baseR * (.2 + i * .155);
      if (r < 4) continue;
      const start = w.phase + i * 1.11 + progress * .65;
      const span = .24 + (i % 3) * .18;
      ctx.beginPath();
      for (let j = 0; j <= 24; j++) {
        const a = start + (j / 24) * span;
        const rr = r * (1 + .035 * Math.sin(a * 5 + w.seed));
        const px = w.x + Math.cos(a) * rr;
        const py = w.y + Math.sin(a) * rr * w.vertical;
        if (j === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.lineCap = 'round';
      ctx.strokeStyle = w.color.light;
      ctx.globalAlpha = fade * .38;
      ctx.lineWidth = 1.2 + w.strength * .7;
      ctx.shadowBlur = 7 * fade;
      ctx.shadowColor = w.color.light;
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawGlints(dt) {
    for (const p of glints) {
      p.x += p.vx * dt * .05;
      p.y += p.vy * dt * .05;
      p.vx *= .992; p.vy *= .992; p.life -= dt / 1100;
      if (p.life > 0) {
        ctx.globalAlpha = Math.min(.72, p.life) * .8;
        ctx.fillStyle = p.color;
        ctx.shadowBlur = 8;
        ctx.shadowColor = p.color;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.globalAlpha = 1; ctx.shadowBlur = 0;
    glints = glints.filter(p => p.life > 0 && p.x > -20 && p.x < W + 20 && p.y > -20 && p.y < H + 20);
  }

  function activeTargets() {
    const step = currentStep();
    if (!step) return [];
    const out = [];
    if (step.l && !step.hitL) out.push({ side: 'left', stringIndex: step.l[0], x: step.l[1] * W, y: strings[step.l[0]].y });
    if (step.r && !step.hitR) out.push({ side: 'right', stringIndex: step.r[0], x: step.r[1] * W, y: strings[step.r[0]].y });
    return out;
  }

  function drawTarget(target, time) {
    const pulse = 1 + Math.sin(time * .006 + target.stringIndex) * .13;
    const radius = 7.2 * pulse;
    // Soft red halo and a precise, visible center marker.
    const halo = ctx.createRadialGradient(target.x, target.y, 0, target.x, target.y, radius * 3.5);
    halo.addColorStop(0, 'rgba(255, 74, 64, .5)');
    halo.addColorStop(.35, 'rgba(255, 70, 61, .18)');
    halo.addColorStop(1, 'rgba(255, 70, 61, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(target.x, target.y, radius * 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(target.x, target.y, radius, 0, Math.PI * 2);
    ctx.fillStyle = '#ff554d'; ctx.shadowColor = '#ff655c'; ctx.shadowBlur = 18; ctx.fill(); ctx.shadowBlur = 0;
    ctx.beginPath(); ctx.arc(target.x, target.y, radius * 1.85, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255, 135, 121, .82)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.beginPath(); ctx.arc(target.x - radius * .22, target.y - radius * .25, radius * .28, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 231, 214, .92)'; ctx.fill();
  }

  function draw(time) {
    const dt = Math.min(38, time - (nowTime || time));
    nowTime = time;
    ctx.clearRect(0, 0, W, H);
    drawThemeBackdrop(time);
    drawStars(time);
    // Keep the ripple layer visually on top of the string layer, as though sound travels through water.
    drawStrings(time);
    ripples.forEach(w => drawWaterRipple(w, dt));
    ripples = ripples.filter(w => w.age < w.duration);
    drawGlints(dt);
    activeTargets().forEach(t => drawTarget(t, time));
    for (const p of lastFingerPoints) {
      ctx.beginPath(); ctx.arc(p.x, p.y, 12, 0, Math.PI * 2);
      ctx.strokeStyle = "#9cfff0"; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = "#e0fff5"; ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI * 2); ctx.fill();
    }

    requestAnimationFrame(draw);
  }

  function finishStepIfReady() {
    const step = currentStep();
    if (!step) return;
    const leftDone = !step.l || step.hitL;
    const rightDone = !step.r || step.hitR;
    if (leftDone && rightDone) {
      stepIndex++;
      updateHud();
      if (stepIndex >= score.length) showComplete();
      if (stepIndex >= score.length && demoTimer) {
        clearInterval(demoTimer); demoTimer = null; playBtn.textContent = '自动演示';
      }
    }
  }

  function tryHit(x, y, preferredSide = null, fromCamera = false) {
    const step = currentStep();
    if (!step) return false;
    // Targets are spatial lanes, not anatomical hands. Either hand can play either lane.
    const nearest = fromCamera ? activeTargets().sort((a, b) =>
      Math.hypot(x-a.x, y-a.y) - Math.hypot(x-b.x, y-b.y))[0] : null;
    const side = nearest?.side || preferredSide || (x < W / 2 ? 'left' : 'right');
    const now = performance.now();
    if (now - lastTrigger[side] < (fromCamera ? 180 : 100)) return false;
    const key = side === 'left' ? 'l' : 'r';
    const hitKey = side === 'left' ? 'hitL' : 'hitR';
    const note = step[key];
    if (!note || step[hitKey]) return false;
    const targetX = note[1] * W;
    const targetY = strings[note[0]].y;
    const radius = fromCamera ? Math.min(64, Math.max(28, Math.min(W, H) * .055)) * difficultySettings[selectedDifficulty].hitScale : Math.max(34, Math.min(W, H) * .045);
    if (Math.hypot(x - targetX, y - targetY) > radius) return false;

    lastTrigger[side] = now;
    step[hitKey] = true;
    const velocity = .48 + Math.random() * .34;
    playString(note[0], velocity, side);
    finishStepIfReady();
    return true;
  }

  canvas.addEventListener('pointermove', e => {
    if (!cameraOn) pointer = { x: e.clientX, y: e.clientY };
  });
  canvas.addEventListener('pointerleave', () => { if (!cameraOn) pointer = null; });
  canvas.addEventListener('pointerdown', e => {
    ensureAudio();
    pointer = { x: e.clientX, y: e.clientY };
    tryHit(e.clientX, e.clientY, e.clientX < W / 2 ? 'left' : 'right');
  });

  function onHandResults(results) {
    if (!cameraOn) return;
    const targets = activeTargets(); // One score step per camera frame.
    const points = (results.multiHandLandmarks || []).flatMap((landmarks, i) => {
      const tip = landmarks[8];
      if (!tip || !Number.isFinite(tip.x) || !Number.isFinite(tip.y)) return [];
      // Raw input is unmirrored: mirror x once for the displayed cursor.
      // MediaPipe labels assume mirrored input, so swap labels for diagnostics only.
      const label = results.multiHandedness?.[i]?.label;
      return [{ x: (1-tip.x)*W, y: tip.y*H,
        hand: label === 'Left' ? '右手' : label === 'Right' ? '左手' : '手' }];
    });
    lastFingerPoints = points;
    const frameStep = stepIndex;
    for (const p of points) {
      if (stepIndex !== frameStep) break;
      if (targets.length) tryHit(p.x, p.y, null, true);
    }
    status.textContent = stepIndex >= score.length ? '演奏完成，点击重新开始' :
      points.length ? '已识别 ' + points.map(p => p.hand).join('、') + ' · 用食指光圈碰触红点' :
      '摄像头已开启 · 请让手掌和食指完整进入画面';
  }

  async function processFrame(generation) {
    if (!cameraOn || generation !== cameraGeneration) return;
    try {
      if (video.readyState >= 2 && video.videoWidth > 0 && video.currentTime !== lastVideoTime) {
        lastVideoTime = video.currentTime;
        await hands.send({ image: video }); // Await each inference; never overlap frames.
      }
      if (cameraOn && generation === cameraGeneration)
        frameId = requestAnimationFrame(() => processFrame(generation));
    } catch (err) {
      if (generation !== cameraGeneration) return;
      await stopCamera();
      status.textContent = '手部追踪中断：' + (err.message || '请检查网络后重试');
    }
  }

  async function startCamera() {
    if (cameraStarting || cameraOn) return;
    cameraStarting = true;
    cameraBtn.disabled = true;
    status.textContent = '正在加载手部模型并启动摄像头…';
    try {
      ensureAudio(); // Unlock sound in the click gesture, before any await.
      if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia)
        throw new Error('请通过 HTTPS 或 localhost 打开网页后使用摄像头');
      if (!window.Hands) throw new Error('MediaPipe 加载失败，请检查网络后刷新页面');
      hands = new window.Hands({ locateFile: file => HANDS_BASE + file });
      hands.setOptions({ selfieMode: false, maxNumHands: 2, modelComplexity: 1,
        minDetectionConfidence: .5, minTrackingConfidence: .5 });
      hands.onResults(onHandResults);
      await hands.initialize();
      video.srcObject = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 960 }, height: { ideal: 720 } }, audio: false
      });
      await video.play();
      video.srcObject.getVideoTracks().forEach(track => track.addEventListener('ended', () => {
        if (cameraOn) { void stopCamera(); status.textContent = '摄像头已断开，请重新开启'; }
      }));
      cameraOn = true;
      lastVideoTime = -1;
      cameraBtn.textContent = '关闭摄像头';
      status.textContent = '摄像头已开启 · 请伸出食指';
      void processFrame(++cameraGeneration);
    } catch (err) {
      console.error(err);
      await stopCamera();
      status.textContent = '摄像头不可用，可先用鼠标点击红点：' + (err.name === 'NotAllowedError' ? '请允许权限后重试' : err.message || '请检查设备');
    } finally {
      cameraStarting = false;
      cameraBtn.disabled = false;
    }
  }

  async function stopCamera() {
    cameraOn = false;
    ++cameraGeneration;
    cancelAnimationFrame(frameId);
    if (video.srcObject) video.srcObject.getTracks().forEach(track => track.stop());
    video.srcObject = null;
    const oldHands = hands;
    hands = null;
    lastFingerPoints = [];
    cameraBtn.textContent = '开启摄像头';
    status.textContent = '摄像头已关闭';
    try { await oldHands?.close(); } catch (err) { console.warn(err); }
  }

  cameraBtn.addEventListener('click', async () => {
    if (cameraStarting || cameraBtn.disabled) return;
    cameraBtn.disabled = true;
    try { if (cameraOn) await stopCamera(); else await startCamera(); }
    finally { cameraBtn.disabled = false; }
  });
  window.addEventListener('pagehide', () => { void stopCamera(); });

  playBtn.addEventListener('click', () => {
    ensureAudio();
    if (demoTimer) {
      clearInterval(demoTimer); demoTimer = null; playBtn.textContent = '自动演示'; return;
    }
    if (stepIndex >= score.length) resetScore();
    playBtn.textContent = '停止演示';
    demoTimer = setInterval(() => {
      const step = currentStep();
      if (!step) {
        clearInterval(demoTimer); demoTimer = null; playBtn.textContent = '自动演示'; return;
      }
      // Paired notes in one score step sound together and bloom from both hands at once.
      if (step.l && !step.hitL) {
        step.hitL = true; playString(step.l[0], .68, 'left');
      }
      if (step.r && !step.hitR) {
        step.hitR = true; playString(step.r[0], .68, 'right');
      }
      finishStepIfReady();
      if (stepIndex >= score.length) {
        clearInterval(demoTimer); demoTimer = null; playBtn.textContent = '自动演示';
      }
    }, difficultySettings[selectedDifficulty].interval);
  });

  function resetScore() {
    if (demoTimer) { clearInterval(demoTimer); demoTimer = null; }
    stepIndex = 0;
    score.forEach(step => { delete step.hitL; delete step.hitR; });
    ripples = []; glints = [];
    lastTrigger = { left: -Infinity, right: -Infinity };
    strings.forEach(s => { s.pluck = 0; s.energy = 0; });
    playBtn.textContent = '自动演示';
    completePage.hidden = true;
    updateHud();
  }
  resetBtn.addEventListener('click', resetScore);

  window.addEventListener('resize', resize);
  updateHud();
  resize();
  requestAnimationFrame(draw);
})();
