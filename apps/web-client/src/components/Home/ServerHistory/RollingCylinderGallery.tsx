import React, { useState, useEffect, useLayoutEffect, useRef, useCallback } from 'react';
import {
  TO_RAD,
  SPRING,
  SETTLE_SPEED,
  DRAG_THRESHOLD,
  clamp,
  wrap,
  calculateCylinderDimensions,
  getNearestAngle,
  getClosestAngleForStage,
} from './cylinderPhysics';
import { CylinderStageCard } from './CylinderStageCard';
import { CylinderControls } from './CylinderControls';
import { StageDetailModal } from './StageDetailModal';
import { STAGE_FLOATING_ITEMS } from './serverHistoryData';
import type { Stage } from './types';

interface RollingCylinderGalleryProps {
  stages: Stage[];
  activeStageId: number;
  onSelectStage: (id: number) => void;
  showWitherVideo: boolean;
  setShowWitherVideo: (show: boolean) => void;
  selectedPhotoModal: string | null;
  setSelectedPhotoModal: (modal: string | null) => void;
}

interface PointerPress {
  id: number;
  x: number;
  y: number;
  angle: number;
  moved: boolean;
  origin: number;
  samples: Array<{ time: number; angle: number }>;
}

interface CylinderState {
  angle: number;
  velocity: number;
  target: number | null;
  press: PointerPress | null;
  drag: boolean;
  pointer: { inside: boolean; x: number; y: number };
  yaw: number;
  pitch: number;
  holdUntil: number;
  fit: number;
  shift: number;
  last: number;
}

const RING_CARD_COUNT = 8; // 8 slots in a continuous 360-degree circle
const DEFAULT_TILT = -4; // Gentle upright horizon tilt ("sin tanta inclinación hacía delante")
const PERSPECTIVE = 2400;

