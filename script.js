// ======= Itt állíthatod be az ajándékot =======
const GIFT_CODE = "XXXXX-XXXXX-XXXXX"; // ide írd a valódi Steam kódot
const AMOUNT = 15;
// ==============================================

const envelope = document.getElementById("envelope");
const openBtn  = document.getElementById("openBtn");
const seal     = document.getElementById("seal");
const title    = document.getElementById("title");
const message  = document.getElementById("message");
const codeEl   = document.getElementById("code");
const copyBtn  = document.getElementById("copyBtn");
const hint     = document.getElementById("hint");

codeEl.textContent = GIFT_CODE;
document.getElementById("amount").textContent = AMOUNT;

let opened = false;

function openEnvelope() {
  if (opened) return;
  opened = true;

  envelope.classList.add("open");
  openBtn.classList.add("hidden");
  title.classList.add("hidden");
  message.classList.add("show");

  // konfetti, amikor a kártya kiér
  setTimeout(launchConfetti, 1500);
}

openBtn.addEventListener("click", openEnvelope);
seal.addEventListener("click", openEnvelope);

// Kód felfedése
codeEl.addEventListener("click", () => {
  codeEl.classList.add("revealed");
  hint.textContent = "Váltsd be a Steamen: Játékok → Steam-termék aktiválása";
});

// Másolás
copyBtn.addEventListener("click", async () => {
  codeEl.classList.add("revealed");
  try {
    await navigator.clipboard.writeText(GIFT_CODE);
    copyBtn.textContent = "Másolva ✓";
  } catch {
    // tartalék, ha a vágólap API nem érhető el (pl. file:// alatt)
    const range = document.createRange();
    range.selectNodeContents(codeEl);
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
    document.execCommand("copy");
    copyBtn.textContent = "Másolva ✓";
  }
  setTimeout(() => (copyBtn.textContent = "Másolás"), 2000);
});

// ---------- Konfetti ----------
const canvas = document.getElementById("confetti");
const ctx = canvas.getContext("2d");

function resize() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
window.addEventListener("resize", resize);
resize();

function launchConfetti() {
  const colors = ["#66c0f4", "#f7dc6f", "#e74c3c", "#ffffff", "#2ecc71", "#a569bd"];
  const pieces = Array.from({ length: 180 }, () => ({
    x: canvas.width / 2,
    y: canvas.height / 2,
    vx: (Math.random() - 0.5) * 16,
    vy: Math.random() * -16 - 4,
    size: Math.random() * 7 + 4,
    rot: Math.random() * Math.PI,
    vr: (Math.random() - 0.5) * 0.3,
    color: colors[Math.floor(Math.random() * colors.length)],
  }));

  const start = performance.now();

  function frame(now) {
    const t = now - start;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    pieces.forEach((p) => {
      p.vy += 0.35;      // gravitáció
      p.vx *= 0.99;
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vr;

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.globalAlpha = Math.max(0, 1 - t / 4000);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      ctx.restore();
    });

    if (t < 4000) requestAnimationFrame(frame);
    else ctx.clearRect(0, 0, canvas.width, canvas.height);
  }

  requestAnimationFrame(frame);
}
