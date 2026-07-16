// Prueba funcional del shell de la web (determinista, sin navegador).
import { buildStation } from "../src/lib/vfs";
import { Shell } from "../src/lib/shell";
import { station } from "../src/data/levels.generated";

let pass = 0;
let fail = 0;
function check(name: string, cond: boolean, got?: string) {
  if (cond) {
    pass++;
    console.log(`  ✓ ${name}`);
  } else {
    fail++;
    console.log(`  ✗ ${name}${got !== undefined ? `  -> got: ${JSON.stringify(got).slice(0, 80)}` : ""}`);
  }
}

const sh = new Shell(buildStation());
const run = (c: string) => sh.exec(c).output;

console.log("── navegación / lectura ──");
check("ls -a muestra .bienvenida", run("ls -a").includes(".bienvenida"));
check("cat .bienvenida trae flag 0", run("cat .bienvenida").includes("VSBX{ENLACE_ESTABLECIDO}"));
run("cd /opt/estacion/bitacora");
check("cd cambia cwd", sh.cwd === "/opt/estacion/bitacora");
check("cat entrada-042 trae flag 1", run("cat entrada-042.txt").includes("VSBX{MAPA_DE_LA_ESTACION}"));
sh.exec("cd ~");

console.log("── buscar / pipes ──");
check("grep -r credencial (flag 3)", run("grep -r CLAVE_MAESTRA /opt/estacion").includes("VSBX{CREDENCIAL_FILTRADA}"));
check("tail sistema.log (flag 2)", run("tail /opt/estacion/logs/sistema.log").includes("VSBX{REGISTRO_RECUPERADO}"));
const pipe = run("grep FALLO /opt/estacion/logs/acceso.log | awk '{print $NF}' | sort | uniq -c | sort -rn | head -1");
check("pipe top IP = 10.13.37.66", pipe.includes("10.13.37.66"), pipe);

console.log("── permisos / sudo ──");
check("recuperar.sh sin +x da permiso denegado", run("./recuperar.sh").includes("Permiso denegado"));
run("chmod +x recuperar.sh");
check("tras chmod +x corre (flag 5)", run("./recuperar.sh").includes("VSBX{PERMISOS_RESTAURADOS}"));
check("sudo -l lista el comando", run("sudo -l").includes("recuperar-root"));
check("sudo recuperar-root (flag 6)", run("sudo /opt/estacion/bin/recuperar-root").includes("VSBX{ROOT_ACCESS_GRANTED}"));

console.log("── robustez nueva ──");
check("mkdir + cd al nuevo dir", (run("mkdir prueba"), run("cd prueba"), sh.cwd.endsWith("/prueba")));
sh.exec("cd ~");
check("echo con redirección > archivo", (run("echo hola mundo > nota.txt"), run("cat nota.txt").includes("hola mundo")));
check("redirección >> agrega", (run("echo linea2 >> nota.txt"), run("cat nota.txt").includes("linea2")));
check("rm borra archivo", (run("rm nota.txt"), run("cat nota.txt").includes("No existe")));
check("uname -a", run("uname -a").includes("Linux"));
check("wc -l cuenta líneas del log", parseInt(run("wc -l /opt/estacion/logs/acceso.log")) > 100);
check("comando inexistente da error claro", run("foobar").includes("comando no encontrado"));
check("variables de entorno", (run("export SECTOR=delta"), run("echo $SECTOR") === "delta"));
check("comillas simples no expanden variables", run("echo '$SECTOR'") === "$SECTOR");
check("operadores && y ||", run("cat no-existe && echo fallo || echo recuperado").trim().endsWith("recuperado"));
check("printf interpreta formato", run("printf 'sector=%s\\n' 7") === "sector=7");
check("tee escribe y conserva stdout", run("echo telemetria | tee telemetria.txt") === "telemetria" && run("cat telemetria.txt") === "telemetria");
check("stat describe archivos", run("stat telemetria.txt").includes("archivo regular"));
check("redirección de entrada <", run("wc < telemetria.txt") === "1 1 10");
check("contrato: volumen del log de accesos", parseInt(run("wc -l /opt/estacion/logs/acceso.log")) === station.fixtures.accessNoiseLines + station.fixtures.accessAttackLines);

console.log("── autocompletado (TAB) ──");
check("completa comando 'gr' -> grep", sh.completions("gr").includes("grep"));
check("completa ruta en /opt/estacion", sh.completions("cd /opt/estacion/log").some((c) => c.includes("logs")));
check("completa archivos del home", sh.completions("cat recup").some((c) => c.includes("recuperar.sh")));

