"use strict";

(() => {
  const opening = document.getElementById("opening");
  const demo = document.getElementById("demo-page");
  const enter = document.getElementById("enter-demo");
  const motionButton = document.getElementById("opening-motion");
  const canvas = document.getElementById("opening-canvas");
  const context = canvas.getContext("2d");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const tau = Math.PI * 2;
  let paused = false;
  let frame = 0;
  let lastFrame = 0;
  let clock = 0;
  let leaving = false;
  let width = 0;
  let height = 0;
  const openingActive = () => document.documentElement.dataset.view === "opening";
  const random = seed => {
    const value = Math.sin(seed * 84.37 + 9.45) * 43758.5453;
    return value - Math.floor(value);
  };
  const stars = Array.from({length: 146}, (_, i) => ({
    x: random(i * 4), y: random(i * 4 + 1), phase: random(i * 4 + 2) * tau, size: random(i * 4 + 3)
  }));
  const profile = [
    [-1.20, .12], [-1.08, .23], [-.97, .37], [-.81, .59], [-.54, .68],
    [-.26, .72], [.05, .76], [.31, .84], [.58, .99], [.73, 1.10], [.81, 1.13],
    [.88, 1.13], [.94, 1.08]
  ];
  const brassBands = new Set([2, 5, 9, 10, 11, 12]);

  function paint(time) {
    if (!context || width === 0 || height === 0) return;
    const unit = Math.min(width, height) / 3.82;
    const cx = width * .5;
    const cy = height * .49;
    const yaw = time * .22;
    const lean = .19 + Math.sin(time * .38) * .045;
    context.clearRect(0, 0, width, height);

    const halo = context.createRadialGradient(cx, cy, unit * .12, cx, cy, unit * 1.82);
    halo.addColorStop(0, "#dd9c482c");
    halo.addColorStop(.52, "#33518f31");
    halo.addColorStop(1, "#11182e00");
    context.fillStyle = halo;
    context.fillRect(0, 0, width, height);

    for (const star of stars) {
      const light = .14 + .44 * (1 + Math.sin(star.phase + time * .8)) / 2;
      context.fillStyle = `rgba(169,199,255,${light})`;
      context.beginPath();
      context.arc(star.x * width, star.y * height, .43 + star.size ** 3 * 1.35, 0, tau);
      context.fill();
    }

    function project(x, y, z) {
      const depth = z * Math.cos(lean) + y * Math.sin(lean);
      const vertical = y * Math.cos(lean) - z * Math.sin(lean);
      const perspective = 1 / (1 - depth * .14);
      return [cx + x * unit * perspective, cy + vertical * unit * perspective, depth];
    }

    function orbitPoint(angle, radius, slope) {
      const x = Math.cos(angle) * radius;
      const depth = Math.sin(angle) * radius;
      return project(x, .53 + x * slope + depth * .18, depth);
    }

    function orbit(index, front) {
      const radius = 1.30 + .26 * index;
      const slope = .28 - .14 * index;
      const start = front ? .02 : Math.PI + .02;
      const end = start + Math.PI - .04;
      context.beginPath();
      for (let step = 0; step <= 70; step++) {
        const [x, y] = orbitPoint(start + (end - start) * step / 70, radius, slope);
        if (step === 0) context.moveTo(x, y);
        else context.lineTo(x, y);
      }
      const trace = context.createLinearGradient(cx - unit * 1.8, cy, cx + unit * 1.8, cy);
      trace.addColorStop(0, "#566ab400");
      trace.addColorStop(.29, front ? "#667bdcbb" : "#536bb44f");
      trace.addColorStop(.72, front ? "#a1e4ffb0" : "#6eb6d83c");
      trace.addColorStop(1, "#68b8ff00");
      context.strokeStyle = trace;
      context.lineWidth = front ? 1.05 : .8;
      context.stroke();
      for (let dot = 0; dot < 22; dot++) {
        const angle = (dot * tau / 22 + time * (.24 - index * .046) + index) % tau;
        if ((angle < Math.PI) !== front) continue;
        const [x, y] = orbitPoint(angle, radius, slope);
        context.fillStyle = dot % 7 === 0 ? "#c7f0ff" : front ? "#83bafa9c" : "#6a8acc52";
        context.beginPath();
        context.arc(x, y, dot % 7 === 0 ? 2.35 : .95, 0, tau);
        context.fill();
      }
    }

    for (let index = 0; index < 3; index++) orbit(index, false);

    // The amber bell is a projected surface of revolution. Its front and rear mesh
    // use different intensities to keep the outline legible during the rotation.
    const sections = 92;
    for (const front of [false, true]) {
      for (let ring = 0; ring < profile.length; ring++) {
        const [heightOffset, radius] = profile[ring];
        for (let step = 0; step < sections; step++) {
          const angle = step / sections * tau + yaw;
          const [x, y, z] = project(radius * Math.cos(angle), heightOffset, radius * Math.sin(angle));
          if ((z > 0) !== front) continue;
          const light = .36 + .52 * Math.max(0, Math.sin(angle + .72));
          const alpha = front ? light : .17;
          const size = brassBands.has(ring) ? 1.25 : .81;
          context.fillStyle = `rgba(255,${brassBands.has(ring) ? 199 : 160},100,${alpha})`;
          context.beginPath();
          context.arc(x, y, size, 0, tau);
          context.fill();
        }
      }
    }
    for (let rib = 0; rib < 26; rib++) {
      const angle = rib / 26 * tau + yaw;
      context.beginPath();
      profile.forEach(([heightOffset, radius], index) => {
        const [x, y] = project(radius * Math.cos(angle), heightOffset, radius * Math.sin(angle));
        if (index === 0) context.moveTo(x, y);
        else context.lineTo(x, y);
      });
      context.strokeStyle = Math.sin(angle) > 0 ? "#f3ae614a" : "#a56c3721";
      context.lineWidth = .65;
      context.stroke();
    }
    const [clapperX, clapperY] = project(Math.sin(time * .7) * .09, 1.0, .08);
    const clapper = context.createRadialGradient(clapperX, clapperY, 1, clapperX, clapperY, unit * .13);
    clapper.addColorStop(0, "#ffdda7");
    clapper.addColorStop(.30, "#d99b59");
    clapper.addColorStop(1, "#d7893900");
    context.fillStyle = clapper;
    context.fillRect(clapperX - unit * .15, clapperY - unit * .15, unit * .3, unit * .3);
    for (let index = 0; index < 3; index++) orbit(index, true);
  }

  function resize() {
    if (!context || !openingActive()) return;
    const bounds = canvas.getBoundingClientRect();
    width = bounds.width;
    height = bounds.height;
    const pixels = Math.min(devicePixelRatio || 1, 1.65);
    canvas.width = Math.round(width * pixels);
    canvas.height = Math.round(height * pixels);
    context.setTransform(pixels, 0, 0, pixels, 0, 0);
    paint(clock);
  }

  function tick(now) {
    frame = 0;
    if (!openingActive() || paused || motion.matches || document.hidden) return;
    if (lastFrame) clock += Math.min((now - lastFrame) / 1000, .05);
    lastFrame = now;
    paint(clock);
    frame = requestAnimationFrame(tick);
  }

  function syncAnimation() {
    cancelAnimationFrame(frame);
    frame = 0;
    lastFrame = 0;
    motionButton.hidden = !context || motion.matches;
    motionButton.textContent = IPOText.t(paused ? "继续动画" : "暂停动画");
    motionButton.setAttribute("aria-pressed", String(paused));
    if (context && openingActive() && !paused && !motion.matches && !document.hidden) {
      frame = requestAnimationFrame(tick);
    }
  }

  function route() {
    const showOpening = !location.hash || location.hash === "#opening";
    document.documentElement.dataset.view = showOpening ? "opening" : "demo";
    opening.inert = !showOpening;
    demo.inert = showOpening;
    if (showOpening) resize();
    syncAnimation();
  }

  enter.addEventListener("click", async event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (leaving) return;
    leaving = true;
    if (!motion.matches && typeof opening.animate === "function") {
      const animation = opening.animate(
        [{opacity: 1}, {opacity: 0, filter: "blur(5px)"}],
        {duration: 380, easing: "cubic-bezier(.35,0,.25,1)", fill: "forwards"}
      );
      try { await animation.finished; } catch {}
      animation.cancel();
    }
    if (openingActive()) {
      if (location.protocol === "file:") location.hash = "top";
      else history.pushState(null, "", "#top");
      route();
      window.scrollTo({top: 0, behavior: "instant"});
      document.getElementById("page-title").focus({preventScroll: true});
      if (!motion.matches) {
        demo.animate?.([{opacity: .45}, {opacity: 1}], {duration: 240, easing: "ease-out"});
      }
    }
    leaving = false;
  });
  motionButton.addEventListener("click", () => {
    paused = !paused;
    syncAnimation();
  });
  new MutationObserver(syncAnimation).observe(document.documentElement, {attributeFilter: ["lang"]});
  motion.addEventListener("change", syncAnimation);
  document.addEventListener("visibilitychange", syncAnimation);
  window.addEventListener("hashchange", route);
  window.addEventListener("resize", resize);
  route();
})();
