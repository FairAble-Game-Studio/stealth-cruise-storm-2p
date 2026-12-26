
// ===================== RENDERER / WORLD =====================
const canvas = $('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
renderer.autoClear = false;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
const cams = [new THREE.PerspectiveCamera(62, 1, 0.5, 4000), new THREE.PerspectiveCamera(62, 1, 0.5, 4000)];
const hemi = new THREE.HemisphereLight(0xcfe0ff, 0x1a2a3a, 1.0); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffffff, 1.2); sun.position.set(200, 400, -150); scene.add(sun);
const lightning = new THREE.PointLight(0xdfe8ff, 0, 3000, 0); lightning.position.set(0, 500, 0); scene.add(lightning);

const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { top: { value: new THREE.Color(0x1a2233) }, bot: { value: new THREE.Color(0x33404f) }, flash: { value: 0 } },
  vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: 'uniform vec3 top; uniform vec3 bot; uniform float flash; varying vec3 vP; void main(){ float h = clamp(normalize(vP).y, 0.0, 1.0); vec3 c = mix(bot, top, pow(h, 0.6)); c += flash * vec3(0.75, 0.8, 0.95); gl_FragColor = vec4(c, 1.0); }',
});
const sky = new THREE.Mesh(new THREE.SphereGeometry(3200, 24, 14), skyMat); scene.add(sky);
scene.fog = new THREE.Fog(0x33404f, 260, 1500);

const MAXR = 4;
const oceanU = {
  uTime: { value: 0 }, uAmp: { value: 1 }, uDeep: { value: new THREE.Color() }, uShallow: { value: new THREE.Color() }, uFoam: { value: new THREE.Color() },
  uRogue: { value: Array.from({ length: MAXR }, () => new THREE.Vector4(0, 0, 1, 0)) }, uRogueH: { value: [0, 0, 0, 0] },
  uFogColor: { value: new THREE.Color() }, uFogNear: { value: 260 }, uFogFar: { value: 1500 }, uFlash: { value: 0 },
};
const oceanMat = new THREE.ShaderMaterial({
  uniforms: oceanU,
  vertexShader: `
  uniform float uTime; uniform float uAmp; uniform vec4 uRogue[${MAXR}]; uniform float uRogueH[${MAXR}];
  varying float vH; varying vec3 vW; varying float vFoam; varying float vSlope;
  float swell(vec2 p, float t){
    float h = 0.0;
    h += sin(dot(p, vec2(0.021, 0.013)) + t * 0.9) * 3.0;
    h += sin(dot(p, vec2(-0.015, 0.027)) + t * 1.25) * 2.2;
    h += sin(dot(p, vec2(0.034, -0.022)) - t * 1.6) * 0.9;
    h += sin(dot(p, vec2(0.06, 0.05)) + t * 2.3) * 0.35;
    return h * uAmp;
  }
  void main(){
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vec2 p = wp.xz; float t = uTime;
    float h = swell(p, t); float foam = 0.0;
    for (int i = 0; i < ${MAXR}; i++) {
      vec4 r = uRogue[i];
      if (r.w > 0.001) {
        float d = dot(p - r.xy, r.zw);
        float g = exp(-d * d / 900.0);
        float crest = sin(d * 0.11) * 0.5 + 0.5;
        h += r.w * uRogueH[i] * g * (0.55 + 0.45 * crest);
        foam += r.w * g * smoothstep(0.55, 1.0, crest);
      }
    }
    wp.y += h;
    float hx = swell(p + vec2(2.0, 0.0), t) - swell(p - vec2(2.0, 0.0), t);
    float hz = swell(p + vec2(0.0, 2.0), t) - swell(p - vec2(0.0, 2.0), t);
    vSlope = length(vec2(hx, hz)) * 0.25;
    vH = h; vW = wp.xyz; vFoam = foam;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }`,
  fragmentShader: `
  uniform vec3 uDeep; uniform vec3 uShallow; uniform vec3 uFoam; uniform vec3 uFogColor; uniform float uFogNear; uniform float uFogFar; uniform float uTime; uniform float uFlash;
  varying float vH; varying vec3 vW; varying float vFoam; varying float vSlope;
  void main(){
    float k = clamp((vH + 3.0) / 7.0, 0.0, 1.0);
    vec3 c = mix(uDeep, uShallow, k);
    float rip = sin(vW.x * 0.35 + uTime * 3.0) * sin(vW.z * 0.31 - uTime * 2.2);
    float f = smoothstep(3.0, 5.6, vH) * 0.8 + smoothstep(0.25, 0.6, vSlope) * 0.35 + smoothstep(0.85, 1.0, rip) * 0.12 + vFoam * 1.2;
    c = mix(c, uFoam, clamp(f, 0.0, 0.92));
    c += uFlash * 0.35;
    float dist = length(cameraPosition - vW);
    float fg = smoothstep(uFogNear, uFogFar, dist);
    c = mix(c, uFogColor, fg);
    gl_FragColor = vec4(c, 1.0);
  }`,
});
const oceanGeo = new THREE.PlaneGeometry(WORLD.size * 1.6, WORLD.size * 1.6, 190, 190);
oceanGeo.rotateX(-Math.PI / 2);
const ocean = new THREE.Mesh(oceanGeo, oceanMat); ocean.frustumCulled = false; scene.add(ocean);

