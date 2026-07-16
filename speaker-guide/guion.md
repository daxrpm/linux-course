# Guion de speaker — "Operación: Recupera la Estación"

Workshop Linux para principiantes · V-Sandbox · 1 hora
Speaker: Dax Navarrete

> Objetivo emocional: que salgan pensando **"Linux es mío, es hermoso, y ya no le
> tengo miedo a la terminal"**. El CTF es el vehículo; la meta es engancharlos.

---

## ANTES de empezar (checklist, 15 min antes)

- [ ] VPS Hetzner encendido y aprovisionado: `sudo ./infra/setup-vps.sh 15`
- [ ] Verificado: `./infra/verify.sh 15` → todo en OK
- [ ] Credenciales listas: `cat workshop-creds.txt` (una línea por persona)
- [ ] Web desplegada y link a la mano (para los que quieran seguir después o no tengan PC).
- [ ] Tu terminal bonita lista para el gancho (fastfetch a mano).
- [ ] Reparte las credenciales por el chat privado de la comunidad al iniciar.

**Sin PC:** que abran la **web** (terminal simulada) desde el celular/navegador, o que
hagan pareja. Nadie se queda fuera.

---

## MINUTO A MINUTO

### 0:00 – 0:07 · El gancho: "esto es Linux" 🚀
Comparte tu pantalla con **tu Fedora**. Corre `fastfetch`.

> "Esto es mi máquina de todos los días. No es Windows, no es Mac. Miren: bonita,
> rápida, mía. Al final de esta hora van a entender cómo se maneja esto por dentro —
> y no con clics, con la terminal, que es donde está el verdadero poder."

Enseña 1 one-liner que impresione (cuenta intentos de login fallidos de un log):
```bash
grep FALLO acceso.log | awk '{print $NF}' | sort | uniq -c | sort -rn | head
```
> "Esto que parece magia es lo último que van a aprender hoy. Y lo van a ENTENDER."

### 0:07 – 0:15 · El mapa mental
Sin diapositivas pesadas. En vivo, explica en simple:
- Qué es la terminal (una conversación con la máquina).
- El árbol de archivos y tu `home` (`~`).
- "Todo es un archivo."
- El prompt: `usuario@máquina:ruta$`.

> "No memoricen. Solo entiendan dónde están parados. Vamos a aprender usando."

### 0:15 – 0:18 · Entramos a la estación (Nivel 0)
Todos hacen SSH con su credencial:
```bash
ssh operador@IP -p 22XX
```
Al entrar: banner de la misión. Que escriban `mission`.

> "Acaban de entrar por SSH a una máquina remota. Eso ya es una skill de ciber. Están
> dentro de una estación averiada y ustedes son el operador que la va a recuperar."

**Nivel 0 (ENLACE):** `ls -a` para ver el archivo oculto, `cat .bienvenida`.
Enseña: archivos ocultos empiezan con `.`. Que envíen su primera flag.

### 0:18 – 0:45 · La aventura (niveles 1–6)
Ritmo: tú narras cada nivel, das ~2-3 min para que lo resuelvan, y avanzas.
Usa `mission hint` para los atascados. Celebra cada flag.

**Nivel 1 · RECONOCIMIENTO** — `cd`, `ls -la`.
> "Para arreglar algo, primero hay que conocerlo. Naveguen la estación."
Enseña a leer permisos en `ls -la` (esa columna rara `-rw-r--r--`).

**Nivel 2 · REGISTRO** — `tail`, `less`.
> "El log tiene miles de líneas. Un novato lo abre entero. Ustedes van al final."
Menciona el moderno: `bat`.

**Nivel 3 · BÚSQUEDA** — `grep -r`, `find`.
> "Alguien dejó una credencial olvidada. Buscar a mano = horas. Buscar bien = 1 segundo."
Modernos: `rg`, `fd`. "En su día a día usen estos; en una máquina víctima solo hay grep."

