// Registro de sprites ASCII de las cinemáticas. Se importan en crudo (?raw) para
// no pelear con backticks/backslashes dentro del arte (regla del proyecto).
import nave1 from "./nave-1.txt?raw";
import nave2 from "./nave-2.txt?raw";
import estacion from "./estacion.txt?raw";
import estacionAlarma from "./estacion-alarma.txt?raw";
import tuxWalk1 from "./tux-walk-1.txt?raw";
import tuxWalk2 from "./tux-walk-2.txt?raw";
import tuxSalute from "./tux-salute.txt?raw";
import tuxAlerta from "./tux-alerta.txt?raw";
import consola from "./consola.txt?raw";
import rack from "./rack.txt?raw";
import candado from "./candado.txt?raw";
import candadoAbierto from "./candado-abierto.txt?raw";
import intruso from "./intruso.txt?raw";
import intruso2 from "./intruso-2.txt?raw";
import nucleoRoot from "./nucleo-root.txt?raw";
import radar from "./radar.txt?raw";
import tuxMini from "./tux-mini.txt?raw";

const trim = (s: string) => s.replace(/\n+$/, "");

export const S = {
  nave1: trim(nave1),
  nave2: trim(nave2),
  estacion: trim(estacion),
  estacionAlarma: trim(estacionAlarma),
  tuxWalk1: trim(tuxWalk1),
  tuxWalk2: trim(tuxWalk2),
  tuxSalute: trim(tuxSalute),
  tuxAlerta: trim(tuxAlerta),
  consola: trim(consola),
  rack: trim(rack),
  candado: trim(candado),
  candadoAbierto: trim(candadoAbierto),
  intruso: trim(intruso),
  intruso2: trim(intruso2),
  nucleoRoot: trim(nucleoRoot),
  radar: trim(radar),
  tuxMini: trim(tuxMini),
};

/** pares de frames listos para actores animados. */
export const FRAMES = {
  nave: [S.nave1, S.nave2],
  tuxWalk: [S.tuxWalk1, S.tuxWalk2],
  intruso: [S.intruso, S.intruso2],
};
