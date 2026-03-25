const appEl = document.getElementById("app");
const bgCanvas = document.getElementById("bg-canvas");
const mapCanvas = document.getElementById("map-canvas");
const fxCanvas = document.getElementById("fx-canvas");

const bgCtx = bgCanvas.getContext("2d");
const mapCtx = mapCanvas.getContext("2d");
const fxCtx = fxCanvas.getContext("2d");

const dateDisplayEl = document.getElementById("date-display");
const densityValueEl = document.getElementById("density-value");
const peakRegionEl = document.getElementById("peak-region");
const windValueEl = document.getElementById("wind-value");
const lockStatusEl = document.getElementById("lock-status");
const alertChipEl = document.getElementById("alert-chip");
const storyCopyEl = document.getElementById("story-copy");
const timelineEl = document.getElementById("timeline");
const rangeCaptionEl = document.getElementById("range-caption");

const MAX_PARTICLES = 34000;
const DAYS_PER_SECOND = POLLEN_DATA.totalDays / 25;

let width = 0;
let height = 0;
let dpr = Math.min(window.devicePixelRatio || 1, 2);
let lastFrame = 0;
let dayFloat = 0;
let running = true;
let locked = false;
let loopCount = 0;

const map = L.map("leaflet-map", {
  zoomControl: false,
  attributionControl: false,
  dragging: false,
  scrollWheelZoom: false,
  doubleClickZoom: false,
  boxZoom: false,
  keyboard: false,
  tap: false,
  touchZoom: false,
  preferCanvas: true,
  zoomSnap: 0.05,
  zoomDelta: 0.05,
  center: [POLLEN_DATA.initialView.lat, POLLEN_DATA.initialView.lng],
  zoom: POLLEN_DATA.initialView.zoom,
});

L.tileLayer("https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png", {
  subdomains: "abcd",
  maxZoom: 18,
  minZoom: 4,
}).addTo(map);

map.setMaxBounds([
  [POLLEN_DATA.bounds.southWest.lat, POLLEN_DATA.bounds.southWest.lng],
  [POLLEN_DATA.bounds.northEast.lat, POLLEN_DATA.bounds.northEast.lng],
]);

const camera = {
  lat: POLLEN_DATA.initialView.lat,
  lng: POLLEN_DATA.initialView.lng,
  zoom: POLLEN_DATA.initialView.zoom,
};

const spawnBuckets = Object.fromEntries(POLLEN_DATA.regions.map((region) => [region.id, 0]));
const particles = [];
const ambientDots = Array.from({ length: 42 }, (_, index) => ({
  x: ((index * 47) % 100) / 100,
  y: ((index * 23) % 100) / 100,
  radius: 0.6 + ((index * 19) % 14) / 10,
  speed: 0.3 + ((index * 11) % 7) / 10,
  hue: index % 3,
}));

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function hexToRgba(hex, alpha) {
  const value = hex.replace("#", "");
  const bigint = parseInt(value, 16);
  const r = (bigint >> 16) & 255;
  const g = (bigint >> 8) & 255;
  const b = bigint & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  width = appEl.clientWidth;
  height = appEl.clientHeight;
  for (const canvas of [bgCanvas, mapCanvas, fxCanvas]) {
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
  }
  bgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  mapCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  map.invalidateSize(false);
}

function project(latLng) {
  const point = map.latLngToContainerPoint([latLng.lat, latLng.lng]);
  return [point.x, point.y];
}

function updateCamera(frame, dt, now) {
  const hotspot = frame.peakRegion;
  const driftLng = Math.sin(now * 0.00008 + loopCount) * 0.025;
  const driftLat = Math.cos(now * 0.00007 + hotspot.phase) * 0.012;
  const targetLat = hotspot.anchor.lat - 0.65 + driftLat;
  const targetLng = hotspot.anchor.lng + driftLng;
  const targetZoom = clamp(4.92 + hotspot.intensity / 2800, 4.92, 5.02);

  camera.lat = lerp(camera.lat, targetLat, 1 - Math.pow(0.12, dt));
  camera.lng = lerp(camera.lng, targetLng, 1 - Math.pow(0.12, dt));
  camera.zoom = lerp(camera.zoom, targetZoom, 1 - Math.pow(0.16, dt));
  map.setView([camera.lat, camera.lng], camera.zoom, { animate: false });
}

