# ABadAvatar — Preparación de USB para Xbox 360 (dashboard 2.0.17559.0)

Proyecto de **preparación de archivos** para ejecutar el exploit **ABadAvatar**
(*software-only hypervisor exploit for the Xbox 360 Dashboard*, de
[shutterbug2000/ABadAvatar](https://github.com/shutterbug2000/ABadAvatar)) en una
Xbox 360 retail con dashboard **17559**.

> **Alcance:** este proyecto únicamente prepara los archivos que se copian a un
> USB. **No modifica firmware, NAND, ni hardware de la consola.** El exploit es
> **no persistente**: el estado "hackeado" solo dura mientras la consola está
> encendida.

---

## 1. Qué es ABadAvatar

ABadAvatar es un fork de *Xbox360BadUpdate* (grimdoomer) que cambia el punto de
entrada del exploit: en lugar de un *save* de juego, usa un **ítem de avatar**
del dashboard. Al encender la consola, la pantalla de selección de perfil carga
el avatar del perfil del exploit (que contiene Stage 0/1 inyectado), y eso
dispara la cadena de explotación contra el hipervisor.

Fuentes utilizadas para este proyecto (solo documentación y estructura oficiales):

- Repositorio: <https://github.com/shutterbug2000/ABadAvatar>
- Release (única): **Public Beta 1.0** — tag `vPB1.0`
  <https://github.com/shutterbug2000/ABadAvatar/releases/tag/vPB1.0>
- README y estructura verificados contra el commit `0f8af01` (master).

## 2. Requisitos de la consola (tu caso)

| Requisito | Estado | Nota |
|---|---|---|
| Dashboard **17559** | ✅ 2.0.17559.0 | Solo existe build para 17559 |
| Datos de Avatar instalados | ✅ ya instalados | Si no los tuvieras, instalar el System Update 17559 offline desde USB |
| Consola **desconectada** de Xbox Live | ✅ durante las pruebas | Desconectar Wi-Fi **y** Ethernet |

> Según el README oficial: *"Ensure your console has the Avatar update data. If
> you don't have an HDD, you may need to install the official offline System
> Update 17559 on a formatted USB. Don't use LIVE to update."*

## 3. Qué Release/ZIP usar

**Única release pública**: `vPB1.0` — *Public Beta 1.0* (15-sep-2025, marcada
como *pre-release*). Asset a descargar:

| Asset | Tamaño | SHA-256 (publicado por GitHub, verificado) |
|---|---|---|
| `ABadAvatar-publicbeta1.0.zip` | 204,279 B | `036718c53e76c8845e9459fc414b5e74b9a6f45a31e7ecf7de561d84bab51d66` |

URL oficial de descarga:
```
https://github.com/shutterbug2000/ABadAvatar/releases/download/vPB1.0/ABadAvatar-publicbeta1.0.zip
```

> **Importante:** el ZIP verde del repositorio (*Code → Download ZIP*) es **código
> fuente** (ensamblador PowerPC, C++, C#) y **no sirve directamente** para la
> consola: los `.bin` compilados de Stage 2/3/4 y el perfil/avatar con Stage 0/1
> **solo** vienen preconstruidos en el asset de la release. Compilarlos requeriría
> XePatcher (Tools.zip del repositorio original) y re-empaquetar el ítem de avatar.
> En este proyecto los archivos ya están copiados desde el ZIP oficial verificado.

## 4. Estructura exacta del USB

La carpeta [`USB/`](USB/) de este proyecto **reproduce exactamente** el contenido
del ZIP oficial. Todo lo que hay dentro debe ir a la **raíz** del USB.

```
USB\  (raíz del pendrive, formateado FAT32)
├── launch.ini                                  Config de Dashlaunch: lanza Aurora al salir de XeUnshackle
├── BadUpdatePayload\
│   ├── BadUpdateExploit-2ndStage.bin   2175484 B   Stage 2 (PAYLOAD:\BadUpdateExploit-2ndStage.bin)
│   ├── BadUpdateExploit-3rdStage.bin     65536 B   Stage 3 (PAYLOAD:\BadUpdateExploit-3rdStage.bin)
│   ├── BadUpdateExploit-4thStage.bin     65920 B   Stage 4 · payload del hipervisor
│   ├── update_data.bin                   45360 B   Datos de actualización (Stage 3)
│   ├── xke_update.bin                    20480 B   Actualización de la unidad XKE (Stage 3)
│   └── default.xex                   3919872 B     ★ TU PAYLOAD (XeUnshackle v1.03)
├── Content\
│   └── E0002FF78DFBDE7B\                         ← perfil del exploit (tiene PIN)
│       └── FFFE07D1\                             ← ID de contenido del Avatar
│           └── 00010000\
│               └── E0002FF78DFBDE7B   335872 B   ← ítem de avatar con Stage 0/1 inyectado
└── Apps\
    └── Aurora\                                  ← dashboard oficial Aurora 0.7b.2
        ├── Aurora.xex                   12333056 B
        ├── Data\ · Media\ · Plugins\ · Skins\ · User\
        ├── live.json
        └── nxeart
```

**Qué hace cada archivo** (rutas confirmadas en el código fuente, retail):

| Archivo | Qué es / qué hace |
|---|---|
| `BadUpdateExploit-2ndStage.bin` | Carga y ejecuta la cadena ROP de Stage 2 (lee Stage 3). |
| `BadUpdateExploit-3rdStage.bin` | Explotación del kernel / *race condition* del bloque de actualización. Lee `update_data.bin`, `BadUpdateExploit-4thStage.bin` y `xke_update.bin`. |
| `BadUpdateExploit-4thStage.bin` | Payload que corre en modo hipervisor (Stage 4). |
| `update_data.bin` | Datos de actualización usados por Stage 3. |
| `xke_update.bin` | Datos de la unidad XKE usados por Stage 3. |
| `Content\E0002FF78DFBDE7B\...` | Perfil del exploit. Su ítem de avatar contiene Stage 0/1 (el README indica que Stage 1 se inyecta en el ítem en el offset `0x2200`). |
| `default.xex` | **No incluido en ABadAvatar.** Se ejecuta al final del exploit (el código lanza `PAYLOAD:\default.xex`). Este proyecto usa **XeUnshackle v1.03** (sección 5). |
| `launch.ini` | Configuración de Dashlaunch (cargado por XeUnshackle). `Default = Usb:\Apps\Aurora\Aurora.xex` → al salir de XeUnshackle arranca Aurora automáticamente. |
| `Apps\Aurora\...` | **Dashboard Aurora** (oficial, 0.7b.2): `Aurora.xex` + `Data`, `Media`, `Plugins`, `Skins`, `User`, `live.json`, `nxeart`. Sección 16. |

`name.txt` (que existía en el Bad Update original) **no se usa** en ABadAvatar:
el ZIP oficial no lo incluye y el código fuente no lo referencia.


## 5. El archivo que falta: `default.xex` (payload)

El README oficial de ABadAvatar es explícito:

> *"No xex is included. You'll need to put an xex that does what you wish in the
> BadUpdatePayload folder (odds are, this is XeUnshackle or FreeMyXe)"*

Por tanto, **falta exactamente un archivo**: `USB\BadUpdatePayload\default.xex`.
Debe obtenerse de una **fuente oficial** del payload elegido:

- **XeUnshackle** (mencionado por el propio repositorio):
  <https://github.com/Byrom90/XeUnshackle/releases>
  → Release `v1.03`, asset `XeUnshackle-BETA-v1_03.zip`
  (SHA-256 `dfc8cbc8ed2ddb6d2f453a52ade2079d5f0d804bbd9a4635de00bcbd236f792c`).
  Dentro del ZIP, el archivo a copiar es **`BadUpdatePayload\default.xex`**.
  *(Este proyecto ya lo incluye en `USB\BadUpdatePayload\default.xex`, copiado
  desde ese ZIP oficial y con hash documentado en `CHECKSUMS.sha256.txt`.)*
- **FreeMyXe**: organización oficial en <https://github.com/FreeMyXe/FreeMyXe>.

Cualquier payload debe copiarse **con el nombre exacto `default.xex`**.

> ⚠️ Aviso oficial de XeUnshackle: *"BACKUP YOUR NAND! ... DO NOT FLASH MODIFIED
> NAND IMAGES! ... DO NOT REPLACE FILES IN FLASH!"* Este proyecto no hace ninguna
> de esas cosas; es solo preparación de archivos. Lee el `README - IMPORTANT.txt`
> que trae el ZIP del payload antes de usarlo.

## 6. Cómo preparar el USB

1. **Formatea** un pendrive en **FAT32** (en Windows: clic derecho en la unidad
   → *Formatear* → sistema de archivos **FAT32**). El exploit lee los archivos
   desde la ruta `\Device\Mass0\BadUpdatePayload`, que es el `BadUpdatePayload`
   de la **raíz** del USB.
2. Copia **el contenido** de la carpeta [`USB/`](USB/) de este proyecto a la
   **raíz** del pendrive (deben quedar las carpetas `BadUpdatePayload` y
   `Content` en la raíz, sin ninguna carpeta intermedia).
3. Comprueba la copia con el script de verificación (sección 7), apuntando a la
   letra del pendrive.

## 7. Verificación de la estructura (script)

Script: [`scripts/verify_usb.ps1`](scripts/verify_usb.ps1). Comprueba que todos
los archivos estén presentes con su tamaño exacto y que exista `default.xex`.
No descarga ni modifica nada.

```powershell
# Desde VS Code (terminal de PowerShell), en la raíz del proyecto:
.\scripts\verify_usb.ps1

# Para verificar directamente el pendrive ya copiado (ej. D:):
.\scripts\verify_usb.ps1 -Path D:\
```

Resultados posibles:

| Resultado | Significado |
|---|---|
| `ESTRUCTURA COMPLETA` | Lista para copiar a la raíz del USB / el USB está completo. |
| `INCOMPLETA. Falta SOLO el payload default.xex` | Copia tu payload desde su fuente oficial (sección 5). |
| `INCOMPLETA. Faltan archivos...` | Hay archivos ausentes o con tamaño incorrecto; re-copia desde el ZIP oficial. |
| `RUTA INVALIDA` | La ruta indicada no existe. |

## 8. Qué hacer en la Xbox

Pasos según las notas oficiales de la release (`vPB1.0`) y el README:

1. **Desconecta la consola de internet** (desenchufa Ethernet y, si usa Wi-Fi,
   desconéctala **antes** de apagar/apagar por completo, o simplemente no
   conectes la 360 a internet en absoluto). *"You should ensure that you are
   disconnected from both Wi-Fi and Ethernet before using this exploit to
   prevent LIVE bans."*
2. Inserta el USB preparado.
3. Enciende la consola y **quédate en la pantalla de selección de perfil**. En
   ella aparece el perfil del exploit (`E0002FF78DFBDE7B`, con PIN).
4. **Mueve el cursor** en la pantalla de selección de perfil.
   *"You can tell if the exploit is running by moving the cursor on the profile
   select screen."*
5. **NO** pulses "atrás" para salir de la pantalla de selección ni inicies
   sesión en ningún perfil mientras tanto:
   *"Attempting to back out of the selection screen or log in at this point
   will interfere with the exploit."*
6. **NO entres en el perfil del exploit**: *"Don't log in to the exploit
   profile, especially while on LIVE. There is a PIN set to prevent accidental
   logins."*
7. Observa el **anillo de luz** (sección 9). El exploit tiene una **tasa de
   éxito del 30%** y puede tardar **hasta 20 minutos**.
8. Cuando el anillo quede **completamente en verde**, el hipervisor está
   parcheado y se ejecuta tu `default.xex`.

## 9. Cómo saber si el exploit se activó

Indicadores (notas oficiales + wiki del proyecto original):

- En la pantalla de selección de perfil, al **mover el cursor** notas el
  exploit corriendo.
- **Los 2 LEDs del anillo de luz cambian ocasionalmente** durante el proceso
  (*"the 2 LEDs on the ROL will occasionally swap"*).
- El anillo de luz muestra **patrones** según la etapa. Los 4 segmentos del
  anillo se numeran del 1 al 4 (el 1 corresponde al puerto del controlador 1).
  Notación: `O` = naranja, `G` = verde, `X` = apagado. En consolas slim solo
  hay LEDs verdes (ignora los colores, los patrones valen igual).

| Patrón | Etapa | Significado |
|---|---|---|
| `O\|X X\|X` | Stage 1 | El exploit del avatar (ROP) ha conseguido ejecución. |
| `O\|O X\|X` | Stage 2 | Stage 2 corriendo. |
| `O\|O O\|X` | Stage 3 (parte 1) | Stage 3 corriendo. |
| `O\|X X\|O` / `X\|O O\|X` (alternando, diagonales) | Stage 3 (race) | Se ha ganado la *race condition* de escritura de bloque. Parpadea muchas veces antes de disparar. |
| `G\|G G\|X` | Stage 3 completo | Stage 3 terminado; va a ejecutar Stage 4 en modo hipervisor. |
| `O\|O O\|O` | Stage 4 | El payload de Stage 4 ha empezado. |
| `G\|G G\|G` | **Completado** | Stage 4 completado; exploit terminado y tu `default.xex` en ejecución. |

## 10. Códigos de error

Si algo falla durante Stage 3, la consola muestra una **pantalla de error del
sistema con un número**. Significado (tabla de la wiki oficial del proyecto
original):

| Código | Causa |
|---|---|
| 00, 01, 02 | Fallo al abrir/leer `update_data.bin`. Suele ser archivo faltante, corrupto o USB ilegible. |
| 03, 04, 05 | Fallo al abrir/leer `BadUpdateExploit-4thStage.bin`. Archivo faltante/corrupto o USB ilegible. |
| 06, 07, 08 | Fallo al bloquear/agitar la caché L2 de la CPU. |
| 09, 10 | Fallo al obtener el ciphertext de los datos maliciosos. |
| 11–15 | Sin memoria al asignar buffers de actualización. |
| 16 | Fallo al abrir/leer `xke_update.bin`. Archivo faltante/corrupto o USB ilegible. |
| 17 | Fallo al crear el hilo *worker* del payload. |
| 18 | El payload de Stage 4 falló al ejecutarse. |

Los códigos 00–05 y 16 casi siempre significan **archivos faltantes o corruptos
en el USB** → vuelve a ejecutar el script de verificación y re-copia.

## 11. Qué hacer si falla

- El exploit tiene una **tasa de éxito del 30%** y puede tardar **hasta 20
  minutos** en dispararse. No es un fallo de tu preparación.
- Si tras ~20 minutos no se dispara: **apaga la consola y repite el proceso**
  (FAQ oficial: *"you'll need to power off your Xbox 360 console and repeat the
  process"*).
- Si aparece un código de error (sección 10) → verifica el USB con el script.
- Si nunca avanza más allá de Stage 1/2, revisa que el perfil/avatar del
  `Content` esté intacto (tamaño exacto 335,872 B) y que el USB sea FAT32.

## 12. Seguridad y avisos

- **No persistente:** al apagar o reiniciar la consola, esta vuelve a su estado
  normal (FAQ oficial: *"The exploit is not-persistent"*).
- **No modifiques NAND, no flashees imágenes modificadas y no reemplaces
  archivos del flash** (avisos oficiales de XeUnshackle). Este proyecto no hace
  nada de eso.
- Usa **solo payloads de fuentes oficiales** (sección 5). No confíes en `.xex`
  de procedencia desconocida.
- **Mantén la consola desconectada de Xbox Live** durante las pruebas.
- No entres en el perfil del exploit (`E0002FF78DFBDE7B`) mientras estés en
  LIVE (tiene PIN, pero no confíes en ello).
- ABadAvatar es un *proof of concept* (FAQ oficial: *"should be considered a
  'proof of concept' and not something you use in place of RGH"*).

## 13. Nota sobre contradicciones del README heredado

El README de ABadAvatar incluye, debajo de sus propias notas, el README del Bad
Update original (juego + save). Eso **no aplica** a ABadAvatar: no hay que
copiar carpetas de juegos, no hay `name.txt` y **no hay que iniciar sesión en un
perfil de jugador**. Las instrucciones válidas son las notas propias de ABadAvatar
y las de este documento.

## 14. Estructura del proyecto

```
xbox hack\
├── README.md                    ← este documento
├── CHECKSUMS.sha256.txt         ← hashes de referencia de cada archivo del USB
├── USB\                         ← estructura lista para copiar a la raíz del pendrive
│   ├── BadUpdatePayload\        ← 5 .bin oficiales + default.xex
│   ├── Content\                 ← perfil/avatar del exploit
│   ├── Apps\Aurora\             ← dashboard Aurora 0.7b.2
│   └── launch.ini               ← Dashlaunch: Default → Aurora
├── scripts\
│   └── verify_usb.ps1           ← comprobación de integridad de la estructura
└── web\                         ← configurador web (genera el USB desde el navegador)
    ├── index.html · css\ · js\
    ├── assets\                  ← paquetes oficiales (abadavatar, xeunshackle, aurora)
    └── server.js                ← servidor local: node server.js
```

Además, la carpeta `_research\` (material de referencia) contiene los ZIP/RAR
oficiales verificados: `ABadAvatar-publicbeta1.0.zip`, `XeUnshackle-BETA-v1_03.zip`
y `Aurora_0.7b.2_-_Release_Package.rar`, con sus extracciones y los tests de
validación en `_research\webtest\`.

## 17. Herramienta web (configurador automático de USB)

En [`web/`](web/) hay un sitio web que genera el pendrive automáticamente desde
el navegador: carga los archivos exactos incluidos en `assets/` (ABadAvatar +
payload + Aurora opcional), construye la estructura, valida tamaños y SHA-256,
y permite **descargar el ZIP** o **escribir directamente en el pendrive sin
permisos de administrador** (File System Access API — funciona en una web
pública con HTTPS). El **modo local** opcional (`node server.js`) añade
detección automática de pendrives y escritura vía API.

> **Importante:** la web **solo escribe, no formatea**. El pendrive debe estar
> en **FAT32** de antemano (Windows → Formatear → FAT32; para >32 GB usa Rufus
> o guiformat). La página lo avisa y pide confirmación.

Para probarlo en local:
```bash
cd web
node server.js        # abre http://localhost:8080
```

Detalles y estructura en [`web/README.md`](web/README.md).

## 15. Fuentes y hashes

| Elemento | Fuente oficial | SHA-256 |
|---|---|---|
| Repositorio ABadAvatar | <https://github.com/shutterbug2000/ABadAvatar> | — |
| Release vPB1.0 (`ABadAvatar-publicbeta1.0.zip`) | <https://github.com/shutterbug2000/ABadAvatar/releases/tag/vPB1.0> | `036718c53e76c8845e9459fc414b5e74b9a6f45a31e7ecf7de561d84bab51d66` |
| XeUnshackle v1.03 (`XeUnshackle-BETA-v1_03.zip`) | <https://github.com/Byrom90/XeUnshackle/releases> | `dfc8cbc8ed2ddb6d2f453a52ade2079d5f0d804bbd9a4635de00bcbd236f792c` |
| FreeMyXe (alternativa de payload) | <https://github.com/FreeMyXe/FreeMyXe> | — |
| Wiki del Bad Update original (patrones LED, errores) | <https://github.com/grimdoomer/Xbox360BadUpdate/wiki/How-To-Use> | — |
| Aurora (sitio oficial del equipo) | <https://phoenix.xboxunity.net/> (XboxUnity.net) | — |
| Aurora (mirror oficial del paquete 0.7b.2) | <https://consolemods.org/wiki/Xbox_360:Aurora> → `images/d/dd/Aurora_0.7b.2_-_Release_Package.rar` | archivo descargado vía Wayback: 22,647,806 B |
| Aurora (wiki oficial de instalación) | <https://consolemods.org/wiki/Xbox_360:Aurora> | — |

## 16. Aurora — dashboard de juegos (instalado en el USB)

**Qué es:** Aurora es un dashboard personalizado para Xbox 360 (el más
actualizado, según la wiki de consolemods) con lanzador de juegos tipo
*coverflow*, skins, descarga automática de portadas/actualizaciones, FTP,
soporte de plugins y LiNK (system link). Su web oficial es **XboxUnity.net**
(`phoenix.xboxunity.net`) y su foro oficial **RealModScene.com**.

**Versión instalada:** `0.7b.2` — paquete oficial `Aurora_0.7b.2_-_Release_Package.rar`
(mirror oficial de consolemods.org). `Aurora.xex` = 12,333,056 B.

**Cómo se lanza (flujo con tu setup):**
1. Enciendes la consola (offline) y disparas ABadAvatar (perfil de la pantalla).
2. El exploit ejecuta `BadUpdatePayload\default.xex` → **XeUnshackle** aplica los
   parches HV/kernel y carga **Dashlaunch** en memoria.
3. Al salir de XeUnshackle, Dashlaunch lee `launch.ini` de la raíz del USB y, como
   `Default = Usb:\Apps\Aurora\Aurora.xex`, **arranca Aurora automáticamente**.

**Controles principales** (según la wiki de consolemods):
- **A** entrar/confirmar/lanzar · **B** vista de ajustes/atrás · **X** explorar/jugar
- **Y** detalles · **Start** ajustes · **Back** sistema/herramientas · **LB/RB** categorías

**Estructura en el USB:** `Apps\Aurora\Aurora.xex` + carpetas `Data`, `Media`,
`Plugins`, `Skins`, `User` + `live.json` + `nxeart`. Aurora guarda sus ajustes y
portadas en su carpeta `Data` y en el `Content` de la consola.

**Actualizar Aurora:** desde Aurora → `Start` → *Settings* → *About* → *Update*
(descarga la última build desde el servidor oficial XboxUnity). Tras actualizar,
revisa que `Aurora.xex` siga funcionando desde `Usb:\Apps\Aurora\`.

**Nota de uso:** Aurora está pensada para consolas RGH/JTAG, pero funciona aquí
porque XeUnshackle deja la consola en estado "unshackled" mientras está encendida.
Al apagar, todo vuelve a la normalidad (exploit no persistente).



