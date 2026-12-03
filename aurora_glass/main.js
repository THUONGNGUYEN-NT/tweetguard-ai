import * as THREE from 'three';

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// ============================================================================
// 1. THREE.JS REAL-TIME 3D AURORA GLASS RIBBON & BUBBLES SCULPTURE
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

const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(
  31,
  window.innerWidth / window.innerHeight,
  0.1,
  100
);
camera.position.set(0, 0, 15.2);

// Master group positioned on the right side of Hero
const artGroup = new THREE.Group();
scene.add(artGroup);

function getResponsiveHeroOffset() {
  const aspect = window.innerWidth / Math.max(window.innerHeight, 1);
  if (aspect < 1.05) {
    return { x: 0.25, y: -1.15, scale: 0.66 };
  }
  if (aspect < 1.42) {
    return { x: 2.55, y: -0.05, scale: 0.80 };
  }
  return { x: 3.55, y: -0.04, scale: 0.94 };
}

const initialHeroPose = getResponsiveHeroOffset();
artGroup.position.set(initialHeroPose.x, initialHeroPose.y, 0);
artGroup.scale.setScalar(initialHeroPose.scale);

// Subdivided 3D sculpture mesh (16:9 aspect matching 1536x864 RGBA artwork)
const sculptureGeo = new THREE.PlaneGeometry(9.6, 5.4, 72, 42);
sculptureGeo.userData.basePositions = Float32Array.from(sculptureGeo.attributes.position.array);

const sculptureVertexShader = /* glsl */ `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const sculptureFragmentShader = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uLoaded;
  uniform float uOpacity;
  uniform float uTime;
  uniform vec2 uMouse;

  varying vec2 vUv;

  void main() {
    if (uLoaded < 0.5) discard;

    vec4 tex = texture2D(uMap, vUv);
    if (tex.a < 0.004) discard;

    vec3 col = tex.rgb;

    // Subtle cursor-reactive studio light shimmer across the glass silhouette
    vec2 cursorUv = vec2(0.52 + uMouse.x * 0.28, 0.52 + uMouse.y * 0.24);
    float distToCursor = distance(vUv, cursorUv);
    float cursorSheen = smoothstep(0.42, 0.0, distToCursor) * 0.065;

    // Gentle living iridescent light drift along the ribbon curve
    float waveSheen = sin(vUv.x * 5.2 - vUv.y * 3.4 + uTime * 0.75) * 0.5 + 0.5;
    float glassMask = smoothstep(0.15, 0.75, tex.a);
    col += vec3(0.94, 0.97, 1.0) * (cursorSheen + waveSheen * 0.018) * glassMask;

    gl_FragColor = vec4(clamp(col, 0.0, 1.0), tex.a * uOpacity);
  }
`;

const ribbonMat = new THREE.ShaderMaterial({
  vertexShader: sculptureVertexShader,
  fragmentShader: sculptureFragmentShader,
  uniforms: {
    uMap: { value: null },
    uLoaded: { value: 0 },
    uOpacity: { value: 1.0 },
    uTime: { value: 0 },
    uMouse: { value: new THREE.Vector2(0, 0) },
  },
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
  toneMapped: false,
});

const sculptureMesh = new THREE.Mesh(sculptureGeo, ribbonMat);
artGroup.add(sculptureMesh);

// Load high-res transparent RGBA ribbon artwork (WebP with PNG fallback)
const texLoader = new THREE.TextureLoader();
function applyRibbonTexture(tex) {
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
  tex.needsUpdate = true;
  ribbonMat.uniforms.uMap.value = tex;
  ribbonMat.uniforms.uLoaded.value = 1.0;
}

