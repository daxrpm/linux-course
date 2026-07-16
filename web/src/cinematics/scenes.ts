// scenes.ts — guion visual de "Tux y la Estación" en ASCII.
// Cada escena es una secuencia de planos (Shot) que el reproductor Cinematic.tsx
// interpreta. Sprites en ../ascii/sprites (importados en crudo).
import type { Scene } from "../lib/cinema";
import { S, FRAMES } from "../ascii/sprites";

// ── mini-arte inline para algunos planos ─────────────────────────────────────
const LOG_RAIN = `2026-07-16 sistema INFO ciclo 3998 ok
2026-07-16 sistema INFO ciclo 3999 ok
2026-07-16 sistema INFO ciclo 4000 ok
2026-07-16 sistema WARN ultima anomalia
2026-07-16 sistema NOTE  >>> flag <<<`;

const IP_STORM = `192.168.0.5   FALLO
 45.61.7.2    FALLO   8.8.4.4  EXITO
  10.13.37.66 FALLO  172.16.4.9 FALLO
 10.13.37.66 FALLO   10.0.0.23  FALLO
  10.13.37.66 FALLO  190.22.8.14 FALLO`;

const BOTIN = `+----[ botin.tar.gz ]----+
| evidencia-01.txt  (?)  |
| evidencia-02.txt  (!)  |
| evidencia-03.txt  (?)  |
| manifiesto.sha256      |
+------------------------+`;

const GLITCH_MSG = `[ TRANSMISION INTERCEPTADA ]
   v s b x { m e n s a j e
     - r e s t a u r a d o }
   ...corrupto: restaurar...`;

// ── INTRO (Acto I): la señal de auxilio y la llegada de Tux ──────────────────
export const introScene: Scene = [
  {
    dur: 4200,
    title: "SEÑAL DE AUXILIO",
    titleColor: "red",
    fx: "alarm",
    actors: [{ art: S.estacionAlarma, from: { x: 50, y: 52, opacity: 0.4 }, to: { x: 50, y: 52, opacity: 1 }, color: "red", size: 13 }],
    caption: { speaker: "SISTEMA", text: "Señal de auxilio detectada. Origen: estación orbital V-SANDBOX." },
  },
  {
    dur: 4600,
    actors: [
      { frames: FRAMES.nave, fps: 5, from: { x: -20, y: 45 }, to: { x: 42, y: 45 }, color: "green", size: 13, glow: true },
    ],
    caption: { speaker: "TUX", text: "Aquí Tux. Recibo la señal. Voy en camino a la estación." },
  },
  {
    dur: 5200,
    actors: [
      { art: S.estacion, from: { x: 68, y: 50, opacity: 0.6 }, to: { x: 68, y: 50, opacity: 1 }, color: "azure", size: 12 },
      { frames: FRAMES.nave, fps: 4, from: { x: 20, y: 62 }, to: { x: 50, y: 58 }, color: "green", size: 12, glow: true },
    ],
    caption: { speaker: "SANDBOX", text: "...operador... por fin. Mis sistemas fallan y el acceso root está bloqueado. Toma el control desde la terminal." },
  },
  {
    dur: 4800,
    title: "CONEXIÓN ESTABLECIDA",
    actors: [
      { art: S.estacion, from: { x: 66, y: 52, opacity: 1 }, to: { x: 66, y: 52, opacity: 1 }, color: "green", size: 12 },
      { art: S.tuxSalute, from: { x: 34, y: 55, opacity: 0 }, to: { x: 34, y: 55, opacity: 1 }, color: "green", size: 14, glow: true },
    ],
    caption: { speaker: "TUX", text: "Tranquila, SANDBOX. Para eso vine. Vamos módulo por módulo." },
  },
];

