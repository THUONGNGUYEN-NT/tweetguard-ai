import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// ============================================================================
// 1. THREE.JS REAL-TIME 3D GLASS RIBBONS & SPHERES SCENE
// ============================================================================
const canvas = document.getElementById('aurora-webgl');
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  alpha: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;

const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(
  42,
  window.innerWidth / window.innerHeight,
  0.1,
  100
);
camera.position.set(0, 0, 11.5);

// Studio environment map for realistic glass refraction & iridescent reflections
const pmrem = new THREE.PMREMGenerator(renderer);
const envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environment = envTexture;

// Soft ambient + iridescent cursor-reactive lights
const ambientLight = new THREE.AmbientLight(0xfffaf5, 1.35);
scene.add(ambientLight);

const keyLight = new THREE.DirectionalLight(0xffffff, 1.8);
keyLight.position.set(5, 8, 7);
scene.add(keyLight);

const cyanLight = new THREE.PointLight(0x22d3ee, 18, 26);
cyanLight.position.set(4, 3, 5);
scene.add(cyanLight);

const lavenderLight = new THREE.PointLight(0xc084fc, 16, 26);
lavenderLight.position.set(1, -2, 6);
scene.add(lavenderLight);

const coralLight = new THREE.PointLight(0xfb7185, 16, 26);
coralLight.position.set(6, -3, 4);
scene.add(coralLight);

// Master group positioned toward center-right in Hero
const artGroup = new THREE.Group();
artGroup.position.set(2.1, 0.1, 0);
scene.add(artGroup);

// Helper: create iridescent physical glass material
function createAuroraGlassMaterial(tintHex, thickness = 1.35, iridescence = 1.0) {
  return new THREE.MeshPhysicalMaterial({
    color: tintHex,
    metalness: 0.0,
    roughness: 0.045,
    transmission: 0.93,
    ior: 1.44,
    thickness,
    transparent: true,
    opacity: 0.96,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    iridescence,
    iridescenceIOR: 1.32,
    iridescenceThicknessRange: [180, 620],
    envMapIntensity: 1.35,
    side: THREE.DoubleSide,
  });
}

