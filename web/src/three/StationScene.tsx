import { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Stars, Float } from "@react-three/drei";
import { EffectComposer, Bloom } from "@react-three/postprocessing";
import * as THREE from "three";

const GREEN = new THREE.Color("#35e07f");
const TEAL = new THREE.Color("#2fe0cf");
const RED = new THREE.Color("#ff5c72");
const DARK = new THREE.Color("#0c1712");

type State = "done" | "current" | "locked";

/** Un módulo de la estación = un nivel. Se ilumina en verde al completarse. */
function Module({ angle, y, state }: { angle: number; y: number; state: State }) {
  const podRef = useRef<THREE.Mesh>(null);
  const matRef = useRef<THREE.MeshStandardMaterial>(null);
  const R = 2.35;
  const x = Math.cos(angle) * R;
  const z = Math.sin(angle) * R;

  useFrame((st) => {
    if (!matRef.current) return;
    if (state === "current") {
      const p = 0.6 + Math.sin(st.clock.elapsedTime * 3) * 0.4;
      matRef.current.emissiveIntensity = p * 1.6;
    }
  });

  const emissive = state === "done" ? GREEN : state === "current" ? GREEN : RED;
  const baseColor = state === "locked" ? DARK : new THREE.Color("#13241c");
  const intensity = state === "done" ? 1.4 : state === "current" ? 1.2 : 0.25;

  return (
    <group>
      {/* strut al núcleo */}
      <mesh position={[x / 2, y, z / 2]} rotation={[0, -angle, 0]}>
        <boxGeometry args={[R, 0.08, 0.08]} />
        <meshStandardMaterial color="#1a2c22" metalness={0.6} roughness={0.5} />
      </mesh>
      {/* pod */}
      <group position={[x, y, z]} rotation={[0, -angle + Math.PI / 2, 0]}>
        <mesh ref={podRef}>
          <capsuleGeometry args={[0.34, 0.5, 6, 14]} />
          <meshStandardMaterial
            ref={matRef}
            color={baseColor}
            emissive={emissive}
            emissiveIntensity={intensity}
            metalness={0.5}
            roughness={0.35}
          />
        </mesh>
        {/* ventana/luz */}
        <mesh position={[0, 0, 0.34]}>
          <boxGeometry args={[0.12, 0.5, 0.06]} />
          <meshStandardMaterial
            color="#000"
            emissive={state === "locked" ? DARK : GREEN}
            emissiveIntensity={state === "locked" ? 0.1 : 2.2}
          />
        </mesh>
      </group>
    </group>
  );
}

