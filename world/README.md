# Contrato de la estación

`station.json` contiene los parámetros que deben ser idénticos en la terminal web
y en el contenedor Linux: identidad, amenaza, procesos, puerto y tamaño de fixtures.

La web lo incorpora mediante `web/scripts/gen-levels.mjs`. Docker lo copia a
`/opt/mission/station.json` y `plant.sh` lo lee con `jq`. Los textos pedagógicos,
objetivos, pistas y flags continúan en `levels/levels.json`.

Cambiar una IP, puerto, PID o volumen de datos exige editar únicamente este contrato.