// ── Mini-escenas por nivel (Acto I y II) ─────────────────────────────────────
// Breves (1 plano). Aportan el "gancho" visual antes de cada reto.
const levelScenes: Record<number, Scene> = {
  0: [
    {
      dur: 4200,
      actors: [{ art: S.consola, from: { x: 50, y: 48, opacity: 0 }, to: { x: 50, y: 48, opacity: 1 }, color: "green", size: 13, glow: true }],
      caption: { speaker: "SANDBOX", text: "Estás dentro por SSH. Oriéntate: mira tu carpeta, incluso lo oculto." },
    },
  ],
  1: [
    {
      dur: 4200,
      actors: [{ art: S.estacion, from: { x: 50, y: 50, scale: 0.9 }, to: { x: 50, y: 50, scale: 1.05 }, color: "azure", size: 12 }],
      caption: { speaker: "TUX", text: "Para reparar la estación hay que conocerla. A explorar la bitácora." },
    },
  ],
  2: [
    {
      dur: 4200,
      fx: "flicker",
      actors: [{ art: LOG_RAIN, from: { x: 50, y: 30, opacity: 0.5 }, to: { x: 50, y: 62, opacity: 1 }, color: "dim", size: 11 }],
      caption: { speaker: "TUX", text: "Miles de líneas de log. No las leo todas: voy directo al final." },
    },
  ],
  3: [
    {
      dur: 4200,
      actors: [{ art: S.radar, from: { x: 50, y: 48, rot: -6 }, to: { x: 50, y: 48, rot: 6 }, color: "green", size: 13, glow: true }],
      caption: { speaker: "TUX", text: "Una credencial perdida entre cientos de carpetas. Que la máquina la busque." },
    },
  ],
  4: [
    {
      dur: 4600,
      fx: "flicker",
      actors: [
        { art: IP_STORM, from: { x: 50, y: 45, opacity: 0.6 }, to: { x: 50, y: 45, opacity: 1 }, color: "dim", size: 11 },
        { art: "10.13.37.66", from: { x: 50, y: 66, opacity: 0 }, to: { x: 50, y: 66, opacity: 1 }, color: "green", size: 18, glow: true },
      ],
      caption: { speaker: "TUX", text: "Un intruso insistió más que nadie. Encadeno pipes y su IP sale sola." },
    },
  ],
  5: [
    {
      dur: 4400,
      actors: [{ art: S.candado, from: { x: 50, y: 50, opacity: 1 }, to: { x: 50, y: 50, opacity: 1 }, color: "red", size: 14 }],
      caption: { speaker: "SANDBOX", text: "El script existe, pero no corre: 'permiso denegado'. Le falta la x." },
    },
  ],
  6: [
    {
      dur: 4600,
      title: "CONTROL ROOT",
      actors: [{ art: S.nucleoRoot, from: { x: 50, y: 52, scale: 0.8, opacity: 0.4 }, to: { x: 50, y: 52, scale: 1, opacity: 1 }, color: "green", size: 12, glow: true }],
      caption: { speaker: "TUX", text: "Eleva privilegios solo cuando lo necesitas. Con sudo, tomo el control total." },
    },
  ],
  7: [
    {
      dur: 4600,
      fx: "glitch",
      actors: [
        { art: S.rack, from: { x: 36, y: 50 }, to: { x: 36, y: 50 }, color: "dim", size: 12 },
        { frames: FRAMES.intruso, fps: 6, from: { x: 64, y: 52 }, to: { x: 64, y: 52 }, color: "red", size: 12 },
      ],
      caption: { speaker: "SANDBOX", text: "Algo devora mi CPU. Un proceso que tú no lanzaste corre en la sombra." },
    },
  ],
  8: [
    {
      dur: 4600,
      actors: [{ art: S.radar, from: { x: 50, y: 48, opacity: 0.7 }, to: { x: 50, y: 48, opacity: 1 }, color: "azure", size: 13, glow: true }],
      caption: { speaker: "TUX", text: "Abrió un puerto para filtrar datos. Descubro cuál y me asomo a su baliza." },
    },
  ],
  9: [
    {
      dur: 4800,
      fx: "glitch",
      actors: [{ frames: FRAMES.intruso, fps: 7, from: { x: 50, y: 50 }, to: { x: 50, y: 50 }, color: "red", size: 14 }],
      caption: { speaker: "INTRUSO", text: "¿Me mataste? Programé mi regreso. Siempre vuelvo... salvo que cortes el cron." },
    },
  ],
  10: [
    {
      dur: 4600,
      actors: [{ art: BOTIN, from: { x: 50, y: 50, opacity: 0.5 }, to: { x: 50, y: 50, opacity: 1 }, color: "green", size: 12 }],
      caption: { speaker: "TUX", text: "Un botín con señuelos. No confío en los nombres: verifico con hashes." },
    },
  ],
  11: [
    {
      dur: 4600,
      fx: "flicker",
      actors: [{ art: GLITCH_MSG, from: { x: 50, y: 50, opacity: 0.6 }, to: { x: 50, y: 50, opacity: 1 }, color: "dim", size: 12 }],
      caption: { speaker: "TUX", text: "El mensaje llegó saboteado. Con un bisturí de texto lo restauro de una pasada." },
    },
  ],
  12: [
    {
      dur: 4800,
      title: "BLINDAJE",
      actors: [{ art: S.candadoAbierto, from: { x: 50, y: 50, opacity: 0.5 }, to: { x: 50, y: 50, opacity: 1 }, color: "green", size: 14, glow: true }],
      caption: { speaker: "SANDBOX", text: "Falta blindarme para que no vuelva jamás. Escribe el parche y verifícalo." },
    },
  ],
};

