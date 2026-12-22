import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const COLS = 5;
const ROWS = 3;
const KEY_COUNT = COLS * ROWS;

const KEY_SIZE = 0.68;
const KEY_GAP = 0.14;
const GRID_W = COLS * KEY_SIZE + (COLS - 1) * KEY_GAP;
const GRID_H = ROWS * KEY_SIZE + (ROWS - 1) * KEY_GAP;

const BODY_W = GRID_W + 0.64;
const BODY_H = GRID_H + 0.72;
const BODY_D = 0.42;
const DECK_TILT_RAD = -0.54; // ~31 deg backward tilt on the 293V3 stand

const TEX_SIZE = 256;

function createDarkStudioEnvironment(renderer) {
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x06080c);

  // Overhead main softbox (gives crisp diagonal specular sheen across glass keycaps)
  const topBox = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 5),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 2.5, 2.7), side: THREE.DoubleSide }),
  );
  topBox.position.set(1.5, 7.5, 3.5);
  topBox.rotation.x = Math.PI / 2.4;
  topBox.rotation.z = -0.22;
  envScene.add(topBox);

  // Left cool rim strip (catches left-side keycap bevels and bezel chamfer)
  const leftStrip = new THREE.Mesh(
    new THREE.PlaneGeometry(3, 12),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(1.2, 1.5, 2.2), side: THREE.DoubleSide }),
  );
  leftStrip.position.set(-9, 3, 2);
  leftStrip.rotation.y = Math.PI / 2.3;
  envScene.add(leftStrip);

  // Right warm accent strip (subtle reflection on right edge of glass caps)
  const rightStrip = new THREE.Mesh(
    new THREE.PlaneGeometry(2.5, 10),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.35, 1.2), side: THREE.DoubleSide }),
  );
  rightStrip.position.set(9.5, 2, 3);
  rightStrip.rotation.y = -Math.PI / 2.3;
  envScene.add(rightStrip);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(envScene, 0.04).texture;
  pmrem.dispose();
  for (const mesh of [topBox, leftStrip, rightStrip]) {
    mesh.geometry.dispose();
    mesh.material.dispose();
  }
  return envTex;
}

function createKeyTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = TEX_SIZE;
  canvas.height = TEX_SIZE;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#090b0e';
  ctx.fillRect(0, 0, TEX_SIZE, TEX_SIZE);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  return { canvas, ctx, texture };
}

