// The road, trajectories and light trail share the terrain's 1800 × 1120 view.
(() => {
  const cover = document.querySelector(".lab-cover");
  const canvas = cover?.querySelector(".cover-route");
  const ctx = canvas?.getContext("2d");
  if (!ctx) return;

  const button = cover.querySelector(".cover-replay");
  const replay = button.getAttribute("aria-label");
  const skip = button.querySelector("span").textContent;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const duration = 3850, viewWidth = 1800, viewHeight = 1120;
  const start = 938, end = 178, stop = 694, merge = 382;
  const road = [[130,1560,-2],[250,1270,-3.6],[362,948,0],[560,1412,0],
                [722,1056,-3.51],[942,102,-5.1],[1120,-850,-5.5]];
  const clamp = x => Math.max(0,Math.min(x,1));
  function ease(x) {
    x = clamp(x);
    return x*x*(3-2*x);
  }
  function locationX(y, path = road) {
    const i = path.findIndex(point => point[0] > y);
    const [a,x,m] = path[i-1], [b,z,n] = path[i], d = b-a, t = (y-a)/d;
    return x+t*(d*m+t*(3*(z-x)-d*(2*m+n)+t*(2*(x-z)+d*(m+n))));
  }

  // Match the road tangent at both ends and the inner trail's bend radius at the apex.
  // Each spline knot holds [y, x, dx/dy] in the terrain's coordinate system.
  const roadKnot = y => [y, locationX(y), (locationX(y+1)-locationX(y-1))/2];
  const outerTurn = [
    roadKnot(merge), [500,1385,3.089], [577,1488,0], [636,1404.8,-3.525], roadKnot(stop)
  ];

  // Measure distance in the road plane, compensating for vertical foreshortening.
  // The light then eases through the bends without snapping to a new heading.
  const projection = .45;
  const rows = [];
  let length = 0;
  for (let y = start; y >= end; y--) {
    const x = locationX(y);
    if (y < start) length += Math.hypot(1/projection,x-rows[y+1].x);
    // Spread the inside turn over a longer arc so it keeps curving past the apex.
    const span = 142+(y-540)*.48;
    const inner = x - span*ease((stop-y)/200)*ease((y-merge)/172);
    const outer = y > merge && y < stop ? locationX(y,outerTurn) : x;
    rows[y] = { x, inner, outer, length };
  }
  function position(from,to,fraction) {
    const distance = rows[from].length + fraction*(rows[to].length-rows[from].length);
    let lo = to, hi = from;
    while (hi-lo > 1) {
      const mid = (lo+hi) >> 1;
      if (rows[mid].length > distance) lo = mid;
      else hi = mid;
    }
    return hi - (distance-rows[hi].length)/(rows[lo].length-rows[hi].length);
  }

  // Interpolate the last sample of both proposals, even on high-DPI displays.
  function trackX(y,track) {
    if (track === "x") return locationX(y);
    const row = Math.floor(y);
    const x = rows[row][track];
    return x + (rows[row+1][track]-x)*(y-row);
  }
  function line(x0,y0,x1,y1,stops) {
    const gradient = ctx.createLinearGradient(x0,y0,x1,y1);
    stops.forEach(([at,color]) => gradient.addColorStop(at,color));
    return gradient;
  }
  function halo(x,y,radius,tint,opacity,ratio = 1) {
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(1,ratio);
    ctx.globalAlpha = opacity;
    const g = ctx.createRadialGradient(0,0,0,0,0,radius);
    g.addColorStop(0,tint);
    g.addColorStop(.35,tint+"61");
    g.addColorStop(1,tint+"00");
    ctx.fillStyle = g;
    ctx.fillRect(-radius,-radius,2*radius,2*radius);
    ctx.restore();
  }
  function stroke(from,to,track,width,color,alpha) {
    if (from <= to || alpha < .002) return;
    ctx.beginPath();
    for (let y = from; y >= to; y--) {
      ctx.lineTo(rows[y][track],y);
    }
    ctx.lineTo(trackX(to,track),to);
    ctx.lineWidth = width;
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.stroke();
  }
  // Add light directly to the projected spline. The highlight has no outline
  // or fixed glyph, and the outside strokes fall off before the core.
  function lightOnRoad(y,scan,shine,drift) {
    const x = locationX(y);
    const angle = Math.atan2(-2,locationX(y-1)-locationX(y+1));
    const bloom = Math.sin(scan*Math.PI);
    const radius = 76+24*drift+10*bloom;
    const upper = y-radius, lower = Math.min(start,Math.ceil(y+radius));
    const band = line(0,y-radius,0,y+radius,[
      [0,"#259ce800"],[.16,"#2daae525"],[.36,"#48f2f68f"],[.5,"#d9fffe"],
      [.68,"#3afde69e"],[.85,"#21b7de2b"],[1,"#0784d800"]
    ]);
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(angle);
    halo(0,0,190,"#008fef",.49,.43);
    halo(0,0,132,"#06e6cb",.45+shine*.18,.25);
    halo(0,0,78,"#b9fffb",.48,.087);
    ctx.restore();
    for (const [width,power] of [[33,.033],[22,.047],[14,.068],[9,.125],[5,.39],[2.4,.88]]) {
      stroke(lower,upper,"x",width,band,power);
    }
    if (bloom > .005) {
      for (const side of [-1,1]) {
        const edge = side*(12+68*scan);
        ctx.save();
        ctx.translate(x,y);
        ctx.rotate(angle);
        halo(0,edge,125,"#51dbee",bloom*.28,.052);
        ctx.restore();
      }
    }
  }

  function paint(elapsed, cue = 0, phase = 0) {
    ctx.clearRect(0,0,viewWidth,viewHeight);
    ctx.globalCompositeOperation = "lighter";
    ctx.lineCap = "round";
    const t = elapsed/1000, pulse = Math.sin(Math.PI*phase);
    const entry = clamp((t-.035)/2.12);
    const move = 1-Math.pow(1-entry,2.28);
    const y = position(start,stop,move);
    const proposals = ease((t-1.14)/1.04);
    const solution = ease((t-1.72)/1.96);
    const target = position(stop,end,solution);
    const scan = cue === 2 ? phase : ease((t-1.18)/1.57);
    const alpha = ease(t/.52);
    const glow = cue === 3 ? pulse : Math.sin(solution*Math.PI);
    const level = cue === 1 ? pulse : ease((t-1.08)/.58)*(1-ease((t-1.95)/.84));
    const ink = line(0,stop,0,end,[[0,"#9cfff6"],[.34,"#53efdf"],[.64,"#69c3f8"],[1,"#5ebaff00"]]);
    const wake = line(0,y,0,start+.1,[[0,"#67f8ed"],[.38,"#21c4ea"],[1,"#006ad600"]]);

    // Let the alternative paths disappear once the route has been selected.
    if (level > .001) {
      const sampled = line(0,stop,0,380,[[0,"#8adfff00"],[.24,"#7ad2ff"],[.63,"#69bbff"],[1,"#71c5ff00"]]);
      const bottom = position(stop,merge,proposals);
      const head = cue === 1 ? position(stop,merge,ease(phase)) : bottom;
      for (const track of ["inner","outer"]) {
        stroke(stop,bottom,track,1.9,sampled,level*.81);
        halo(trackX(head,track),head,18,"#65dcff",level*.74);
      }
    }
    for (const [width,weight] of [[40,.04],[18,.087],[8,.17],[3.3,.79],[1.2,.64]]) {
      stroke(start,y,"x",width,wake,weight*alpha);
      stroke(stop,target,"x",width*.77,ink,weight*(.89+glow*.11));
    }
    const front = cue === 3 ? position(stop,end,ease(phase)) : target;
    halo(locationX(front),front,57,"#16ddeb",glow*.60,.63);
    halo(locationX(front),front,10,"#eeffff",glow);
    for (const p of [547,365]) {
      const visible = ease((p-target)/46);
      if (!visible) continue;
      const r = p === 547 ? 4 : 3;
      halo(rows[p].x,p,r*6,"#3becf4",visible*.57);
      ctx.fillStyle = "#edffff";
      ctx.globalAlpha = visible;
      ctx.beginPath();
      ctx.arc(rows[p].x,p,r,0,2*Math.PI);
      ctx.fill();
    }
    if (y < start) lightOnRoad(y,scan,glow,1-move);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  }

  let started = 0, frame = 0, cue = 0, playing = false;
  function tick() {
    const elapsed = Math.max(0,performance.now()-started);
    if (playing && elapsed < duration) paint(elapsed);
    else if (cue && elapsed < 1300) paint(duration,cue,elapsed/1300);
    else return rest();
    frame = requestAnimationFrame(tick);
  }
  function rest() {
    cancelAnimationFrame(frame);
    playing = false;
    cue = 0;
    cover.classList.remove("is-playing");
    button.title = replay;
    button.setAttribute("aria-label",replay);
    paint(duration);
  }
  function run(id = 0) {
    if (motion.matches) return;
    cancelAnimationFrame(frame);
    started = performance.now();
    cue = id;
    playing = !id;
    cover.classList.toggle("is-playing",playing);
    button.title = playing ? skip : replay;
    button.setAttribute("aria-label",button.title);
    tick();
  }
  function resize() {
    const w = Math.round(canvas.clientWidth * Math.min(devicePixelRatio,2));
    if (!w || w === canvas.width) return;
    canvas.width = Math.min(w,2720);
    canvas.height = Math.round(canvas.width*viewHeight/viewWidth);
    ctx.setTransform(canvas.width/viewWidth,0,0,canvas.height/viewHeight,0,0);
    if (!playing && !cue) paint(duration);
  }
  resize();
  if ("ResizeObserver" in window) new ResizeObserver(resize).observe(canvas);
  else window.addEventListener("resize",resize);

  button.hidden = false;
  button.addEventListener("click",() => playing ? rest() : run());
  cover.querySelectorAll(".cover-mission a").forEach((link,i) => {
    function showCue() {
      if (!playing && cue !== i+1) run(i+1);
    }
    function clearCue() {
      if (cue === i+1) rest();
    }
    link.addEventListener("pointerenter",e => { if (e.pointerType !== "touch") showCue(); });
    link.addEventListener("pointerleave",clearCue);
    link.addEventListener("focus",() => { if (link.matches(":focus-visible")) showCue(); });
    link.addEventListener("blur",clearCue);
  });
  window.addEventListener("keydown", e => {
    if ((playing || cue) && (e.key === "Escape" || e.key === "Tab")) rest();
  });
  window.addEventListener("pagehide",rest);
  window.addEventListener("scroll",() => {
    if ((playing || cue) && scrollY > 60) rest();
  },{passive:true});
  motion.addEventListener?.("change",rest);
  const intro = new URLSearchParams(location.search).get("intro");
  if (location.hash || scrollY > 0 || motion.matches || intro === "0") return;
  try {
    const key = "head-cover-seen-v1";
    if (intro !== "1" && sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key,"1");
  } catch {
    // Private browsers may disallow storage.
  }
  run();
})();
