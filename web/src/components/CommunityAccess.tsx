import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CloudCheck, CloudSlash, Trophy, UserCircle, X } from "./ui-icons";
import { levels, useMission } from "../store/mission";
import { useCommunity } from "../store/community";

export default function CommunityAccess({ compact = false }: { compact?: boolean }) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const profile = useCommunity((state) => state.profile);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={compact ? "header-icon community-trigger" : "community-access"}
        aria-label={profile ? `Ranking de ${profile.username}` : "Crear alias y ver leaderboard"}
        title={profile ? `@${profile.username}` : "Comunidad"}
      >
        {profile ? <UserCircle size={compact ? 19 : 18} weight="fill" /> : <Trophy size={compact ? 19 : 18} />}
        {!compact && <span>{profile ? `@${profile.username}` : "Leaderboard"}</span>}
      </button>
      <AnimatePresence>{open && <CommunityDialog onClose={close} />}</AnimatePresence>
    </>
  );
}

function CommunityDialog({ onClose }: { onClose: () => void }) {
  const dialogRef = useRef<HTMLElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const [username, setUsername] = useState("");
  const { profile, leaderboard, network, error, register, refreshLeaderboard, clearError } = useCommunity();
  const completed = useMission((state) => state.completed);
  const localFlags = levels.filter((level) => completed.includes(level.id)).map((level) => level.flag);

  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeRef.current?.focus();
    void refreshLeaderboard();
    const keys = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
      if (event.key !== "Tab") return;
      const nodes = Array.from(dialogRef.current?.querySelectorAll<HTMLElement>(
        'button:not([disabled]), input:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
      ) ?? []);
      if (!nodes.length) return;
      const last = nodes[nodes.length - 1];
      if (event.shiftKey && document.activeElement === nodes[0]) { event.preventDefault(); last.focus(); }
      if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); nodes[0].focus(); }
    };
    window.addEventListener("keydown", keys);
    return () => { window.removeEventListener("keydown", keys); previous?.focus(); };
  }, [onClose, refreshLeaderboard]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    clearError();
    try { await register(username, localFlags); } catch { /* el store expone el mensaje */ }
  };

  return (
    <motion.div
      className="dialog-scrim"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      onMouseDown={(event) => event.target === event.currentTarget && onClose()}
    >
      <motion.section
        ref={dialogRef}
        role="dialog" aria-modal="true" aria-labelledby="community-title"
        className="community-dialog"
        initial={{ opacity: 0, y: 12, scale: .98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 8 }}
      >
        <header className="map-header">
          <div>
            <div className="eyebrow text-green">Comunidad V-Sandbox</div>
            <h2 id="community-title" className="mt-1 text-xl font-semibold text-inkbright">Tabla de operadores</h2>
          </div>
          <button ref={closeRef} type="button" onClick={onClose} className="icon-action" aria-label="Cerrar"><X size={19} /></button>
        </header>

        <div className="community-content">
          {!profile ? (
            <form onSubmit={(event) => void submit(event)} className="identity-card">
              <div className="section-icon"><UserCircle size={20} /></div>
              <div className="min-w-0 flex-1">
                <label htmlFor="community-username" className="section-label">Elige tu alias</label>
                <p className="mt-1 text-xs leading-5 text-inkdim">Será público en el ranking. Tu sesión queda ligada a este navegador.</p>
                <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                  <input id="community-username" className="field min-w-0 flex-1" value={username} onChange={(event) => setUsername(event.target.value)} placeholder="dax_operator" minLength={3} maxLength={24} pattern="[A-Za-z0-9][A-Za-z0-9_-]{2,23}" autoComplete="username" required />
                  <button className="btn-primary" disabled={network === "loading"}>{network === "loading" ? "Registrando…" : "Entrar al ranking"}</button>
                </div>
              </div>
            </form>
          ) : (
            <div className="identity-card is-online">
              <div className="section-icon"><UserCircle size={20} weight="fill" /></div>
              <div className="min-w-0 flex-1"><span className="section-label">Operador sincronizado</span><strong className="mt-1 block text-base text-inkbright">@{profile.username}</strong></div>
              <div className={`network-state is-${network}`}>{network === "offline" ? <CloudSlash size={17} /> : <CloudCheck size={17} />}<span>{network === "offline" ? "Local" : "Online"}</span></div>
            </div>
          )}

          {error && <div className="community-error" role="alert">{error}</div>}

          <div className="leaderboard-heading">
            <div><span className="section-label">Leaderboard</span><p>Flags validadas por el control central</p></div>
            <button type="button" onClick={() => void refreshLeaderboard()} className="text-action">Actualizar</button>
          </div>
          <div className="leaderboard-table">
            {leaderboard.length ? leaderboard.map((entry) => (
              <div key={entry.username} className={entry.username === profile?.username ? "is-self" : ""}>
                <span className="rank-number">#{String(entry.rank).padStart(2, "0")}</span>
                <strong>@{entry.username}</strong>
                <span>{entry.completed}/{entry.total}</span>
                <div><i style={{ width: `${Math.round((entry.completed / entry.total) * 100)}%` }} /></div>
              </div>
            )) : <p className="empty-leaderboard">El leaderboard aparecerá cuando el control central esté publicado.</p>}
          </div>
        </div>
      </motion.section>
    </motion.div>
  );
}
