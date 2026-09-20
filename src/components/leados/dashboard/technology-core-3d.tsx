"use client";

// TECHNOLOGY CORE 3D (design system v1) — original procedural composition
// inspired by the reference visual language: dark wireframe sphere, lime +
// cyan orbit rings, satellite dots, ambient particles. No external assets.
//
// Performance guards (§9): DPR clamped to 1.5, rendering pauses when the tab
// is hidden or the canvas leaves the viewport, particle counts and segments
// scale down on small/mobile screens, pointer-events none (decorative), and
// prefers-reduced-motion freezes rotation.

import { Canvas, useFrame } from "@react-three/fiber";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import * as THREE from "three";

const LIME = "#c5f563";
const CYAN = "#8fd7d2";

/** Media-query subscription via useSyncExternalStore (no setState-in-effect). */
function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const mq = window.matchMedia(query);
      mq.addEventListener("change", onChange);
      return () => mq.removeEventListener("change", onChange);
    },
    [query]
  );
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false // SSR snapshot: render the full-quality variant, correct after hydration
  );
}

function useReducedMotion(): boolean {
  return useMediaQuery("(prefers-reduced-motion: reduce)");
}

/** Slowly rotating group; frozen entirely under prefers-reduced-motion. */
function SlowSpin({ children, speed = 1 }: { children: React.ReactNode; speed?: number }) {
  const ref = useRef<THREE.Group>(null);
  const reduced = useReducedMotion();
  useFrame((_, delta) => {
    if (!ref.current || reduced) return;
    ref.current.rotation.y += delta * 0.08 * speed;
    ref.current.rotation.x += delta * 0.012 * speed;
  });
  return <group ref={ref}>{children}</group>;
}

/** Central wireframe sphere — cyan mesh, additive-ish glow via opacity. */
function CoreSphere({ segments }: { segments: number }) {
  const geo = useMemo(() => new THREE.IcosahedronGeometry(1.05, segments <= 1 ? 1 : 2), [segments]);
  const inner = useMemo(() => new THREE.SphereGeometry(0.62, 32, 32), []);
  return (
    <group>
      <mesh geometry={geo}>
        <meshBasicMaterial color={CYAN} wireframe transparent opacity={0.42} />
      </mesh>
      <mesh geometry={inner}>
        <meshBasicMaterial color="#050a09" transparent opacity={0.92} />
      </mesh>
      {/* soft equator accent */}
      <mesh rotation={[Math.PI / 2.2, 0.2, 0]}>
        <torusGeometry args={[1.06, 0.014, 8, 96]} />
        <meshBasicMaterial color={LIME} transparent opacity={0.75} />
      </mesh>
    </group>
  );
}

/** Tilted orbit ring with small satellite dots riding it. */
function OrbitRing({
  radius,
  tilt,
  color,
  opacity,
  dashed,
  satellites,
  spinSpeed,
}: {
  radius: number;
  tilt: [number, number, number];
  color: string;
  opacity: number;
  dashed?: boolean;
  satellites?: number;
  spinSpeed: number;
}) {
  const group = useRef<THREE.Group>(null);
  const reduced = useReducedMotion();
  useFrame((_, delta) => {
    if (!group.current || reduced) return;
    group.current.rotation.z += delta * spinSpeed;
  });
  const satPoints = useMemo(() => {
    if (!satellites) return [];
    return Array.from({ length: satellites }, (_, i) => {
      const a = (i / satellites) * Math.PI * 2;
      return [Math.cos(a) * radius, Math.sin(a) * radius, 0] as [number, number, number];
    });
  }, [radius, satellites]);
  return (
    <group rotation={tilt}>
      <group ref={group}>
        <mesh>
          {dashed ? (
            <torusGeometry args={[radius, 0.005, 6, 128, Math.PI * 1.55]} />
          ) : (
            <torusGeometry args={[radius, 0.005, 6, 160]} />
          )}
          <meshBasicMaterial color={color} transparent opacity={opacity} />
        </mesh>
        {satPoints.map((p, i) => (
          <mesh key={i} position={p}>
            <sphereGeometry args={[0.038, 10, 10]} />
            <meshBasicMaterial color={i % 2 ? CYAN : LIME} transparent opacity={0.9} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

/** Ambient particle field — cheap Points, count scales with device. */
function Particles({ count }: { count: number }) {
  const ref = useRef<THREE.Points>(null);
  const reduced = useReducedMotion();
  const positions = useMemo(() => {
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const r = 1.9 + Math.random() * 1.6;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      arr[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      arr[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta) * 0.6;
      arr[i * 3 + 2] = r * Math.cos(phi);
    }
    return arr;
  }, [count]);
  useFrame((_, delta) => {
    if (!ref.current || reduced) return;
    ref.current.rotation.y += delta * 0.02;
  });
  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial size={0.03} color={CYAN} transparent opacity={0.75} sizeAttenuation />
    </points>
  );
}

/** Mouse parallax (§7): subtle group tilt following the pointer. */
function ParallaxRig({ children }: { children: React.ReactNode }) {
  const ref = useRef<THREE.Group>(null);
  const reduced = useReducedMotion();
  const target = useRef({ x: 0, y: 0 });
  useEffect(() => {
    if (reduced) return;
    const onMove = (e: PointerEvent) => {
      target.current.x = (e.clientX / window.innerWidth - 0.5) * 0.16;
      target.current.y = (e.clientY / window.innerHeight - 0.5) * 0.12;
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, [reduced]);
  useFrame(() => {
    if (!ref.current || reduced) return;
    ref.current.rotation.y += (target.current.x - ref.current.rotation.y) * 0.04;
    ref.current.rotation.x += (target.current.y - ref.current.rotation.x) * 0.04;
  });
  return <group ref={ref}>{children}</group>;
}

export default function TechnologyCore3D({ className }: { className?: string }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(true);
  // small screens / coarse pointers get the light variant (§9)
  const lowPower = useMediaQuery("(max-width: 768px), (pointer: coarse)");

  useEffect(() => {
    const el = wrapRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    // setState inside the IO callback is fine (async external-system event)
    const io = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { threshold: 0.05 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const segments = lowPower ? 1 : 3;
  const particleCount = lowPower ? 90 : 220;

  return (
    <div ref={wrapRef} className={className} aria-hidden="true" style={{ pointerEvents: "none" }}>
      <Canvas
        camera={{ position: [0, 0.4, 4.9], fov: 40 }}
        dpr={[1, 1.5]}
        frameloop={inView ? "always" : "never"}
        gl={{ antialias: !lowPower, alpha: true, powerPreference: "low-power" }}
        style={{ width: "100%", height: "100%" }}
      >
        <ParallaxRig>
          <SlowSpin>
            <CoreSphere segments={segments} />
            <OrbitRing radius={1.62} tilt={[1.35, 0.25, 0]} color={LIME} opacity={0.7} satellites={lowPower ? 3 : 5} spinSpeed={0.05} />
            <OrbitRing radius={1.95} tilt={[1.15, -0.35, 0.2]} color={CYAN} opacity={0.6} dashed satellites={lowPower ? 2 : 4} spinSpeed={-0.032} />
            <OrbitRing radius={1.34} tilt={[1.5, 0.1, 0.5]} color={CYAN} opacity={0.28} spinSpeed={0.045} />
          </SlowSpin>
          <Particles count={particleCount} />
        </ParallaxRig>
      </Canvas>
    </div>
  );
}
