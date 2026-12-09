// =====================================================
//  BEÁLLÍTÁSOK – ezeket nyugodtan írd át
// =====================================================
const CONFIG = {
  name: "Luki",
  amounts: [10, 5],                        // a Steamen küldött ajándékkártyák
  secret: "Nézd meg a Steamet! 🔔",         // ez jelenik meg a kaparós mező alatt
  message: "Boldog ünnepeket, Luki! 🎄 Ebből jut pár jó játékra, a sört meg majd élőben pótoljuk. 🍻",
};
// =====================================================

const $ = (id) => document.getElementById(id);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const vibrate = (p) => navigator.vibrate && navigator.vibrate(p);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

const title    = $("title");
const subtitle = $("subtitle");
const titles   = document.querySelector(".titles");
const envWrap  = $("envWrap");
const envelope = $("envelope");
const seal     = $("seal");
const bottle   = $("bottle");
const realCard = $("realCard");
const openBtn  = $("openBtn");
const modal    = $("modal");
const yesBtn   = $("yesBtn");
const noBtn    = $("noBtn");
const reveal   = $("reveal");

let stage = "start"; // start → modal → seal → opening → reveal

function say(t, s = "") {
  title.textContent = t;
  subtitle.textContent = s;
  title.classList.remove("pop");
  void title.offsetWidth;
  title.classList.add("pop");
  const av = document.getElementById("avatar");
  if (av) {
    av.classList.remove("wiggle");
    void av.offsetWidth;
    av.classList.add("wiggle");
  }
}

// ---------- Hangok (Web Audio, nincs szükség hangfájlra) ----------
let audio = null;
let soundOn = true;

function ac() {
  if (!audio) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    audio = new AC();
  }
  if (audio.state === "suspended") audio.resume();
  return audio;
}
document.addEventListener("pointerdown", ac, { once: true });

function tone(freq, dur, { type = "sine", vol = 0.15, delay = 0, slide = null } = {}) {
  const a = soundOn && ac();
  if (!a) return;
  const t = a.currentTime + delay;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination);
  o.start(t);
  o.stop(t + dur + 0.05);
}

function noise(dur, { vol = 0.2, freq = 2000, q = 1, type = "highpass", slide = null, delay = 0, attack = 0.005 } = {}) {
  const a = soundOn && ac();
  if (!a) return;
  const t = a.currentTime + delay;
  const buf = a.createBuffer(1, Math.floor(a.sampleRate * dur), a.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const src = a.createBufferSource();
  src.buffer = buf;
  const f = a.createBiquadFilter();
  f.type = type;
  f.frequency.setValueAtTime(freq, t);
  f.Q.value = q;
  if (slide) f.frequency.exponentialRampToValueAtTime(slide, t + dur);
  const g = a.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(a.destination);
  src.start(t);
}

const sfx = {
  pop:    () => tone(900, 0.12, { type: "square", vol: 0.06, slide: 300 }),
  tick:   () => tone(1200, 0.06, { type: "triangle", vol: 0.08 }),
  ding:   () => { tone(1319, 0.4, { vol: 0.12 }); tone(1760, 0.6, { vol: 0.08, delay: 0.08 }); },
  crack:  () => { noise(0.15, { vol: 0.35, freq: 1500 }); tone(180, 0.1, { type: "square", vol: 0.05, slide: 80 }); },
  whoosh: () => noise(0.5, { vol: 0.25, type: "bandpass", freq: 400, slide: 3000, q: 0.8, attack: 0.15 }),
  scratch: () => noise(0.05, { vol: 0.05, freq: 3500 }),
  // sörnyitás: kupak pattanás + "pssssszt"
  beer: () => {
    tone(1400, 0.05, { type: "square", vol: 0.1, slide: 600 });
    noise(0.04, { vol: 0.4, type: "bandpass", freq: 2500, q: 2 });
    noise(1.4, { vol: 0.32, type: "bandpass", freq: 5200, slide: 2800, q: 0.7, delay: 0.03, attack: 0.03 });
    noise(0.9, { vol: 0.12, type: "highpass", freq: 7000, delay: 0.05, attack: 0.02 });
  },
  tada: () => {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.25, { type: "triangle", vol: 0.12, delay: i * 0.09 }));
    [523, 659, 784, 1047].forEach((f) => tone(f, 1.3, { type: "triangle", vol: 0.06, delay: 0.42 }));
  },
};

const soundBtn = $("soundBtn");
soundBtn.addEventListener("click", () => {
  soundOn = !soundOn;
  soundBtn.textContent = soundOn ? "🔊" : "🔇";
});

