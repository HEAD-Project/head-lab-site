// The road, trajectories and projected marker share the terrain's 1800 × 1120 view.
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
  const start = 938, end = 178, stop = 694;
  const road = [[130,1560,-2],[250,1270,-3.6],[362,948,0],[560,1412,0],
                [722,1056,-3.51],[942,102,-5.1],[1120,-850,-5.5]];
  const clamp = x => Math.max(0,Math.min(x,1));
  function ease(x) {
    x = clamp(x);
    return x*x*(3-2*x);
  }
  function locationX(y) {
    const i = road.findIndex(point => point[0] > y);
    const [a,x,m] = road[i-1], [b,z,n] = road[i], d = b-a, t = (y-a)/d;
    return x+t*(d*m+t*(3*(z-x)-d*(2*m+n)+t*(2*(x-z)+d*(m+n))));
  }

  // Precompute the tangent-continuous centreline and four alternative manoeuvres.
  const rows = [];
  for (let y = end; y <= start; y++) {
    const fork = ease((stop-y)/116)*ease((y-382)/151);
    rows[y] = { x: locationX(y), fork: fork*(148+(y-540)*.5) };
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
  function stroke(from,to,offset,width,color,alpha) {
    if (from <= to || alpha < .002) return;
    ctx.beginPath();
    for (let y = from; y >= to; y--) {
      const { x, fork } = rows[y];
      ctx.lineTo(x + offset*fork,y);
    }
    if (!offset) ctx.lineTo(locationX(to),to);
    ctx.lineWidth = width;
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.stroke();
  }
  function marker(x,y,scan,shine) {
    // The heading follows the road. Project the scan disc onto the road plane.
    ctx.save();
    ctx.translate(x,y);
    halo(0,0,175,"#1474fa",.63,.52);
    halo(0,0,85,"#09e8ff",.62,.58);
    ctx.scale(1,.48);
    const heading = Math.atan2(-1/.48, locationX(y-1)-x);
    ctx.rotate(heading);
    ctx.strokeStyle = line(-120,0,120,0,[[0,"#54c7ff00"],[.51,"#80dbff88"],[1,"#b3fffb"]]);
    for (const [r,a] of [[87,.82],[105,.3],[90+122*scan,Math.sin(scan*Math.PI)*.79]]) {
      if (a < .01) continue;
      ctx.beginPath();
      ctx.arc(0,0,r,-2.32,2.32);
      ctx.globalAlpha = a;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    function facet(points,color) {
      ctx.beginPath();
      points.forEach(([u,v]) => ctx.lineTo(u,v));
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
    }
    const tip = [63,0], keel = [-16,0], port = [-48,-43], starboard = [-48,43];
    facet([tip,keel,starboard],line(-38,38,25,-5,[[0,"#1877c1"],[.49,"#4fefea"],[1,"#f3ffff"]]));
    facet([tip,port,keel],line(-48,-30,24,0,[[0,"#79c6f6"],[.43,"#e7ffff"],[1,"#fff"]]));
    facet([port,[-16,-3],tip,keel],"#f6ffff");
    ctx.globalCompositeOperation = "lighter";
    halo(60,0,24,"#54f7ee",.47+shine*.45,1.5);
    ctx.restore();
  }

  function paint(elapsed, cue = 0, phase = 0) {
    ctx.clearRect(0,0,viewWidth,viewHeight);
    ctx.globalCompositeOperation = "lighter";
    ctx.lineCap = "round";
    const t = elapsed/1000, pulse = Math.sin(Math.PI*phase);
    const move = 1-Math.pow(1-clamp((t-.04)/2.3),2.55);
    const y = start-(start-stop)*move;
    const proposals = ease((t-1.05)/1.11);
    const solution = ease((t-1.59)/2.04);
    const target = stop-(stop-end)*solution;
    const scan = cue === 2 ? phase : ease((t-1.4)/1.39);
    const alpha = ease(t/.45);
    const glow = cue === 3 ? pulse : Math.sin(solution*Math.PI);
    const level = cue === 1 ? pulse : Math.sin(proposals*Math.PI*.84)*(1-solution);
    const ink = line(0,stop,0,end,[[0,"#95fff6"],[.36,"#52eee0"],[.64,"#67bcff"],[1,"#5ebaff00"]]);
    const wake = line(0,y,0,start+.1,[[0,"#abffff"],[.27,"#31d8f1"],[1,"#006ad600"]]);
    const sampled = line(0,stop,0,380,[[0,"#8adfff00"],[.26,"#76ceff"],[.60,"#69bbff"],[1,"#71c5ff00"]]);
    const bottom = Math.round(stop-(stop-382)*proposals);
    for (const offset of [-.94,-.61,.61,.94]) {
      stroke(stop,bottom,offset,1.55,sampled,.32+level*.62);
      const head = cue === 1 ? Math.round(stop-312*phase) : bottom;
      halo(rows[head].x+offset*rows[head].fork,head,15,"#58daff",level*.8);
    }
    for (const [width,weight] of [[34,.055],[17,.092],[8,.19],[3.3,.84],[1.2,.68]]) {
      stroke(start,y,0,width,wake,weight*alpha);
      stroke(stop,target,0,width*.78,ink,weight*(.9+glow*.1));
    }
    for (const s of [-1,1]) {
      ctx.save();
      ctx.translate(0,s*6);
      stroke(start,y,0,1,wake,.43);
      ctx.translate(0,s*7);
      stroke(start,y,0,.9,wake,.26);
      ctx.restore();
    }
    const front = cue === 3 ? stop-(stop-end)*phase : target;
    halo(locationX(front),front,58,"#16ddeb",glow*.66,.63);
    halo(locationX(front),front,8,"#eeffff",glow);
    for (const p of [541,383,298]) {
      const visible = ease((p-target)/44);
      if (visible === 0) continue;
      const r = 2.3+(p-298)*.01;
      halo(rows[p].x,p,r*6,"#3becf4",visible*.74);
      ctx.fillStyle = "#edffff";
      ctx.globalAlpha = visible;
      ctx.beginPath();
      ctx.arc(rows[p].x,p,r,0,2*Math.PI);
      ctx.fill();
    }
    if (y < start) marker(locationX(y),y,scan,glow);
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
