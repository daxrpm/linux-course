import { mission } from "../data/levels.generated";
import { useMission, levels } from "../store/mission";

export default function HUDBar({ onOpenMap }: { onOpenMap: () => void }) {
  const { current, completed, goTo, setPhase, isUnlocked } = useMission();
  const pct = Math.round((completed.length / levels.length) * 100);

  return (
    <header className="sticky top-0 z-30 border-b border-edge bg-void/80 backdrop-blur-xl">
      <div className="mx-auto flex max-w-[1400px] items-center gap-4 px-4 py-3 sm:px-6">
        <button onClick={() => setPhase("landing")} className="group flex items-center gap-2">
          <span className="grid h-7 w-7 place-items-center rounded-md border border-amber/40 bg-amber/10 font-mono text-xs font-bold text-amber">
            V
          </span>
          <span className="hidden font-mono text-xs uppercase tracking-widest text-inkdim group-hover:text-ink sm:block">
            {mission.codename}
          </span>
        </button>

        {/* dots de niveles */}
        <div className="hidden flex-1 items-center justify-center gap-1.5 md:flex">
          {levels.map((l) => {
            const done = completed.includes(l.id);
            const isCur = l.id === current;
            const unlocked = isUnlocked(l.id);
            return (
              <button
                key={l.id}
                disabled={!unlocked}
                onClick={() => goTo(l.id)}
                title={`Nivel ${l.id}: ${l.codename}`}
                className="group relative flex items-center"
              >
                <span
                  className={[
                    "h-2.5 w-2.5 rounded-full transition-all",
                    done ? "bg-phosphor" : isCur ? "bg-amber ring-4 ring-amber/20" : unlocked ? "bg-edge2" : "bg-edge/60",
                  ].join(" ")}
                />
                {l.id < levels.length - 1 && (
                  <span className={`h-px w-5 ${completed.includes(l.id) ? "bg-phosphor/50" : "bg-edge"}`} />
                )}
              </button>
            );
          })}
        </div>

        {/* progreso + acciones */}
        <div className="ml-auto flex items-center gap-3 md:ml-0">
          <div className="hidden items-center gap-2 sm:flex">
            <div className="h-1.5 w-24 overflow-hidden rounded-full bg-edge">
              <div className="h-full bg-gradient-to-r from-amber to-amber-soft transition-all duration-500" style={{ width: `${pct}%` }} />
            </div>
            <span className="font-mono text-xs text-inkdim">{pct}%</span>
          </div>
          <button onClick={onOpenMap} className="btn-ghost px-3 py-1.5 text-xs">
            Mapa
          </button>
        </div>
      </div>
    </header>
  );
}
