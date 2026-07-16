// Historia de "Tux y la Estación". Diálogos que enmarcan cada nivel del CTF.
export type Speaker = "SANDBOX" | "TUX" | "SISTEMA";
export interface Beat {
  speaker: Speaker;
  text: string;
}

export const introBeats: Beat[] = [
  { speaker: "SISTEMA", text: "Señal de auxilio detectada. Origen: estación orbital V-SANDBOX." },
  { speaker: "TUX", text: "Aquí Tux. Recibo la señal. Voy en camino a la estación." },
  { speaker: "SANDBOX", text: "...operador... por fin. Mis sistemas fallan y el acceso root está bloqueado. Necesito que tomes el control desde la terminal." },
  { speaker: "TUX", text: "Tranquila, SANDBOX. Para eso vine. Vamos módulo por módulo." },
];

// beats por nivel: se muestran como briefing en personaje antes/junto al reto.
export const levelBeats: Record<number, Beat[]> = {
  0: [
    { speaker: "SANDBOX", text: "Estás dentro por SSH. Primero oriéntate: mira qué hay en tu carpeta, incluso lo oculto." },
    { speaker: "TUX", text: "Un archivo de bienvenida escondido... lo abro y saco el primer código." },
  ],
  1: [
    { speaker: "SANDBOX", text: "Para reparar la estación hay que conocerla. Recorre los módulos en /opt/estacion." },
    { speaker: "TUX", text: "A explorar la bitácora. Ahí debe estar el siguiente código." },
  ],
  2: [
    { speaker: "SANDBOX", text: "El registro tiene miles de líneas. No lo leas entero: ve directo al final." },
    { speaker: "TUX", text: "La última anomalía quedó al fondo del log. Voy por ella." },
  ],
  3: [
    { speaker: "SANDBOX", text: "Alguien dejó una credencial olvidada en algún archivo. Búscala en todo el sistema." },
    { speaker: "TUX", text: "Buscar a mano sería eterno. Dejo que la máquina la encuentre por mí." },
  ],
  4: [
    { speaker: "SANDBOX", text: "El log de accesos guarda miles de intentos. Uno insistió más que nadie: el intruso." },
    { speaker: "TUX", text: "Encadeno comandos con tuberías y dejo que salga solo. Esto es el corazón de Linux." },
  ],
  5: [
    { speaker: "SANDBOX", text: "El script de recuperación existe, pero no corre. Le falta permiso de ejecución." },
    { speaker: "TUX", text: "Un archivo no se ejecuta solo por existir. Le doy permiso y lo lanzo." },
  ],
  6: [
    { speaker: "SANDBOX", text: "Última fase. Para recuperarme del todo necesitas privilegios de root." },
    { speaker: "TUX", text: "Averiguo qué puedo ejecutar como root y tomo el control total. Think like a root." },
  ],
};

export const outroBeats: Beat[] = [
  { speaker: "SISTEMA", text: "Acceso root restaurado. Todos los módulos en línea." },
  { speaker: "SANDBOX", text: "Lo lograste, operador. La estación es tuya. Gracias." },
  { speaker: "TUX", text: "Y tú aprendiste a moverte en Linux desde cero: navegar, leer, buscar, pipes, permisos y root." },
  { speaker: "TUX", text: "Esto es solo la puerta. Nos vemos en la próxima misión. 🐧" },
];