// ----------------------------------------------------------------------------
// Flowing 3D Holographic Glass Ribbons (with live vertex deformation)
// ----------------------------------------------------------------------------
function buildGlassRibbon(points, width, segments, tintHex, thickness) {
  const curve = new THREE.CatmullRomCurve3(points);
  const frames = curve.computeFrenetFrames(segments, false);
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const p = curve.getPointAt(t);
    const n = frames.normals[i];
    const b = frames.binormals[i];
    const taper = Math.sin(t * Math.PI); // Smooth tapered ends
    const halfW = width * (0.35 + 0.65 * taper);

    const twist = t * Math.PI * 1.45;
    const dir = new THREE.Vector3()
      .addScaledVector(n, Math.cos(twist))
      .addScaledVector(b, Math.sin(twist))
      .normalize();

    const left = p.clone().addScaledVector(dir, -halfW);
    const right = p.clone().addScaledVector(dir, halfW);

    positions.push(left.x, left.y, left.z);
    positions.push(right.x, right.y, right.z);
    uvs.push(0, t, 1, t);

    if (i < segments) {
      const a = i * 2;
      const bIdx = i * 2 + 1;
      const c = i * 2 + 2;
      const d = i * 2 + 3;
      indices.push(a, bIdx, c, bIdx, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  // Save rest positions for smooth fluid wave deformation
  geo.userData.basePositions = Float32Array.from(positions);

  const mat = createAuroraGlassMaterial(tintHex, thickness, 1.0);
  return new THREE.Mesh(geo, mat);
}

const ribbons = [
  buildGlassRibbon(
    [
      new THREE.Vector3(-3.4, -2.8, -1.2),
      new THREE.Vector3(-1.2, 1.4, 0.8),
      new THREE.Vector3(1.5, -0.6, 1.6),
      new THREE.Vector3(3.8, 2.5, -0.4),
      new THREE.Vector3(5.6, -1.5, -1.5),
    ],
    1.15,
    110,
    0xdff9ff,
    1.5
  ),
  buildGlassRibbon(
    [
      new THREE.Vector3(-2.6, 2.6, -0.8),
      new THREE.Vector3(-0.3, -1.6, 1.2),
      new THREE.Vector3(2.2, 1.8, 0.5),
      new THREE.Vector3(4.5, -1.9, 1.1),
      new THREE.Vector3(6.2, 1.2, -1.2),
    ],
    0.95,
    110,
    0xf5e8ff,
    1.3
  ),
  buildGlassRibbon(
    [
      new THREE.Vector3(-4.0, 0.2, 0.2),
      new THREE.Vector3(-1.0, -2.4, -0.9),
      new THREE.Vector3(1.8, 2.2, 1.4),
      new THREE.Vector3(4.2, 0.1, 0.3),
      new THREE.Vector3(6.0, -2.6, -0.8),
    ],
    0.85,
    110,
    0xffe6ee,
    1.2
  ),
];

ribbons.forEach((r) => artGroup.add(r));

// ----------------------------------------------------------------------------
// Floating Transparent Glass Spheres at Varying Depths
// ----------------------------------------------------------------------------
const sphereSpecs = [
  { pos: [-1.4, 1.9, 2.3], r: 0.68, tint: 0xe0fbff, depth: 1.3 },
  { pos: [2.7, -1.7, 2.5], r: 0.86, tint: 0xffeef4, depth: 1.4 },
  { pos: [0.6, -0.2, 1.2], r: 0.48, tint: 0xf4e8ff, depth: 1.0 },
  { pos: [3.9, 1.8, -0.6], r: 1.05, tint: 0xe2fff9, depth: 0.8 },
  { pos: [-2.8, -1.6, 0.6], r: 0.54, tint: 0xfff0e6, depth: 0.9 },
  { pos: [1.4, 2.6, -1.5], r: 0.72, tint: 0xeef2ff, depth: 0.6 },
  { pos: [-0.2, -2.5, -1.2], r: 0.62, tint: 0xdff9ff, depth: 0.7 },
  { pos: [4.8, -0.4, -2.0], r: 0.92, tint: 0xfce7f3, depth: 0.5 },
];

const spheres = sphereSpecs.map((spec, idx) => {
  const geo = new THREE.SphereGeometry(spec.r, 48, 48);
  const mat = createAuroraGlassMaterial(spec.tint, spec.r * 2.1, 0.95);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(...spec.pos);
  mesh.userData = {
    basePos: new THREE.Vector3(...spec.pos),
    depth: spec.depth,
    phase: idx * 1.15,
  };
  artGroup.add(mesh);
  return mesh;
});

// ============================================================================
// 2. MOUSE PARALLAX & LIGHTING RESPONSE
// ============================================================================
const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
const cursorAura = document.getElementById('cursor-aura');

window.addEventListener(
  'mousemove',
  (e) => {
    mouse.tx = (e.clientX / window.innerWidth - 0.5) * 2;
    mouse.ty = -(e.clientY / window.innerHeight - 0.5) * 2;

    if (cursorAura && !reducedMotion) {
      cursorAura.style.left = `${e.clientX}px`;
      cursorAura.style.top = `${e.clientY}px`;
    }
  },
  { passive: true }
);

// ============================================================================
// 3. GSAP SCROLLTRIGGER CHOREOGRAPHY
// ============================================================================
window.addEventListener('DOMContentLoaded', () => {
  if (typeof gsap !== 'undefined' && typeof ScrollTrigger !== 'undefined') {
    gsap.registerPlugin(ScrollTrigger);

    // Hero entrance
    if (!reducedMotion) {
      gsap.from('.reveal-hero', {
        y: 28,
        opacity: 0,
        duration: 1.0,
        stagger: 0.12,
        ease: 'power3.out',
      });

      // Scroll-driven 3D Ribbon & Camera choreography across sections
      gsap
        .timeline({
          scrollTrigger: {
            trigger: 'main',
            start: 'top top',
            end: 'bottom bottom',
            scrub: 1.4,
          },
        })
        .to(artGroup.position, { x: -1.8, y: 0.4, z: -1.6, duration: 1 })
        .to(artGroup.rotation, { y: -0.55, x: 0.22, duration: 1 }, '<')
        .to(artGroup.position, { x: 1.4, y: -0.3, z: -2.4, duration: 1 })
        .to(artGroup.rotation, { y: 0.45, x: -0.18, duration: 1 }, '<')
        .to(artGroup.position, { x: 0.0, y: 0.2, z: -0.8, duration: 1 })
        .to(artGroup.rotation, { y: 0.12, x: 0.08, duration: 1 }, '<');

      // Section reveals
      gsap.utils.toArray('.reveal-section').forEach((el) => {
        gsap.from(el, {
          y: 36,
          opacity: 0,
          duration: 0.9,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: el,
            start: 'top 84%',
            once: true,
          },
        });
      });

      // Staggered card reveals
      gsap.utils.toArray('.services-grid, .portfolio-grid').forEach((grid) => {
        const items = grid.querySelectorAll('.reveal-stagger');
        gsap.from(items, {
          y: 32,
          opacity: 0,
          duration: 0.85,
          stagger: 0.14,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: grid,
            start: 'top 82%',
            once: true,
          },
        });
      });
    }
  }

  // 3D Tilt & Holographic Cursor Reflection on Cards
  document.querySelectorAll('.tilt-card').forEach((card) => {
    card.addEventListener('mousemove', (e) => {
      if (reducedMotion) return;
      const rect = card.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width;
      const y = (e.clientY - rect.top) / rect.height;
      card.style.setProperty('--mx', `${(x * 100).toFixed(1)}%`);
      card.style.setProperty('--my', `${(y * 100).toFixed(1)}%`);
      const rx = (0.5 - y) * 6;
      const ry = (x - 0.5) * 6;
      card.style.transform = `perspective(900px) translateY(-6px) rotateX(${rx}deg) rotateY(${ry}deg)`;
    });

    card.addEventListener('mouseleave', () => {
      card.style.transform = '';
    });
  });

  // Contact form feedback
  const form = document.getElementById('contact-form');
  const statusEl = document.getElementById('contact-status');
  if (form && statusEl) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      statusEl.textContent = 'Thank you — our studio will respond within 24 hours.';
      form.reset();
    });
  }
});