function swellH(x, z, t) {
  const a = oceanU.uAmp.value;
  return (Math.sin(x * 0.021 + z * 0.013 + t * 0.9) * 3.0 + Math.sin(-x * 0.015 + z * 0.027 + t * 1.25) * 2.2 + Math.sin(x * 0.034 - z * 0.022 - t * 1.6) * 0.9 + Math.sin(x * 0.06 + z * 0.05 + t * 2.3) * 0.35) * a;
}
function waveH(x, z) {
  const t = oceanU.uTime.value; let h = swellH(x, z, t);
  for (const r of ROGUES) {
    if (!r.active) continue;
    const d = (x - r.x) * r.dx + (z - r.z) * r.dz;
    const g = Math.exp(-d * d / 900);
    const crest = Math.sin(d * 0.11) * 0.5 + 0.5;
    h += r.str * r.h * g * (0.55 + 0.45 * crest);
  }
  return h;
}

const PN = 2600;
const pGeo = new THREE.BufferGeometry();
const pPos = new Float32Array(PN * 3);
for (let i = 0; i < PN; i++) { pPos[i * 3] = (Math.random() - 0.5) * 420; pPos[i * 3 + 1] = Math.random() * 180; pPos[i * 3 + 2] = (Math.random() - 0.5) * 420; }
pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
const pMat = new THREE.PointsMaterial({ color: 0xbcd4ee, size: 0.9, transparent: true, opacity: 0.55, depthWrite: false });
const precip = new THREE.Points(pGeo, pMat); precip.frustumCulled = false; scene.add(precip);

const M = (color, o) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.6, metalness: 0.1 }, o || {}));
function box(w, h, d, mat, x, y, z, parent) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x || 0, y || 0, z || 0); (parent || scene).add(m); return m; }
function cyl(rt, rb, h, mat, x, y, z, parent, seg) { const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg || 14), mat); m.position.set(x || 0, y || 0, z || 0); (parent || scene).add(m); return m; }

