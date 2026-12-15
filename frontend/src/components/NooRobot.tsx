import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { RobotState } from '../types/noolan';

interface NooRobotProps {
  state?: RobotState;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  reducedMotion?: boolean;
  waveOnNear?: boolean;
  interactive?: boolean;
  className?: string;
  onClick?: () => void;
}

const SIZE_MAP = {
  sm: { width: 88, height: 88 },
  md: { width: 180, height: 180 },
  lg: { width: 290, height: 290 },
  xl: { width: 380, height: 380 },
};

function createRoundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const shape = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  shape.moveTo(x + r, y);
  shape.lineTo(x + w - r, y);
  shape.quadraticCurveTo(x + w, y, x + w, y + r);
  shape.lineTo(x + w, y + h - r);
  shape.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  shape.lineTo(x + r, y + h);
  shape.quadraticCurveTo(x, y + h, x, y + h - r);
  shape.lineTo(x, y + r);
  shape.quadraticCurveTo(x, y, x + r, y);
  return shape;
}

function StaticNooFallback({
  size,
  state,
}: {
  size: 'sm' | 'md' | 'lg' | 'xl';
  state: RobotState;
}) {
  const dims = SIZE_MAP[size];
  const eyeColor = state === 'error' ? '#FF4D4D' : '#00FF9C';
  const antennaColor =
    state === 'error' ? '#FF4D4D' : state === 'thinking' ? '#38BDF8' : '#00FF9C';

  return (
    <div
      style={{ width: dims.width, height: dims.height }}
      className="flex items-center justify-center select-none"
      aria-label="Noo AI robot companion"
    >
      <svg
        viewBox="0 0 200 220"
        className="w-full h-full drop-shadow-[0_0_24px_rgba(0,255,156,0.18)]"
      >
        {/* Blue hover ring */}
        <ellipse
          cx="100"
          cy="196"
          rx="54"
          ry="11"
          fill="none"
          stroke="#38BDF8"
          strokeWidth="4"
          opacity="0.85"
        />
        <ellipse
          cx="100"
          cy="196"
          rx="36"
          ry="6"
          fill="none"
          stroke="#38BDF8"
          strokeWidth="2"
          opacity="0.45"
        />
        {/* Antenna */}
        <line x1="100" y1="42" x2="100" y2="20" stroke="#9CA3AF" strokeWidth="4" />
        <circle cx="100" cy="16" r="7" fill={antennaColor} />
        {/* Head */}
        <rect
          x="44"
          y="42"
          width="112"
          height="74"
          rx="20"
          fill="#1B2432"
          stroke="#374151"
          strokeWidth="3"
        />
        {/* Visor */}
        <rect x="56" y="54" width="88" height="50" rx="12" fill="#070B10" stroke="#1F2937" strokeWidth="2" />
        {/* Eyes */}
        <rect x="72" y="68" width="14" height="18" rx="7" fill={eyeColor} />
        <rect x="114" y="68" width="14" height="18" rx="7" fill={eyeColor} />
        {/* Mouth bars */}
        <rect x="82" y="93" width="5" height="5" rx="1.5" fill={eyeColor} opacity="0.8" />
        <rect x="90" y="91" width="5" height="7" rx="1.5" fill={eyeColor} opacity="0.9" />
        <rect x="98" y="90" width="5" height="8" rx="1.5" fill={eyeColor} />
        <rect x="106" y="91" width="5" height="7" rx="1.5" fill={eyeColor} opacity="0.9" />
        <rect x="114" y="93" width="5" height="5" rx="1.5" fill={eyeColor} opacity="0.8" />
        {/* Body */}
        <rect
          x="64"
          y="124"
          width="72"
          height="50"
          rx="16"
          fill="#161E29"
          stroke="#374151"
          strokeWidth="3"
        />
        <rect x="90" y="142" width="20" height="8" rx="4" fill="#00FF9C" opacity="0.7" />
        {/* Floating Hands */}
        <rect x="34" y="132" width="18" height="26" rx="8" fill="#1F2937" stroke="#4B5563" strokeWidth="2" />
        <rect x="148" y="132" width="18" height="26" rx="8" fill="#1F2937" stroke="#4B5563" strokeWidth="2" />
      </svg>
    </div>
  );
}