// ---------- 1. A gomb, ami nem hagyja magát ----------
let dodges = 0;
const dodgeLines = [
  ["Hoppá! 😜", "Túl lassú voltál, Luki!"],
  ["Majdnem! 😏", "Próbáld újra…"],
  ["Na még egyszer! 🐢", "Ez most tényleg az utolsó…"],
];

openBtn.addEventListener("click", () => {
  if (stage !== "start") return;
  if (dodges < dodgeLines.length) dodge();
  else openModal();
});

function dodge() {
  const r = openBtn.getBoundingClientRect();
  if (!openBtn.classList.contains("loose")) {
    openBtn.style.left = r.left + "px";
    openBtn.style.top = r.top + "px";
    openBtn.classList.add("loose");
    void openBtn.offsetWidth;
  }
  // a címsor alá ugorjon, hogy ne takarja a szöveget
  const minY = titles.getBoundingClientRect().bottom + 16;
  const maxY = innerHeight - r.height - 24;
  let x, y, tries = 0;
  do {
    x = 16 + Math.random() * (innerWidth - r.width - 32);
    y = minY + Math.random() * Math.max(0, maxY - minY);
    tries++;
  } while (Math.hypot(x - r.left, y - r.top) < 150 && tries < 30);
  openBtn.style.left = x + "px";
  openBtn.style.top = y + "px";

  const [t, s] = dodgeLines[dodges++];
  say(t, s);
  sfx.pop();
  vibrate(25);
}

// ---------- 2. "Megérdemled?" ----------
let noCount = 0;
const noLines = ["Biztos? 🥺", "Gondold át még egyszer…", "Ezt nem fogadom el 🙅"];

function openModal() {
  stage = "modal";
  modal.classList.add("show");
  sfx.tick();
}

noBtn.addEventListener("click", () => {
  if (noCount < noLines.length) {
    noBtn.textContent = noLines[noCount++];
    noBtn.style.transform = `scale(${1 - noCount * 0.15})`;
    yesBtn.style.transform = `scale(${1 + noCount * 0.15})`;
    sfx.pop();
    vibrate(15);
  } else {
    noBtn.classList.add("gone");
    $("modalTitle").textContent = "Na ugye, Luki! Hát persze, hogy megérdemled 😇";
    sfx.pop();
  }
});

yesBtn.addEventListener("click", () => {
  requestTilt(); // iPhone-on itt kér engedélyt a döntés-érzékelőhöz
  modal.classList.remove("show");
  openBtn.classList.add("hidden");
  stage = "seal";
  seal.classList.add("ready");
  say("Törd fel a pecsétet! 🔨", "Koppints rá többször 👆");
  sfx.ding();
  vibrate(30);
});

// ---------- 3. A pecsét feltörése ----------
const NEED = 5;
let taps = 0;
const cracks = seal.querySelectorAll(".cracks path");

seal.addEventListener("click", () => {
  if (stage !== "seal") return;
  taps++;
  cracks[taps - 1]?.classList.add("on");
  envelope.classList.remove("shake");
  void envelope.offsetWidth;
  envelope.classList.add("shake");
  sfx.crack();
  vibrate(40);

  if (taps < NEED) subtitle.textContent = `Még ${NEED - taps}… 💪`;
  else openEnvelope();
});

document.getElementById("avatar")?.addEventListener("animationend", (e) => {
  if (e.animationName === "wiggle") e.target.classList.remove("wiggle");
});

envelope.addEventListener("animationend", (e) => {
  if (e.animationName === "shake") envelope.classList.remove("shake");
});

function spawnShards() {
  for (let i = 0; i < 10; i++) {
    const s = document.createElement("div");
    s.className = "shard";
    const a = (Math.PI * 2 * i) / 10 + Math.random() * 0.4;
    const d = 70 + Math.random() * 60;
    s.style.left = "calc(50% - 8px)";
    s.style.top = "calc(58% - 8px)";
    s.style.setProperty("--dx", Math.cos(a) * d + "px");
    s.style.setProperty("--dy", Math.sin(a) * d + 40 + "px");
    s.style.setProperty("--rot", Math.random() * 720 - 360 + "deg");
    envelope.appendChild(s);
    setTimeout(() => s.remove(), 1000);
  }
}

// sörhab-fröccs az üveg szájából
function spray() {
  const e = envelope.getBoundingClientRect();
  const m = bottle.querySelector(".mouth").getBoundingClientRect();
  const x = m.left + m.width / 2 - e.left - 3;
  const y = m.top - e.top - 3;
  for (let i = 0; i < 22; i++) {
    const d = document.createElement("div");
    d.className = "spray";
    const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.6;
    const dist = 40 + Math.random() * 90;
    d.style.left = x + "px";
    d.style.top = y + "px";
    d.style.setProperty("--dx", Math.cos(a) * dist + "px");
    d.style.setProperty("--dy", Math.sin(a) * dist + "px");
    d.style.animationDelay = Math.random() * 0.25 + "s";
    envelope.appendChild(d);
    setTimeout(() => d.remove(), 1300);
  }
}

