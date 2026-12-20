"use strict";

(() => {
  function switcher(group, change) {
    const choices = Array.from(group.querySelectorAll("button[aria-controls]"));
    const panels = choices.map(button => document.getElementById(button.getAttribute("aria-controls")));
    let current = -1;
    function select(index) {
      if (index === current) {
        const video = panels[index].querySelector("video");
        if (video?.paused) video.play().catch(() => {});
        return;
      }
      choices.forEach((button, i) => {
        button.setAttribute("aria-pressed", String(i === index));
        panels[i].hidden = i !== index;
      });
      change?.(panels[index], panels[current]);
      current = index;
    }
    choices.forEach((button, i) => {
      button.addEventListener("click", () => select(i));
      button.addEventListener("keydown", event => {
        if (event.altKey || event.metaKey || event.ctrlKey) return;
        const target = { ArrowLeft: (i + choices.length - 1) % choices.length, ArrowRight: (i + 1) % choices.length,
          Home: 0, End: choices.length - 1 }[event.key];
        if (target === undefined) return;
        event.preventDefault();
        choices[target].focus({ preventScroll: true });
        select(target);
      });
    });
    group.hidden = false;
    function showLinkedCase() {
      const index = panels.findIndex(panel => "#" + panel.id === location.hash);
      if (index < 0) return false;
      select(index);
      requestAnimationFrame(() => panels[index].scrollIntoView({ block: "start", behavior: "instant" }));
      return true;
    }
    if (!showLinkedCase()) select(0);
    window.addEventListener("hashchange", showLinkedCase);
  }

  const cases = document.querySelector(".case-nav");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  switcher(cases, (panel, previous) => {
    if (!previous) return;
    const last = previous.querySelector("video");
    last.pause();
    const video = panel.querySelector("video");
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
