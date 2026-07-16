import { AnimatePresence } from "framer-motion";
import Cinematic from "./Cinematic";
import { useMission } from "../store/mission";
import { finalScene, getLevelScene, interludeScene, introScene } from "../cinematics/scenes";
import type { Scene } from "../lib/cinema";

/**
 * Orquesta las cinemáticas: lee `cinematicKey` del store, resuelve la escena y
 * aplica los efectos de cierre (marcar como vista, cambiar de fase, etc.).
 * Se monta una sola vez, por encima de todo (App).
 */
export default function CinematicHost() {
  const { cinematicKey, endCinematic, markSeen, setPhase, mode } = useMission();

  const resolve = (key: string): { scene: Scene; doneLabel?: string; onEnd: () => void } | null => {
    if (key === "intro") {
      return {
        scene: introScene,
        doneLabel: "iniciar misión ▸",
        onEnd: () => {
          markSeen("intro");
          markSeen("level-0"); // la intro ya presenta el primer nivel
          endCinematic();
          setPhase("mission");
        },
      };
    }
    if (key === "interlude") {
      return {
        scene: interludeScene,
        doneLabel: "empezar la caza ▸",
        onEnd: () => {
          markSeen("interlude");
          markSeen("level-7"); // el interludio ya presenta la caza
          endCinematic();
        },
      };
    }
    if (key === "final") {
      return {
        scene: finalScene,
        doneLabel: "ver resumen ▸",
        onEnd: () => {
          markSeen("final");
          endCinematic();
          setPhase("victory");
        },
      };
    }
    const m = key.match(/^level-(\d+)$/);
    if (m) {
      const scene = getLevelScene(parseInt(m[1], 10));
      if (!scene) return null;
      return {
        scene,
        doneLabel: mode === "external" ? "continuar misión ▸" : "a la terminal ▸",
        onEnd: () => {
          markSeen(key);
          endCinematic();
        },
      };
    }
    return null;
  };

  const resolved = cinematicKey ? resolve(cinematicKey) : null;

  return (
    <AnimatePresence>
      {resolved && (
        <Cinematic
          key={cinematicKey}
          scene={resolved.scene}
          doneLabel={resolved.doneLabel}
          onDone={resolved.onEnd}
        />
      )}
    </AnimatePresence>
  );
}
