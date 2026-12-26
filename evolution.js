(() => {
  const root = document.querySelector('.evo');
  if (!root) return;
  const get = sel => root.querySelector(sel);
  const en = document.documentElement.lang === 'en' || new URLSearchParams(location.search).get('lang') === 'en';
  const text = (cn, english) => en ? english : cn;

  if (en) {
    root.lang = 'en';
    root.querySelectorAll('[data-en]').forEach(el => { el.textContent = el.dataset.en; });
    root.querySelectorAll('[data-en-label]').forEach(el => el.setAttribute('aria-label', el.dataset.enLabel));
    get('.evo-back').href = 'head.html?lang=en#head-method';
    get('.evo-poster').alt = 'The baseline car brakes too late. The revised policy slows sooner and keeps a gap.';
  }

  // One stacked recording keeps the two scenes frame-locked, including after a seek.
  const film = get('video');
  const poster = get('.evo-poster');
  const viewport = get('.evo-viewport');
  const canvas = get('canvas');
  const ctx = canvas.getContext('2d');
  const wipe = get('.evo-wipe');
  const split = wipe.querySelector('input');
  const toggle = get('.evo-toggle');
  const play = get('.evo-play');
  const prev = get('.evo-prev');
  const next = get('.evo-next');
  const seek = get('.evo-time');
  const clock = get('.evo-clock');
  const fps = 24;
  const lastFrame = Number(seek.max);
  let frame = 0;
  let pendingFrame = null;
  let paintId;
  let usingPoster = true;

  function drawWipe() {
    if (wipe.hidden) return;
    const source = usingPoster || film.readyState < 2 ? poster : film;
    if (source === poster && !poster.naturalWidth) return;
    const x = canvas.width * Number(split.value) / 100;
    // Crop both views identically to center the action and keep the original scale.
    const crop = usingPoster ? 365 : 269 + Math.min(96, frame * 2);
    const sx = source === film ? film.videoWidth / 1440 : 1;
    const sy = source === film ? film.videoHeight / 810 : 1;
    if (!sx || !sy) return;
    ctx.drawImage(source, crop * sx, 0, 720 * sx, 405 * sy, 0, 0, 1440, 810);
    if (x > 0) ctx.drawImage(source, crop * sx, 405 * sy, x / 2 * sx, 405 * sy, 0, 0, x, 810);
  }
  function update() {
    seek.value = frame;
    const pos = film.ended ? 5 : frame / fps;
    clock.textContent = usingPoster ? text('预览 · 5 s', 'Preview · 5 s') : pos.toFixed(2) + ' / 5.00 s';
    seek.setAttribute('aria-valuetext', text('第 ' + (frame + 1) + ' 帧', 'Frame ' + (frame + 1)));
    prev.disabled = frame === 0;
    next.disabled = frame === lastFrame;
    drawWipe();
  }
  function syncFrame() {
    if (film.seeking || pendingFrame !== null || usingPoster) return;
    frame = Math.min(lastFrame, Math.floor(film.currentTime * fps + .0001));
    update();
  }
  function goToFrame(value) {
    film.pause();
    frame = Math.max(0, Math.min(lastFrame, value));
    pendingFrame = frame;
    usingPoster = false;
    update();
    if (film.readyState === 0) {
      if (film.networkState !== HTMLMediaElement.NETWORK_LOADING) film.load();
      return;
    }
    // Seek just inside the desired frame to avoid falling on the previous sample.
    film.currentTime = (frame + .2) / fps;
    pendingFrame = null;
  }
  function tick() {
    syncFrame();
    if (!film.paused) paintId = requestAnimationFrame(tick);
  }
  function setPlaybackState() {
    play.querySelectorAll('svg').forEach((icon, i) => icon.toggleAttribute('hidden', film.paused ? i === 1 : i === 0));
    play.setAttribute('aria-label', film.paused ? text('播放', 'Play') : text('暂停', 'Pause'));
    cancelAnimationFrame(paintId);
    tick();
  }
  film.addEventListener('loadedmetadata', () => { if (pendingFrame !== null) goToFrame(pendingFrame); });
  film.addEventListener('seeked', syncFrame);
  film.addEventListener('loadeddata', syncFrame);
  film.addEventListener('play', setPlaybackState);
  film.addEventListener('pause', setPlaybackState);
  film.addEventListener('ended', setPlaybackState);
  poster.addEventListener('load', drawWipe);
  play.addEventListener('click', async () => {
    if (!film.paused) return film.pause();
    usingPoster = false;
    pendingFrame = null;
    if (film.ended || frame === lastFrame) film.currentTime = 0;
    try { await film.play(); }
    catch (error) {
      if (error.name !== 'AbortError') showFallback();
    }
  });
  prev.addEventListener('click', () => goToFrame(frame - 1));
  next.addEventListener('click', () => goToFrame(frame + 1));
  seek.addEventListener('input', () => goToFrame(Number(seek.value)));
  root.querySelectorAll('[data-frame]').forEach(button => {
    button.addEventListener('click', () => goToFrame(Number(button.dataset.frame)));
  });
  toggle.addEventListener('click', () => {
    wipe.hidden = !wipe.hidden;
    canvas.hidden = wipe.hidden;
    viewport.classList.toggle('is-wiping', !wipe.hidden);
    toggle.setAttribute('aria-pressed', String(!wipe.hidden));
    toggle.textContent = wipe.hidden ? text('拖动对比', 'Drag to compare') : text('上下对比', 'Stacked view');
    drawWipe();
  });
  split.addEventListener('input', () => {
    wipe.style.setProperty('--wipe', split.value + '%');
    drawWipe();
  });
  function showFallback() {
    if (!poster.hidden) return;
    poster.hidden = false;
    usingPoster = true;
    get('.evo-transport').hidden = true;
    get('.evo-cues').hidden = true;
    const link = document.createElement('a');
    link.href = film.querySelector('source').src;
    link.textContent = text('当前显示静帧，打开原视频', 'Showing a still frame. Open video');
    link.className = 'evo-back';
    get('figcaption').prepend(link, document.createElement('br'));
    drawWipe();
  }
  film.addEventListener('error', showFallback);
  film.querySelector('source').addEventListener('error', showFallback);
  if (film.error || !film.canPlayType('video/mp4')) showFallback();
  document.addEventListener('visibilitychange', () => { if (document.hidden) film.pause(); });
  update();

  const steps = [
    {
      module: 'AutoScene',
      frame: 16,
      title: text(get('.evo-notes h2').textContent, 'Recreate the cut-in'),
      body: text(get('.evo-body').textContent, 'A scooter moves into the path of a car approaching from behind. Keep the starting positions, speeds and scooter path fixed. Only the car’s driving policy changes.'),
      watch: text(get('.evo-watch p').textContent, 'Follow the yellow dashed line. The scooter starts crossing into the lane at the same time in both views.')
    },
    {
      module: 'AutoOnboard · HEAD-Engine',
      frame: 108,
      title: text('识别避让失效', 'Identify the failure'),
      body: text('接入基线策略，让主车根据两轮车的位置和速度实时调整行驶状态。基线策略直到两轮车完成切入才制动，车距已不足以避免接触。', 'Run the baseline policy in closed loop. It waits until the scooter is fully in the lane before braking. By then, there is too little room to avoid contact.'),
      watch: text('观察橙色标记。主车前端与两轮车后轮之间的间距逐渐缩小，直至发生接触。', 'Watch the orange marker. The gap closes until the car’s front bumper reaches the scooter’s rear wheel.')
    },
    {
      module: 'AutoDiagnose',
      frame: 48,
      title: text('定位制动时机', 'Trace the braking delay'),
      body: text('对齐两轮车横向移动、越过车道线和主车开始制动的时刻。针对响应滞后的假设，改变切入距离和相对速度，检查失效是否复现。', 'Align three events: the scooter starts moving sideways, it crosses the lane line, and the car brakes. To test for delayed response, vary the gap and the relative speed.'),
      watch: text('逐帧检查两轮车压线前后的制动灯。优化策略已经开始制动，基线策略仍在接近。', 'Step through the lane crossing. The revised policy has activated the brake lights while the baseline car is still closing in.')
    },
    {
      module: 'AutoData · AutoEvo',
      frame: 36,
      title: text('用相似难例训练策略', 'Train on related cases'),
      body: text('筛选切入距离短、接近速度快的难例，同时保留相邻车道正常行驶的对照样本。更新策略，使主车更早响应切入趋势，并减少不必要的制动。', 'Select close, fast cut-ins alongside examples where scooters stay in their own lane. Train the policy to react sooner to likely cut-ins while avoiding unnecessary braking.'),
      watch: text('查看青色标记的主车。两轮车尚未完全进入本车道，主车已开始减速。', 'In the teal view the car begins to slow before the scooter has fully entered its lane.')
    },
    {
      module: 'HEAD-Engine · AutoData',
      frame: 119,
      title: text('回到同一场景复测', 'Retest both policies'),
      body: text('在相同初始条件下复测，优化策略提前减速，停车后仍留有间距。还需回归测试历史通过的场景，检查是否引入误制动或其他退化。', 'Under the same starting conditions, earlier braking leaves space at the stop. Previously successful cases must also be rerun to check for false braking and other regressions.'),
      watch: text('拖动分界线，比较两种策略的停车位置。单个场景的改善不能说明所有工况都能通过。', 'Drag the divider to compare stopping positions. A better outcome here does not establish performance across all scenarios.')
    }
  ];
  const tabs = Array.from(root.querySelectorAll('[role=tab]'));
  let current = 0;
  function choose(i, moveToScene = true) {
    current = (i + steps.length) % steps.length;
    const step = steps[current];
    tabs.forEach((tab, j) => {
      tab.setAttribute('aria-selected', String(j === current));
      tab.tabIndex = current === j ? 0 : -1;
    });
    get('#evo-detail').setAttribute('aria-labelledby', tabs[current].id);
    get('.evo-module').textContent = step.module;
    get('.evo-notes h2').textContent = step.title;
    get('.evo-body').textContent = step.body;
    get('.evo-watch p').textContent = step.watch;
    get('.evo-continue span').textContent = current + 1 === steps.length
      ? text('返回场景构建', 'Back to the scene')
      : text('下一步 · ', 'Next · ') + tabs[current + 1].querySelector('span').textContent;
    if (moveToScene && poster.hidden) goToFrame(step.frame);
  }
  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => choose(i));
    tab.addEventListener('keydown', event => {
      const target = { ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: tabs.length - 1 }[event.key];
      if (target === undefined) return;
      event.preventDefault();
      choose(target);
      tabs[current].focus();
    });
  });
  get('.evo-continue').addEventListener('click', () => {
    choose(current + 1);
    tabs[current].focus({preventScroll: true});
    if (get('.evo-stages').getBoundingClientRect().top < 70) get('.evo-stages').scrollIntoView({block: 'start'});
  });
  choose(0, false);
})();
