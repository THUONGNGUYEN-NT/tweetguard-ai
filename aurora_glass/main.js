import * as THREE from 'three';

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// ============================================================================
// 1. THREE.JS REAL-TIME 3D CRYSTAL BUBBLES & SILK GLASS RIBBONS SCENE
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
renderer.toneMappingExposure = 1.18;

const scene = new THREE.Scene();

// Telephoto studio focal length (31 deg) prevents oval perspective stretching at screen corners
const camera = new THREE.PerspectiveCamera(
  31,
  window.innerWidth / window.innerHeight,
  0.1,
  100
);
camera.position.set(0, 0, 15.2);

// Procedural Soft Studio Cyclorama & Curved Softbox HDRI (eliminates boxy RoomEnvironment dots & dark gray rims)
function createStudioEnvironment(glRenderer) {
  const envCanvas = document.createElement('canvas');
  envCanvas.width = 1024;
  envCanvas.height = 512;
  const ctx = envCanvas.getContext('2d');

  // Airy pearl-ivory cyclorama base (zero dark walls -> clean luminous glass edges)
  const skyGrad = ctx.createLinearGradient(0, 0, 0, 512);
  skyGrad.addColorStop(0.0, '#ffffff');
  skyGrad.addColorStop(0.28, '#f6fbff');
  skyGrad.addColorStop(0.52, '#fdf9fc');
  skyGrad.addColorStop(0.78, '#f9f6f0');
  skyGrad.addColorStop(1.0, '#ffffff');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, 1024, 512);

  const paintSoftGlow = (cx, cy, rx, ry, innerColor, outerColor) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(rx, ry);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0.0, innerColor);
    g.addColorStop(0.45, outerColor);
    g.addColorStop(1.0, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  // Pastel aurora studio color washes for natural thin-film dispersion
  paintSoftGlow(240, 165, 250, 135, 'rgba(103, 232, 249, 0.55)', 'rgba(56, 189, 248, 0.18)');
  paintSoftGlow(540, 210, 270, 145, 'rgba(216, 180, 254, 0.50)', 'rgba(192, 132, 252, 0.16)');
  paintSoftGlow(800, 190, 240, 135, 'rgba(253, 164, 175, 0.52)', 'rgba(244, 114, 182, 0.16)');

  // Smooth curved studio key window & secondary rim softboxes (crisp glossy curved highlights)
  paintSoftGlow(310, 105, 115, 58, 'rgba(255, 255, 255, 1.0)', 'rgba(255, 255, 255, 0.55)');
  paintSoftGlow(715, 125, 85, 42, 'rgba(255, 255, 255, 0.96)', 'rgba(240, 249, 255, 0.42)');
  paintSoftGlow(640, 395, 160, 68, 'rgba(255, 255, 255, 0.92)', 'rgba(254, 242, 242, 0.35)');

  const envTex = new THREE.CanvasTexture(envCanvas);
  envTex.mapping = THREE.EquirectangularReflectionMapping;
  envTex.colorSpace = THREE.SRGBColorSpace;

  const pmremGen = new THREE.PMREMGenerator(glRenderer);
  pmremGen.compileEquirectangularShader();
  const target = pmremGen.fromEquirectangular(envTex);
  envTex.dispose();
  pmremGen.dispose();
  return target.texture;
}

scene.environment = createStudioEnvironment(renderer);

// Studio key, rim, and cursor-reactive iridescent lights
const ambientLight = new THREE.AmbientLight(0xfffcf8, 1.15);
scene.add(ambientLight);

const keyLight = new THREE.DirectionalLight(0xffffff, 2.35);
keyLight.position.set(-5.5, 7.5, 8.5);
scene.add(keyLight);

const rimLight = new THREE.DirectionalLight(0xf0f9ff, 1.65);
rimLight.position.set(6.5, -4.5, 5.5);
scene.add(rimLight);

const cyanLight = new THREE.PointLight(0x22d3ee, 20, 28);
cyanLight.position.set(4, 3, 6);
scene.add(cyanLight);

const lavenderLight = new THREE.PointLight(0xc084fc, 18, 28);
lavenderLight.position.set(1, -2, 7);
scene.add(lavenderLight);

const coralLight = new THREE.PointLight(0xfb7185, 18, 28);
coralLight.position.set(6, -3, 5);
scene.add(coralLight);