function drawBackground(frame, now) {
  bgCtx.clearRect(0, 0, width, height);

  const glow = bgCtx.createRadialGradient(width * 0.5, height * 0.42, 0, width * 0.5, height * 0.42, width * 0.64);
  glow.addColorStop(0, "rgba(251, 255, 120, 0.08)");
  glow.addColorStop(0.28, "rgba(123, 246, 255, 0.08)");
  glow.addColorStop(1, "rgba(0, 0, 0, 0)");
  bgCtx.fillStyle = glow;
  bgCtx.fillRect(0, 0, width, height);

  const hotspot = project(frame.peakRegion.anchor);
  const hotspotGlow = bgCtx.createRadialGradient(hotspot[0], hotspot[1], 0, hotspot[0], hotspot[1], width * 0.24);
  hotspotGlow.addColorStop(0, "rgba(255, 207, 71, 0.16)");
  hotspotGlow.addColorStop(0.5, "rgba(255, 66, 109, 0.08)");
  hotspotGlow.addColorStop(1, "rgba(0, 0, 0, 0)");
  bgCtx.fillStyle = hotspotGlow;
  bgCtx.fillRect(0, 0, width, height);

  bgCtx.strokeStyle = "rgba(123, 246, 255, 0.08)";
  bgCtx.lineWidth = 1;
  for (let x = 0; x < width; x += 38) {
    bgCtx.beginPath();
    bgCtx.moveTo(x, 0);
    bgCtx.lineTo(x, height);
    bgCtx.stroke();
  }
  for (let y = 0; y < height; y += 38) {
    bgCtx.beginPath();
    bgCtx.moveTo(0, y);
    bgCtx.lineTo(width, y);
    bgCtx.stroke();
  }

  bgCtx.strokeStyle = "rgba(255, 255, 255, 0.05)";
  bgCtx.lineWidth = 2;
  const sweepY = ((now * 0.12) % (height + 120)) - 120;
  bgCtx.beginPath();
  bgCtx.moveTo(0, sweepY);
  bgCtx.lineTo(width, sweepY + 80);
  bgCtx.stroke();

  for (const dot of ambientDots) {
    const x = dot.x * width + Math.sin(now * 0.0002 * dot.speed + dot.y * 6) * 12;
    const y = (dot.y * height + now * 0.004 * dot.speed) % (height + 24) - 12;
    const alpha = dot.hue === 0 ? 0.26 : dot.hue === 1 ? 0.18 : 0.14;
    bgCtx.fillStyle = dot.hue === 0 ? `rgba(123, 246, 255, ${alpha})` : dot.hue === 1 ? `rgba(255, 207, 71, ${alpha})` : `rgba(255, 66, 109, ${alpha})`;
    bgCtx.beginPath();
    bgCtx.arc(x, y, dot.radius, 0, Math.PI * 2);
    bgCtx.fill();
  }

  bgCtx.strokeStyle = "rgba(123, 246, 255, 0.14)";
  bgCtx.lineWidth = 1;
  bgCtx.beginPath();
  bgCtx.arc(hotspot[0], hotspot[1], 26 + Math.sin(now * 0.004) * 4, 0, Math.PI * 2);
  bgCtx.stroke();
  bgCtx.beginPath();
  bgCtx.moveTo(hotspot[0] - 36, hotspot[1]);
  bgCtx.lineTo(hotspot[0] + 36, hotspot[1]);
  bgCtx.moveTo(hotspot[0], hotspot[1] - 36);
  bgCtx.lineTo(hotspot[0], hotspot[1] + 36);
  bgCtx.stroke();
}

function drawFlows(frame, now) {
  mapCtx.clearRect(0, 0, width, height);
  mapCtx.save();
  mapCtx.globalCompositeOperation = "screen";
  mapCtx.lineJoin = "round";
  mapCtx.lineCap = "round";

  for (const region of frame.regions) {
    const source = project(region.source);
    const anchor = project(region.anchor);
    const city = project(region.city);
    const mid = project({
      lat: (region.source.lat + region.city.lat) * 0.5 + region.wind.lat * 3.6,
      lng: (region.source.lng + region.city.lng) * 0.5 + region.wind.lng * 3.6,
    });
    const alpha = clamp(region.intensity / 1100, 0.08, 0.78);

    mapCtx.beginPath();
    mapCtx.moveTo(source[0], source[1]);
    mapCtx.quadraticCurveTo(mid[0], mid[1], city[0], city[1]);
    mapCtx.strokeStyle = `rgba(249, 255, 120, ${alpha})`;
    mapCtx.lineWidth = 1.4 + region.glow * 2.8;
    mapCtx.shadowBlur = 18 + region.glow * 14;
    mapCtx.shadowColor = `rgba(255, 207, 71, ${alpha})`;
    mapCtx.stroke();

    mapCtx.beginPath();
    mapCtx.moveTo(anchor[0], anchor[1]);
    mapCtx.lineTo(city[0], city[1]);
    mapCtx.strokeStyle = `rgba(123, 246, 255, ${alpha * 0.52})`;
    mapCtx.lineWidth = 0.8 + region.glow;
    mapCtx.shadowBlur = 10;
    mapCtx.shadowColor = `rgba(123, 246, 255, ${alpha})`;
    mapCtx.stroke();

    const pulse = 7 + region.glow * 20 + Math.sin(now * 0.004 + region.phase) * 4;
    mapCtx.beginPath();
    mapCtx.arc(anchor[0], anchor[1], pulse, 0, Math.PI * 2);
    mapCtx.fillStyle = `rgba(255, 207, 71, ${alpha * 0.15})`;
    mapCtx.fill();

    mapCtx.beginPath();
    mapCtx.arc(city[0], city[1], 2.6 + region.glow * 5, 0, Math.PI * 2);
    mapCtx.fillStyle = `rgba(255, 255, 245, ${0.66 + alpha * 0.22})`;
    mapCtx.fill();
  }

  mapCtx.restore();
}

