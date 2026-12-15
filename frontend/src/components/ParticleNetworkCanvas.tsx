import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

interface ParticleNetworkCanvasProps {
  reducedMotion?: boolean;
  className?: string;
}

export const ParticleNetworkCanvas: React.FC<ParticleNetworkCanvasProps> = ({
  reducedMotion = false,
  className = '',
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const pointerRef = useRef({ x: 9999, y: 9999, active: false });
  const reducedRef = useRef(reducedMotion);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => {
      reducedRef.current = reducedMotion || mq.matches;
    };
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, [reducedMotion]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    let isSoftwareGl = false;
    try {
      const probe = document.createElement('canvas');
      const gl = probe.getContext('webgl2') || probe.getContext('webgl');
      if (!gl) return;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const gpu = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || '');
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);

      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      return;
    }

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.setClearColor(0x000000, 0);

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(
      -width / 2,
      width / 2,
      height / 2,
      -height / 2,
      0.1,
      10
    );
    camera.position.z = 5;

    const PARTICLE_COUNT = width < 768 ? 48 : 78;
    const positions = new Float32Array(PARTICLE_COUNT * 3);
    const basePositions = new Float32Array(PARTICLE_COUNT * 2);
    const velocities = new Float32Array(PARTICLE_COUNT * 2);

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const x = (Math.random() - 0.5) * width;
      const y = (Math.random() - 0.5) * height;
      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = 0;
      basePositions[i * 2] = x;
      basePositions[i * 2 + 1] = y;
      velocities[i * 2] = (Math.random() - 0.5) * 18;
      velocities[i * 2 + 1] = (Math.random() - 0.5) * 18;
    }

    const pointGeo = new THREE.BufferGeometry();
    pointGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const pointMat = new THREE.PointsMaterial({
      color: 0x00ff9c,
      size: 3.2,
      transparent: true,
      opacity: 0.45,
      sizeAttenuation: false,
    });
    const points = new THREE.Points(pointGeo, pointMat);
    scene.add(points);

    // Pre-allocated line segments buffer (max pairs)
    const MAX_LINES = (PARTICLE_COUNT * (PARTICLE_COUNT - 1)) / 2;
    const linePositions = new Float32Array(MAX_LINES * 6);
    const lineColors = new Float32Array(MAX_LINES * 6);
    const lineGeo = new THREE.BufferGeometry();
    const linePosAttr = new THREE.BufferAttribute(linePositions, 3);
    const lineColAttr = new THREE.BufferAttribute(lineColors, 3);
    lineGeo.setAttribute('position', linePosAttr);
    lineGeo.setAttribute('color', lineColAttr);
    lineGeo.setDrawRange(0, 0);

    const lineMat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.35,
    });
    const lines = new THREE.LineSegments(lineGeo, lineMat);
    scene.add(lines);

    let viewW = width;
    let viewH = height;

    const onResize = () => {
      if (!container) return;
      viewW = container.clientWidth || window.innerWidth;
      viewH = container.clientHeight || window.innerHeight;
      camera.left = -viewW / 2;
      camera.right = viewW / 2;
      camera.top = viewH / 2;
      camera.bottom = -viewH / 2;
      camera.updateProjectionMatrix();
      renderer.setSize(viewW, viewH);
    };
    const ro = new ResizeObserver(onResize);
    ro.observe(container);

    const updatePointer = (clientX: number, clientY: number) => {
      const rect = container.getBoundingClientRect();
      pointerRef.current.x = clientX - rect.left - viewW / 2;
      pointerRef.current.y = -(clientY - rect.top - viewH / 2);
      pointerRef.current.active = true;
    };

    const onPointerMove = (e: PointerEvent) => {
      updatePointer(e.clientX, e.clientY);
    };
    const onTouchMove = (e: TouchEvent) => {
      if (e.touches[0]) {
        updatePointer(e.touches[0].clientX, e.touches[0].clientY);
      }
    };
    const onPointerLeave = () => {
      pointerRef.current.active = false;
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('pointerleave', onPointerLeave, { passive: true });

    let isVisible = !document.hidden;
    const onVis = () => {
      isVisible = !document.hidden;
    };
    document.addEventListener('visibilitychange', onVis);

    let lastTime = performance.now();
    let frameId = 0;
    let disposed = false;

    const CONNECT_DIST = 140;
    const CURSOR_RADIUS = 190;

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      if (isVisible) {
        const reduced = reducedRef.current;
        const ptrX = pointerRef.current.x;
        const ptrY = pointerRef.current.y;
        const ptrActive = pointerRef.current.active;

        for (let i = 0; i < PARTICLE_COUNT; i++) {
          const ix = i * 3;
          const iy = i * 3 + 1;

          if (!reduced) {
            basePositions[i * 2] += velocities[i * 2] * dt;
            basePositions[i * 2 + 1] += velocities[i * 2 + 1] * dt;

            if (basePositions[i * 2] > viewW / 2) basePositions[i * 2] = -viewW / 2;
            if (basePositions[i * 2] < -viewW / 2) basePositions[i * 2] = viewW / 2;
            if (basePositions[i * 2 + 1] > viewH / 2) basePositions[i * 2 + 1] = -viewH / 2;
            if (basePositions[i * 2 + 1] < -viewH / 2) basePositions[i * 2 + 1] = viewH / 2;
          }

          let targetX = basePositions[i * 2];
          let targetY = basePositions[i * 2 + 1];

          // Repel gently away from cursor
          if (ptrActive && !reduced) {
            const dx = targetX - ptrX;
            const dy = targetY - ptrY;
            const dist = Math.hypot(dx, dy);
            if (dist < CURSOR_RADIUS && dist > 0.01) {
              const force = (1 - dist / CURSOR_RADIUS) * 58;
              targetX += (dx / dist) * force;
              targetY += (dy / dist) * force;
            }
          }

          positions[ix] = THREE.MathUtils.lerp(positions[ix], targetX, 0.12);
          positions[iy] = THREE.MathUtils.lerp(positions[iy], targetY, 0.12);
        }

        (pointGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;

        // Build lines between nearby particles, glowing brighter near cursor
        let lineVertexIndex = 0;
        for (let i = 0; i < PARTICLE_COUNT; i++) {
          const x1 = positions[i * 3];
          const y1 = positions[i * 3 + 1];
          const distCursor1 = ptrActive ? Math.hypot(x1 - ptrX, y1 - ptrY) : 9999;

          for (let j = i + 1; j < PARTICLE_COUNT; j++) {
            const x2 = positions[j * 3];
            const y2 = positions[j * 3 + 1];
            const dx = x1 - x2;
            const dy = y1 - y2;
            const d = Math.hypot(dx, dy);

            if (d < CONNECT_DIST) {
              const nearCursor = ptrActive && (distCursor1 < 240 || Math.hypot(x2 - ptrX, y2 - ptrY) < 240);
              const baseStrength = (1 - d / CONNECT_DIST) * (nearCursor ? 0.95 : 0.25);

              linePositions[lineVertexIndex] = x1;
              linePositions[lineVertexIndex + 1] = y1;
              linePositions[lineVertexIndex + 2] = 0;

              linePositions[lineVertexIndex + 3] = x2;
              linePositions[lineVertexIndex + 4] = y2;
              linePositions[lineVertexIndex + 5] = 0;

              const r = 0;
              const g = baseStrength;
              const b = baseStrength * 0.61;
              lineColors[lineVertexIndex] = r;
              lineColors[lineVertexIndex + 1] = g;
              lineColors[lineVertexIndex + 2] = b;
              lineColors[lineVertexIndex + 3] = r;
              lineColors[lineVertexIndex + 4] = g;
              lineColors[lineVertexIndex + 5] = b;

              lineVertexIndex += 6;
            }
          }
        }

        lineGeo.setDrawRange(0, lineVertexIndex / 3);
        linePosAttr.needsUpdate = true;
        lineColAttr.needsUpdate = true;

        renderer.render(scene, camera);
      }

      if (isSoftwareGl) {
        frameId = window.setTimeout(tick, 80);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    frameId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      ro.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('pointerleave', onPointerLeave);
      document.removeEventListener('visibilitychange', onVis);
      pointGeo.dispose();
      pointMat.dispose();
      lineGeo.dispose();
      lineMat.dispose();
      renderer.dispose();
    };
  }, []);

  return (
    <div
      ref={mountRef}
      className={`pointer-events-none fixed inset-0 z-0 overflow-hidden ${className}`}
      aria-hidden="true"
    />
  );
};
