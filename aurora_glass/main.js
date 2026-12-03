import * as THREE from 'three';

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// ============================================================================
// 1. THREE.JS REAL-TIME 3D OPTICAL CRYSTAL BUBBLES & SILK GLASS RIBBONS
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

// Studio portrait lens (31 deg) keeps spheres perfectly round even near viewport edges
const camera = new THREE.PerspectiveCamera(
  31,
  window.innerWidth / window.innerHeight,
  0.1,
  100
);
camera.position.set(0, 0, 15.2);

// Master group positioned toward center-right in Hero
const artGroup = new THREE.Group();
artGroup.position.set(2.15, 0.08, 0);
scene.add(artGroup);

// ----------------------------------------------------------------------------
// Flowing 3D Sculptural Pastel Glass Ribbons (Parallel-Transport Frames)
// ----------------------------------------------------------------------------
function computeParallelTransportFrames(curve, segments) {
  const tangents = [];
  const normals = [];
  const binormals = [];

  for (let i = 0; i <= segments; i++) {
    tangents.push(curve.getTangentAt(i / segments).normalize());
  }

  const initNormal = new THREE.Vector3(0, 0, 1);
  if (Math.abs(tangents[0].dot(initNormal)) > 0.9) initNormal.set(0, 1, 0);
  const firstBinormal = new THREE.Vector3().crossVectors(tangents[0], initNormal).normalize();
  const firstNormal = new THREE.Vector3().crossVectors(firstBinormal, tangents[0]).normalize();
  normals.push(firstNormal);
  binormals.push(firstBinormal);

  const rotAxis = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  for (let i = 1; i <= segments; i++) {
    const prevN = normals[i - 1].clone();
    rotAxis.crossVectors(tangents[i - 1], tangents[i]);
    if (rotAxis.lengthSq() > 1e-10) {
      rotAxis.normalize();
      const angle = Math.acos(THREE.MathUtils.clamp(tangents[i - 1].dot(tangents[i]), -1, 1));
      quat.setFromAxisAngle(rotAxis, angle);
      prevN.applyQuaternion(quat).normalize();
    }
    const nextB = new THREE.Vector3().crossVectors(tangents[i], prevN).normalize();
    normals.push(prevN);
    binormals.push(nextB);
  }
  return { normals, binormals };
}

const ribbonVertexShader = /* glsl */ `
  varying vec3 vViewNormal;
  varying vec3 vViewDir;
  varying vec2 vUv;

  void main() {
    vUv = uv;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vViewNormal = normalize(normalMatrix * normal);
    vViewDir = normalize(-mvPos.xyz);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const ribbonFragmentShader = /* glsl */ `
  uniform float uTime;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  uniform float uSeed;

  varying vec3 vViewNormal;
  varying vec3 vViewDir;
  varying vec2 vUv;

  void main() {
    vec3 N = normalize(vViewNormal);
    if (!gl_FrontFacing) N = -N;
    vec3 V = normalize(vViewDir);

    float ndv = clamp(dot(N, V), 0.0, 1.0);
    float fresnel = pow(1.0 - ndv, 2.2);

    vec3 keyDir = normalize(vec3(-0.55, 0.72, 0.65));
    float diff = clamp(dot(N, keyDir) * 0.5 + 0.5, 0.0, 1.0);

    // Sculptural frosted pastel gradient + subtle fold shadow for 3D depth on white background
    vec3 baseTint = mix(uColorA, uColorB, vUv.y * 0.7 + 0.3 * sin(vUv.y * 4.0 + uTime * 0.4 + uSeed));
    vec3 foldShadow = baseTint * vec3(0.76, 0.80, 0.88);
    vec3 col = mix(foldShadow, baseTint, smoothstep(0.15, 0.88, diff));

    // Subtle iridescent silk edge & soft studio specular sheen
    float iridPhase = (1.0 - ndv) * 4.2 + vUv.y * 3.0 + uSeed;
    vec3 irid = 0.55 + 0.45 * cos(iridPhase + vec3(0.1, 2.1, 4.2));
    col = mix(col, irid, fresnel * 0.28);

    vec3 H = normalize(keyDir + V);
    float spec = pow(clamp(dot(N, H), 0.0, 1.0), 36.0);
    col += vec3(1.0) * spec * 0.42;

    // Smooth tapered ends & clean frosted edge definition
    float endFade = smoothstep(0.0, 0.08, vUv.y) * smoothstep(1.0, 0.92, vUv.y);
    float edgeHighlight = smoothstep(0.38, 0.5, abs(vUv.x - 0.5));
    col = mix(col, col * 0.88 + vec3(0.12), edgeHighlight * 0.35);

    float alpha = (0.28 + fresnel * 0.26 + spec * 0.22 + edgeHighlight * 0.12) * endFade;
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.68));
  }