// ---------- cruise ship models ----------
function buildCruise(def) {
  const g = new THREE.Group();
  const hullM = M(def.hull, { roughness: 0.45 }), deckM = M(def.deck), trimM = M(def.trim), winM = M(def.win, { emissive: def.win, emissiveIntensity: 0.55, roughness: 0.2 });
  const L = def.len, W = def.wid;
  box(W, 5, L * 0.82, hullM, 0, 1.2, 0, g);
  const bow = new THREE.Mesh(new THREE.ConeGeometry(W / 2, L * 0.22, 4), hullM); bow.rotation.x = Math.PI / 2; bow.rotation.y = Math.PI / 4; bow.scale.set(1, 1, 0.62); bow.position.set(0, 1.2, L * 0.41 + L * 0.1); g.add(bow);
  box(W * 0.92, 4.6, L * 0.08, hullM, 0, 1.1, -L * 0.44, g);
  box(W + 0.2, 0.7, L * 0.82, trimM, 0, 2.6, 0, g);
  box(W * 0.96, 0.5, L * 0.84, deckM, 0, 3.8, 0, g);
  let y = 4.05;
  for (let d = 0; d < def.decks; d++) {
    const dw = W * (0.86 - d * 0.1), dl = L * (0.7 - d * 0.12);
    box(dw, 3.2, dl, deckM, 0, y + 1.6, -L * 0.03 * d, g);
    for (const s of [-1, 1]) box(0.25, 1.0, dl * 0.92, winM, s * (dw / 2 + 0.05), y + 1.9, -L * 0.03 * d, g);
    box(dw * 0.9, 1.0, 0.25, winM, 0, y + 1.9, -L * 0.03 * d + dl / 2 + 0.05, g);
    y += 3.2;
  }
  box(W * 0.6, 2.4, L * 0.1, winM, 0, y + 1.2, L * 0.2, g);
  const funM = def.ghost ? M(0x222633) : trimM;
  for (let i = 0; i < (def.decks >= 3 ? 2 : 1); i++) { cyl(1.5, 1.8, 5.5, funM, 0, y + 2.4, -L * 0.14 - i * 7, g); cyl(1.55, 1.55, 1.0, M(0x111111), 0, y + 5.0, -L * 0.14 - i * 7, g); }
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) box(1.2, 0.9, 3.6, M(0xff8f1f), s * (W / 2 + 0.5), 5.2, -L * 0.25 + i * L * 0.14, g);
  box(W * 0.3, 0.2, 5, M(0x29b6f6, { emissive: 0x0d47a1, emissiveIntensity: 0.3 }), 0, y + 0.1, -L * 0.3, g);
  const sl = new THREE.SpotLight(0xfff6d0, 0, 420, 0.22, 0.5, 1); sl.position.set(0, y + 3, L * 0.25); const slT = new THREE.Object3D(); slT.position.set(0, 0, L * 0.25 + 200); g.add(slT); sl.target = slT; g.add(sl); g.userData.search = sl;
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.8, 8, 8), new THREE.MeshBasicMaterial({ color: 0xfff6d0 })); lamp.position.copy(sl.position); g.add(lamp);
  const tur = new THREE.Group(); tur.position.set(0, y + 0.2, L * 0.02); g.add(tur);
  cyl(1.6, 1.9, 1.2, M(0x455a64), 0, 0.6, 0, tur);
  const head = new THREE.Group(); head.position.y = 1.4; tur.add(head);
  box(2.2, 1.4, 2.4, M(0x546e7a), 0, 0.4, 0, head);
  for (const s of [-0.5, 0.5]) { const b = cyl(0.18, 0.18, 4.2, M(0x263238), s, 0.7, 2.4, head); b.rotation.x = Math.PI / 2 - 0.35; }
  box(0.8, 0.8, 2.6, M(0xcfd8dc), 1.7, 0.6, 0, head);
  g.userData.turret = tur; g.userData.turretHead = head; g.userData.topY = y;
  const wake = new THREE.Mesh(new THREE.PlaneGeometry(W * 1.3, L * 0.9), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.16, depthWrite: false }));
  wake.rotation.x = -Math.PI / 2; wake.position.set(0, 0.4, -L * 0.75); wake.scale.set(0.7, 0.8, 1); g.add(wake);
  const mats = [];
  g.traverse((o) => { if (o.isMesh && o.material && o !== wake) { o.material = o.material.clone(); mats.push(o.material); } });
  g.userData.mats = mats;
  g.userData.L = L; g.userData.W = W;
  return g;
}
const CLOAK_CYAN = new THREE.Color(0x4fe3ff);
function setCloakVisual(model, k) {
  for (const m of model.userData.mats) {
    if (m.userData.op0 == null) { m.userData.col0 = m.color.clone(); m.userData.op0 = 1; }
    const on = k > 0.02;
    if (m.transparent !== on) { m.transparent = on; m.needsUpdate = true; }
    m.opacity = on ? lerp(1, 0.3, k) : 1;
    m.depthWrite = !on;
    m.color.copy(m.userData.col0).lerp(CLOAK_CYAN, k * 0.6);
    if (m.emissive) { if (!m.userData.em0) m.userData.em0 = m.emissive.clone(); m.emissive.copy(m.userData.em0).lerp(CLOAK_CYAN, k * 0.8); }
  }
}

