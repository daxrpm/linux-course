// Arte ASCII de Tux (importado en crudo desde .txt para no pelear con escapes).
import tuxHero from "./tux.txt?raw";
import tuxMini from "./tux-mini.txt?raw";

export const TUX_HERO = tuxHero.replace(/\n+$/, "");
export const TUX_MINI = tuxMini.replace(/\n+$/, "");