// ---------- 4. A nagy műsor ----------
async function openEnvelope() {
  stage = "opening";
  seal.classList.remove("ready");
  seal.classList.add("broken");
  spawnShards();
  vibrate([60, 40, 120]);
  say("Krakk! 💥", "");

  await sleep(450);
  envelope.classList.add("open");
  sfx.whoosh();

  // kamu ajándék: egy üveg Kőbányai
  await sleep(800);
  bottle.classList.add("out");
  say("TADAAA! 🎉", "Egy hideg Kőbányai, csak neked!");
  burst({ count: 60, y: innerHeight * 0.3, power: 10 });

  await sleep(1500);
  bottle.classList.add("tappable");
  subtitle.textContent = "Koppints rá, és nyisd ki! 👆🍺";
  const nudge = setTimeout(() => say("Na, mire vársz? 😄", "Koppints az üvegre! 👆"), 7000);
  await new Promise((res) => bottle.addEventListener("click", res, { once: true }));
  clearTimeout(nudge);

  bottle.classList.remove("tappable");
  bottle.classList.add("opened");
  sfx.beer();
  spray();
  vibrate([20, 30, 200]);
  say("Psssszt… 🍺", "Egészségedre, Luki!");

  await sleep(900);
  bottle.classList.add("cheers");

  await sleep(2200);
  say("Mi az, nem ezt vártad? 😏", "");

  await sleep(2200);
  say("Jól van, jól van… 😅", "Ezt sajnos nem tudom átküldeni a telefonon.");
  await sleep(1800);
  bottle.classList.remove("cheers");
  void bottle.offsetWidth;
  bottle.classList.add("fly");
  sfx.whoosh();

  // az igazi kártya
  await sleep(1000);
  realCard.classList.add("out");
  sfx.tick();
  say("Várj… van itt még valami 👀", "");

  await sleep(2000);
  titles.classList.add("hidden");
  envWrap.classList.add("drop");
  sfx.whoosh();

  await sleep(550);
  showReveal();
}

// ---------- 5. Az igazi ajándék ----------
function showReveal() {
  stage = "reveal";
  const total = CONFIG.amounts.reduce((s, a) => s + a, 0);
  $("total").textContent = total;
  $("breakdown").textContent = CONFIG.amounts.map((a) => a + " €").join(" + ");
  $("forName").textContent = `Neked, ${CONFIG.name} 💙`;
  $("message").textContent = CONFIG.message;
  buildCodes();

  reveal.classList.add("show");
  sfx.tada();
  vibrate([100, 50, 100, 50, 250]);

  setTimeout(() => burst({ count: 160, power: 18 }), 300);
  setTimeout(() => burst({ count: 80, x: innerWidth * 0.15, power: 14 }), 900);
  setTimeout(() => burst({ count: 80, x: innerWidth * 0.85, power: 14 }), 1300);
}

function buildCodes() {
  const wrap = $("codes");
  wrap.innerHTML = `
    <div class="code-item">
      <div class="code-head"><span class="code-amount">🤫 Még egy titok…</span></div>
      <div class="scratch"><span class="code secret"></span><canvas></canvas></div>
    </div>`;
  const item = wrap.querySelector(".code-item");
  item.querySelector(".code").textContent = CONFIG.secret;

  // a vásznat akkor rajzoljuk, amikor már látszik és van mérete
  requestAnimationFrame(() =>
    setupScratch(item.querySelector(".scratch"), () => {
      item.classList.add("revealed");
      sfx.ding();
      vibrate(60);
      const r = item.getBoundingClientRect();
      burst({ count: 60, x: r.left + r.width / 2, y: r.top + r.height / 2, power: 10 });
    })
  );
}