// ---------- enemy warship ----------
function buildWarship() {
  const g = new THREE.Group();
  const hullM = M(0x4b5563), dk = M(0x6b7280), dark = M(0x1f2937);
  box(9, 4.5, 46, hullM, 0, 1.2, 0, g);
  const bow = new THREE.Mesh(new THREE.ConeGeometry(4.5, 12, 4), hullM); bow.rotation.x = Math.PI / 2; bow.rotation.y = Math.PI / 4; bow.scale.z = 0.6; bow.position.set(0, 1.2, 28); g.add(bow);
  box(8, 0.5, 46, dk, 0, 3.6, 0, g);
  box(6.5, 4, 16, dk, 0, 5.8, -2, g);
  box(4.5, 3.5, 7, dk, 0, 9.4, 0, g);
  box(4.7, 1.2, 7.2, M(0x93c5fd, { emissive: 0x1e3a8a, emissiveIntensity: 0.4 }), 0, 9.8, 0, g);
  cyl(1.2, 1.4, 5, dark, 0, 8, -8, g);
  for (const z of [15, -16]) { cyl(2.2, 2.5, 1.6, dark, 0, 4.6, z, g); const b = cyl(0.3, 0.3, 7, dark, 0, 5.4, z + 3.5, g); b.rotation.x = Math.PI / 2; }
  const dish = new THREE.Group(); dish.position.set(0, 12.2, 0); g.add(dish);
  box(5, 1.6, 0.5, M(0xd1d5db), 0, 0, 0, dish);
  g.userData.dish = dish;
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.6, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff2020 })); lamp.position.set(0, 13.6, 0); g.add(lamp); g.userData.lamp = lamp;
  const coneG = new THREE.Group(); g.add(coneG);
  const cg = new THREE.ConeGeometry(72, 240, 28, 1, true); cg.translate(0, -120, 0); cg.rotateX(-Math.PI / 2);
  const cone = new THREE.Mesh(cg, new THREE.MeshBasicMaterial({ color: 0xff2a2a, transparent: true, opacity: 0.17, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
  cone.position.y = 3; cone.scale.y = 0.07; coneG.add(cone);
  g.userData.cone = coneG; g.userData.coneMesh = cone;
  g.scale.setScalar(1.5);
  return g;
}

function buildHeli() {
  const g = new THREE.Group();
  const body = M(0x37474f), dark = M(0x111827);
  const b = new THREE.Mesh(new THREE.SphereGeometry(2.2, 12, 10), body); b.scale.set(1, 0.9, 1.8); g.add(b);
  box(0.6, 0.6, 6, body, 0, 0.4, -4.5, g);
  box(0.2, 1.6, 1.4, body, 0, 1.2, -7.2, g);
  const rotor = new THREE.Group(); rotor.position.y = 2.4; g.add(rotor);
  box(13, 0.15, 0.7, dark, 0, 0, 0, rotor); box(0.7, 0.15, 13, dark, 0, 0, 0, rotor);
  g.userData.rotor = rotor;
  const cock = new THREE.Mesh(new THREE.SphereGeometry(1.3, 10, 8), M(0x7dd3fc, { emissive: 0x0ea5e9, emissiveIntensity: 0.3 })); cock.position.set(0, 0.3, 2.2); cock.scale.z = 1.2; g.add(cock);
  const rl = new THREE.Mesh(new THREE.SphereGeometry(0.4, 6, 6), new THREE.MeshBasicMaterial({ color: 0xff3030 })); rl.position.set(0, -1.8, 0); g.add(rl);
  return g;
}
function buildJet() {
  const g = new THREE.Group();
  const body = M(0x4b5563), dark = M(0x1f2937);
  const f = new THREE.Mesh(new THREE.ConeGeometry(1.3, 11, 8), body); f.rotation.x = Math.PI / 2; g.add(f);
  box(12, 0.3, 3.2, dark, 0, 0, -1.5, g);
  box(0.3, 2.2, 2.2, dark, 0, 1.1, -4.2, g);
  box(4.5, 0.25, 1.6, dark, 0, 0.2, -4.4, g);
  const fl = new THREE.Mesh(new THREE.ConeGeometry(0.8, 3, 8), new THREE.MeshBasicMaterial({ color: 0xff8a3d, transparent: true, opacity: 0.8 })); fl.rotation.x = -Math.PI / 2; fl.position.z = -6.5; g.add(fl);
  return g;
}

function palm(parent, x, z, s) {
  const t = cyl(0.35 * s, 0.55 * s, 7 * s, M(0x8d6e63), x, 3.5 * s, z, parent, 7); t.rotation.z = 0.12;
  for (let i = 0; i < 6; i++) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.9 * s, 0.15 * s, 4.5 * s), M(0x2e9d3a)); l.position.set(x + 0.8 * s, 7 * s, z); l.rotation.y = i * Math.PI / 3; l.rotation.x = 0.35; l.translateZ(2 * s); parent.add(l); }
}
function buildIsland(isl, sea) {
  const g = new THREE.Group(); g.position.set(isl.x, 0, isl.z);
  const sandM = M(sea.sand), grassM = M(sea.isl);
  cyl(isl.r, isl.r * 1.25, 5, sandM, 0, -1.2, 0, g, 22);
  cyl(isl.r * 0.78, isl.r * 0.95, 4, grassM, 0, 2.2, 0, g, 22);
  if (isl.cliff) { const c = new THREE.Mesh(new THREE.ConeGeometry(isl.r * 0.45, 26, 7), M(sea.lava ? 0x2a1f1f : 0x6b6b6b)); c.position.set(isl.r * 0.15, 14, -isl.r * 0.1); g.add(c); if (sea.lava) { const lv = new THREE.Mesh(new THREE.ConeGeometry(isl.r * 0.14, 4, 7), new THREE.MeshBasicMaterial({ color: 0xff5722 })); lv.position.set(isl.r * 0.15, 26, -isl.r * 0.1); g.add(lv); } }
  if (sea.snow) { for (let i = 0; i < 4; i++) { const a = i * 1.7; const ic = new THREE.Mesh(new THREE.ConeGeometry(4 + i, 10 + i * 3, 6), M(0xdff4ff, { roughness: 0.2 })); ic.position.set(Math.cos(a) * isl.r * 0.4, 8, Math.sin(a) * isl.r * 0.4); g.add(ic); } }
  else for (let i = 0; i < 5; i++) { const a = i * 1.3 + isl.x * 0.01; palm(g, Math.cos(a) * isl.r * 0.45, Math.sin(a) * isl.r * 0.45, 0.9 + (i % 3) * 0.2); }
  const fire = new THREE.Mesh(new THREE.ConeGeometry(1.2, 3, 7), new THREE.MeshBasicMaterial({ color: 0xffa726 })); fire.position.set(-isl.r * 0.3, 5.5, isl.r * 0.3); g.add(fire); g.userData.fire = fire;
  const fl = new THREE.PointLight(0xffa040, 30, 60); fl.position.copy(fire.position); g.add(fl);
  for (let i = 0; i < 2; i++) { const p = new THREE.Group(); p.position.set(-isl.r * 0.3 + 3 + i * 2.2, 4.2, isl.r * 0.45); g.add(p); cyl(0.5, 0.6, 2.2, M(i ? 0xe53935 : 0x1e88e5), 0, 1.1, 0, p, 8); const hd = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 8), M(0xffcc99)); hd.position.y = 2.6; p.add(hd); const arm = box(0.3, 1.6, 0.3, M(0xffcc99), 0.7, 2.4, 0, p); arm.rotation.z = -0.5; p.userData.arm = arm; g.userData['sv' + i] = p; }
  const dock = new THREE.Group(); dock.rotation.y = isl.dockA; g.add(dock);
  const wood = M(0x8b5a2b);
  box(5, 0.6, isl.r * 0.9, wood, 0, 2.2, isl.r * 0.95, dock);
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) cyl(0.35, 0.35, 5, wood, s * 2.2, 0.5, isl.r * 0.6 + k * isl.r * 0.22, dock, 6);
  const glow = new THREE.Mesh(new THREE.TorusGeometry(4.5, 0.45, 8, 24), new THREE.MeshBasicMaterial({ color: 0x7dffb2 })); glow.rotation.x = Math.PI / 2; glow.position.set(0, 2.8, isl.r * 1.35); dock.add(glow);
  const gl = new THREE.PointLight(0x7dffb2, 25, 70); gl.position.set(0, 6, isl.r * 1.35); dock.add(gl);
  g.userData.glow = glow;
  isl.dockX = isl.x + Math.sin(isl.dockA) * isl.r * 1.35; isl.dockZ = isl.z + Math.cos(isl.dockA) * isl.r * 1.35;
  scene.add(g); return g;
}
function buildHarbor(sea) {
  const g = new THREE.Group(); const H = WORLD.harbor; g.position.set(H.x, 0, H.z);
  cyl(150, 175, 8, M(sea.snow ? 0xdde8f0 : 0x4c8a3f), 0, -2, 70, g, 30);
  for (const s of [-1, 1]) box(10, 2, 90, M(0x8b5a2b), s * 55, 1.5, -40, g);
  const lh = new THREE.Group(); lh.position.set(0, 2, 60); g.add(lh);
  for (let i = 0; i < 6; i++) cyl(9 - i * 0.6, 9.6 - i * 0.6, 7, M(i % 2 ? 0xe53935 : 0xffffff), 0, 3.5 + i * 7, 0, lh, 18);
  cyl(7, 7, 6, M(0xfff3c4, { emissive: 0xffd54a, emissiveIntensity: 1.2 }), 0, 45, 0, lh, 14);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(8, 7, 14), M(0xb71c1c)); roof.position.y = 51.5; lh.add(roof);
  const beam = new THREE.Group(); beam.position.y = 45; lh.add(beam);
  const bg = new THREE.ConeGeometry(26, 520, 20, 1, true); bg.translate(0, -260, 0); bg.rotateX(Math.PI / 2);
  bm_add(beam, bg);
  const pl = new THREE.PointLight(0xffd54a, 400, 600); pl.position.y = 45; lh.add(pl);
  g.userData.beam = beam;
  for (let i = 0; i < 8; i++) box(12, 8 + (i % 3) * 5, 12, M([0xffcc80, 0x90caf9, 0xef9a9a, 0xfff59d][i % 4]), -90 + i * 26, 6 + (i % 3) * 2.5, 110 + (i % 2) * 20, g);
  for (const s of [-1, 1]) cyl(1.2, 1.2, 26, M(0xffd54a), s * 50, 13, -80, g, 8);
  box(104, 4, 2, M(0xffd54a, { emissive: 0xffa000, emissiveIntensity: 0.6 }), 0, 25, -80, g);
  scene.add(g); return g;
}
function bm_add(beam, bg) { const bm = new THREE.Mesh(bg, new THREE.MeshBasicMaterial({ color: 0xffd54a, transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); beam.add(bm); }

let islandMeshes = [], harborMesh = null, decor = [];
function clearWorldMeshes() { for (const m of islandMeshes) scene.remove(m); for (const m of decor) scene.remove(m); if (harborMesh) scene.remove(harborMesh); islandMeshes = []; decor = []; harborMesh = null; }
function layoutWorld() {
  SEED = 777 + S.sea * 31;
  WORLD.islands = [];
  const spots = [[-330, -720], [360, -470], [-420, -120], [400, 160], [-300, 470], [330, 760]];
  spots.forEach((p, i) => {
    const x = p[0] + (rnd() - 0.5) * 80, z = p[1] + (rnd() - 0.5) * 80;
    const isl = { x, z, r: 42 + rnd() * 16, cliff: i % 2 === 0, used: false, idx: i };
    isl.dockA = Math.atan2(-Math.sign(x || 1), 0);
    WORLD.islands.push(isl);
  });
}
function buildWorldMeshes() {
  clearWorldMeshes();
  const sea = SEAS[S.sea];
  layoutWorld();
  for (const isl of WORLD.islands) islandMeshes.push(buildIsland(isl, sea));
  harborMesh = buildHarbor(sea);
  SEED = 99 + S.sea;
  for (let i = 0; i < 40; i++) {
    const x = (rnd() - 0.5) * 2200, z = (rnd() - 0.5) * 2300;
    if (Math.abs(x) < 140 && Math.abs(z) < 1100) continue;
    let m;
    if (sea.snow) { m = new THREE.Mesh(new THREE.DodecahedronGeometry(6 + rnd() * 10, 0), M(0xe6f6ff, { roughness: 0.25 })); m.position.set(x, 1, z); }
    else if (sea.lava) { m = new THREE.Mesh(new THREE.ConeGeometry(5 + rnd() * 8, 12 + rnd() * 16, 6), M(0x2b2020)); m.position.set(x, 3, z); }
    else { m = new THREE.Mesh(new THREE.DodecahedronGeometry(4 + rnd() * 7, 0), M(0x555a60)); m.position.set(x, 0, z); }
    scene.add(m); decor.push(m);
  }
  applySeaLook();
}
function applySeaLook() {
  const sea = SEAS[S.sea];
  skyMat.uniforms.top.value.set(sea.sky); skyMat.uniforms.bot.value.set(sea.fog);
  scene.fog.color.set(sea.fog); oceanU.uFogColor.value.set(sea.fog);
  oceanU.uDeep.value.set(sea.deep); oceanU.uShallow.value.set(sea.shallow); oceanU.uFoam.value.set(sea.foam);
  oceanU.uAmp.value = sea.wave;
  hemi.color.set(sea.amb); sun.color.set(sea.sun); sun.intensity = 0.6 + sea.light; hemi.intensity = 0.6 + sea.light * 0.8;
  pMat.color.set(sea.snow ? 0xffffff : 0xbcd4ee); pMat.size = sea.snow ? 1.8 : 0.9; pMat.opacity = sea.snow ? 0.85 : 0.55;
  precip.visible = sea.rain > 0 || sea.snow;
}

// ---------- visible giant rogue-wave crests (curling wall of water + foam lip) ----------
const crestGeo = (() => {
  const g = new THREE.PlaneGeometry(1, 1, 40, 6); // x along crest, y up the face
  return g;
})();
function buildCrest() {
  const grp = new THREE.Group();
  const face = new THREE.Mesh(crestGeo.clone(), new THREE.MeshBasicMaterial({ color: 0x2f6f8f, transparent: true, opacity: 0.82, side: THREE.DoubleSide, depthWrite: false }));
  const foam = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 40, 1), new THREE.MeshBasicMaterial({ color: 0xf4fbff, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }));
  face.geometry.userData.uv0 = Float32Array.from(face.geometry.attributes.position.array); foam.geometry.userData.uv0 = Float32Array.from(foam.geometry.attributes.position.array);
  grp.add(face); grp.add(foam); grp.userData.face = face; grp.userData.foam = foam;
  grp.visible = false; scene.add(grp); return grp;
}
const crestMeshes = [];
function updateCrests() {
  while (crestMeshes.length < MAXR) crestMeshes.push(buildCrest());
  const sea = SEAS[S.sea];
  for (let i = 0; i < MAXR; i++) {
    const r = ROGUES[i], m = crestMeshes[i];
    if (!r || !r.active) { m.visible = false; continue; }
    m.visible = true;
    const H = r.h * 1.35 * r.str, LEN = 520;
    m.position.set(r.x, 0, r.z);
    m.rotation.y = Math.atan2(r.dx, r.dz);
    const pos = m.userData.face.geometry.attributes.position, o0 = m.userData.face.geometry.userData.uv0;
    for (let k = 0; k < pos.count; k++) {
      const u = o0[k * 3], v = o0[k * 3 + 1] + 0.5; // v 0..1 bottom->top
      const taper = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u) * 2, 3)), 0.5);
      const curl = Math.sin(v * Math.PI * 0.5);
      pos.setXYZ(k, u * LEN, v * H * taper + swellH(r.x, r.z, oceanU.uTime.value) * 0.5, -curl * H * 0.35 * taper + v * 2);
    }
    pos.needsUpdate = true;
    m.userData.face.material.color.set(sea.shallow).lerp(new THREE.Color(0xffffff), 0.15);
    m.userData.face.material.opacity = 0.85 * r.str;
    const fp = m.userData.foam.geometry.attributes.position, f0 = m.userData.foam.geometry.userData.uv0;
    for (let k = 0; k < fp.count; k++) {
      const u = f0[k * 3], v = f0[k * 3 + 1] + 0.5;
      const taper = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u) * 2, 3)), 0.5);
      fp.setXYZ(k, u * LEN, (0.82 + v * 0.22) * H * taper + swellH(r.x, r.z, oceanU.uTime.value) * 0.5, -H * 0.35 * taper - v * 3 + 2);
    }
    fp.needsUpdate = true;
    m.userData.foam.material.opacity = 0.92 * r.str;
  }
}
