const opening = document.querySelector("[data-opening]");
const motionPreference = matchMedia("(prefers-reduced-motion: reduce)");
const playbackDuration = 1470;
const fadeDuration = 210;

function shouldPlayOpening() {
  if (!opening || typeof opening.showModal !== "function" || motionPreference.matches) return false;
  if (document.hidden || (location.hash && location.hash !== "#home") || performance.now() > 1800) return false;
  try {
    const key = "head-opening-signal";
    if (sessionStorage.getItem(key)) return false;
    sessionStorage.setItem(key, "seen");
  } catch {
    // Playback remains available when session storage is disabled.
  }
  return true;
}

const tracks = [
  { bend: -322, end: -126, delay: 0, color: "#9cffe9" },
  { bend: -253, end: -109, delay: 28, color: "#59dbd7" },
  { bend: -169, end: -91, delay: 66, color: "#68a7f4" },
  { bend: -98, end: -75, delay: 96, color: "#8ca8e9" },
  { bend: 274, end: 76, delay: 18, color: "#d9f9ff" },
  { bend: 221, end: 91, delay: 55, color: "#7ce7e0" },
  { bend: 158, end: 108, delay: 97, color: "#5aaad4" },
  { bend: 100, end: 125, delay: 135, color: "#819ef3" },
];

function paintField(context, elapsed) {
  const { width, height } = context.canvas;
  const scale = Math.min(width / 970, height / 525);
  const halfWidth = width / scale / 2;

  context.resetTransform();
  context.clearRect(0, 0, width, height);
  context.setTransform(scale, 0, 0, scale, width / 2, height / 2);
  context.lineCap = "round";

  for (const track of tracks) {
    const progress = Math.max(0, Math.min(1, (elapsed - track.delay) / 1060));
    if (progress === 0) continue;
    const distance = (1 - (1 - progress) ** 2) * (2 * halfWidth + 30);
    const startX = (halfWidth - distance) * Math.sign(track.bend);
    const gradient = context.createLinearGradient(startX, 0, Math.sign(track.bend) * halfWidth, 0);
    gradient.addColorStop(0, track.color);
    gradient.addColorStop(.28, `${track.color}9c`);
    gradient.addColorStop(1, `${track.color}00`);
    const traceHeight = (x) => {
      const taper = Math.min(1, Math.max(0, (Math.abs(x) - 100) / (halfWidth - 100)));
      return track.end + Math.sin(taper * Math.PI / 2) ** 2 * (track.bend - track.end);
    };
    context.globalAlpha = .72 - Math.max(0, (elapsed - 860) / 1350);
    context.beginPath();
    context.moveTo(startX, traceHeight(startX));
    for (let t = 1; t <= 64; t++) {
      const x = startX + distance * Math.sign(track.bend) * t / 64;
      context.lineTo(x, traceHeight(x));
    }
    context.strokeStyle = gradient;
    context.lineWidth = Math.abs(track.bend) > 240 ? 1.45 : .75;
    context.stroke();

    if (progress < .95) {
      context.globalAlpha = 1 - progress * .5;
      context.fillStyle = track.color;
      context.shadowBlur = 12 * scale;
      context.shadowColor = track.color;
      context.beginPath();
      context.arc(startX, traceHeight(startX), 2.05, 0, Math.PI * 2);
      context.fill();
      context.shadowBlur = 0;
    }
  }
  context.globalAlpha = 1;
}

if (shouldPlayOpening()) {
  const canvas = opening.querySelector("canvas");
  const context = canvas.getContext("2d");
  const closeOnMotion = (event) => { if (event.matches) opening.close(); };
  const closeWhenHidden = () => { if (document.hidden) opening.close(); };
  let frame;

  opening.querySelector("[data-skip-intro]").addEventListener("click", () => opening.close());
  opening.showModal();

  const start = performance.now();
  if (context) {
    const draw = (now) => {
      const ratio = Math.min(devicePixelRatio || 1, 2);
      const width = Math.round(canvas.clientWidth * ratio);
      const height = Math.round(canvas.clientHeight * ratio);
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      if (width && height) paintField(context, now - start);
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
  }

  const fade = setTimeout(() => opening.classList.add("is-leaving"), playbackDuration);
  const finish = setTimeout(() => opening.close(), playbackDuration + fadeDuration);
  motionPreference.addEventListener("change", closeOnMotion);
  document.addEventListener("visibilitychange", closeWhenHidden);
  opening.addEventListener("close", () => {
    cancelAnimationFrame(frame);
    clearTimeout(fade);
    clearTimeout(finish);
    motionPreference.removeEventListener("change", closeOnMotion);
    document.removeEventListener("visibilitychange", closeWhenHidden);
  }, { once: true });
}