function setupScratch(box, onDone) {
  const canvas = box.querySelector("canvas");
  const c = canvas.getContext("2d");
  const dpr = window.devicePixelRatio || 1;
  const w = box.clientWidth;
  const h = box.clientHeight;
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  c.scale(dpr, dpr);

  const g = c.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, "#aeb6bf");
  g.addColorStop(0.5, "#eef1f4");
  g.addColorStop(1, "#8f99a4");
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 160; i++) {
    c.fillStyle = `rgba(255,255,255,${Math.random() * 0.6})`;
    c.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5);
  }
  c.fillStyle = "#4f5863";
  c.font = "700 15px system-ui, sans-serif";
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillText("🪙  Kaparj ide!", w / 2, h / 2);

  c.globalCompositeOperation = "destination-out";
  c.lineWidth = 28;
  c.lineCap = "round";
  c.lineJoin = "round";

  let drawing = false, last = null, moves = 0, done = false, lastSound = 0;
  const pos = (e) => {
    const r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const line = (a, b) => {
    c.beginPath();
    c.moveTo(a.x, a.y);
    c.lineTo(b.x + 0.01, b.y);
    c.stroke();
    const now = performance.now();
    if (now - lastSound > 70) { sfx.scratch(); lastSound = now; }
  };
  const check = () => {
    if (done) return;
    const data = c.getImageData(0, 0, canvas.width, canvas.height).data;
    let clear = 0, total = 0;
    for (let i = 3; i < data.length; i += 4 * 37) {
      total++;
      if (data[i] === 0) clear++;
    }
    if (clear / total > 0.5) {
      done = true;
      canvas.classList.add("done");
      onDone();
    }
  };

  canvas.addEventListener("pointerdown", (e) => {
    drawing = true;
    last = pos(e);
    canvas.setPointerCapture(e.pointerId);
    line(last, last);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!drawing) return;
    const p = pos(e);
    line(last, p);
    last = p;
    if (++moves % 6 === 0) check();
  });
  const end = () => { drawing = false; check(); };
  canvas.addEventListener("pointerup", end);
  canvas.addEventListener("pointercancel", end);
}

$("replayBtn").addEventListener("click", () => location.reload());

// ---------- Hologram + döntés (giroszkóp / ujj) ----------
const tilt = $("tilt");
const holo = $("holo");

function setTilt(nx, ny) {
  tilt.style.setProperty("--ry", nx * 16 + "deg");
  tilt.style.setProperty("--rx", -ny * 16 + "deg");
  holo.classList.remove("idle");
  holo.style.backgroundPosition = `${50 + nx * 50}% ${50 + ny * 50}%`;
}

function listenTilt() {
  window.addEventListener("deviceorientation", (e) => {
    if (stage !== "reveal" || e.beta == null) return;
    setTilt(clamp(e.gamma, -30, 30) / 30, clamp(e.beta - 45, -30, 30) / 30);
  });
}

function requestTilt() {
  const DOE = window.DeviceOrientationEvent;
  if (DOE && typeof DOE.requestPermission === "function") {
    DOE.requestPermission().then((s) => s === "granted" && listenTilt()).catch(() => {});
  } else if (DOE) {
    listenTilt();
  }
}

$("cardStage").addEventListener("pointermove", (e) => {
  const r = e.currentTarget.getBoundingClientRect();
  setTilt(((e.clientX - r.left) / r.width) * 2 - 1, ((e.clientY - r.top) / r.height) * 2 - 1);
});
$("cardStage").addEventListener("pointerleave", () => setTilt(0, 0));

// ---------- Konfetti ----------
const canvas = $("confetti");
const ctx = canvas.getContext("2d");
const pieces = [];
let running = false;

function resize() {
  canvas.width = innerWidth;
  canvas.height = innerHeight;
}
addEventListener("resize", resize);
resize();

function burst({ count = 100, x = innerWidth / 2, y = innerHeight / 2, power = 14 } = {}) {
  const colors = ["#66c0f4", "#f7dc6f", "#e74c3c", "#ffffff", "#2ecc71", "#a569bd"];
  for (let i = 0; i < count; i++) {
    pieces.push({
      x, y,
      vx: (Math.random() - 0.5) * power,
      vy: Math.random() * -power - 3,
      size: Math.random() * 7 + 4,
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 0.3,
      life: 0,
      color: colors[(Math.random() * colors.length) | 0],
    });
  }
  if (!running) { running = true; requestAnimationFrame(frame); }
}

function frame() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  for (let i = pieces.length - 1; i >= 0; i--) {
    const p = pieces[i];
    p.vy += 0.32;
    p.vx *= 0.99;
    p.x += p.vx;
    p.y += p.vy;
    p.rot += p.vr;
    p.life++;
    if (p.y > canvas.height + 40 || p.life > 260) { pieces.splice(i, 1); continue; }
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.globalAlpha = Math.max(0, 1 - p.life / 260);
    ctx.fillStyle = p.color;
    ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
    ctx.restore();
  }
  if (pieces.length) requestAnimationFrame(frame);
  else running = false;
}

// ---------- Indulás ----------
say(`Szia ${CONFIG.name}! 👋`, "Valami vár rád… ✨");
$("modalTitle").textContent = `Biztos vagy benne, hogy megérdemled, ${CONFIG.name}?`;
