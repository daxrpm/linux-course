// cinema.ts — modelo declarativo de las cinemáticas ASCII de "Tux y la Estación".
// Una Scene es una secuencia de Shots. Cada Shot coloca "actores" (arte ASCII) en
// el escenario y los mueve de una pose a otra; el reproductor (Cinematic.tsx) lo
// interpreta con transforms de CSS. Ligero, sin librerías nuevas, sin WebGL.
import type { Speaker } from "../data/story";

export type CinColor = "green" | "bright" | "red" | "azure" | "dim" | "phos";

/** Pose de un actor en el escenario. x/y en % del escenario (0–100). */
export interface Pose {
  x: number;
  y: number;
  scale?: number;
  opacity?: number;
  rot?: number; // grados
}

export interface Actor {
  /** arte ASCII fijo (ignorado si se pasan `frames`). */
  art?: string;
  /** frames alternos para animar (parpadeo de motor, glitch, etc.). */
  frames?: string[];
  fps?: number; // velocidad de los frames (default 6)
  from: Pose;
  to?: Pose; // si falta, el actor queda quieto en `from`
  color?: CinColor;
  size?: number; // font-size px (default 12)
  glow?: boolean;
  /** retraso antes de empezar a moverse, en ms. */
  delay?: number;
}

export interface Shot {
  id?: string;
  dur: number; // duración del plano en ms
  actors?: Actor[];
  /** subtítulo en personaje (con typewriter). */
  caption?: { speaker: Speaker; text: string };
  /** rótulo grande centrado (títulos de sección, "CONEXIÓN ESTABLECIDA", etc.). */
  title?: string;
  titleColor?: CinColor;
  /** efecto sobre todo el escenario. */
  fx?: "shake" | "glitch" | "flicker" | "alarm";
}

export type Scene = Shot[];