`;

function buildGlassRibbon(points, width, segments, colorHexA, colorHexB, rIdx) {
  const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal', 0.5);
  const frames = computeParallelTransportFrames(curve, segments);
  const crossSegs = 8;
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const p = curve.getPointAt(t);
    const n = frames.normals[i];
    const b = frames.binormals[i];
    const taper = Math.sin(t * Math.PI);
    const halfW = width * (0.28 + 0.72 * taper);

    const twist = t * Math.PI * 1.15 + rIdx * 0.45;
    const widthDir = new THREE.Vector3()
      .addScaledVector(n, Math.cos(twist))
      .addScaledVector(b, Math.sin(twist))
      .normalize();
    const camberDir = new THREE.Vector3()
      .addScaledVector(n, -Math.sin(twist))
      .addScaledVector(b, Math.cos(twist))
      .normalize();

    for (let j = 0; j <= crossSegs; j++) {
      const u = j / crossSegs;
      const across = (u - 0.5) * 2.0 * halfW;
      const camber = Math.sin(u * Math.PI) * halfW * 0.14;
      const vx = p.x + widthDir.x * across + camberDir.x * camber;
      const vy = p.y + widthDir.y * across + camberDir.y * camber;
      const vz = p.z + widthDir.z * across + camberDir.z * camber;
      positions.push(vx, vy, vz);
      uvs.push(u, t);
    }

    if (i < segments) {
      const stride = crossSegs + 1;
      for (let j = 0; j < crossSegs; j++) {
        const a = i * stride + j;
        const bIdx = a + 1;
        const c = (i + 1) * stride + j;
        const d = c + 1;
        indices.push(a, bIdx, c, bIdx, d, c);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.userData.basePositions = Float32Array.from(positions);

  const mat = new THREE.ShaderMaterial({
    vertexShader: ribbonVertexShader,
    fragmentShader: ribbonFragmentShader,
    uniforms: {
      uTime: { value: 0 },
      uColorA: { value: new THREE.Color(colorHexA) },
      uColorB: { value: new THREE.Color(colorHexB) },
      uSeed: { value: rIdx * 1.7 },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 1 + rIdx;
  return mesh;
}

const ribbons = [
  buildGlassRibbon(
    [
      new THREE.Vector3(-3.3, -2.5, -1.3),
      new THREE.Vector3(-1.1, 1.35, 0.65),
      new THREE.Vector3(1.45, -0.55, 1.35),
      new THREE.Vector3(3.65, 2.25, -0.45),
      new THREE.Vector3(5.35, -1.35, -1.45),
    ],
    1.05,
    180,
    0xb6e3ef,
    0xd4e6fa,
    0
  ),
  buildGlassRibbon(
    [
      new THREE.Vector3(-2.5, 2.35, -0.85),
      new THREE.Vector3(-0.25, -1.45, 1.05),
      new THREE.Vector3(2.1, 1.65, 0.45),
      new THREE.Vector3(4.3, -1.7, 0.95),
      new THREE.Vector3(5.9, 1.1, -1.15),
    ],
    0.9,
    180,
    0xdfd2f7,
    0xf2dcf5,
    1
  ),
  buildGlassRibbon(
    [
      new THREE.Vector3(-3.7, 0.15, 0.15),
      new THREE.Vector3(-0.95, -2.15, -0.85),
      new THREE.Vector3(1.75, 2.0, 1.15),
      new THREE.Vector3(4.0, 0.1, 0.25),
      new THREE.Vector3(5.65, -2.3, -0.8),
    ],
    0.8,
    180,
    0xf7d6e4,
    0xe6daf8,
    2
  ),
];

ribbons.forEach((r) => artGroup.add(r));

// ----------------------------------------------------------------------------
// Photorealistic Bright-Field Optical Glass & Iridescent Soap Bubbles
// ----------------------------------------------------------------------------
const bubbleVertexShader = /* glsl */ `
  uniform float uTime;
  uniform float uSeed;

  varying vec3 vViewNormal;
  varying vec3 vViewDir;
  varying vec3 vLocalNormal;

  void main() {
    vLocalNormal = normalize(normal);

    // Subtle living liquid-glass surface tension micro-wave
    float ripple = sin(normal.x * 3.2 + uTime * 1.1 + uSeed)
                 * cos(normal.y * 2.9 - uTime * 0.9 + uSeed) * 0.008;
    vec3 displaced = position + normal * ripple;

    vec4 mvPos = modelViewMatrix * vec4(displaced, 1.0);
    vViewNormal = normalize(normalMatrix * normal);
    vViewDir = normalize(-mvPos.xyz);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const bubbleFragmentShader = /* glsl */ `
  uniform float uTime;
  uniform float uSeed;
  uniform vec3 uTint;
  uniform vec2 uMouse;

  varying vec3 vViewNormal;
  varying vec3 vViewDir;
  varying vec3 vLocalNormal;

  void main() {
    vec3 N = normalize(vViewNormal);
    vec3 V = normalize(vViewDir);

    float ndv = clamp(dot(N, V), 0.0, 1.0);
    float fresnel = pow(1.0 - ndv, 2.6);
    float grazing = pow(1.0 - ndv, 4.8);

    // 1. Luxury studio aurora iridescence (ice-cyan, orchid-violet, rose-quartz — zero neon artifacts)
    vec3 cCyan = vec3(0.42, 0.82, 0.96);
    vec3 cViolet = vec3(0.74, 0.64, 0.96);
    vec3 cRose = vec3(0.96, 0.64, 0.80);

    float p1 = sin(vLocalNormal.x * 2.4 + vLocalNormal.y * 1.9 + uTime * 0.45 + uSeed) * 0.5 + 0.5;
    float p2 = cos(vLocalNormal.y * 2.5 - vLocalNormal.x * 1.6 - uTime * 0.38 + uSeed * 0.8) * 0.5 + 0.5;
    vec3 irid = mix(mix(cCyan, cViolet, p1), cRose, p2 * 0.48);

    // 2. 3D studio hemisphere shading
    vec3 keyDir = normalize(vec3(-0.55 + uMouse.x * 0.14, 0.68 + uMouse.y * 0.12, 0.48));
    float hemi = clamp(dot(N, keyDir) * 0.5 + 0.5, 0.0, 1.0);

    vec3 deepGlass = uTint * vec3(0.66, 0.71, 0.78);
    vec3 litGlass = uTint * 0.92 + vec3(0.08);
    vec3 col = mix(deepGlass, litGlass, hemi);

    // Blend delicate aurora thin-film iridescence into Fresnel zone
    col = mix(col, irid, fresnel * 0.56);

    // 3. Optical crystal dark-field rim refraction (distinct 3D glass wall thickness on white bg!)
    vec3 rimDark = uTint * vec3(0.36, 0.40, 0.47);
    float meniscus = smoothstep(0.28, 0.015, ndv);
    col = mix(col, rimDark, meniscus * 0.78);

    // Crisp bright inner refractive ring right inside the dark glass wall
    float innerRim = smoothstep(0.03, 0.14, ndv) * smoothstep(0.32, 0.14, ndv);
    col += mix(vec3(0.98, 0.99, 1.0), irid, 0.35) * (innerRim * 0.30);

    // 4. Lower-right internal caustic crescent hugging the curved spherical contour
    vec2 nXY = N.xy / max(length(N.xy), 1e-4);
    float dirLR = clamp(dot(nXY, normalize(vec2(0.62 - uMouse.x * 0.10, -0.78 - uMouse.y * 0.10))), 0.0, 1.0);
    float crescentBand = smoothstep(0.08, 0.32, ndv) * smoothstep(0.66, 0.28, ndv);
    float crescent = pow(dirLR, 3.4) * crescentBand;
    col += mix(uTint, vec3(0.99, 0.995, 1.0), 0.70) * (crescent * 0.82);

    // 5. Sleek curved studio softbox window reflection (upper-left shoulder) + secondary glint
    vec3 R = reflect(-V, N);
    vec3 sDir1 = normalize(vec3(-0.58 + uMouse.x * 0.15, 0.66 + uMouse.y * 0.15, 0.48));
    float sDot1 = clamp(dot(R, sDir1), 0.0, 1.0);
    float softbox1 = pow(sDot1, 26.0) * 0.42 + smoothstep(0.935, 0.978, sDot1) * 0.78 + pow(sDot1, 240.0) * 0.55;

    // Curved studio strip highlight along upper-left rim
    float dirUL = clamp(dot(nXY, normalize(vec2(-0.64, 0.77))), 0.0, 1.0);
    float arcBand = smoothstep(0.07, 0.24, ndv) * smoothstep(0.46, 0.22, ndv);
    float windowArc = pow(dirUL, 4.8) * arcBand * 0.72;

    // Secondary subtle upper-right rim glint
    float sDot2 = clamp(dot(R, normalize(vec3(0.56, 0.54, 0.63))), 0.0, 1.0);
    float softbox2 = pow(sDot2, 95.0) * 0.52;

    float totalSpec = clamp(softbox1 + windowArc + softbox2, 0.0, 1.0);
    col = mix(col, vec3(1.0), totalSpec);

    // 6. Calibrated crystal-glass alpha: clear center (~0.22), crisp 3D rim (~0.86), pure white highlights (0.99)
    float alpha = 0.22
                + fresnel * 0.38
                + grazing * 0.20
                + meniscus * 0.24
                + crescent * 0.36
                + totalSpec * 0.85;

    gl_FragColor = vec4(clamp(col, 0.0, 1.0), clamp(alpha, 0.0, 0.99));
  }
`;

const sphereSpecs = [
  { pos: [-1.35, 1.85, 2.1], r: 0.74, tint: 0xbce1ed, depth: 1.3 },
  { pos: [2.55, -1.65, 2.25], r: 0.90, tint: 0xedcedc, depth: 1.4 },
  { pos: [0.58, -0.18, 1.25], r: 0.52, tint: 0xd4caef, depth: 1.05 },
  { pos: [3.65, 1.68, -0.45], r: 1.04, tint: 0xc2e6df, depth: 0.85 },
  { pos: [-2.65, -1.48, 0.65], r: 0.58, tint: 0xedd6c8, depth: 0.92 },
  { pos: [1.35, 2.45, -1.35], r: 0.72, tint: 0xc8daf0, depth: 0.65 },
  { pos: [-0.22, -2.35, -1.05], r: 0.62, tint: 0xc0e3ee, depth: 0.72 },
  { pos: [4.55, -0.38, -1.75], r: 0.88, tint: 0xeccfd9, depth: 0.55 },
];

function createRealisticBubble(spec, idx) {
  const geo = new THREE.SphereGeometry(spec.r, 96, 96);
  const mat = new THREE.ShaderMaterial({
    vertexShader: bubbleVertexShader,
    fragmentShader: bubbleFragmentShader,
    uniforms: {
      uTime: { value: 0 },
      uSeed: { value: idx * 1.47 + 0.5 },
      uTint: { value: new THREE.Color(spec.tint) },
      uMouse: { value: new THREE.Vector2(0, 0) },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    toneMapped: false,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(...spec.pos);
  mesh.userData = {
    basePos: new THREE.Vector3(...spec.pos),
    depth: spec.depth,
    phase: idx * 1.15,
    worldPos: new THREE.Vector3(),
  };

  artGroup.add(mesh);
  return mesh;
}

const spheres = sphereSpecs.map((spec, idx) => createRealisticBubble(spec, idx));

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

  // Subtle camera parallax
  camera.position.x = mouse.x * 0.45;
  camera.position.y = mouse.y * 0.32;
  camera.lookAt(0.4, 0, 0);

  ribbons.forEach((ribbon) => {
    ribbon.material.uniforms.uTime.value = t;
  });

  spheres.forEach((s) => {
    s.material.uniforms.uTime.value = t;
    s.material.uniforms.uMouse.value.set(mouse.x, mouse.y);
  });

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

    // Floating crystal bubbles with gentle organic breathing
    spheres.forEach((s) => {
      const { basePos, depth, phase } = s.userData;
      s.position.x = basePos.x + Math.sin(t * 0.52 + phase) * 0.20 + mouse.x * 0.38 * depth;
      s.position.y = basePos.y + Math.cos(t * 0.66 + phase) * 0.25 + mouse.y * 0.32 * depth;
      s.position.z = basePos.z + Math.sin(t * 0.42 + phase) * 0.22;

      const breatheX = 1.0 + Math.sin(t * 1.15 + phase) * 0.012;
      const breatheY = 1.0 + Math.cos(t * 1.05 + phase * 1.3) * 0.012;
      s.scale.set(breatheX, breatheY, 2.0 - 0.5 * (breatheX + breatheY));
      s.rotation.y = t * 0.14 + phase;
      s.rotation.z = Math.sin(t * 0.35 + phase) * 0.08;
    });
  }

  // Sort transparent bubbles back-to-front relative to camera for clean optical layering
  scene.updateMatrixWorld();
  const sortedBubbles = spheres
    .map((s) => {
      s.getWorldPosition(s.userData.worldPos);
      return { s, distSq: camera.position.distanceToSquared(s.userData.worldPos) };
    })
    .sort((a, b) => b.distSq - a.distSq);

  sortedBubbles.forEach(({ s }, idx) => {
    s.renderOrder = 10 + idx;
  });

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