// Master group positioned toward center-right in Hero
const artGroup = new THREE.Group();
artGroup.position.set(2.15, 0.08, 0);
scene.add(artGroup);

// Optical Fresnel + Thin-Film Interference + Specular-Preserving Transparency Shader Hook
function enhanceOpticalGlassMaterial(mat, opts) {
  const {
    key,
    baseAlpha = 0.04,
    fresnelPower = 3.1,
    rimAlpha = 0.54,
    rimCrisp = 0.42,
    iridescentBoost = 0.34,
    specFloor = 0.38,
    specCeil = 1.45,
    specAlphaGain = 0.88,
    phaseOffset = 0.0,
  } = opts;

  mat.customProgramCacheKey = () => key;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uBaseAlpha = { value: baseAlpha };
    shader.uniforms.uFresnelPower = { value: fresnelPower };
    shader.uniforms.uRimAlpha = { value: rimAlpha };
    shader.uniforms.uRimCrisp = { value: rimCrisp };
    shader.uniforms.uIridescentBoost = { value: iridescentBoost };
    shader.uniforms.uSpecFloor = { value: specFloor };
    shader.uniforms.uSpecCeil = { value: specCeil };
    shader.uniforms.uSpecAlphaGain = { value: specAlphaGain };
    shader.uniforms.uPhaseOffset = { value: phaseOffset };

    shader.fragmentShader =
      `
      uniform float uBaseAlpha;
      uniform float uFresnelPower;
      uniform float uRimAlpha;
      uniform float uRimCrisp;
      uniform float uIridescentBoost;
      uniform float uSpecFloor;
      uniform float uSpecCeil;
      uniform float uSpecAlphaGain;
      uniform float uPhaseOffset;
      ` +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
        vec3 nView = normalize( normal );
        vec3 vDir = normalize( vViewPosition );
        float ndv = clamp( abs( dot( nView, vDir ) ), 0.0, 1.0 );
        float fresnel = pow( 1.0 - ndv, uFresnelPower );
        float rimEdge = pow( 1.0 - ndv, 7.2 );

        // Thin-film soap/crystal rainbow interference along spherical contour
        float iridAngle = ( 1.0 - ndv ) * 5.2 + nView.x * 1.35 + nView.y * 1.15 + uPhaseOffset;
        vec3 thinFilm = vec3(
          0.56 + 0.44 * cos( iridAngle + 0.15 ),
          0.58 + 0.42 * cos( iridAngle + 2.15 ),
          0.62 + 0.38 * cos( iridAngle + 4.15 )
        );
        outgoingLight += thinFilm * fresnel * uIridescentBoost;
        outgoingLight += vec3( 0.98, 0.99, 1.0 ) * rimEdge * uRimCrisp;

        // Keep center crystal-transparent while preserving bright specular window reflections
        float specPeak = max( outgoingLight.r, max( outgoingLight.g, outgoingLight.b ) );
        float specAlpha = smoothstep( uSpecFloor, uSpecCeil, specPeak );
        diffuseColor.a = clamp(
          uBaseAlpha + fresnel * uRimAlpha + rimEdge * 0.34 + specAlpha * uSpecAlphaGain,
          0.02,
          0.97
        );

        #include <opaque_fragment>
        `
      );
  };
  return mat;
}

// ----------------------------------------------------------------------------
// Flowing 3D Silky Glass Ribbons (Parallel-Transport Frames = Zero Kinks)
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

function buildGlassRibbon(points, width, segments, tintHex, rIdx) {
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

  const mat = new THREE.MeshPhysicalMaterial({
    color: tintHex,
    metalness: 0.0,
    roughness: 0.07,
    transparent: true,
    depthWrite: false,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    iridescence: 1.0,
    iridescenceIOR: 1.34,
    iridescenceThicknessRange: [180, 620],
    envMapIntensity: 1.45,
    side: THREE.DoubleSide,
  });

  enhanceOpticalGlassMaterial(mat, {
    key: `aurora-ribbon-${rIdx}`,
    baseAlpha: 0.11,
    fresnelPower: 2.3,
    rimAlpha: 0.32,
    rimCrisp: 0.16,
    iridescentBoost: 0.22,
    specFloor: 0.48,
    specCeil: 1.75,
    specAlphaGain: 0.45,
    phaseOffset: rIdx * 1.3,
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
    0xdff9ff,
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
    0xf5e8ff,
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
    0xffe6ee,
    2
  ),
];

ribbons.forEach((r) => artGroup.add(r));

// ----------------------------------------------------------------------------
// Dual-Shell Photorealistic 3D Crystal / Soap Bubbles
// ----------------------------------------------------------------------------
const sphereSpecs = [
  { pos: [-1.35, 1.85, 2.1], r: 0.72, tint: 0xe6fcff, depth: 1.3 },
  { pos: [2.55, -1.65, 2.25], r: 0.88, tint: 0xfff0f6, depth: 1.4 },
  { pos: [0.58, -0.18, 1.25], r: 0.50, tint: 0xf5ebff, depth: 1.05 },
  { pos: [3.65, 1.68, -0.45], r: 1.02, tint: 0xe8fffb, depth: 0.85 },
  { pos: [-2.65, -1.48, 0.65], r: 0.56, tint: 0xfff3eb, depth: 0.92 },
  { pos: [1.35, 2.45, -1.35], r: 0.70, tint: 0xeff6ff, depth: 0.65 },
  { pos: [-0.22, -2.35, -1.05], r: 0.60, tint: 0xe2faff, depth: 0.72 },
  { pos: [4.55, -0.38, -1.75], r: 0.86, tint: 0xfdf2f8, depth: 0.55 },
];

function createRealisticBubble(spec, idx) {
  const bubbleGroup = new THREE.Group();
  bubbleGroup.position.set(...spec.pos);

  const geo = new THREE.SphereGeometry(spec.r, 96, 96);

  // 1. Inner concave back-wall reflection (creates authentic lower-right internal crescent & caustic)
  const innerMat = new THREE.MeshPhysicalMaterial({
    color: spec.tint,
    metalness: 0.0,
    roughness: 0.042,
    transparent: true,
    depthWrite: false,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    iridescence: 1.0,
    iridescenceIOR: 1.33,
    iridescenceThicknessRange: [220, 700],
    envMapIntensity: 1.55,
    side: THREE.BackSide,
  });
  enhanceOpticalGlassMaterial(innerMat, {
    key: `bubble-inner-${idx}`,
    baseAlpha: 0.015,
    fresnelPower: 2.6,
    rimAlpha: 0.18,
    rimCrisp: 0.08,
    iridescentBoost: 0.20,
    specFloor: 0.42,
    specCeil: 1.75,
    specAlphaGain: 0.52,
    phaseOffset: idx * 0.9 + 1.6,
  });
  const innerMesh = new THREE.Mesh(geo, innerMat);
  innerMesh.scale.setScalar(0.992);

  // 2. Outer convex optical crystal shell (razor-sharp softbox reflection + thin-film rainbow rim)
  const outerMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    metalness: 0.02,
    roughness: 0.01,
    transparent: true,
    depthWrite: false,
    clearcoat: 1.0,
    clearcoatRoughness: 0.008,
    iridescence: 1.0,
    iridescenceIOR: 1.36,
    iridescenceThicknessRange: [140, 640],
    envMapIntensity: 2.25,
    side: THREE.FrontSide,
  });
  enhanceOpticalGlassMaterial(outerMat, {
    key: `bubble-outer-${idx}`,
    baseAlpha: 0.03,
    fresnelPower: 3.15,
    rimAlpha: 0.52,
    rimCrisp: 0.46,
    iridescentBoost: 0.36,
    specFloor: 0.36,
    specCeil: 1.40,
    specAlphaGain: 0.92,
    phaseOffset: idx * 1.15,
  });
  const outerMesh = new THREE.Mesh(geo, outerMat);

  bubbleGroup.add(innerMesh);
  bubbleGroup.add(outerMesh);

  bubbleGroup.userData = {
    basePos: new THREE.Vector3(...spec.pos),
    depth: spec.depth,
    phase: idx * 1.15,
    innerMesh,
    outerMesh,
    worldPos: new THREE.Vector3(),
  };

  artGroup.add(bubbleGroup);
  return bubbleGroup;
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
    const baseOrder = 10 + idx * 2;
    s.userData.innerMesh.renderOrder = baseOrder;
    s.userData.outerMesh.renderOrder = baseOrder + 1;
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