console.log("── comodines (glob) ──");
sh.exec("cd /opt/estacion/bitacora");
check("cat entrada-*.txt lee todas las entradas", run("cat entrada-*.txt").includes("VSBX{MAPA_DE_LA_ESTACION}"));
sh.exec("cd ~");

console.log("── ACTO II · nivel 7 (procesos) ──");
check("ps aux muestra el proceso intruso", run("ps aux").includes("minero-x"));
check("ps | grep minero filtra al intruso", run("ps aux | grep minero").includes("6626"));
check("kill sin PID válido da error", run("kill 99999").includes("No existe el proceso"));
run("kill 6626");
check("tras kill, ps ya no muestra minero-x", !run("ps aux").includes("minero-x"));
check("kill deja archivo con flag 7", run("cat ~/proceso-eliminado.txt").includes("VSBX{PROCESO_NEUTRALIZADO}"));

console.log("── ACTO II · nivel 8 (red) ──");
check("ss -tlnp muestra el puerto 4444", run("ss -tlnp").includes("127.0.0.1:4444"));
check("curl localhost:4444 trae flag 8", run("curl localhost:4444").includes("VSBX{BALIZA_SILENCIADA}"));
check("curl a otro puerto rechaza", run("curl 127.0.0.1:8080").includes("refused"));

console.log("── ACTO II · nivel 9 (persistencia + base64) ──");
const cron = run("cat /etc/cron.d/refuerzo");
check("cron.d/refuerzo existe con base64", cron.includes("base64 -d"));
const b64 = cron.split("operador echo ")[1].split(" |")[0];
check("base64 -d decodifica la flag 9", run(`echo ${b64} | base64 -d`).includes("VSBX{PERSISTENCIA_ERRADICADA}"));
run("rm /etc/cron.d/refuerzo");
check("rm elimina la persistencia", run("cat /etc/cron.d/refuerzo").includes("No existe"));

console.log("── ACTO II · nivel 10 (forense) ──");
check("file identifica el tar.gz", run("file /var/tmp/botin.tar.gz").includes("gzip"));
sh.exec("cd /var/tmp");
check("tar -tzf lista el contenido", run("tar -tzf botin.tar.gz").includes("manifiesto.sha256"));
run("tar -xzf botin.tar.gz");
check("tar -xzf extrae evidencia-02.txt", run("ls").includes("evidencia-02.txt"));
const manifiesto = run("cat manifiesto.sha256");
const hash02 = run("sha256sum evidencia-02.txt").split("  ")[0];
check("sha256sum de evidencia-02 coincide con el manifiesto", manifiesto.includes(hash02));
check("evidencia auténtica (02) trae flag 10", run("cat evidencia-02.txt").includes("VSBX{EVIDENCIA_ASEGURADA}"));
sh.exec("cd ~");

console.log("── ACTO II · nivel 11 (cirugía de texto) ──");
check("tr restaura mayúsculas y guion (flag 11)", run("cat /opt/estacion/comms/auxilio.txt | tr 'a-z-' 'A-Z_'").includes("VSBX{MENSAJE_RESTAURADO}"));
check("sed sustituye guion por guion bajo", run("echo a-b-c | sed 's/-/_/g'") === "a_b_c");
check("cut extrae campo por delimitador", run("echo uno:dos:tres | cut -d: -f2") === "dos");

console.log("── ACTO II · nivel 12 (blindaje final) ──");
const beforePatch = run("sudo /opt/estacion/bin/verificar-parche");
check("verificar-parche exige el parche antes de darlo", !beforePatch.includes("VSBX{ESTACION_BLINDADA}"));
run("echo 'blindaje=activo' > ~/parche.conf");
check("parche.conf escrito con redirección", run("cat ~/parche.conf").includes("blindaje=activo"));
check("verificar-parche entrega flag 12 con todo limpio", run("sudo /opt/estacion/bin/verificar-parche").includes("VSBX{ESTACION_BLINDADA}"));

console.log("── persistencia de la estación ──");
const snapshot = sh.snapshot();
const restored = new Shell(buildStation());
restored.restore(snapshot);
check("restaura el directorio actual", restored.cwd === sh.cwd);
check("restaura archivos creados", restored.exec("cat ~/parche.conf").output.includes("blindaje=activo"));
check("restaura procesos eliminados", !restored.exec("ps aux").output.includes("minero-x"));
check("rehidrata ejecutables del mundo base", restored.exec("sudo /opt/estacion/bin/verificar-parche").output.includes("VSBX{ESTACION_BLINDADA}"));

console.log(`\nRESULTADO: ${pass} pasadas, ${fail} fallidas`);
if (fail > 0) process.exit(1);