function drawSvgToCanvas(svg, ctx, texture, token, getToken) {
  const img = new Image();
  img.decoding = 'async';
  img.onload = () => {
    if (getToken() !== token) return;
    ctx.clearRect(0, 0, TEX_SIZE, TEX_SIZE);
    ctx.fillStyle = '#07090d';
    ctx.fillRect(0, 0, TEX_SIZE, TEX_SIZE);
    ctx.drawImage(img, 0, 0, TEX_SIZE, TEX_SIZE);
    texture.needsUpdate = true;
  };
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function createDeck3D(container, options = {}) {
  const { onKeyPress = () => {}, reducedMotion = false } = options;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
  } catch {
    return null;
  }

  const gl = renderer.getContext();
  if (!gl) {
    renderer.dispose();
    return null;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();

  const envTex = createDarkStudioEnvironment(renderer);
  scene.environment = envTex;

  const camera = new THREE.PerspectiveCamera(30, 16 / 11, 0.1, 40);
  camera.position.set(1.95, 1.75, 6.75);
  const lookTarget = new THREE.Vector3(0, -0.14, 0);
  camera.lookAt(lookTarget);

  // Studio lighting
  const ambient = new THREE.AmbientLight(0xcbd5e1, 0.35);
  scene.add(ambient);

  const keyLight = new THREE.DirectionalLight(0xfff7ed, 1.75);
  keyLight.position.set(3.8, 6.2, 4.8);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.near = 1;
  keyLight.shadow.camera.far = 18;
  keyLight.shadow.camera.left = -4.5;
  keyLight.shadow.camera.right = 4.5;
  keyLight.shadow.camera.top = 4.5;
  keyLight.shadow.camera.bottom = -4.5;
  keyLight.shadow.bias = -0.0008;
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0x93c5fd, 1.45);
  rimLight.position.set(-4.6, 3.8, -2.8);
  scene.add(rimLight);

  const frontFill = new THREE.DirectionalLight(0x94a3b8, 0.55);
  frontFill.position.set(0.4, -1.2, 4.5);
  scene.add(frontFill);

  // Desk contact shadow plane
  const deskGeo = new THREE.PlaneGeometry(20, 20);
  const deskMat = new THREE.ShadowMaterial({ opacity: 0.55 });
  const desk = new THREE.Mesh(deskGeo, deskMat);
  desk.rotation.x = -Math.PI / 2;
  desk.position.y = -1.42;
  desk.receiveShadow = true;
  scene.add(desk);

  // Root orbit group
  const deckRig = new THREE.Group();
  scene.add(deckRig);

  // Angled 293V3 enclosure group
  const bodyGroup = new THREE.Group();
  bodyGroup.rotation.x = DECK_TILT_RAD;
  bodyGroup.position.set(0, 0.12, 0.12);
  deckRig.add(bodyGroup);

  // Materials
  const chassisMat = new THREE.MeshStandardMaterial({
    color: 0x161a23,
    roughness: 0.5,
    metalness: 0.28,
  });

  const bezelLipMat = new THREE.MeshStandardMaterial({
    color: 0x262e3d,
    roughness: 0.32,
    metalness: 0.55,
  });

  const recessMat = new THREE.MeshStandardMaterial({
    color: 0x06080c,
    roughness: 0.78,
    metalness: 0.08,
  });

  const standMat = new THREE.MeshStandardMaterial({
    color: 0x11151d,
    roughness: 0.58,
    metalness: 0.22,
  });

  // Crystal-clear PBR glass keycap: optical clearcoat + dark-studio specular bevels
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xe8f1ff,
    transparent: true,
    opacity: 0.17,
    ior: 1.52,
    reflectivity: 1.0,
    roughness: 0.04,
    metalness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.025,
    envMapIntensity: 2.35,
    specularIntensity: 1.0,
    depthWrite: false,
  });

  // Subtle side-wall edge refraction ring inside each glass cap
  const glassRimMat = new THREE.MeshPhysicalMaterial({
    color: 0x94a3b8,
    transparent: true,
    opacity: 0.22,
    roughness: 0.12,
    metalness: 0.15,
    clearcoat: 1.0,
    depthWrite: false,
  });

  // Main rounded enclosure
  const chassisGeo = new RoundedBoxGeometry(BODY_W, BODY_H, BODY_D, 5, 0.14);
  const chassis = new THREE.Mesh(chassisGeo, chassisMat);
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  bodyGroup.add(chassis);

  // Subtle metallic front chamfer ring
  const lipGeo = new RoundedBoxGeometry(BODY_W - 0.1, BODY_H - 0.1, 0.06, 4, 0.11);
  const lip = new THREE.Mesh(lipGeo, bezelLipMat);
  lip.position.z = BODY_D / 2 - 0.015;
  bodyGroup.add(lip);

  // Dark recessed key deck bed
  const bedGeo = new RoundedBoxGeometry(GRID_W + 0.18, GRID_H + 0.18, 0.08, 3, 0.06);
  const bed = new THREE.Mesh(bedGeo, recessMat);
  bed.position.set(0, 0.04, BODY_D / 2 + 0.004);
  bodyGroup.add(bed);

  // Subtle bottom chin accent bar (293V3 front trim)
  const chinGeo = new RoundedBoxGeometry(0.92, 0.03, 0.02, 2, 0.01);
  const chin = new THREE.Mesh(chinGeo, bezelLipMat);
  chin.position.set(0, -BODY_H / 2 + 0.16, BODY_D / 2 + 0.014);
  bodyGroup.add(chin);

  // Detachable angled rear stand (world-aligned below the tilted body)
  const standGroup = new THREE.Group();
  deckRig.add(standGroup);

  const standBaseGeo = new RoundedBoxGeometry(BODY_W * 0.72, 0.12, 1.9, 3, 0.045);
  const standBase = new THREE.Mesh(standBaseGeo, standMat);
  standBase.position.set(0, -1.34, -0.34);
  standBase.castShadow = true;
  standBase.receiveShadow = true;
  standGroup.add(standBase);

  const standSpineGeo = new RoundedBoxGeometry(BODY_W * 0.56, 1.32, 0.24, 3, 0.05);
  const standSpine = new THREE.Mesh(standSpineGeo, standMat);
  standSpine.position.set(0, -0.7, -0.62);
  standSpine.rotation.x = 0.28;
  standSpine.castShadow = true;
  standSpine.receiveShadow = true;
  standGroup.add(standSpine);

  // Shared key geometries
  const wellGeo = new RoundedBoxGeometry(KEY_SIZE + 0.045, KEY_SIZE + 0.045, 0.05, 2, 0.04);
  const skirtGeo = new RoundedBoxGeometry(KEY_SIZE - 0.035, KEY_SIZE - 0.035, 0.12, 3, 0.05);
  const screenGeo = new THREE.PlaneGeometry(KEY_SIZE - 0.075, KEY_SIZE - 0.075);
  const capGeo = new RoundedBoxGeometry(KEY_SIZE, KEY_SIZE, 0.15, 5, 0.072);
  const rimBoxGeo = new THREE.BoxGeometry(KEY_SIZE - 0.04, KEY_SIZE - 0.04, 0.09);
  const rimGeo = new THREE.EdgesGeometry(rimBoxGeo);
  rimBoxGeo.dispose();

  const maxAnisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
  const keys = [];
  const hitMeshes = [];

  for (let i = 0; i < KEY_COUNT; i += 1) {
    const col = i % COLS;
    const row = Math.floor(i / COLS);
    const x = -GRID_W / 2 + KEY_SIZE / 2 + col * (KEY_SIZE + KEY_GAP);
    const y = GRID_H / 2 - KEY_SIZE / 2 - row * (KEY_SIZE + KEY_GAP) + 0.04;

    // Stationary well pocket
    const well = new THREE.Mesh(wellGeo, recessMat);
    well.position.set(x, y, BODY_D / 2 + 0.02);
    bodyGroup.add(well);

    // Moving key assembly
    const keyGroup = new THREE.Group();
    const restZ = BODY_D / 2 + 0.08;
    keyGroup.position.set(x, y, restZ);
    bodyGroup.add(keyGroup);

    const skirt = new THREE.Mesh(skirtGeo, chassisMat);
    skirt.position.z = -0.025;
    keyGroup.add(skirt);

    const { canvas, ctx, texture } = createKeyTexture();
    texture.anisotropy = maxAnisotropy;

    const screenMat = new THREE.MeshStandardMaterial({
      map: texture,
      emissive: 0xffffff,
      emissiveMap: texture,
      emissiveIntensity: 1.05,
      roughness: 0.28,
      metalness: 0.0,
    });

    const screen = new THREE.Mesh(screenGeo, screenMat);
    screen.position.z = 0.04;
    keyGroup.add(screen);

    const rim = new THREE.LineSegments(rimGeo, glassRimMat);
    rim.position.z = 0.08;
    keyGroup.add(rim);

    const cap = new THREE.Mesh(capGeo, glassMat);
    cap.position.z = 0.095;
    cap.renderOrder = 2;
    cap.userData.keyIndex = i;
    keyGroup.add(cap);

    hitMeshes.push(cap);
    keys.push({
      index: i,
      group: keyGroup,
      restZ,
      depth: 0,
      targetDepth: 0,
      canvas,
      ctx,
      texture,
      screenMat,
      lastSvg: '',
      token: 0,
    });
  }

  let isReducedMotion = Boolean(reducedMotion);
  let disposed = false;
  let animFrameId = 0;

  // Orbit & pointer state
  let targetYaw = -0.22;
  let targetPitch = 0.02;
  let currentYaw = targetYaw;
  let currentPitch = targetPitch;
  let hoverYaw = 0;
  let hoverPitch = 0;

  let dragging = false;
  let dragMoved = false;
  let pointerDownTime = 0;
  let pointerDownX = 0;
  let pointerDownY = 0;
  let lastPointerX = 0;
  let lastPointerY = 0;
  let hoveredKey = -1;

  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();

  function pickKey(clientX, clientY) {
    const rect = renderer.domElement.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return -1;
    ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObjects(hitMeshes, false);
    if (hits.length === 0) return -1;
    return hits[0].object.userData.keyIndex ?? -1;
  }

  function triggerKeyPress(index) {
    const key = keys[index];
    if (!key) return;
    key.targetDepth = 0.072;
    setTimeout(() => {
      if (!disposed) key.targetDepth = 0;
    }, 135);
  }

  function onPointerDown(e) {
    if (e.button !== 0) return;
    dragging = true;
    dragMoved = false;
    pointerDownTime = performance.now();
    pointerDownX = e.clientX;
    pointerDownY = e.clientY;
    lastPointerX = e.clientX;
    lastPointerY = e.clientY;
    renderer.domElement.setPointerCapture?.(e.pointerId);
  }

  function onPointerMove(e) {
    const rect = renderer.domElement.getBoundingClientRect();
    if (dragging) {
      const dx = e.clientX - lastPointerX;
      const dy = e.clientY - lastPointerY;
      lastPointerX = e.clientX;
      lastPointerY = e.clientY;
      if (Math.hypot(e.clientX - pointerDownX, e.clientY - pointerDownY) > 5) {
        dragMoved = true;
      }
      targetYaw = THREE.MathUtils.clamp(targetYaw + dx * 0.0065, -0.62, 0.52);
      targetPitch = THREE.MathUtils.clamp(targetPitch + dy * 0.0045, -0.26, 0.28);
      return;
    }

    if (rect.width > 0 && rect.height > 0 && !isReducedMotion) {
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
      hoverYaw = nx * 0.055;
      hoverPitch = ny * 0.03;
    }

    const hit = pickKey(e.clientX, e.clientY);
    if (hit !== hoveredKey) {
      hoveredKey = hit;
      renderer.domElement.style.cursor = hit >= 0 ? 'pointer' : 'grab';
    }
  }

  function onPointerUp(e) {
    if (!dragging) return;
    dragging = false;
    renderer.domElement.releasePointerCapture?.(e.pointerId);
    if (!dragMoved) {
      const hit = pickKey(e.clientX, e.clientY);
      if (hit >= 0) {
        const longPress = performance.now() - pointerDownTime >= 420;
        triggerKeyPress(hit);
        onKeyPress(hit, { longPress });
      }
    }
  }

  function onPointerCancel(e) {
    if (!dragging) return;
    dragging = false;
    dragMoved = false;
    renderer.domElement.releasePointerCapture?.(e.pointerId);
  }

  function onPointerLeave() {
    hoverYaw = 0;
    hoverPitch = 0;
    hoveredKey = -1;
    if (!dragging) renderer.domElement.style.cursor = 'grab';
  }

  renderer.domElement.addEventListener('pointerdown', onPointerDown);
  renderer.domElement.addEventListener('pointermove', onPointerMove);
  renderer.domElement.addEventListener('pointerup', onPointerUp);
  renderer.domElement.addEventListener('pointercancel', onPointerCancel);
  renderer.domElement.addEventListener('pointerleave', onPointerLeave);

  function resize() {
    if (disposed) return;
    const width = container.clientWidth || 640;
    const height = container.clientHeight || 440;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
  }

  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(container);
  resize();

  const clock = new THREE.Clock();

  function animate() {
    if (disposed) return;
    animFrameId = requestAnimationFrame(animate);
    if (document.hidden) return;

    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;

    const idleYaw = isReducedMotion || dragging ? 0 : Math.sin(t * 0.45) * 0.025;
    const idlePitch = isReducedMotion || dragging ? 0 : Math.cos(t * 0.35) * 0.01;

    const goalYaw = targetYaw + hoverYaw + idleYaw;
    const goalPitch = targetPitch + hoverPitch + idlePitch;

    const damp = 1 - Math.exp(-8 * dt);
    currentYaw += (goalYaw - currentYaw) * damp;
    currentPitch += (goalPitch - currentPitch) * damp;

    deckRig.rotation.y = currentYaw;
    deckRig.rotation.x = currentPitch;

    const keyDamp = 1 - Math.exp(-22 * dt);
    for (let i = 0; i < keys.length; i += 1) {
      const key = keys[i];
      key.depth += (key.targetDepth - key.depth) * keyDamp;
      key.group.position.z = key.restZ - key.depth;

      const targetEmissive = hoveredKey === i ? 1.25 : 1.04;
      key.screenMat.emissiveIntensity +=
        (targetEmissive - key.screenMat.emissiveIntensity) * keyDamp;
    }

    renderer.render(scene, camera);
  }

  animate();

  return {
    setKeys(svgs) {
      for (let i = 0; i < KEY_COUNT; i += 1) {
        const key = keys[i];
        const svg = svgs[i];
        if (!svg || svg === key.lastSvg) continue;
        key.lastSvg = svg;
        key.token += 1;
        const expected = key.token;
        drawSvgToCanvas(svg, key.ctx, key.texture, expected, () => key.token);
      }
    },
    pressKey(index) {
      triggerKeyPress(index);
    },
    setReducedMotion(flag) {
      isReducedMotion = Boolean(flag);
      if (isReducedMotion) {
        hoverYaw = 0;
        hoverPitch = 0;
      }
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(animFrameId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointercancel', onPointerCancel);
      renderer.domElement.removeEventListener('pointerleave', onPointerLeave);
      for (const k of keys) {
        k.texture.dispose();
        k.screenMat.dispose();
      }
      for (const geo of [
        deskGeo,
        chassisGeo,
        lipGeo,
        bedGeo,
        chinGeo,
        standBaseGeo,
        standSpineGeo,
        wellGeo,
        skirtGeo,
        screenGeo,
        capGeo,
        rimGeo,
      ]) {
        geo.dispose();
      }
      for (const mat of [
        deskMat,
        chassisMat,
        bezelLipMat,
        recessMat,
        standMat,
        glassMat,
        glassRimMat,
      ]) {
        mat.dispose();
      }
      envTex.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
