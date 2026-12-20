// Follow the course's reference paths. Playback shows progress, not measured speed.
(() => {
  const root = document.querySelector("[data-teaching-routes]");
  if (!root) return;
  const choices = root.querySelector(".teaching-choices");
  const buttons = Array.from(choices.querySelectorAll("button[data-route]"));
  const paths = root.querySelectorAll(".course-drawing use");
  const arrows = root.querySelector(".course-arrows");
  const dot = root.querySelector(".course-cursor");
  const play = root.querySelector(".course-play");
  const slider = root.querySelector(".course-progress");
  let path, length, duration, frame, start;
  let progress = 0;

  function draw(value) {
    progress = Math.max(0, Math.min(1, value));
    const point = path.getPointAtLength(progress * length);
    dot.setAttribute("cx", point.x);
    dot.setAttribute("cy", point.y);
    dot.setAttribute("visibility", progress > 0 && progress < 1 ? "visible" : "hidden");
    slider.value = Math.round(progress * slider.max);
    slider.setAttribute("aria-valuetext", Math.round(progress * 100) + "%");
  }

  function pause() {
    cancelAnimationFrame(frame);
    frame = null;
    play.textContent = progress >= 1 ? "重新演示" : progress > 0 ? "继续演示" : "演示路线";
  }

  function advance(time) {
    draw((time - start) / duration);
    if (progress >= 1) pause();
    else frame = requestAnimationFrame(advance);
  }

  function select(button) {
    for (const option of buttons) {
      const selected = button === option;
      option.setAttribute("aria-pressed", String(selected));
      document.getElementById(option.getAttribute("aria-controls")).setAttribute("aria-hidden", String(!selected));
    }
    path = root.querySelector("#course-path-" + button.dataset.route);
    length = path.getTotalLength();
    duration = 4500 + length * 1.9;
    for (const line of paths) line.setAttribute("href", "#" + path.id);
    // Indicate direction on the long straights without covering intersections.
    arrows.replaceChildren();
    const turns = {
      short: [[655, 180, -90], [814, 62, 0], [936, 204, 90]],
      inner: [[936, 500, 90], [503, 605, 180], [62, 480, -90], [390, 368, 0], [655, 182, -90], [808, 62, 0], [936, 210, 90]],
      multi: [[399, 307, 180], [62, 173, -90], [310, 62, 0], [586, 185, 90], [586, 480, 90], [438, 605, 180], [323, 480, -90], [455, 368, 0], [936, 484, 90], [796, 605, 180], [655, 463, -90], [655, 192, -90], [800, 62, 0], [936, 210, 90]]
    };
    for (const [x, y, angle] of turns[button.dataset.route]) {
      const arrow = document.createElementNS("http://www.w3.org/2000/svg", "path");
      arrow.setAttribute("d", "M-13 -12 L15 0 L-13 12 L-6 0 Z");
      arrow.setAttribute("transform", "translate(" + x + " " + y + ") rotate(" + angle + ")");
      arrows.append(arrow);
    }
    slider.setAttribute("aria-label", button.textContent + "路线演示进度");
    draw(0);
    pause();
  }

  buttons.forEach(button => button.addEventListener("click", () => select(button)));
  play.addEventListener("click", () => {
    if (frame != null) return pause();
    if (progress >= 1) draw(0);
    start = performance.now() - progress * duration;
    play.textContent = "暂停演示";
    frame = requestAnimationFrame(advance);
  });
  slider.addEventListener("input", () => {
    draw(slider.valueAsNumber / slider.max);
    pause();
  });
  document.addEventListener("visibilitychange", () => { if (document.hidden) pause(); });
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(entries => {
      if (!entries[0].isIntersecting && frame != null) pause();
    }).observe(root);
  }
  root.classList.add("is-ready");
  select(buttons[0]);
  choices.hidden = play.hidden = slider.hidden = false;
})();
