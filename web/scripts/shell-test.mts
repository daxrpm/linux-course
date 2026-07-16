// Prueba funcional del shell de la web (determinista, sin navegador).
import { buildStation } from "../src/lib/vfs";
import { Shell } from "../src/lib/shell";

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

console.log("── autocompletado (TAB) ──");
check("completa comando 'gr' -> grep", sh.completions("gr").includes("grep"));
check("completa ruta en /opt/estacion", sh.completions("cd /opt/estacion/log").some((c) => c.includes("logs")));
check("completa archivos del home", sh.completions("cat recup").some((c) => c.includes("recuperar.sh")));

console.log(`\nRESULTADO: ${pass} pasadas, ${fail} fallidas`);
if (fail > 0) process.exit(1);
