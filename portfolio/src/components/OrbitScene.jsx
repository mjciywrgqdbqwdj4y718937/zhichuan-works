import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const CARD_W = 2.15;
const CARD_H = 1.34;
const RADIUS = 3.8;
const DEG = Math.PI / 180;

export default function OrbitScene({ projects, onOpen }) {
  const canvasRef = useRef(null);
  const onOpenRef = useRef(onOpen);
  const [active, setActive] = useState(0);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const activeRef = useRef(0);
  const stateRef = useRef({ targetY: 0, currentY: 0, dragging: false, hover: false, hoverIdx: -1, startX: 0, startTarget: 0, moved: 0, pointerId: null, lastX: 0, lastT: 0, velocity: 0 });

  useEffect(() => {
    onOpenRef.current = onOpen;
  }, [onOpen]);

  useEffect(() => {
    setReady(false);
    setFailed(false);
    setActive(0);
    activeRef.current = 0;
    stateRef.current.targetY = 0;
    stateRef.current.currentY = 0;

    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch (err) {
      console.error('WebGL init failed', err);
      setFailed(true);
      return undefined;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 100);
    const pmrem = new THREE.PMREMGenerator(renderer);
    let envRT = null;
    try {
      envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
      scene.environment = envRT.texture;
    } catch (err) {
      console.warn('Environment unavailable', err);
    }

    scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8a8a, 1.2));
    const key = new THREE.DirectionalLight(0xffffff, 2.4);
    key.position.set(3, 5, 7);
    scene.add(key);
    const blue = new THREE.DirectionalLight(0x2b3bff, 2.2);
    blue.position.set(-6, -2, 4);
    scene.add(blue);
    const acid = new THREE.DirectionalLight(0xd9ff3f, 1.4);
    acid.position.set(5, -4, -2);
    scene.add(acid);

    const group = new THREE.Group();
    scene.add(group);

    const n = Math.max(1, projects.length);
    const step = (Math.PI * 2) / n;
    const cards = [];
    let loaded = 0;
    let readyFired = false;
    const loader = new THREE.TextureLoader();
    const onTexture = () => {
      loaded += 1;
      if (!readyFired && loaded >= n) {
        readyFired = true;
        setReady(true);
      }
    };

    projects.forEach((project, i) => {
      const g = new THREE.Group();
      const angle = i * step;
      g.userData.angle = angle;
      g.position.set(Math.sin(angle) * RADIUS, 0, Math.cos(angle) * RADIUS);
      g.rotation.y = angle;

      const frameMat = new THREE.MeshBasicMaterial({ color: 0x0a0a0a, transparent: true, opacity: 0.96 });
      const frame = new THREE.Mesh(new THREE.PlaneGeometry(CARD_W + 0.16, CARD_H + 0.16), frameMat);
      frame.position.z = -0.036;
      g.add(frame);

      const mat = new THREE.MeshBasicMaterial({ color: 0x161616, transparent: true, opacity: 1 });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(CARD_W, CARD_H), mat);
      mesh.userData.idx = i;
      mesh.userData.project = project;
      g.add(mesh);

      group.add(g);
      cards.push({ g, mesh, mat, frameMat, angle, idx: i });

      const tex = loader.load(
        project.media.card,
        () => onTexture(),
        undefined,
        () => onTexture(),
      );
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
      mat.map = tex;
      mat.color.set(0xffffff);
      mat.needsUpdate = true;
    });

    // Chrome knot: the object at the centre of the orbit.
    const knotMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      metalness: 1,
      roughness: 0.07,
      clearcoat: 1,
      clearcoatRoughness: 0.06,
      envMapIntensity: 1.8,
    });
    const knot = new THREE.Mesh(new THREE.TorusKnotGeometry(0.62, 0.2, 180, 28, 2, 3), knotMat);
    knot.position.set(0, 2.0, -0.8);
    knot.rotation.x = 0.35;
    scene.add(knot);

    const ringMat = new THREE.MeshBasicMaterial({ color: 0x1f3bff, transparent: true, opacity: 0.35 });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(RADIUS, 0.011, 6, 180), ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = -1.5;
    scene.add(ring);
    const ring2 = new THREE.Mesh(
      new THREE.TorusGeometry(RADIUS, 0.008, 6, 180),
      new THREE.MeshBasicMaterial({ color: 0xd9ff3f, transparent: true, opacity: 0.55 }),
    );
    ring2.rotation.x = Math.PI / 2;
    ring2.position.y = 1.5;
    scene.add(ring2);

    const particlePositions = [];
    for (let i = 0; i < 160; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const r = RADIUS + 0.6 + Math.random() * 3.2;
      particlePositions.push(Math.cos(a) * r, (Math.random() - 0.5) * 5.4, Math.sin(a) * r);
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.Float32BufferAttribute(particlePositions, 3));
    const points = new THREE.Points(
      pGeo,
      new THREE.PointsMaterial({ color: 0x1f3bff, size: 0.045, transparent: true, opacity: 0.42, sizeAttenuation: true }),
    );
    scene.add(points);

    const state = stateRef.current;
    state.targetY = 0;
    state.currentY = 0;
    state.dragging = false;
    state.hover = false;
    state.hoverIdx = -1;

    const nearestIndex = (y) => {
      const raw = Math.round(-y / step);
      return ((raw % n) + n) % n;
    };

    const goTo = (i, silent = false) => {
      const next = ((i % n) + n) % n;
      state.targetY = -next * step;
      activeRef.current = next;
      if (!silent) setActive(next);
    };

    function fit() {
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(1, rect.width);
      const h = Math.max(1, rect.height);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      const mobile = w < 900;
      group.position.x = mobile ? 0 : 1.78;
      camera.position.set(mobile ? 0 : 0.15, mobile ? 0.05 : 0.25, mobile ? 13.4 : 12.4);
      camera.lookAt(mobile ? 0 : 1.35, 0, 0);
      knot.position.x = mobile ? 0 : 1.78;
      knot.position.y = mobile ? 1.7 : 2.0;
      ring.position.x = mobile ? 0 : 1.78;
      ring2.position.x = mobile ? 0 : 1.78;
      points.position.x = mobile ? 0 : 1.78;
    }

    const ro = new ResizeObserver(fit);
    ro.observe(canvas);
    fit();

    let raf = 0;
    let disposed = false;
    function render() {
      if (disposed) return;
      state.currentY += (state.targetY - state.currentY) * 0.085;
      group.rotation.y = state.currentY;
      cards.forEach((c) => {
        const rel = c.angle + state.currentY;
        const front = Math.cos(rel);
        const op = Math.max(0, Math.min(1, (front - 0.08) * 1.65));
        c.g.visible = op > 0.015;
        c.mat.opacity = op;
        c.mat.transparent = op < 0.999;
        const hovered = c.idx === state.hoverIdx;
        c.g.scale.setScalar(0.9 + 0.1 * Math.max(0, front) + (hovered ? 0.035 : 0));
        c.frameMat.color.setHex(c.idx === activeRef.current ? 0x1f3bff : hovered ? 0xd9ff3f : 0x0a0a0a);
        c.frameMat.opacity = Math.min(1, op + 0.15);
      });
      knot.rotation.y += 0.003;
      knot.rotation.x += 0.0015;
      points.rotation.y += 0.00035;
      ring.rotation.z += 0.0006;
      renderer.render(scene, camera);
      raf = requestAnimationFrame(render);
    }
    render();

    const auto = window.setInterval(() => {
      if (!state.dragging && !state.hover && !document.querySelector('.case-panel')) {
        goTo(activeRef.current + 1);
      }
    }, 5200);

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();

    function openByEvent(e) {
      const rect = canvas.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(cards.map((c) => c.mesh), false);
      if (hits.length > 0) {
        const project = hits[0].object.userData.project;
        if (project) onOpenRef.current(project);
      }
    }

    function pickIndex(e) {
      const rect = canvas.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(cards.map((c) => c.mesh), false);
      return hits.length > 0 ? hits[0].object.userData.idx : -1;
    }

    function onPointerDown(e) {
      if (e.button !== undefined && e.button !== 0) return;
      state.dragging = true;
      state.hover = true;
      state.startX = e.clientX;
      state.startTarget = state.targetY;
      state.moved = 0;
      state.lastX = e.clientX;
      state.lastT = performance.now();
      state.velocity = 0;
      state.pointerId = e.pointerId;
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* noop */ }
      canvas.classList.add('is-dragging');
    }
    function onPointerMove(e) {
      if (!state.dragging) {
        state.hoverIdx = pickIndex(e);
        return;
      }
      const dx = e.clientX - state.startX;
      const now = performance.now();
      const dt = Math.max(8, now - state.lastT);
      state.velocity = state.velocity * 0.55 + ((e.clientX - state.lastX) / dt) * 0.45;
      state.lastX = e.clientX;
      state.lastT = now;
      state.moved = Math.max(state.moved, Math.abs(dx));
      // 1 card ≈ 220px drag: slower, more controllable than before.
      state.targetY = state.startTarget + dx * 0.0030;
      const near = nearestIndex(state.targetY);
      if (near !== activeRef.current) {
        activeRef.current = near;
        setActive(near);
      }
    }
    function endDrag(e) {
      if (!state.dragging) return;
      state.dragging = false;
      canvas.classList.remove('is-dragging');
      try { canvas.releasePointerCapture(e.pointerId); } catch (err) { /* noop */ }
      if (state.moved < 6) {
        openByEvent(e);
      } else {
        const inertia = Math.max(-90, Math.min(90, state.velocity * 90));
        state.targetY += inertia * 0.0030;
        const near = nearestIndex(state.targetY);
        goTo(near);
      }
    }
    function onPointerCancel(e) {
      if (!state.dragging) return;
      state.dragging = false;
      state.velocity = 0;
      canvas.classList.remove('is-dragging');
      try { canvas.releasePointerCapture(e.pointerId); } catch (err) { /* noop */ }
    }
    function onKey(e) {
      if (document.querySelector('.case-panel') || document.querySelector('.palette') || document.querySelector('.mobile-menu.open')) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); goTo(activeRef.current + 1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); goTo(activeRef.current - 1); }
      if (e.key === 'Enter') {
        const p = projects[activeRef.current];
        if (p) onOpenRef.current(p);
      }
    }
    function onEnter() { state.hover = true; }
    function onLeave() { state.hover = false; state.hoverIdx = -1; }

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', onPointerCancel);
    canvas.addEventListener('pointerenter', onEnter);
    canvas.addEventListener('pointerleave', onLeave);
    window.addEventListener('keydown', onKey);

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      window.clearInterval(auto);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', endDrag);
      canvas.removeEventListener('pointercancel', onPointerCancel);
      canvas.removeEventListener('pointerenter', onEnter);
      canvas.removeEventListener('pointerleave', onLeave);
      window.removeEventListener('keydown', onKey);
      ro.disconnect();
      cards.forEach((c) => {
        c.mesh.geometry.dispose();
        c.mat.map?.dispose();
        c.mat.dispose();
        c.frameMat.dispose();
      });
      knot.geometry.dispose();
      knotMat.dispose();
      ring.geometry.dispose();
      ringMat.dispose();
      ring2.geometry.dispose();
      ring2.material.dispose();
      pGeo.dispose();
      points.material.dispose();
      envRT?.dispose?.();
      pmrem.dispose();
      renderer.dispose();
    };
  }, [projects]);

  const current = projects[Math.min(active, projects.length - 1)] || projects[0];
  if (!current) return null;

  const go = (delta) => {
    const n = projects.length;
    const next = ((active + delta) % n + n) % n;
    setActive(next);
    activeRef.current = next;
    stateRef.current.targetY = -next * ((Math.PI * 2) / n);
  };

  return (
    <div className="orbit-stage" data-cursor="orbit">
      {failed ? (
        <div className="orbit-fallback" aria-hidden="true">
          <img src={current.media.card} alt="" />
          <span>WEBGL OFF / STATIC ARCHIVE</span>
        </div>
      ) : (
        <canvas ref={canvasRef} className="orbit-canvas" aria-label="可拖拽的 3D 项目轨道" />
      )}
      {!ready && <div className="orbit-loading"><span>LOADING ARCHIVE</span><i /></div>}

      <div className="orbit-hud">
        <div className="orbit-info">
          <div className="orbit-count">
            <span>{current.no}</span>
            <i>/</i>
            <span>{String(projects.length).padStart(2, '0')}</span>
          </div>
          <h2>{current.title}</h2>
          <p className="orbit-cat">{current.category} <span>·</span> {current.year}</p>
          <p className="orbit-tag">{current.tagline}</p>
        </div>
        <div className="orbit-controls">
          <div className="orbit-ticks" aria-hidden="true">
            {projects.map((p) => (
              <button
                key={p.id}
                type="button"
                className={p.id === current.id ? 'is-active' : ''}
                onClick={() => {
                  const idx = projects.findIndex((x) => x.id === p.id);
                  go(idx - active);
                }}
                aria-label={`查看 ${p.title}`}
              />
            ))}
          </div>
          <div className="orbit-buttons">
            <button type="button" className="icon-btn" onClick={() => go(-1)} aria-label="上一个项目" data-cursor="link">←</button>
            <button type="button" className="icon-btn" onClick={() => go(1)} aria-label="下一个项目" data-cursor="link">→</button>
            <button type="button" className="solid-btn" onClick={() => onOpen(current)} data-cursor="link">
              打开案例 <span>↗</span>
            </button>
          </div>
          <p className="orbit-hint">DRAG / ← → TO ORBIT <span>·</span> ENTER TO OPEN <span>·</span> SCROLL ↓</p>
        </div>
      </div>
    </div>
  );
}
