(() => {
  'use strict';

  const panorama = document.querySelector('#river .trilogy');
  if (!panorama) return;

  const scenes = Array.from(panorama.querySelectorAll('.part'), part => ({
    part,
    land: part.querySelector('.land'),
  }));
  if (scenes.length !== 3 || scenes.some(scene => !scene.land)) return;

  const svgNamespace = 'http://www.w3.org/2000/svg';
  const channel = document.createElementNS(svgNamespace, 'svg');
  channel.classList.add('panorama-channel');
  channel.setAttribute('aria-hidden', 'true');
  channel.setAttribute('focusable', 'false');
  panorama.append(channel);

  function addStroke(name) {
    const stroke = document.createElementNS(svgNamespace, 'path');
    stroke.classList.add(`panorama-${name}`);
    channel.append(stroke);
    return stroke;
  }

  const wash = addStroke('wash');
  const eddy = addStroke('eddy');
  const bed = addStroke('bed');
  const wake = addStroke('wake');
  const boat = document.createElement('span');
  boat.className = 'panorama-boat';
  boat.setAttribute('aria-hidden', 'true');
  panorama.append(boat);

  for (const scene of scenes) {
    scene.weather = document.createElement('span');
    scene.weather.className = 'panorama-weather';
    scene.weather.setAttribute('aria-hidden', 'true');
    scene.land.append(scene.weather);
  }

  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (value, min, max) => Math.min(Math.max(value, min), max);
  let samples = [];
  let length = 0;
  let frame = 0;
  let layoutPending = false;
  let previousTarget = -1;

  function measure() {
    const bounds = panorama.getBoundingClientRect();
    const guides = scenes.map(scene => {
      const land = scene.land.getBoundingClientRect();
      const left = land.left - bounds.left;
      const right = bounds.right - land.right;
      const onLeft = left > right;
      const x = onLeft ? left * .48 : bounds.width - right * .51;
      const start = land.top - bounds.top;
      const end = scene.part.getBoundingClientRect().bottom - bounds.top;
      const sway = Math.min(Math.max(left, right) * .24, 24);
      scene.top = start;
      scene.height = land.height;
      return { x, start, end, sway: onLeft ? -sway : sway };
    });
    const [first, , last] = guides;
    const narrow = guides.every(guide => guide.x < bounds.width / 2);
    const points = [{ x: first.x + first.sway, y: 0 }];
    for (const guide of guides) {
      points.push(
        { x: guide.x, y: guide.start - 8 },
        { x: guide.x + guide.sway, y: (guide.start + guide.end) / 2 },
        { x: guide.x, y: guide.end + 6 },
      );
    }
    points.push({ x: narrow ? last.x + 20 : bounds.width * .65, y: bounds.height - 2 });

    function trace(drift) {
      const offset = (point, index) => Math.round(point.x + drift * Math.cos(index * .73));
      let path = `M${offset(points[0], 0)} 0`;
      for (let index = 1; index < points.length; index++) {
        const from = points[index - 1];
        const to = points[index];
        const y = Math.round((from.y + to.y) / 2);
        path += `C${offset(from, index - 1)} ${y},${offset(to, index)} ${y},${offset(to, index)} ${Math.round(to.y)}`;
      }
      return path;
    }

    channel.setAttribute('viewBox', `0 0 ${bounds.width} ${bounds.height}`);
    const center = trace(0);
    bed.setAttribute('d', center);
    wake.setAttribute('d', center);
    wash.setAttribute('d', trace(narrow ? 2 : 5));
    eddy.setAttribute('d', trace(narrow ? -3 : -9));
    length = bed.getTotalLength();
    wake.setAttribute('stroke-dasharray', `${length} ${length}`);

    // Cache the curve by height so turns between paintings do not accelerate the boat.
    const segments = Math.max(1, Math.ceil(length / 9));
    samples = Array.from({ length: segments + 1 }, (_, index) => {
      const distance = length * index / segments;
      const { x, y } = bed.getPointAtLength(distance);
      return { x, y, distance };
    });
  }

  function floatAt(target) {
    let start = 0;
    let end = samples.length - 1;
    while (end - start > 1) {
      const mid = Math.floor((start + end) / 2);
      if (samples[mid].y < target) start = mid;
      else end = mid;
    }
    const from = samples[start];
    const to = samples[end];
    const fraction = clamp((target - from.y) / (to.y - from.y || 1), 0, 1);
    const x = from.x + (to.x - from.x) * fraction;
    const y = from.y + (to.y - from.y) * fraction;
    const tilt = clamp((to.x - from.x) * .95, -10, 10);
    const distance = from.distance + (to.distance - from.distance) * fraction;
    boat.style.transform = `translate(${x}px, ${y}px) translate(-50%, -49%) rotate(${tilt}deg)`;
    wake.setAttribute('stroke-dashoffset', length - distance);
  }

  function render() {
    frame = 0;
    if (layoutPending) {
      layoutPending = false;
      measure();
      previousTarget = -1;
    }
    if (!samples.length) return;

    if (motion.matches) {
      floatAt(scenes[0].top + scenes[0].height * .48);
      return;
    }

    const bounds = panorama.getBoundingClientRect();
    const target = clamp(window.innerHeight * .52 - bounds.top, 0, bounds.height);
    if (target === previousTarget) return;
    previousTarget = target;
    floatAt(target);

    // A passing wash of rain, snow or whitewater follows the reader through each painting.
    for (const scene of scenes) {
      const progress = clamp((target - scene.top) / scene.height, 0, 1);
      scene.weather.style.opacity = (Math.sin(progress * Math.PI) * .3).toFixed(3);
      scene.weather.style.setProperty('--weather-y', `${(progress - .5) * 32}px`);
    }
  }

  function queueFrame() {
    if (!frame) frame = window.requestAnimationFrame(render);
  }

  function queueLayout() {
    layoutPending = true;
    queueFrame();
  }

  window.addEventListener('scroll', () => {
    if (!motion.matches) queueFrame();
  }, { passive: true });
  window.addEventListener('resize', queueLayout, { passive: true });
  motion.addEventListener?.('change', queueLayout);
  if ('ResizeObserver' in window) new ResizeObserver(queueLayout).observe(panorama);
  queueLayout();
})();