export function RollingCylinderGallery({
  stages,
  activeStageId,
  onSelectStage,
  showWitherVideo,
  setShowWitherVideo,
  selectedPhotoModal,
  setSelectedPhotoModal,
}: Readonly<RollingCylinderGalleryProps>) {
  const [isMobile, setIsMobile] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.innerWidth < 768;
  });

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  const dimensions = calculateCylinderDimensions(isMobile, RING_CARD_COUNT);
  const { cardW, cardH, radius, step } = dimensions;

  const rootRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const cameraRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const wakeRef = useRef<() => void>(() => {});

  const [activeCardIndex, setActiveCardIndex] = useState<number>(0);
  const [modalStage, setModalStage] = useState<Stage | null>(null);
  const activeIndexRef = useRef<number>(0);
  const onSelectStageRef = useRef(onSelectStage);

  useEffect(() => {
    activeIndexRef.current = activeCardIndex;
  }, [activeCardIndex]);

  useEffect(() => {
    onSelectStageRef.current = onSelectStage;
  }, [onSelectStage]);

  const stateRef = useRef<CylinderState>({
    angle: 0,
    velocity: 0,
    target: null,
    press: null,
    drag: false,
    pointer: { inside: false, x: 0, y: 0 },
    yaw: 0,
    pitch: 0,
    holdUntil: 0,
    fit: 1,
    shift: 0,
    last: 0,
  });

  const focusIndex = useCallback(
    (index: number) => {
      const state = stateRef.current;
      let target = -index * step;
      target += 360 * Math.round((state.angle - target) / 360);
      state.target = target;
      state.holdUntil = performance.now() + 2000;
      wakeRef.current();
    },
    [step],
  );

  // Sync external activeStageId changes into circular ring rotation
  useEffect(() => {
    const currentActiveStageId = (activeIndexRef.current % stages.length) + 1;
    if (currentActiveStageId !== activeStageId) {
      const targetAngle = getClosestAngleForStage(
        stateRef.current.angle,
        activeStageId,
        RING_CARD_COUNT,
        step,
        stages.length,
      );
      stateRef.current.target = targetAngle;
      stateRef.current.holdUntil = performance.now() + 2000;
      wakeRef.current();
    }
  }, [activeStageId, step, stages.length]);

  // Main 3D Circular Ring Physics & Animation Loop
  useLayoutEffect(() => {
    const root = rootRef.current;
    const stage = stageRef.current;
    const camera = cameraRef.current;
    const ring = ringRef.current;
    if (!root || !stage || !camera || !ring) return undefined;

    const state = stateRef.current;
    let raf = 0;
    let isVisible = true;

    const measure = () => {
      const rect = root.getBoundingClientRect();
      if (!rect.width || !rect.height) return;

      // Ensure cards and cylinder fit comfortably without side or vertical clipping
      const fitX = Math.min(1, (rect.width * 0.95) / (cardW * 2.05));
      const fitY = Math.min(1, (rect.height * 0.94) / (cardH * 1.05));
      const fit = Math.max(0.68, Math.min(fitX, fitY, 1));
      state.fit = fit;
      state.shift = -DEFAULT_TILT * 4;

      stage.style.perspective = `${PERSPECTIVE}px`;
      stage.style.transform = `translate3d(0, ${state.shift}px, 0) scale(${fit})`;
    };

    const advance = (dt: number, now: number): boolean => {
      let isBusy = state.drag;

      if (state.drag) {
        state.velocity = 0;
      } else if (state.target !== null) {
        let remaining = dt;
        const damping = 2 * Math.sqrt(SPRING);
        while (remaining > 0) {
          const h = Math.min(remaining, 1 / 240);
          const accel = SPRING * (state.target - state.angle) - damping * state.velocity;
          state.velocity += accel * h;
          state.angle += state.velocity * h;
          remaining -= h;
        }
        if (Math.abs(state.target - state.angle) < 0.005 && Math.abs(state.velocity) < 0.03) {
          state.angle = state.target;
          state.velocity = 0;
          state.target = null;
        }
        isBusy = true;
      } else {
        const tau = 0.18 + 0.6 * 1.5;
        state.velocity += -state.velocity * (1 - Math.exp(-dt / tau));
        state.angle += state.velocity * dt;
        if (Math.abs(state.velocity) < SETTLE_SPEED) {
          state.target = getNearestAngle(state.angle, step);
        }
        isBusy = isBusy || Math.abs(state.velocity) > 0.01 || state.target !== null;
      }

      if (now < state.holdUntil) isBusy = true;

      // Subtle mouse hover parallax
      const ease = 1 - Math.exp(-dt / 0.35);
      const targetYaw = state.pointer.inside ? state.pointer.x * 2.5 : 0;
      const targetPitch = state.pointer.inside ? -state.pointer.y * 1.8 : 0;
      state.yaw += (targetYaw - state.yaw) * ease;
      state.pitch += (targetPitch - state.pitch) * ease;
      if (Math.abs(targetYaw - state.yaw) > 0.01 || Math.abs(targetPitch - state.pitch) > 0.01) {
        isBusy = true;
      }

      return isBusy;
    };

    const render = () => {
      camera.style.transform = `translate3d(0, 0, ${-radius}px) rotateX(${
        DEFAULT_TILT + state.pitch
      }deg) rotateY(${state.yaw}deg)`;
      ring.style.transform = `rotateY(${state.angle}deg)`;

      for (let i = 0; i < RING_CARD_COUNT; i++) {
        const card = cardRefs.current[i];
        if (!card) continue;
        const base = i * step;
        card.style.transform = `rotateY(${base}deg) translateZ(${radius}px)`;

        const world = wrap(base + state.angle);
        const facing = Math.cos(world * TO_RAD);
        const depthFade = 0.55 * Math.pow((1 - facing) / 2, 1.25);
        card.style.setProperty('--cc-depth', depthFade.toFixed(3));
      }

      const activeIdx =
        ((Math.round(-state.angle / step) % RING_CARD_COUNT) + RING_CARD_COUNT) % RING_CARD_COUNT;
      if (activeIdx !== activeIndexRef.current) {
        activeIndexRef.current = activeIdx;
        setActiveCardIndex(activeIdx);
        const newStageId = (activeIdx % stages.length) + 1;
        onSelectStageRef.current(newStageId);
      }
    };

    const frame = (now: number) => {
      raf = 0;
      const dt = state.last ? Math.min((now - state.last) / 1000, 0.05) : 1 / 60;
      state.last = now;
      const isBusy = advance(dt, now);
      render();
      if (isBusy && isVisible && !document.hidden) {
        raf = requestAnimationFrame(frame);
      } else {
        state.last = 0;
      }
    };

    const wake = () => {
      if (!raf && isVisible && !document.hidden) {
        raf = requestAnimationFrame(frame);
      }
    };
    wakeRef.current = wake;

    const onWheel = (e: WheelEvent) => {
      const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (!delta) return;
      e.preventDefault();
      const perPixel = 180 / (Math.PI * radius * state.fit);
      state.target = null;
      state.angle -= delta * perPixel * 0.4;
      state.velocity = -delta * perPixel * 10;
      state.holdUntil = performance.now() + 1500;
      wake();
    };

    const resizeObserver = new ResizeObserver(() => {
      measure();
      wake();
    });
    resizeObserver.observe(root);

    const intersectionObserver = new IntersectionObserver(([entry]) => {
      isVisible = entry.isIntersecting;
      if (isVisible) wake();
      else if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
        state.last = 0;
      }
    });
    intersectionObserver.observe(root);

    root.addEventListener('wheel', onWheel, { passive: false });

    measure();
    render();
    wake();

    return () => {
      if (raf) cancelAnimationFrame(raf);
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      root.removeEventListener('wheel', onWheel);
    };
  }, [cardW, cardH, radius, step, stages.length]);

  // Pointer Drag Handlers
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('button, a, input, select, textarea, [data-interactive="true"]')) {
      return;
    }
    const state = stateRef.current;
    state.press = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      angle: state.angle,
      moved: false,
      origin: 0,
      samples: [{ time: performance.now(), angle: state.angle }],
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const state = stateRef.current;
    if (e.pointerType === 'mouse') {
      state.pointer.inside = true;
      const rect = rootRef.current?.getBoundingClientRect();
      if (rect) {
        state.pointer.x = clamp(((e.clientX - rect.left) / rect.width) * 2 - 1, -1, 1);
        state.pointer.y = clamp(((e.clientY - rect.top) / rect.height) * 2 - 1, -1, 1);
      }
    }

    const press = state.press;
    if (!press || press.id !== e.pointerId) {
      wakeRef.current();
      return;
    }

    const delta = e.clientX - press.x;
    if (!press.moved) {
      if (Math.abs(delta) < DRAG_THRESHOLD) return;
      press.moved = true;
      press.origin = delta;
      state.drag = true;
      state.target = null;
      state.velocity = 0;
      try {
        rootRef.current?.setPointerCapture(e.pointerId);
      } catch {
        // Pointer capture might fail if touch/pointer was already released
      }
    }

    const perPixel = 180 / (Math.PI * radius * state.fit);
    state.angle = press.angle + (delta - press.origin) * perPixel;

    const now = performance.now();
    press.samples.push({ time: now, angle: state.angle });
    while (press.samples.length > 2 && now - press.samples[0].time > 110) {
      press.samples.shift();
    }
    wakeRef.current();
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const state = stateRef.current;
    const press = state.press;
    if (!press || press.id !== e.pointerId) return;

    try {
      if (rootRef.current?.hasPointerCapture(e.pointerId)) {
        rootRef.current.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Pointer capture release failed safely if already detached
    }

    state.press = null;
    if (!press.moved) return;

    state.drag = false;
    const first = press.samples[0];
    const last = press.samples[press.samples.length - 1];
    const span = (last.time - first.time) / 1000;
    const velocity = span > 0.008 ? clamp((last.angle - first.angle) / span, -1200, 1200) : 0;
    state.velocity = velocity;

    const tau = 0.18 + 0.6 * 1.5;
    state.target = getNearestAngle(state.angle + velocity * tau * 0.5, step);
    wakeRef.current();
  };

  const handlePointerLeave = () => {
    stateRef.current.pointer.inside = false;
    wakeRef.current();
  };

  const canPrev = activeCardIndex > 0;
  const canNext = activeCardIndex < RING_CARD_COUNT - 1;

  const handlePrev = () => {
    focusIndex(activeCardIndex - 1);
  };

  const handleNext = () => {
    focusIndex(activeCardIndex + 1);
  };

  return (
    <div className="relative my-4 flex w-full select-none flex-col items-center justify-center">
      {/* 3D Circular Ring Viewport (Carrusel en forma de círculo) */}
      <div
        ref={rootRef}
        className="relative flex h-[720px] w-full cursor-grab items-center justify-center overflow-x-clip active:cursor-grabbing sm:h-[780px] lg:h-[840px]"
        role="region"
        aria-roledescription="carousel"
        aria-label="Carrusel circular 3D de etapas de CrystalTides SMP"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onPointerLeave={handlePointerLeave}
      >
        <div
          ref={stageRef}
          className="absolute inset-0 flex items-center justify-center"
          style={{ transformStyle: 'preserve-3d' }}
        >
          <div
            ref={cameraRef}
            className="relative size-0"
            style={{ transformStyle: 'preserve-3d' }}
          >
            <div
              ref={ringRef}
              className="absolute left-0 top-0 size-0"
              style={{ transformStyle: 'preserve-3d' }}
            >
              {Array.from({ length: RING_CARD_COUNT }).map((_, index) => {
                const stage = stages[index % stages.length];
                const isActive = index === activeCardIndex;

                return (
                  <div
                    key={`circle-ring-card-${index}`}
                    ref={(el) => {
                      cardRefs.current[index] = el;
                    }}
                    data-cc-index={index}
                    className="absolute left-0 top-0 size-0"
                    style={{ transformStyle: 'preserve-3d' }}
                  >
                    <CylinderStageCard
                      stage={stage}
                      isActive={isActive}
                      cardW={cardW}
                      cardH={cardH}
                      onFocus={() => focusIndex(index)}
                      onOpenModal={(s) => setModalStage(s)}
                    />
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Floating Controls Dock */}
      <CylinderControls
        stages={stages}
        activeStageId={activeStageId}
        canPrev={canPrev}
        canNext={canNext}
        onPrev={handlePrev}
        onNext={handleNext}
        onSelectStage={onSelectStage}
      />

      {/* Full Interactive Stage Experience Modal */}
      <StageDetailModal
        stage={modalStage}
        onClose={() => setModalStage(null)}
        floatingItems={modalStage ? STAGE_FLOATING_ITEMS[modalStage.id] || [] : []}
        showWitherVideo={showWitherVideo}
        setShowWitherVideo={setShowWitherVideo}
        selectedPhotoModal={selectedPhotoModal}
        setSelectedPhotoModal={setSelectedPhotoModal}
      />
    </div>
  );
}
