"use strict";

(() => {
  function switcher(group, change) {
    const choices = Array.from(group.querySelectorAll("button[aria-controls]"));
    const panels = choices.map(button => document.getElementById(button.getAttribute("aria-controls")));
    let current = -1;
    function select(index, manual = false) {
      const hash = "#" + panels[index].id;
      if (manual && location.hash !== hash) history.replaceState(history.state, "", hash);
      if (index === current) {
        const video = panels[index].querySelector("video");
        if (manual && video?.paused && !motion.matches && !navigator.connection?.saveData) video.play().catch(() => {});
        return;
      }
      choices.forEach((button, i) => {
        button.setAttribute("aria-pressed", String(i === index));
        panels[i].hidden = i !== index;
      });
      change?.(panels[index], panels[current], manual);
      current = index;
    }
    choices.forEach((button, i) => {
      button.addEventListener("click", () => select(i, true));
      button.addEventListener("keydown", event => {
        if (event.altKey || event.metaKey || event.ctrlKey) return;
        const target = { ArrowLeft: (i + choices.length - 1) % choices.length, ArrowRight: (i + 1) % choices.length,
          Home: 0, End: choices.length - 1 }[event.key];
        if (target === undefined) return;
        event.preventDefault();
        choices[target].focus({ preventScroll: true });
        select(target, true);
      });
    });
    group.hidden = false;
    function showLinkedCase() {
      const index = panels.findIndex(panel => "#" + panel.id === location.hash);
      if (index < 0) return false;
      select(index);
      const target = group.closest(".protocols") || panels[index];
      requestAnimationFrame(() => target.scrollIntoView({ block: "start", behavior: "instant" }));
      return true;
    }
    if (!showLinkedCase()) select(0);
    window.addEventListener("hashchange", showLinkedCase);
  }

  const cases = document.querySelector(".case-nav");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  switcher(cases, (panel, previous, manual) => {
    const video = panel.querySelector("video");
    if (!("IntersectionObserver" in window)) video.poster = video.dataset.poster;
    if (!previous) return;
    const last = previous.querySelector("video");
    last.pause();
    if (!manual) return;
    video.muted = true;
    if (!motion.matches) {
      panel.animate([{ opacity: .45, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }], {duration: 290, easing: "ease-out"});
      if (!navigator.connection?.saveData) video.play().catch(() => {});
    }
  });
  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) if (!entry.isIntersecting) entry.target.pause();
    });
    document.querySelectorAll(".case-panel video").forEach(video => observer.observe(video));
  }
  switcher(document.querySelector(".protocol-options"));
})();