// ============================================================================
// 4. ANIMATION LOOP (FLUID RIBBON DEFORMATION + FLOATING SPHERES)
// ============================================================================
const clock = new THREE.Clock();

function renderLoop() {
  const t = clock.getElapsedTime();

  // Smooth cursor interpolation
  mouse.x += (mouse.tx - mouse.x) * 0.055;
  mouse.y += (mouse.ty - mouse.y) * 0.055;

  // Move iridescent lights with cursor
  cyanLight.position.x = 3.5 + mouse.x * 3.5;
  cyanLight.position.y = 2.0 + mouse.y * 2.5;
  coralLight.position.x = 4.5 - mouse.x * 2.5;
  coralLight.position.y = -2.2 + mouse.y * 2.0;
  lavenderLight.position.x = 1.0 + mouse.x * 2.2;

  // Subtle camera parallax
  camera.position.x = mouse.x * 0.45;
  camera.position.y = mouse.y * 0.32;
  camera.lookAt(0.4, 0, 0);

  if (!reducedMotion) {
    // Fluid vertex deformation on each glass ribbon
    ribbons.forEach((ribbon, rIdx) => {
      const posAttr = ribbon.geometry.attributes.position;
      const base = ribbon.geometry.userData.basePositions;
      const count = posAttr.count;

      for (let i = 0; i < count; i++) {
        const ix = i * 3;
        const bx = base[ix];
        const by = base[ix + 1];
        const bz = base[ix + 2];

        const wave = Math.sin(bx * 0.65 + t * 0.85 + rIdx * 1.4) * 0.22;
        const mouseRipple =
          Math.sin(by * 0.5 + t * 1.1) * 0.16 * (0.4 + Math.abs(mouse.x));

        posAttr.array[ix] = bx + mouseRipple * 0.35;
        posAttr.array[ix + 1] = by + wave + mouse.y * 0.18;
        posAttr.array[ix + 2] = bz + Math.cos(bx * 0.5 + t * 0.75 + rIdx) * 0.25;
      }
      posAttr.needsUpdate = true;
      ribbon.geometry.computeVertexNormals();
    });

    // Floating glass spheres at distinct depths
    spheres.forEach((s) => {
      const { basePos, depth, phase } = s.userData;
      s.position.x = basePos.x + Math.sin(t * 0.55 + phase) * 0.22 + mouse.x * 0.42 * depth;
      s.position.y = basePos.y + Math.cos(t * 0.7 + phase) * 0.28 + mouse.y * 0.35 * depth;
      s.position.z = basePos.z + Math.sin(t * 0.45 + phase) * 0.25;
    });
  }

  renderer.render(scene, camera);
  requestAnimationFrame(renderLoop);
}