**Nivel 4 · PIPES** — el momento estrella. 🎯
> "Aquí está el superpoder de Linux: encadenar comandos. La salida de uno es la entrada
> del otro."
Constrúyelo EN VIVO, paso a paso:
```bash
grep FALLO acceso.log                       # todos los fallos
grep FALLO acceso.log | awk '{print $NF}'   # solo la IP
... | sort | uniq -c | sort -rn | head      # contar y rankear
```
**El mensaje sobre la IA (dilo tal cual):**
> "¿Ven este `sort | uniq -c`? Esto es justo lo que le pedirían a Claude o a ChatGPT.
> Y está bien delegarlo. Pero si NO entienden qué hace un pipe o qué es un permiso,
> no van a saber si lo que la IA les dio es oro o un disparo en el pie. La terminal es
> donde piensas; la IA es donde delegas. Primero se piensa."

**Nivel 5 · PERMISOS** — `chmod +x`, `./script`.
> "El script existe pero 'Permiso denegado'. En Linux un archivo no se ejecuta solo por
> existir: necesita permiso. Entender esto es entender media seguridad de Linux."
Muestra `ls -l` (no hay `x`), `chmod +x`, y corre.

**Nivel 6 · ROOT** — `sudo -l`, `sudo`.
> "Fase final: control total. Root es el que puede TODO. Un buen operador NO vive como
> root; eleva privilegios solo cuando lo necesita. Piensen como root."
`sudo -l` (descubre qué pueden correr), luego el comando de recuperación. 🎉 Flag final.

### 0:45 – 0:53 · "Hazlo tuyo" 🎨
Vuelve a tu setup. Muéstrales de dónde salió tu Linux bonito:
- Herramientas modernas: `bat`, `eza`, `ripgrep`, `fd`, `zoxide`, `btop`, `tldr`.
- Un prompt como **starship**. Dotfiles. Ricing básico.
> "Esto que vieron hoy es la puerta, no la meta. Su terminal puede verse así de bien y
> ser suya. Linux no es sufrimiento: es libertad."

### 0:53 – 1:00 · Cierre
- Comparte el **link de la web** para que repitan la misión cuando quieran (terminal
  simulada, sin instalar nada).
- Tarea: TryHackMe "Linux Fundamentals" o instalar una distro / WSL2.
- Invita al siguiente workshop de V-Sandbox.
- Cierre: **"Think like a root. Nos vemos en la próxima."** 🔥

---

## Tips de manejo
- Si alguien rompe su contenedor: `docker restart estacion-XX` (está aislado, no afecta a nadie).
- Si el ritmo se atrasa, los niveles 5 y 6 se pueden acelerar (tú los demuestras).
- Mantén la energía alta: cada flag es una pequeña victoria, celébrala.
- Recuerda: son principiantes. Repite, ve despacio, y que nadie se sienta tonto por preguntar.

---

## El Acto II — "Caza al Intruso" (para casa / sesión 2)

Este guion cubre el **Acto I (niveles 0–6)**, que es lo que entra cómodo en 1 hora con
principiantes. El **Acto II (niveles 7–12)** es de nivel **intermedio** y está pensado
como **continuación para casa** (en la web, con las cinemáticas) o para una **segunda
sesión**. No cambies el minuto a minuto de arriba por él.

Cómo presentarlo en el cierre (0:53–1:00):
> "Recuperaron la estación... pero el que causó la falla sigue dentro. En la web les
> espera el **Acto II**: van a cazarlo. Procesos, puertos, persistencia, forense.
> Es su siguiente reto — y ya tienen todo para lograrlo."

Lo que enseña el Acto II (por si lo demuestras): `ps aux`/`kill` (nivel 7), `ss`/`curl`
(8), `cron` + `base64 -d` (9), `tar`/`sha256sum` (10), `sed`/`cut`/`tr` (11) y un
blindaje final con redirección + `sudo` (12). En el contenedor real, el proceso intruso
y la baliza `:4444` ya están vivos al arrancar (los levanta `entrypoint.sh`).