const _colorTemp = new THREE.Color();

export const NooRobot: React.FC<NooRobotProps> = ({
  state = 'idle',
  size = 'lg',
  reducedMotion = false,
  waveOnNear = false,
  interactive = true,
  className = '',
  onClick,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  // Refs read inside the 60fps animation loop without re-creating the Three.js scene
  const stateRef = useRef<RobotState>(state);
  const reducedMotionRef = useRef<boolean>(reducedMotion);
  const waveOnNearRef = useRef<boolean>(waveOnNear);
  const pointerRef = useRef({ x: 0, y: 0, near: false });
  const spinBoostRef = useRef(0);
  const stateStartTimeRef = useRef(performance.now());
  const prevStateRef = useRef<RobotState>(state);

  useEffect(() => {
    if (prevStateRef.current !== state) {
      prevStateRef.current = state;
      stateStartTimeRef.current = performance.now();
    }
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const syncMotion = () => {
      reducedMotionRef.current = reducedMotion || mediaQuery.matches;
    };
    syncMotion();
    mediaQuery.addEventListener('change', syncMotion);
    return () => mediaQuery.removeEventListener('change', syncMotion);
  }, [reducedMotion]);

  useEffect(() => {
    waveOnNearRef.current = waveOnNear;
  }, [waveOnNear]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    // Probe WebGL availability & software renderer
    let isSoftwareGl = false;
    try {
      const probeCanvas = document.createElement('canvas');
      const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
      if (!gl) {
        setWebglFailed(true);
        return;
      }
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param) || '');
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    } catch {
      setWebglFailed(true);
      return;
    }

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    const width = container.clientWidth || SIZE_MAP[size].width;
    const height = container.clientHeight || SIZE_MAP[size].height;

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = false;
    renderer.setClearColor(0x000000, 0);

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglFailed(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    const scene = new THREE.Scene();
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 100);
    camera.position.set(0, 0.18, 5.4);
    camera.lookAt(0, 0, 0);

    // 3-Point Studio Lighting Rig
    const hemiLight = new THREE.HemisphereLight(0x9be7ff, 0x0a0e14, 0.85);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff5e4, 1.55);
    keyLight.position.set(3.2, 4.5, 4.2);
    scene.add(keyLight);

    const rimLight = new THREE.PointLight(0x00ff9c, 2.2, 10);
    rimLight.position.set(-2.6, 1.8, -1.8);
    scene.add(rimLight);

    const underLight = new THREE.PointLight(0x38bdf8, 1.9, 6);
    underLight.position.set(0, -1.7, 0.6);
    scene.add(underLight);

    // Materials (varied roughness/metalness for PBR depth)
    const chassisMat = new THREE.MeshStandardMaterial({
      color: 0x1c2533,
      metalness: 0.78,
      roughness: 0.24,
    });
    const darkTrimMat = new THREE.MeshStandardMaterial({
      color: 0x0f151e,
      metalness: 0.62,
      roughness: 0.48,
    });
    const accentMetalMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      metalness: 0.88,
      roughness: 0.18,
    });
    const visorMat = new THREE.MeshPhysicalMaterial({
      color: 0x05090f,
      metalness: 0.12,
      roughness: 0.08,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      ior: 1.55,
    });
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0x00ff9c,
      emissive: 0x00ff9c,
      emissiveIntensity: 2.2,
      roughness: 0.15,
      metalness: 0.1,
    });
    const mouthMat = new THREE.MeshStandardMaterial({
      color: 0x00ff9c,
      emissive: 0x00ff9c,
      emissiveIntensity: 1.7,
      roughness: 0.2,
    });
    const antennaOrbMat = new THREE.MeshStandardMaterial({
      color: 0x00ff9c,
      emissive: 0x00ff9c,
      emissiveIntensity: 2.0,
      roughness: 0.15,
    });
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.8,
      roughness: 0.2,
      metalness: 0.4,
      transparent: true,
      opacity: 0.9,
    });
    const holoMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0,
      wireframe: false,
      side: THREE.DoubleSide,
    });
    const holoKeysMat = new THREE.MeshBasicMaterial({
      color: 0x00ff9c,
      transparent: true,
      opacity: 0,
    });

    // Root robot hierarchy
    const robotRoot = new THREE.Group();
    scene.add(robotRoot);

    const bodyTiltGroup = new THREE.Group();
    robotRoot.add(bodyTiltGroup);

    // 1. Compact Body
    const torsoGroup = new THREE.Group();
    torsoGroup.position.set(0, -0.52, 0);
    bodyTiltGroup.add(torsoGroup);

    const torsoShape = createRoundedRectShape(0.92, 0.72, 0.22);
    const torsoGeo = new THREE.ExtrudeGeometry(torsoShape, {
      depth: 0.52,
      bevelEnabled: true,
      bevelSegments: 4,
      steps: 1,
      bevelSize: 0.08,
      bevelThickness: 0.08,
    });
    torsoGeo.center();
    const torsoMesh = new THREE.Mesh(torsoGeo, chassisMat);
    torsoGroup.add(torsoMesh);

    const chestPlateGeo = new THREE.BoxGeometry(0.44, 0.16, 0.06);
    const chestPlate = new THREE.Mesh(chestPlateGeo, darkTrimMat);
    chestPlate.position.set(0, 0.06, 0.34);
    torsoGroup.add(chestPlate);

    const chestCoreGeo = new THREE.BoxGeometry(0.24, 0.055, 0.07);
    const chestCore = new THREE.Mesh(chestCoreGeo, eyeMat);
    chestCore.position.set(0, 0.06, 0.35);
    torsoGroup.add(chestCore);

    const collarGeo = new THREE.CylinderGeometry(0.2, 0.24, 0.14, 24);
    const collarMesh = new THREE.Mesh(collarGeo, accentMetalMat);
    collarMesh.position.set(0, 0.46, 0);
    torsoGroup.add(collarMesh);

    // 2. Rounded Head + Visor + Eyes + Mouth + Antenna
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 0.44, 0);
    bodyTiltGroup.add(headGroup);

    const headShape = createRoundedRectShape(1.42, 0.96, 0.26);
    const headGeo = new THREE.ExtrudeGeometry(headShape, {
      depth: 0.72,
      bevelEnabled: true,
      bevelSegments: 5,
      steps: 1,
      bevelSize: 0.1,
      bevelThickness: 0.1,
    });
    headGeo.center();
    const headMesh = new THREE.Mesh(headGeo, chassisMat);
    headGroup.add(headMesh);

    // Side ear pods
    const earGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.12, 24);
    earGeo.rotateZ(Math.PI / 2);
    const leftEar = new THREE.Mesh(earGeo, accentMetalMat);
    leftEar.position.set(-0.84, 0, 0);
    const rightEar = new THREE.Mesh(earGeo, accentMetalMat);
    rightEar.position.set(0.84, 0, 0);
    headGroup.add(leftEar, rightEar);

    // Dark glass visor
    const visorShape = createRoundedRectShape(1.14, 0.68, 0.16);
    const visorGeo = new THREE.ExtrudeGeometry(visorShape, {
      depth: 0.06,
      bevelEnabled: true,
      bevelSegments: 3,
      steps: 1,
      bevelSize: 0.02,
      bevelThickness: 0.02,
    });
    visorGeo.center();
    const visorMesh = new THREE.Mesh(visorGeo, visorMat);
    visorMesh.position.set(0, 0, 0.45);
    headGroup.add(visorMesh);

    // Glowing eyes
    const eyesGroup = new THREE.Group();
    eyesGroup.position.set(0, 0.07, 0.5);
    headGroup.add(eyesGroup);

    const eyeGeo = new THREE.CapsuleGeometry(0.08, 0.11, 8, 16);
    const leftEye = new THREE.Mesh(eyeGeo, eyeMat);
    leftEye.position.set(-0.24, 0, 0);
    const rightEye = new THREE.Mesh(eyeGeo, eyeMat);
    rightEye.position.set(0.24, 0, 0);
    eyesGroup.add(leftEye, rightEye);

    // Animated mouth audio bars
    const mouthGroup = new THREE.Group();
    mouthGroup.position.set(0, -0.17, 0.5);
    headGroup.add(mouthGroup);
    const mouthBarGeo = new THREE.BoxGeometry(0.055, 0.09, 0.02);
    const mouthBars: THREE.Mesh[] = [];
    for (let i = 0; i < 5; i++) {
      const bar = new THREE.Mesh(mouthBarGeo, mouthMat);
      bar.position.set((i - 2) * 0.09, 0, 0);
      mouthBars.push(bar);
      mouthGroup.add(bar);
    }

    // Antenna
    const antennaGroup = new THREE.Group();
    antennaGroup.position.set(0, 0.58, 0);
    headGroup.add(antennaGroup);

    const stalkGeo = new THREE.CylinderGeometry(0.028, 0.04, 0.28, 16);
    const stalkMesh = new THREE.Mesh(stalkGeo, accentMetalMat);
    stalkMesh.position.set(0, 0.14, 0);
    antennaGroup.add(stalkMesh);

    const orbGeo = new THREE.SphereGeometry(0.095, 24, 24);
    const orbMesh = new THREE.Mesh(orbGeo, antennaOrbMat);
    orbMesh.position.set(0, 0.31, 0);
    antennaGroup.add(orbMesh);

    // 3. Two Floating Hands
    const createHand = (side: -1 | 1) => {
      const hand = new THREE.Group();
      const palmGeo = new THREE.CapsuleGeometry(0.11, 0.14, 6, 14);
      const palm = new THREE.Mesh(palmGeo, chassisMat);
      hand.add(palm);

      const trimGeo = new THREE.BoxGeometry(0.14, 0.12, 0.08);
      const trim = new THREE.Mesh(trimGeo, accentMetalMat);
      trim.position.set(side * -0.02, 0.01, 0.08);
      hand.add(trim);

      const knuckleGeo = new THREE.BoxGeometry(0.08, 0.03, 0.03);
      const knuckle = new THREE.Mesh(knuckleGeo, eyeMat);
      knuckle.position.set(0, 0.04, 0.12);
      hand.add(knuckle);

      return hand;
    };

    const leftHand = createHand(-1);
    leftHand.position.set(-0.92, -0.48, 0.14);
    const rightHand = createHand(1);
    rightHand.position.set(0.92, -0.48, 0.14);
    bodyTiltGroup.add(leftHand, rightHand);

    // 4. Holographic Keyboard (for thinking state)
    const holoGroup = new THREE.Group();
    holoGroup.position.set(0, -0.82, 0.72);
    holoGroup.rotation.x = -0.35;
    bodyTiltGroup.add(holoGroup);

    const holoBaseGeo = new THREE.PlaneGeometry(1.15, 0.42);
    const holoBase = new THREE.Mesh(holoBaseGeo, holoMat);
    holoGroup.add(holoBase);

    const holoKeyGeo = new THREE.PlaneGeometry(0.09, 0.06);
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 8; c++) {
        const key = new THREE.Mesh(holoKeyGeo, holoKeysMat);
        key.position.set((c - 3.5) * 0.12, (r - 1) * 0.11, 0.01);
        holoGroup.add(key);
      }
    }

    // 5. Blue Hover Ring under Noo
    const ringGroup = new THREE.Group();
    ringGroup.position.set(0, -1.28, 0);
    robotRoot.add(ringGroup);

    const outerRingGeo = new THREE.TorusGeometry(0.72, 0.032, 16, 64);
    outerRingGeo.rotateX(Math.PI / 2);
    const outerRing = new THREE.Mesh(outerRingGeo, ringMat);
    ringGroup.add(outerRing);

    const innerRingGeo = new THREE.TorusGeometry(0.46, 0.016, 12, 48);
    innerRingGeo.rotateX(Math.PI / 2);
    const innerRing = new THREE.Mesh(innerRingGeo, ringMat);
    ringGroup.add(innerRing);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Resize handling
    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || SIZE_MAP[size].width;
      const h = container.clientHeight || SIZE_MAP[size].height;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    // Pointer tracking without React re-renders
    const onPointerMove = (e: PointerEvent) => {
      if (!interactive) return;
      const rect = container.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const nx = THREE.MathUtils.clamp((e.clientX - cx) / Math.max(window.innerWidth * 0.45, 240), -1, 1);
      const ny = THREE.MathUtils.clamp((e.clientY - cy) / Math.max(window.innerHeight * 0.45, 240), -1, 1);
      pointerRef.current.x = nx;
      pointerRef.current.y = ny;

      const dist = Math.hypot(e.clientX - cx, e.clientY - cy);
      const nearRadius = Math.max(rect.width * 0.85, 220);
      pointerRef.current.near = dist < nearRadius;
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    // Pause when offscreen or tab hidden
    let isVisible = !document.hidden;
    let isIntersecting = true;
    const onVisibilityChange = () => {
      isVisible = !document.hidden;
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    const io = new IntersectionObserver(
      (entries) => {
        isIntersecting = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.05 }
    );
    io.observe(container);

    // Animation state variables
    const mountTime = performance.now();
    let lastTime = mountTime;
    let nextBlinkAt = 2.4;
    let blinkAmount = 0;
    let spinAngle = 0;
    let frameId = 0;
    let disposed = false;

    // Initial assembly offsets
    headGroup.scale.setScalar(0.01);
    torsoGroup.scale.setScalar(0.01);
    leftHand.scale.setScalar(0.01);
    rightHand.scale.setScalar(0.01);
    ringGroup.scale.setScalar(0.01);

    const animate = () => {
      if (disposed) return;

      const now = performance.now();
      const dt = Math.min((now - lastTime) / 1000, 0.08);
      lastTime = now;
      const elapsed = (now - mountTime) / 1000;
      const stateElapsed = (now - stateStartTimeRef.current) / 1000;

      if (isVisible && isIntersecting) {
        const currentState = stateRef.current;
        const isReduced = reducedMotionRef.current;
        const motionFactor = isReduced ? 0.15 : 1;

        // 1. Piece-by-piece assembly on page load (~1.0s)
        const assemblyProgress = isReduced ? 1 : Math.min(elapsed / 1.05, 1);
        const torsoScaleT = THREE.MathUtils.clamp((assemblyProgress - 0.0) / 0.35, 0, 1);
        const headScaleT = THREE.MathUtils.clamp((assemblyProgress - 0.18) / 0.35, 0, 1);
        const handsScaleT = THREE.MathUtils.clamp((assemblyProgress - 0.38) / 0.35, 0, 1);
        const ringScaleT = THREE.MathUtils.clamp((assemblyProgress - 0.55) / 0.35, 0, 1);

        const easeOutBack = (t: number) => {
          const c1 = 1.70158;
          const c3 = c1 + 1;
          return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
        };

        const torsoEase = assemblyProgress < 1 ? easeOutBack(torsoScaleT) : 1;
        const headEase = assemblyProgress < 1 ? easeOutBack(headScaleT) : 1;
        const handsEase = assemblyProgress < 1 ? easeOutBack(handsScaleT) : 1;
        const ringEase = assemblyProgress < 1 ? easeOutBack(ringScaleT) : 1;

        // Intro wave right after assembly (1.05s to 2.35s)
        const isIntroWave = !isReduced && elapsed > 0.95 && elapsed < 2.45;
        const isNearWave =
          !isReduced && waveOnNearRef.current && pointerRef.current.near && currentState === 'idle';

        // 2. Idle float & breathe
        const floatY = isReduced ? 0 : Math.sin(elapsed * 2.1) * 0.075;
        const breathe = isReduced ? 1 : 1 + Math.sin(elapsed * 2.1) * 0.018;
        robotRoot.position.y = THREE.MathUtils.damp(robotRoot.position.y, floatY, 7, dt);

        torsoGroup.scale.set(
          torsoEase * breathe,
          torsoEase * (2 - breathe),
          torsoEase * breathe
        );
        headGroup.scale.setScalar(headEase);
        ringGroup.scale.setScalar(ringEase * (1 + Math.sin(elapsed * 3.0) * 0.025 * motionFactor));

        // 3. Spin on click
        if (spinBoostRef.current > 0.001) {
          spinAngle += spinBoostRef.current * dt;
          spinBoostRef.current = THREE.MathUtils.damp(spinBoostRef.current, 0, 3.6, dt);
          if (spinBoostRef.current < 0.05 && Math.abs(spinAngle % (Math.PI * 2)) < 0.2) {
            spinBoostRef.current = 0;
          }
        } else {
          spinAngle = THREE.MathUtils.damp(spinAngle, Math.round(spinAngle / (Math.PI * 2)) * Math.PI * 2, 7, dt);
        }

        // 4. Cursor tracking + state posture
        const px = interactive ? pointerRef.current.x : 0;
        const py = interactive ? pointerRef.current.y : 0;

        let targetBodyRotX = py * 0.08 * motionFactor;
        let targetBodyRotY = px * 0.16 * motionFactor;
        let targetBodyRotZ = -px * 0.06 * motionFactor;
        let targetBodyZ = 0;

        let targetHeadRotX = py * 0.24 * motionFactor;
        let targetHeadRotY = px * 0.36 * motionFactor;
        let targetHeadRotZ = 0;

        if (currentState === 'typing') {
          targetBodyRotX = 0.16;
          targetBodyZ = 0.18;
          targetHeadRotX = 0.24;
          targetHeadRotY = px * 0.15;
        } else if (currentState === 'thinking') {
          targetBodyRotX = 0.1;
          targetHeadRotX = 0.14 + Math.sin(elapsed * 2.4) * 0.04 * motionFactor;
          targetHeadRotY = Math.sin(elapsed * 1.4) * 0.12 * motionFactor;
        } else if (currentState === 'success') {
          const nod = Math.sin(stateElapsed * 12) * Math.exp(-stateElapsed * 2.5) * 0.28;
          targetHeadRotX = nod;
        } else if (currentState === 'error') {
          const shake = Math.sin(stateElapsed * 22) * Math.exp(-stateElapsed * 2.8) * 0.32;
          targetHeadRotY = shake;
          targetHeadRotZ = shake * 0.2;
        }

        bodyTiltGroup.rotation.x = THREE.MathUtils.damp(bodyTiltGroup.rotation.x, targetBodyRotX, 7, dt);
        bodyTiltGroup.rotation.y = THREE.MathUtils.damp(
          bodyTiltGroup.rotation.y,
          targetBodyRotY + spinAngle,
          8,
          dt
        );
        bodyTiltGroup.rotation.z = THREE.MathUtils.damp(bodyTiltGroup.rotation.z, targetBodyRotZ, 7, dt);
        bodyTiltGroup.position.z = THREE.MathUtils.damp(bodyTiltGroup.position.z, targetBodyZ, 7, dt);

        headGroup.rotation.x = THREE.MathUtils.damp(headGroup.rotation.x, targetHeadRotX, 9, dt);
        headGroup.rotation.y = THREE.MathUtils.damp(headGroup.rotation.y, targetHeadRotY, 9, dt);
        headGroup.rotation.z = THREE.MathUtils.damp(headGroup.rotation.z, targetHeadRotZ, 9, dt);

        // Eyes follow cursor inside visor
        const targetEyeX = px * 0.055 * motionFactor;
        const targetEyeY = 0.07 - py * 0.04 * motionFactor;
        eyesGroup.position.x = THREE.MathUtils.damp(eyesGroup.position.x, targetEyeX, 12, dt);
        eyesGroup.position.y = THREE.MathUtils.damp(eyesGroup.position.y, targetEyeY, 12, dt);

        // Blinking
        if (!isReduced && elapsed > nextBlinkAt) {
          blinkAmount = 1;
          nextBlinkAt = elapsed + 2.8 + Math.random() * 2.5;
        }
        blinkAmount = THREE.MathUtils.damp(blinkAmount, 0, 18, dt);
        const eyeScaleY = currentState === 'replying'
          ? 1.05 + Math.sin(elapsed * 14) * 0.12 * motionFactor
          : Math.max(0.08, 1 - blinkAmount * 0.92);
        leftEye.scale.set(1, eyeScaleY, 1);
        rightEye.scale.set(1, eyeScaleY, 1);

        // Eye & antenna colors
        if (currentState === 'error') {
          _colorTemp.setHex(0xff4d4d);
          eyeMat.color.lerp(_colorTemp, 0.25);
          eyeMat.emissive.lerp(_colorTemp, 0.25);
          mouthMat.color.lerp(_colorTemp, 0.25);
          mouthMat.emissive.lerp(_colorTemp, 0.25);
          antennaOrbMat.color.lerp(_colorTemp, 0.25);
          antennaOrbMat.emissive.lerp(_colorTemp, 0.25);
          antennaOrbMat.emissiveIntensity = 2.4;
        } else if (currentState === 'thinking') {
          _colorTemp.setHex(0x00ff9c);
          eyeMat.color.lerp(_colorTemp, 0.2);
          eyeMat.emissive.lerp(_colorTemp, 0.2);
          mouthMat.color.lerp(_colorTemp, 0.2);
          mouthMat.emissive.lerp(_colorTemp, 0.2);
          _colorTemp.setHex(0x38bdf8);
          antennaOrbMat.color.lerp(_colorTemp, 0.25);
          antennaOrbMat.emissive.lerp(_colorTemp, 0.25);
          antennaOrbMat.emissiveIntensity = 1.6 + (Math.sin(elapsed * 8) * 0.5 + 0.5) * 2.0;
        } else {
          _colorTemp.setHex(0x00ff9c);
          eyeMat.color.lerp(_colorTemp, 0.2);
          eyeMat.emissive.lerp(_colorTemp, 0.2);
          mouthMat.color.lerp(_colorTemp, 0.2);
          mouthMat.emissive.lerp(_colorTemp, 0.2);
          antennaOrbMat.color.lerp(_colorTemp, 0.2);
          antennaOrbMat.emissive.lerp(_colorTemp, 0.2);
          antennaOrbMat.emissiveIntensity = currentState === 'replying' ? 2.4 : 1.7;
        }

        // Mouth bars animation during replying
        for (let i = 0; i < mouthBars.length; i++) {
          const bar = mouthBars[i];
          let targetScaleY = 0.28;
          if (currentState === 'replying') {
            targetScaleY = 0.45 + Math.abs(Math.sin(elapsed * 13 + i * 0.9)) * 1.15;
          } else if (currentState === 'thinking') {
            targetScaleY = 0.35 + Math.sin(elapsed * 5 + i * 0.7) * 0.2;
          } else if (currentState === 'success') {
            targetScaleY = 0.85;
          } else if (currentState === 'error') {
            targetScaleY = i % 2 === 0 ? 0.25 : 0.75;
          }
          bar.scale.y = THREE.MathUtils.damp(bar.scale.y, targetScaleY, 16, dt);
        }

        // Floating hands + holographic keyboard
        let leftHandTargetX = -0.94;
        let leftHandTargetY = -0.48 + Math.sin(elapsed * 2.4 + 0.5) * 0.05 * motionFactor;
        let leftHandTargetZ = 0.14;
        let leftHandRotX = 0;
        let leftHandRotZ = 0.12;

        let rightHandTargetX = 0.94;
        let rightHandTargetY = -0.48 + Math.sin(elapsed * 2.4 + 1.4) * 0.05 * motionFactor;
        let rightHandTargetZ = 0.14;
        let rightHandRotX = 0;
        let rightHandRotZ = -0.12;

        let targetHoloOpacity = 0;

        if (currentState === 'thinking') {
          targetHoloOpacity = 0.24;
          leftHandTargetX = -0.36;
          leftHandTargetY = -0.58 + Math.sin(elapsed * 18) * 0.06 * motionFactor;
          leftHandTargetZ = 0.62;
          leftHandRotX = 0.6;

          rightHandTargetX = 0.36;
          rightHandTargetY = -0.58 + Math.cos(elapsed * 18 + 0.9) * 0.06 * motionFactor;
          rightHandTargetZ = 0.62;
          rightHandRotX = 0.6;
        } else if (isIntroWave || isNearWave) {
          rightHandTargetX = 1.06;
          rightHandTargetY = 0.32 + Math.sin(elapsed * 10) * 0.08;
          rightHandTargetZ = 0.26;
          rightHandRotZ = -0.55 + Math.sin(elapsed * 10) * 0.35;
        } else if (currentState === 'typing') {
          leftHandTargetZ = 0.32;
          rightHandTargetZ = 0.32;
          leftHandRotX = 0.3;
          rightHandRotX = 0.3;
        } else if (currentState === 'replying') {
          leftHandTargetY = -0.36 + Math.sin(elapsed * 6) * 0.08 * motionFactor;
          rightHandTargetY = -0.36 + Math.cos(elapsed * 6) * 0.08 * motionFactor;
          leftHandTargetZ = 0.26;
          rightHandTargetZ = 0.26;
        }

        leftHand.scale.setScalar(handsEase);
        rightHand.scale.setScalar(handsEase);

        leftHand.position.x = THREE.MathUtils.damp(leftHand.position.x, leftHandTargetX, 10, dt);
        leftHand.position.y = THREE.MathUtils.damp(leftHand.position.y, leftHandTargetY, 10, dt);
        leftHand.position.z = THREE.MathUtils.damp(leftHand.position.z, leftHandTargetZ, 10, dt);
        leftHand.rotation.x = THREE.MathUtils.damp(leftHand.rotation.x, leftHandRotX, 10, dt);
        leftHand.rotation.z = THREE.MathUtils.damp(leftHand.rotation.z, leftHandRotZ, 10, dt);

        rightHand.position.x = THREE.MathUtils.damp(rightHand.position.x, rightHandTargetX, 10, dt);
        rightHand.position.y = THREE.MathUtils.damp(rightHand.position.y, rightHandTargetY, 10, dt);
        rightHand.position.z = THREE.MathUtils.damp(rightHand.position.z, rightHandTargetZ, 10, dt);
        rightHand.rotation.x = THREE.MathUtils.damp(rightHand.rotation.x, rightHandRotX, 10, dt);
        rightHand.rotation.z = THREE.MathUtils.damp(rightHand.rotation.z, rightHandRotZ, 10, dt);

        holoMat.opacity = THREE.MathUtils.damp(holoMat.opacity, targetHoloOpacity, 8, dt);
        holoKeysMat.opacity = THREE.MathUtils.damp(holoKeysMat.opacity, targetHoloOpacity * 2.2, 8, dt);
        holoGroup.visible = holoMat.opacity > 0.01;

        // Blue hover ring rotation & subtle bob
        ringGroup.rotation.y += dt * 0.8 * motionFactor;
        ringGroup.position.y = -1.28 - floatY * 0.4;

        renderer.render(scene, camera);
      }

      if (isSoftwareGl) {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        if (gl && typeof gl.fenceSync === 'function') {
          const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
          gl.flush();
          const poll = () => {
            if (disposed) return;
            const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
            if (status === gl.UNSIGNALED) {
              frameId = window.setTimeout(poll, 5);
            } else {
              if (sync) gl.deleteSync(sync);
              frameId = window.setTimeout(animate, 80);
            }
          };
          frameId = window.setTimeout(poll, 5);
        } else {
          frameId = window.setTimeout(animate, 80);
        }
      } else {
        frameId = requestAnimationFrame(animate);
      }
    };

    frameId = requestAnimationFrame(animate);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      resizeObserver.disconnect();
      io.disconnect();
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);

      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.geometry?.dispose();
          if (Array.isArray(mesh.material)) {
            mesh.material.forEach((m) => m.dispose());
          } else {
            mesh.material?.dispose();
          }
        }
      });
      envTex.dispose();
      renderer.dispose();
    };
  }, [size, interactive]);

  const handleClick = () => {
    if (!reducedMotionRef.current) {
      spinBoostRef.current = Math.PI * 6;
    }
    onClick?.();
  };

  if (webglFailed) {
    return (
      <div onClick={handleClick} className={`cursor-pointer ${className}`}>
        <StaticNooFallback size={size} state={state} />
      </div>
    );
  }

  const dims = SIZE_MAP[size];
  return (
    <div
      ref={mountRef}
      onClick={handleClick}
      style={{ width: dims.width, height: dims.height }}
      className={`relative select-none ${interactive ? 'cursor-pointer' : ''} ${className}`}
      title="Click Noo to spin"
      role="img"
      aria-label={`Noo 3D robot assistant (${state})`}
    />
  );
};