function spawnParticles(frame, dt) {
  for (const region of frame.regions) {
    spawnBuckets[region.id] += region.intensity * dt;
    const targetCount = Math.floor(spawnBuckets[region.id]);
    if (targetCount < 1) {
      continue;
    }
    spawnBuckets[region.id] -= targetCount;

    for (let i = 0; i < targetCount; i += 1) {
      if (particles.length >= MAX_PARTICLES) {
        break;
      }

      const jitterLat = (Math.random() - 0.5) * 0.42;
      const jitterLng = (Math.random() - 0.5) * 0.64;
      const startLat = region.source.lat + jitterLat;
      const startLng = region.source.lng + jitterLng;
      const toCityLat = region.city.lat - startLat;
      const toCityLng = region.city.lng - startLng;
      const omniAngle = Math.random() * Math.PI * 2;
      const omniSpread = 0.18 + Math.random() * 0.42;
      const omniLat = Math.sin(omniAngle) * omniSpread;
      const omniLng = Math.cos(omniAngle) * omniSpread;
      const depth = 0.45 + Math.random() * 0.95;
      const lateralSpreadLat = (Math.random() - 0.5) * 0.42;
      const lateralSpreadLng = (Math.random() - 0.5) * 0.82;
      const isLarge = Math.random() < 0.12;
      const directionalBias = isLarge ? 0.18 + Math.random() * 0.16 : 0.16 + Math.random() * 0.14;
      particles.push({
        regionId: region.id,
        lat: startLat,
        lng: startLng,
        plat: startLat,
        plng: startLng,
        vlat:
          toCityLat * directionalBias +
          region.wind.lat * 0.02 +
          jitterLat * 0.08 +
          lateralSpreadLat +
          omniLat,
        vlng:
          toCityLng * directionalBias +
          region.wind.lng * 0.02 +
          jitterLng * 0.08 +
          lateralSpreadLng +
          omniLng,
        age: 0,
        life: isLarge ? 2.8 + Math.random() * 2.6 : 2.0 + Math.random() * 2.1,
        depth,
        size: isLarge ? 0.7 + Math.random() * 1.35 : 0.2 + Math.random() * 0.72,
        alpha: isLarge ? 0.22 + Math.random() * 0.24 : 0.12 + Math.random() * 0.16,
        flutter: isLarge ? 0.45 + Math.random() * 0.85 : 0.65 + Math.random() * 1.35,
        twist: Math.random() * Math.PI * 2,
        scatter: isLarge ? 0.014 + Math.random() * 0.02 : 0.04 + Math.random() * 0.07,
        isLarge,
        color: region.color,
      });
    }
  }
}

function updateParticles(frame, dt) {
  const byRegion = Object.fromEntries(frame.regions.map((region) => [region.id, region]));
  for (let index = particles.length - 1; index >= 0; index -= 1) {
    const particle = particles[index];
    const region = byRegion[particle.regionId];
    particle.age += dt;
    if (!region || particle.age >= particle.life) {
      particles.splice(index, 1);
      continue;
    }

    const turbulence = Math.sin((particle.age + particle.depth) * 7 + region.phase) * 0.007;
    const swirl = Math.cos((particle.age + particle.depth * 1.7) * 5.2 + region.phase) * 0.004;
    const flutterLat = Math.sin((particle.age * 8.4 * particle.flutter) + particle.twist) * (particle.isLarge ? 0.003 : 0.005);
    const flutterLng = Math.cos((particle.age * 10.2 * particle.flutter) + particle.twist) * (particle.isLarge ? 0.005 : 0.009);
    const randomLat = (Math.random() - 0.5) * particle.scatter;
    const randomLng = (Math.random() - 0.5) * particle.scatter * 1.4;
    particle.plat = particle.lat;
    particle.plng = particle.lng;
    particle.vlat += region.wind.lat * 0.004 + turbulence * 0.5 + swirl * 0.38 + flutterLat + randomLat;
    particle.vlng += region.wind.lng * 0.004 + turbulence + swirl + flutterLng + randomLng;
    particle.lat += particle.vlat * dt;
    particle.lng += particle.vlng * dt;

    if (
      particle.lat < POLLEN_DATA.bounds.southWest.lat - 1 ||
      particle.lat > POLLEN_DATA.bounds.northEast.lat + 1 ||
      particle.lng < POLLEN_DATA.bounds.southWest.lng - 1 ||
      particle.lng > POLLEN_DATA.bounds.northEast.lng + 1
    ) {
      particles.splice(index, 1);
    }
  }
}

