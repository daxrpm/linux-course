// Historia de "Tux y la Estación". Diálogos que enmarcan cada nivel del CTF.
export type Speaker = "SANDBOX" | "TUX" | "SISTEMA" | "INTRUSO";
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
    { speaker: "SANDBOX", text: "Última fase del Acto I. Para recuperarme del todo necesitas privilegios de root." },
    { speaker: "TUX", text: "Averiguo qué puedo ejecutar como root y tomo el control total. Think like a root." },
  ],
  7: [
    { speaker: "SANDBOX", text: "Algo devora mi CPU. Un proceso que tú no lanzaste corre en la sombra." },
    { speaker: "TUX", text: "Para cazar a un intruso primero hay que verlo. Listo los procesos y lo termino." },
  ],
  8: [
    { speaker: "SANDBOX", text: "No solo gastaba recursos: abrió un puerto para filtrar datos al exterior." },
    { speaker: "TUX", text: "Descubro en qué puerto escucha y me asomo a leer qué transmite esa baliza." },
  ],
  9: [
    { speaker: "INTRUSO", text: "¿Me mataste? Qué tierno. Programé mi regreso. Siempre vuelvo." },
    { speaker: "TUX", text: "Persistencia por cron, con el payload en base64. Lo decodifico y le corto el regreso." },
  ],
  10: [
    { speaker: "SANDBOX", text: "El intruso dejó un paquete con lo que pensaba robar. Varios archivos, uno auténtico." },
    { speaker: "TUX", text: "No confío en los nombres: verifico la integridad con hashes. El forense no adivina." },
  ],
  11: [
    { speaker: "SANDBOX", text: "Interceptamos su último mensaje, pero llegó saboteado. Ilegible." },
    { speaker: "TUX", text: "Linux tiene bisturís para el texto. Con una sola pasada lo restauro." },
  ],
  12: [
    { speaker: "SANDBOX", text: "Falta blindarme para que no vuelva jamás. Escribe el parche y verifícalo." },
    { speaker: "TUX", text: "Cierro cada puerta que dejó abierta. Solo pasa si de verdad limpiamos todo. Think like a root." },
  ],
};

// Cierre del Acto I: la celebración se corta cuando aparece el intruso.
export const interludeBeats: Beat[] = [
  { speaker: "SISTEMA", text: "Acceso root restaurado. Todos los módulos en línea." },
  { speaker: "SANDBOX", text: "Lo lograste, operador. La estación respira de nuevo. Por un momento..." },
  { speaker: "SISTEMA", text: "⚠ ALERTA: proceso desconocido consumiendo CPU · conexión saliente a 10.13.37.66" },
  { speaker: "INTRUSO", text: "¿De verdad creíste que la falla fue un accidente? Nunca me fui, operador." },
  { speaker: "TUX", text: "La misma IP del registro. No fue un fallo: fue él. La operación no terminó." },
  { speaker: "SANDBOX", text: "Ahora no defiendes: cazas. Empieza el Acto II." },
];

export const outroBeats: Beat[] = [
  { speaker: "SISTEMA", text: "Intruso neutralizado · persistencia erradicada · estación blindada." },
  { speaker: "SANDBOX", text: "Se acabó. Lo cazaste y cerraste cada puerta que dejó abierta. Gracias, operador." },
  { speaker: "TUX", text: "Aprendiste Linux de verdad: navegar, leer, buscar, pipes, permisos, root... y también procesos, red y forense." },
  { speaker: "TUX", text: "Ya no eres quien no sabía ni entrar por SSH. Ahora defiendes sistemas. Nos vemos en la próxima misión. 🐧" },
];