texLoader.load(
  './aurora_ribbon.webp?v=20261203e',
  applyRibbonTexture,
  undefined,
  () => {
    texLoader.load('./aurora_ribbon.png?v=20261203e', applyRibbonTexture);
  }
);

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

      // Scroll-driven 3D Ribbon choreography across sections
      gsap
        .timeline({
          scrollTrigger: {
            trigger: 'main',
            start: 'top top',
            end: 'bottom bottom',
            scrub: 1.4,
          },
        })
        .to(artGroup.position, { x: -0.45, y: 0.22, z: -2.0, duration: 1 })
        .to(artGroup.rotation, { y: -0.14, x: 0.06, z: -0.04, duration: 1 }, '<')
        .to(ribbonMat.uniforms.uOpacity, { value: 0.52, duration: 1 }, '<')
        .to(artGroup.position, { x: 0.75, y: -0.18, z: -2.4, duration: 1 })
        .to(artGroup.rotation, { y: 0.12, x: -0.05, z: 0.04, duration: 1 }, '<')
        .to(artGroup.position, { x: 0.1, y: 0.12, z: -1.6, duration: 1 })
        .to(artGroup.rotation, { y: 0.05, x: 0.03, z: 0.0, duration: 1 }, '<');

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
// 4. ANIMATION LOOP (SUBTLE 3D FLUID FLOAT + CURSOR PERSPECTIVE PARALLAX)
// ============================================================================
const clock = new THREE.Clock();

function renderLoop() {
  const t = clock.getElapsedTime();

  // Smooth cursor interpolation
  mouse.x += (mouse.tx - mouse.x) * 0.055;
  mouse.y += (mouse.ty - mouse.y) * 0.055;

  // Subtle camera parallax
  camera.position.x = mouse.x * 0.28;
  camera.position.y = mouse.y * 0.20;
  camera.lookAt(0.25, 0, 0);

  ribbonMat.uniforms.uTime.value = t;
  ribbonMat.uniforms.uMouse.value.set(mouse.x, mouse.y);

  if (!reducedMotion) {
    // Gentle 3D floating & breathing motion without distorting sphere roundness
    sculptureMesh.position.y = Math.sin(t * 0.72) * 0.14 + mouse.y * 0.14;
    sculptureMesh.position.x = Math.cos(t * 0.54) * 0.09 + mouse.x * 0.18;
    sculptureMesh.rotation.y = mouse.x * 0.09 + Math.sin(t * 0.45) * 0.035;
    sculptureMesh.rotation.x = -mouse.y * 0.07 + Math.cos(t * 0.5) * 0.025;

    // Subtle 3D depth relief wave across the ribbon surface
    const posAttr = sculptureGeo.attributes.position;
    const base = sculptureGeo.userData.basePositions;
    const count = posAttr.count;
    for (let i = 0; i < count; i++) {
      const ix = i * 3;
      const bx = base[ix];
      const by = base[ix + 1];
      posAttr.array[ix + 2] =
        Math.sin(bx * 0.55 + t * 0.85) * Math.cos(by * 0.65 + t * 0.65) * 0.14;
    }
    posAttr.needsUpdate = true;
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

  const pose = getResponsiveHeroOffset();
  artGroup.scale.setScalar(pose.scale);
  if (window.scrollY < 40) {
    artGroup.position.x = pose.x;
    artGroup.position.y = pose.y;
  }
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

      // Gauge arc (circumference of semicircle = 301.6)
      const totalLen = 301.6;
      gaugeArc.style.strokeDashoffset = (totalLen * (1 - data.prob)).toFixed(1);
      gaugeArc.style.stroke = data.is_offensive ? '#E11D48' : '#0F8A72';
      gaugePercent.textContent = `${Math.round(data.prob * 100)}%`;
      gaugePercent.style.color = data.is_offensive ? '#BE123C' : '#0F766E';
      gaugeSub.textContent = `Ngưỡng ${threshold.toFixed(2)}`;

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

  // Live event listeners
  if (liveForm) {
    liveForm.addEventListener('submit', (e) => {
      e.preventDefault();
      runLivePredict();
    });
  }
  document.querySelectorAll('.preset-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (tweetInput) tweetInput.value = btn.dataset.text || '';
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
        .slice(0, 10);
      hotWordsEl.innerHTML = topWords.length
        ? topWords
            .map(([w, c]) => `<span class="tok-pill pos">${w} <b>×${c}</b></span>`)
            .join('')
        : '<span class="tok-pill neu">Không có tweet phản cảm nào bị gắn cờ ở ngưỡng hiện tại</span>';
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

  if (batchFile) {
    batchFile.addEventListener('change', (e) => {
      const file = e.target.files[0];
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
