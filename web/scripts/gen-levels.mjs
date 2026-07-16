// gen-levels.mjs — genera src/data/levels.generated.ts desde la fuente única ../../levels/levels.json
// Se ejecuta automáticamente antes de `dev` y `build` (ver package.json).
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const SRC = resolve(__dirname, "../../levels/levels.json");
const WORLD_SRC = resolve(__dirname, "../../world/station.json");
const OUT = resolve(__dirname, "../src/data/levels.generated.ts");

const data = JSON.parse(readFileSync(SRC, "utf8"));
const station = JSON.parse(readFileSync(WORLD_SRC, "utf8"));

const banner = `// AUTO-GENERADO por scripts/gen-levels.mjs — NO editar a mano.
// Fuente de verdad: levels/levels.json (en la raíz del repo).
`;

const body = `${banner}
export interface Level {
  id: number;
  act: number;
  codename: string;
  title: string;
  story: string;
  objective: string;
  hints: string[];
  commands: string[];
  flag: string;
}

export interface MissionMeta {
  codename: string;
  title: string;
  intro: string;
  flag_prefix: string;
}

export interface Act {
  id: number;
  codename: string;
  title: string;
  intro: string;
}

export interface StationContract {
  version: number;
  identity: { user: string; hostname: string; home: string; timezone: string };
  threat: { attackerIp: string; minerPid: number; beaconPid: number; beaconPort: number };
  fixtures: { systemLogLines: number; accessNoiseLines: number; accessAttackLines: number; timestampDate: string };
}

export const mission: MissionMeta = ${JSON.stringify(data.mission, null, 2)};

export const acts: Act[] = ${JSON.stringify(data.acts ?? [], null, 2)};

export const interlude: string = ${JSON.stringify(data.interlude ?? "")};

export const outro: string = ${JSON.stringify(data.outro)};

export const station: StationContract = ${JSON.stringify(station, null, 2)};

export const levels: Level[] = ${JSON.stringify(data.levels, null, 2)};
`;

mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, body, "utf8");
console.log(`[gen-levels] ${data.levels.length} niveles -> src/data/levels.generated.ts`);