function Core() {
  return (
    <group>
      {/* espina/reactor */}
      <mesh>
        <cylinderGeometry args={[0.42, 0.42, 4.4, 24]} />
        <meshStandardMaterial color="#0f1c16" metalness={0.8} roughness={0.35} />
      </mesh>
      {/* anillos del reactor */}
      {[-1.4, 0, 1.4].map((yy, i) => (
        <mesh key={i} position={[0, yy, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.5, 0.06, 12, 32]} />
          <meshStandardMaterial color="#000" emissive={TEAL} emissiveIntensity={1.6} />
        </mesh>
      ))}
      {/* núcleo brillante */}
      <mesh>
        <sphereGeometry args={[0.28, 20, 20]} />
        <meshStandardMaterial color="#000" emissive={GREEN} emissiveIntensity={2.6} />
      </mesh>
      {/* paneles solares */}
      {[-1, 1].map((s) => (
        <group key={s} position={[s * 2.1, 0, 0]}>
          <mesh>
            <boxGeometry args={[2.6, 0.04, 1.3]} />
            <meshStandardMaterial color="#0a1a22" emissive={TEAL} emissiveIntensity={0.25} metalness={0.5} roughness={0.4} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function Planet() {
  const ref = useRef<THREE.Mesh>(null);
  useFrame((_, d) => {
    if (ref.current) ref.current.rotation.y += d * 0.03;
  });
  return (
    <group position={[0, -9.5, -6]}>
      <mesh ref={ref}>
        <sphereGeometry args={[6.2, 48, 48]} />
        <meshStandardMaterial color="#08201a" emissive={new THREE.Color("#0c3a2c")} emissiveIntensity={0.5} roughness={1} metalness={0} />
      </mesh>
      {/* atmósfera */}
      <mesh scale={1.06}>
        <sphereGeometry args={[6.2, 48, 48]} />
        <meshBasicMaterial color={GREEN} transparent opacity={0.06} side={THREE.BackSide} />
      </mesh>
    </group>
  );
}

function Drone({ speed = 0.5, radius = 4.2, tilt = 0.3 }) {
  const ref = useRef<THREE.Group>(null);
  useFrame((st) => {
    if (!ref.current) return;
    const t = st.clock.elapsedTime * speed;
    ref.current.position.set(Math.cos(t) * radius, Math.sin(t * 0.7) * 0.6, Math.sin(t) * radius);
    ref.current.rotation.y = -t;
  });
  return (
    <group ref={ref} rotation={[tilt, 0, 0]}>
      <mesh>
        <coneGeometry args={[0.12, 0.4, 8]} />
        <meshStandardMaterial color="#16281f" emissive={GREEN} emissiveIntensity={0.6} metalness={0.6} roughness={0.4} />
      </mesh>
      <mesh position={[0, 0, -0.25]}>
        <sphereGeometry args={[0.06, 8, 8]} />
        <meshStandardMaterial color="#000" emissive={GREEN} emissiveIntensity={3} />
      </mesh>
    </group>
  );
}

function Station({ completed, current, total }: { completed: number[]; current: number; total: number }) {
  const group = useRef<THREE.Group>(null);
  useFrame((_, d) => {
    if (group.current) group.current.rotation.y += d * 0.12;
  });
  const modules = useMemo(() => {
    return Array.from({ length: total }, (_, i) => {
      const state: State = completed.includes(i) ? "done" : i === current ? "current" : "locked";
      return { angle: (i / total) * Math.PI * 2, y: -1.6 + i * 0.52, state, key: i };
    });
  }, [completed, current, total]);

  return (
    <group ref={group} rotation={[0.15, 0, 0.05]}>
      <Core />
      {modules.map((m) => (
        <Module key={m.key} angle={m.angle} y={m.y} state={m.state} />
      ))}
    </group>
  );
}

export default function StationScene({
  completed,
  current,
  total,
  interactive = false,
  className,
}: {
  completed: number[];
  current: number;
  total: number;
  interactive?: boolean;
  className?: string;
}) {
  // safety-net: forzar un remeasure tras el layout inicial
  useEffect(() => {
    const id = window.setTimeout(() => window.dispatchEvent(new Event("resize")), 80);
    return () => window.clearTimeout(id);
  }, []);
  return (
    <Canvas
      className={className}
      style={{ width: "100%", height: "100%" }}
      camera={{ position: [0, 1.5, 9], fov: 42 }}
      dpr={[1, 2]}
      gl={{ antialias: true }}
    >
        <color attach="background" args={["#04080a"]} />
        <fog attach="fog" args={["#04080a", 10, 26]} />
        <ambientLight intensity={0.35} />
        <pointLight position={[6, 6, 6]} intensity={40} color={GREEN} distance={40} />
        <pointLight position={[-6, -2, -4]} intensity={20} color={TEAL} distance={40} />
        <Stars radius={60} depth={40} count={2500} factor={3} saturation={0} fade speed={0.6} />
        <Float speed={interactive ? 1.2 : 0.8} rotationIntensity={0.15} floatIntensity={0.4}>
          <Station completed={completed} current={current} total={total} />
        </Float>
        <Drone />
        <Drone speed={-0.35} radius={5.4} tilt={-0.4} />
        <Planet />
        <EffectComposer>
          <Bloom intensity={1.1} luminanceThreshold={0.2} luminanceSmoothing={0.9} mipmapBlur radius={0.7} />
        </EffectComposer>
    </Canvas>
  );
}
