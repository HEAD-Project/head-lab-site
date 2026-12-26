// The animation is a progressive enhancement. No dialog, scroll lock or autoplay media.
(() => {
  const cover = document.querySelector(".lab-cover");
  if (!cover) return;
  const button = cover.querySelector(".cover-replay");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const replay = button.getAttribute("aria-label");
  const skip = button.querySelector("span").textContent;
  const key = "head-cover-seen-v1";
  let playing = false;
  let timeout;

  function setPlaying(active) {
    if (playing === active || (active && motion.matches)) return;
    playing = active;
    clearTimeout(timeout);
    cover.classList.toggle("is-playing", active);
    button.title = active ? skip : replay;
    button.setAttribute("aria-label", button.title);
    if (active) timeout = setTimeout(() => setPlaying(false), 2750);
  }

  button.hidden = false;
  button.addEventListener("click", () => setPlaying(!playing));
  cover.addEventListener("animationend", event => {
    if (event.animationName === "camera-settle") setPlaying(false);
  });
  window.addEventListener("keydown", event => {
    if (event.key === "Escape" || event.key === "Tab") setPlaying(false);
  });
  window.addEventListener("pagehide", () => setPlaying(false));
  window.addEventListener("scroll", () => {
    if (playing && scrollY > 60) setPlaying(false);
  }, { passive: true });
  motion.addEventListener?.("change", () => setPlaying(false));

  const intro = new URLSearchParams(location.search).get("intro");
  if (location.hash || scrollY > 0 || motion.matches || intro === "0") return;
  try {
    if (intro !== "1" && sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");
  } catch {
    // Private browsers can disable storage.
  }
  setPlaying(true);
})();