function drawParticles() {
  fxCtx.clearRect(0, 0, width, height);
  fxCtx.save();
  fxCtx.globalCompositeOperation = "screen";

  for (const particle of particles) {
    const current = project({ lat: particle.lat, lng: particle.lng });
    const previous = project({ lat: particle.plat, lng: particle.plng });
    const lifeRatio = 1 - particle.age / particle.life;
    const strokeAlpha = particle.alpha * lifeRatio;
    const particleSize = particle.size * particle.depth;
    const drawAlpha = Math.min(0.82, strokeAlpha + 0.08);
    const dx = current[0] - previous[0];
    const dy = current[1] - previous[1];
    const radius = Math.max(0.8, particle.isLarge ? particleSize * 0.95 : particleSize * 0.72);

    fxCtx.beginPath();
    fxCtx.fillStyle = hexToRgba(particle.color, drawAlpha);
    fxCtx.arc(current[0], current[1], radius, 0, Math.PI * 2);
    fxCtx.fill();

    if (particleSize > 0.4) {
      fxCtx.strokeStyle = hexToRgba("#fffde8", drawAlpha * 0.45);
      fxCtx.lineWidth = 1;
      fxCtx.beginPath();
      fxCtx.moveTo(current[0], current[1]);
      fxCtx.lineTo(current[0] - dx * (particle.isLarge ? 1.15 : 0.7), current[1] - dy * (particle.isLarge ? 1.15 : 0.7));
      fxCtx.stroke();
    }
  }

  fxCtx.restore();
}

function updateHud(frame) {
  dateDisplayEl.textContent = frame.dateLabel;
  dateDisplayEl.classList.toggle("alert", frame.alertBlink);
  densityValueEl.textContent = Math.round(frame.nationalDensity).toString().padStart(3, "0");
  peakRegionEl.textContent = frame.peakRegion.name;
  windValueEl.textContent = `${Math.round(frame.windAverage)}`;
  lockStatusEl.textContent = locked ? "LOCKED" : "LIVE";
  lockStatusEl.classList.toggle("locked", locked);
  alertChipEl.textContent = frame.alertLevel;
  alertChipEl.className = "";
  alertChipEl.classList.add(frame.alertLevel.toLowerCase());
  storyCopyEl.textContent = frame.story;
  rangeCaptionEl.textContent = locked ? "drag slider to inspect this day" : `${frame.peakRegion.name} が現在のピーク`;
  timelineEl.value = String(Math.round(frame.day * 10));
}

function render(frame, now) {
  drawBackground(frame, now);
  drawFlows(frame, now);
  drawParticles();
  updateHud(frame);
}

function tick(now) {
  if (!lastFrame) {
    lastFrame = now;
  }
  const dt = clamp((now - lastFrame) / 1000, 0.016, 0.05);
  lastFrame = now;

  if (running) {
    dayFloat += DAYS_PER_SECOND * dt;
    if (dayFloat > POLLEN_DATA.totalDays) {
      dayFloat -= POLLEN_DATA.totalDays;
      loopCount += 1;
    }
  }

  const frame = POLLEN_DATA.getFrame(dayFloat);
  updateCamera(frame, dt, now);
  spawnParticles(frame, dt);
  updateParticles(frame, dt);
  render(frame, now);

  requestAnimationFrame(tick);
}

function freezeAtCurrentDay() {
  locked = true;
  running = false;
}

function resumeLive() {
  locked = false;
  running = true;
}

timelineEl.addEventListener("input", (event) => {
  event.stopPropagation();
  dayFloat = Number(timelineEl.value) / 10;
  freezeAtCurrentDay();
});

appEl.addEventListener("pointerdown", (event) => {
  if (event.target.closest(".controls")) {
    return;
  }
  if (locked) {
    resumeLive();
  } else {
    freezeAtCurrentDay();
  }
});

window.addEventListener("resize", resize);

resize();
requestAnimationFrame(tick);