renderLoop();

// Responsive resize
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});


// ============================================================================
// 5. TWEETGUARD AI REAL-TIME & BATCH MODERATION CONTROLLER
// ============================================================================
(function initTweetGuard() {
  const modelSelect = document.getElementById('model-select');
  const thresholdSlider = document.getElementById('threshold-slider');
  const thresholdVal = document.getElementById('threshold-val');
  const liveForm = document.getElementById('live-form');
  const tweetInput = document.getElementById('tweet-input');

  const verdictCard = document.getElementById('verdict-card');
  const verdictBadge = document.getElementById('verdict-badge');
  const verdictTitle = document.getElementById('verdict-title');
  const verdictDesc = document.getElementById('verdict-desc');
  const cleanedText = document.getElementById('cleaned-text');
  const tokenPills = document.getElementById('token-pills');
  const tokenBars = document.getElementById('token-bars');

  const gaugeArc = document.getElementById('gauge-arc');
  const gaugePercent = document.getElementById('gauge-percent');
  const gaugeSub = document.getElementById('gauge-sub');
  const gaugeThreshLine = document.getElementById('gauge-threshold-line');

  // Batch elements
  const batchFile = document.getElementById('batch-file');
  const btnLoadSample = document.getElementById('btn-load-sample');
  const batchEmpty = document.getElementById('batch-empty');
  const batchResults = document.getElementById('batch-results');
  const kpiTotal = document.getElementById('kpi-total');
  const kpiOff = document.getElementById('kpi-off');
  const kpiSafe = document.getElementById('kpi-safe');
  const kpiRate = document.getElementById('kpi-rate');
  const donutArc = document.getElementById('donut-off-arc');
  const donutPct = document.getElementById('donut-pct');
  const batchTbody = document.getElementById('batch-tbody');
  const btnDownloadCsv = document.getElementById('btn-download-csv');

  let currentBatchTweets = [];
  let lastBatchRows = [];
  let currentFilter = 'all';

  // Fetch available models from backend
  fetch('/api/models')
    .then((r) => r.json())
    .then((data) => {
      if (data.models && data.models.length && modelSelect) {
        modelSelect.innerHTML = data.models
          .map((m) => `<option value="${m}">${m}</option>`)
          .join('');
      }
      runLivePredict();
    })
    .catch(() => {});

  function updateThresholdLine(th) {
    if (!gaugeThreshLine) return;
    // Semi-circle angle from PI (left, 0%) to 0 (right, 100%)
    const angle = Math.PI * (1 - th);
    const cx = 120;
    const cy = 120;
    const r1 = 83;
    const r2 = 109;
    gaugeThreshLine.setAttribute('x1', (cx + r1 * Math.cos(angle)).toFixed(1));
    gaugeThreshLine.setAttribute('y1', (cy - r1 * Math.sin(angle)).toFixed(1));
    gaugeThreshLine.setAttribute('x2', (cx + r2 * Math.cos(angle)).toFixed(1));
    gaugeThreshLine.setAttribute('y2', (cy - r2 * Math.sin(angle)).toFixed(1));
  }

  async function runLivePredict() {
    if (!tweetInput || !tweetInput.value.trim()) return;
    const model = modelSelect ? modelSelect.value : 'Logistic Regression';
    const threshold = thresholdSlider ? parseFloat(thresholdSlider.value) : 0.5;
    updateThresholdLine(threshold);

    try {
      const res = await fetch('/api/predict', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: tweetInput.value, model, threshold }),
      });
      const data = await res.json();
      const pct = (data.prob * 100).toFixed(2);

      // Verdict card
      verdictCard.classList.remove('is-off', 'is-safe');
      verdictCard.classList.add(data.is_offensive ? 'is-off' : 'is-safe');
      verdictBadge.textContent = data.is_offensive
        ? '⚠️ Cảnh báo nội dung phản cảm'
        : '✅ Nội dung an toàn';
      verdictTitle.textContent = `Xác suất độc hại ${pct}%`;
      verdictDesc.innerHTML = data.is_offensive
        ? `Vượt ngưỡng ${threshold.toFixed(2)}. Đề xuất <b>gắn cờ hoặc ẩn tweet</b> • ${data.latency_ms} ms`
        : `Dưới ngưỡng ${threshold.toFixed(2)}. Phù hợp để <b>hiển thị công khai</b> • ${data.latency_ms} ms`;

      if (data.cleaned) {
        const wMap = {};
        (data.tokens || []).forEach((t) => {
          if (!t.token.includes(' ')) wMap[t.token] = t.weight;
        });
        cleanedText.innerHTML = data.cleaned
          .split(/\s+/)
          .map((w) => {
            const wt = wMap[w];
            if (wt !== undefined && wt > 0.15) {
              return `<span class="inline-tok pos" title="Tăng rủi ro: +${wt.toFixed(3)}">${w}</span>`;
            }
            if (wt !== undefined && wt < -0.15) {
              return `<span class="inline-tok neg" title="Giảm rủi ro: ${wt.toFixed(3)}">${w}</span>`;
            }
            return `<span>${w}</span>`;
          })
          .join(' ');
      } else {
        cleanedText.textContent = 'Không có ký tự hợp lệ sau khi lọc';
      }

      // Gauge arc & horizontal prob bar
      const totalLen = 301.6;
      gaugeArc.style.strokeDashoffset = (totalLen * (1 - data.prob)).toFixed(1);
      gaugeArc.style.stroke = data.is_offensive ? '#E11D48' : '#0F8A72';
      gaugePercent.textContent = `${Math.round(data.prob * 100)}%`;
      gaugePercent.style.color = data.is_offensive ? '#BE123C' : '#0F766E';
      gaugeSub.textContent = `Ngưỡng ${threshold.toFixed(2)}`;
      const probBarFill = document.getElementById('prob-bar-fill');
      if (probBarFill) {
        probBarFill.style.width = `${Math.min(100, data.prob * 100).toFixed(1)}%`;
        probBarFill.style.background = data.is_offensive
          ? 'linear-gradient(90deg, #FB7185, #E11D48)'
          : 'linear-gradient(90deg, #34D399, #0F8A72)';
      }

      // XAI Token Pills & Bars
      if (data.tokens && data.tokens.length) {
        const maxAbs = Math.max(...data.tokens.map((t) => Math.abs(t.weight)), 0.01);
        tokenPills.innerHTML = data.tokens
          .map((t) => {
            const cls = t.weight > 0.02 ? 'pos' : t.weight < -0.02 ? 'neg' : 'neu';
            const sign = t.weight > 0 ? '+' : '';
            return `<span class="tok-pill ${cls}">${t.token} <b>${sign}${t.weight.toFixed(3)}</b></span>`;
          })
          .join('');

        tokenBars.innerHTML = data.tokens
          .slice(0, 7)
          .map((t) => {
            const wPct = Math.min(100, (Math.abs(t.weight) / maxAbs) * 100).toFixed(0);
            const color = t.weight >= 0 ? '#E11D48' : '#0F8A72';
            const sign = t.weight > 0 ? '+' : '';
            return `
              <div class="tbar-row">
                <span style="overflow:hidden;text-overflow:ellipsis;">${t.token}</span>
                <div class="tbar-track"><div class="tbar-fill" style="width:${wPct}%;background:${color};"></div></div>
                <span style="text-align:right;color:${color};">${sign}${t.weight.toFixed(2)}</span>
              </div>
            `;
          })
          .join('');
      } else {
        tokenPills.innerHTML = '<span class="tok-pill neu">Chế độ này không trích xuất trọng số từ khóa</span>';
        tokenBars.innerHTML = '';
      }
    } catch (err) {
      console.error(err);
    }
  }

  // Live event listeners + char counter + Enter to submit
  const charCounter = document.getElementById('char-counter');
  function updateCharCounter() {
    if (charCounter && tweetInput) {
      charCounter.textContent = `${tweetInput.value.length} / 280`;
    }
  }
  updateCharCounter();

  if (tweetInput) {
    tweetInput.addEventListener('input', updateCharCounter);
    tweetInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        runLivePredict();
      }
    });
  }

  if (liveForm) {
    liveForm.addEventListener('submit', (e) => {
      e.preventDefault();
      runLivePredict();
    });
  }
  document.querySelectorAll('.preset-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (tweetInput) {
        tweetInput.value = btn.dataset.text || '';
        updateCharCounter();
      }
      runLivePredict();
    });
  });
  if (modelSelect) {
    modelSelect.addEventListener('change', () => {
      runLivePredict();
      if (currentBatchTweets.length) runBatch(currentBatchTweets);
    });
  }
  const threshPills = document.querySelectorAll('.thresh-pill');
  function syncThreshPills(val) {
    threshPills.forEach((p) => {
      p.classList.toggle('is-active', Math.abs(parseFloat(p.dataset.th) - val) < 0.001);
    });
  }
  threshPills.forEach((pill) => {
    pill.addEventListener('click', () => {
      const v = parseFloat(pill.dataset.th);
      if (thresholdSlider) thresholdSlider.value = v.toFixed(2);
      if (thresholdVal) thresholdVal.textContent = v.toFixed(2);
      syncThreshPills(v);
      runLivePredict();
      if (currentBatchTweets.length) runBatch(currentBatchTweets);
    });
  });

  if (thresholdSlider) {
    thresholdSlider.addEventListener('input', () => {
      const v = parseFloat(thresholdSlider.value);
      if (thresholdVal) thresholdVal.textContent = v.toFixed(2);
      syncThreshPills(v);
      runLivePredict();
      if (currentBatchTweets.length) runBatch(currentBatchTweets);
    });
  }

  // Batch moderation
  function renderBatchTable() {
    if (!batchTbody) return;
    const filtered = lastBatchRows.filter((r) =>
      currentFilter === 'all' ? true : String(r.label) === currentFilter
    );
    batchTbody.innerHTML = filtered
      .slice(0, 200)
      .map(
        (r) => `
        <tr>
          <td>${r.tweet.replace(/</g, '&lt;')}</td>
          <td style="font-family:'JetBrains Mono',monospace;">${(r.prob * 100).toFixed(1)}%</td>
          <td><span class="badge-tbl ${r.label === 1 ? 'off' : 'safe'}">${r.verdict}</span></td>
        </tr>
      `
      )
      .join('');
  }

  async function runBatch(texts) {
    if (!texts.length) return;
    currentBatchTweets = texts;
    const model = modelSelect ? modelSelect.value : 'Logistic Regression';
    const threshold = thresholdSlider ? parseFloat(thresholdSlider.value) : 0.5;

    const res = await fetch('/api/batch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ texts, model, threshold }),
    });
    const data = await res.json();
    lastBatchRows = data.results.sort((a, b) => b.prob - a.prob);

    if (batchEmpty) batchEmpty.style.display = 'none';
    if (batchResults) batchResults.style.display = 'block';

    kpiTotal.textContent = data.total.toLocaleString();
    kpiOff.textContent = data.offensive.toLocaleString();
    kpiSafe.textContent = data.safe.toLocaleString();
    kpiRate.textContent = `${data.rate}%`;

    const circ = 414.69;
    donutArc.style.strokeDashoffset = (circ * (1 - data.rate / 100)).toFixed(1);
    donutPct.textContent = `${data.rate}%`;
    const dOff = document.getElementById('donut-off-count');
    const dSafe = document.getElementById('donut-safe-count');
    if (dOff) dOff.textContent = data.offensive.toLocaleString();
    if (dSafe) dSafe.textContent = data.safe.toLocaleString();
    if (btnDownloadCsv) btnDownloadCsv.disabled = false;

    const hotWordsEl = document.getElementById('batch-hot-words');
    if (hotWordsEl) {
      const stopWords = new Set([
        'the','and','for','that','this','with','you','are','was','were','have','has','had',
        'not','but','from','they','his','her','their','our','your','will','would','can',
        'could','all','out','about','who','what','when','where','why','how','just','like',
        'more','than','into','over','after','also','only','even','because','there','then',
        'them','these','those','very','much','one','two','get','got','make','made','say',
        'said','see','now','way','any','some','such','being','been','does','did','doing',
        'dont','cant','wont','isnt','arent','wasnt','didnt','doesnt','she','him','its','via',
        'http','https','com','www','amp','quot'
      ]);
      const counts = {};
      lastBatchRows
        .filter((r) => r.label === 1)
        .forEach((r) => {
          const words = (r.tweet || '').toLowerCase().match(/[a-z]{3,}/g) || [];
          words.forEach((w) => {
            if (!stopWords.has(w)) counts[w] = (counts[w] || 0) + 1;
          });
        });
      const topWords = Object.entries(counts)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 6);
      hotWordsEl.innerHTML = topWords.length
        ? topWords
            .map(([w, c]) => `<div class="hot-word-row"><span>${w}</span><span class="hot-word-count">×${c}</span></div>`)
            .join('')
        : '<div class="hot-word-empty">Không có tweet phản cảm nào bị gắn cờ</div>';
    }

    renderBatchTable();
  }

  if (btnLoadSample) {
    btnLoadSample.addEventListener('click', async () => {
      const res = await fetch('/api/sample-batch');
      const data = await res.json();
      if (data.tweets && data.tweets.length) {
        await runBatch(data.tweets);
      }
    });
  }

  function handleBatchFileObj(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (ev) => {
      const text = ev.target.result;
      let lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      if (file.name.endsWith('.csv') && lines.length > 1) {
        lines = lines.slice(1).map((l) => l.split(',')[0].replace(/^"|"$/g, ''));
      }
      await runBatch(lines);
    };
    reader.readAsText(file, 'utf-8');
  }

  if (batchFile) {
    batchFile.addEventListener('change', (e) => handleBatchFileObj(e.target.files[0]));
  }

  const batchDropzone = document.getElementById('batch-dropzone');
  if (batchDropzone) {
    batchDropzone.addEventListener('dragover', (e) => {
      e.preventDefault();
      batchDropzone.classList.add('is-dragover');
    });
    batchDropzone.addEventListener('dragleave', () => batchDropzone.classList.remove('is-dragover'));
    batchDropzone.addEventListener('drop', (e) => {
      e.preventDefault();
      batchDropzone.classList.remove('is-dragover');
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) {
        handleBatchFileObj(e.dataTransfer.files[0]);
      }
    });
  }

  document.querySelectorAll('.filter-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.filter-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      currentFilter = btn.dataset.filter;
      renderBatchTable();
    });
  });

  if (btnDownloadCsv) {
    btnDownloadCsv.addEventListener('click', () => {
      if (!lastBatchRows.length) return;
      const csvLines = [
        'tweet,xac_suat_phan_cam,du_doan',
        ...lastBatchRows.map((r) => `"${r.tweet.replace(/"/g, '""')}",${r.prob},"${r.verdict}"`),
      ];
      const blob = new Blob(['\uFEFF' + csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'ket_qua_kiem_duyet_tweetguard.csv';
      a.click();
      URL.revokeObjectURL(url);
    });
  }
})();