// ── INTERLUDIO (Acto I → II): la victoria se corta ───────────────────────────
export const interludeScene: Scene = [
  {
    dur: 4200,
    title: "ESTACIÓN RECUPERADA",
    actors: [
      { art: S.estacion, from: { x: 50, y: 50, opacity: 0.6 }, to: { x: 50, y: 50, opacity: 1 }, color: "green", size: 13, glow: true },
      { art: S.tuxSalute, from: { x: 24, y: 58, opacity: 0 }, to: { x: 24, y: 58, opacity: 1 }, color: "green", size: 13 },
    ],
    caption: { speaker: "SANDBOX", text: "Lo lograste, operador. La estación respira de nuevo. Por un momento..." },
  },
  {
    dur: 4200,
    fx: "alarm",
    actors: [{ art: S.estacionAlarma, from: { x: 50, y: 50 }, to: { x: 50, y: 50 }, color: "red", size: 13 }],
    caption: { speaker: "SISTEMA", text: "⚠ ALERTA: proceso desconocido consumiendo CPU · conexión saliente a 10.13.37.66" },
  },
  {
    dur: 5000,
    fx: "glitch",
    actors: [{ frames: FRAMES.intruso, fps: 7, from: { x: 50, y: 50, opacity: 0 }, to: { x: 50, y: 50, opacity: 1 }, color: "red", size: 15 }],
    caption: { speaker: "INTRUSO", text: "¿De verdad creíste que la falla fue un accidente? Nunca me fui, operador." },
  },
  {
    dur: 5000,
    title: "ACTO II · CAZA AL INTRUSO",
    titleColor: "red",
    actors: [{ art: S.tuxAlerta, from: { x: 50, y: 55, opacity: 0 }, to: { x: 50, y: 55, opacity: 1 }, color: "green", size: 15, glow: true }],
    caption: { speaker: "TUX", text: "La misma IP del registro. No fue un fallo: fue él. Ahora no defiendo... cazo." },
  },
];

// ── FINAL (tras completar el Acto II) ────────────────────────────────────────
export const finalScene: Scene = [
  {
    dur: 4600,
    title: "ESTACIÓN BLINDADA",
    actors: [
      { art: S.estacion, from: { x: 50, y: 48, scale: 0.85, opacity: 0.5 }, to: { x: 50, y: 48, scale: 1.05, opacity: 1 }, color: "green", size: 13, glow: true },
    ],
    caption: { speaker: "SANDBOX", text: "Se acabó. Lo cazaste y cerraste cada puerta que dejó abierta. Gracias, operador." },
  },
  {
    dur: 5200,
    actors: [
      { art: S.tuxSalute, from: { x: 50, y: 52, opacity: 0 }, to: { x: 50, y: 52, opacity: 1 }, color: "green", size: 16, glow: true },
    ],
    caption: { speaker: "TUX", text: "Aprendiste Linux de verdad: navegar, leer, buscar, pipes, permisos, root... y también procesos, red y forense." },
  },
  {
    dur: 5200,
    title: "THINK LIKE A ROOT",
    actors: [{ art: S.tuxSalute, from: { x: 50, y: 55 }, to: { x: 50, y: 55 }, color: "green", size: 15, glow: true }],
    caption: { speaker: "TUX", text: "Ya no eres quien no sabía ni entrar por SSH. Ahora defiendes sistemas. Nos vemos en la próxima misión. 🐧" },
  },
];

export function getLevelScene(id: number): Scene | null {
  return levelScenes[id] ?? null;
}
