"use strict";

// Leave the poster and native controls available when automatic playback is disabled.
if ("IntersectionObserver" in window && !navigator.connection?.saveData) {
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const clips = document.querySelectorAll(".platform-stage-media video");
  const resume = new WeakSet();
  const observer = new IntersectionObserver(entries => {
    for (const { target: video, intersectionRatio } of entries) {
      if (intersectionRatio < 0.25) {
        if (!video.paused) resume.add(video);
        video.pause();
      } else if (video.muted && !motion.matches && (video.currentTime === 0 || resume.has(video))) {
        resume.delete(video);
        video.play().catch(() => {}); // Browser settings may require manual playback.
      }
    }
  }, { threshold: 0.25 });
  clips.forEach(clip => observer.observe(clip));
}
