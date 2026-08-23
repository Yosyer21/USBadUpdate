# Configurador Web de USB — ABadAvatar + XeUnshackle + Aurora

Sitio web estático que prepara **automáticamente** el pendrive de la Xbox 360
retail (dashboard **17559**) con el exploit **ABadAvatar**, el payload
**XeUnshackle** y el dashboard **Aurora** (opcional).

Todo se procesa **en tu navegador** (no se sube ningún archivo a ningún
servidor). El sitio incluye en `assets/` los **archivos exactos de ABadAvatar y
del payload** (XeUnshackle) que se usan en un USB funcional, además de Aurora.

## Requisitos

- Navegador moderno (Chrome/Edge recomendados).
- Para **escribir directo al pendrive** se usa la *File System Access API*
  (Chrome/Edge), que funciona en **HTTPS o localhost** y **no requiere permisos
  de administrador**.
- Node.js es **opcional**: solo hace falta para el servidor local
  (`server.js`) con detección automática de pendrives y escritura vía API.

## IMPORTANTE: formatea el pendrive antes

La herramienta **solo escribe archivos, no formatea**. El pendrive debe estar
en **FAT32** antes de usarla:

1. Conecta el pendrive en Windows.
2. Clic derecho sobre la unidad → **Formatear** → sistema de archivos
   **FAT32** → Iniciar. (Para pendrives de más de 32 GB, Windows no ofrece
   FAT32; usa **Rufus** o **guiformat**.)
3. Vuelve a esta página y escribe el contenido.

La página te lo recuerda con un aviso y pide confirmar que ya lo formateaste.

## Cómo usarlo

**Modo público (recomendado para una web pública):** sube la carpeta a
cualquier hosting estático con **HTTPS** (GitHub Pages, Netlify, Vercel, etc.)
o usa un servidor local simple:

```bash
node server.js
# abre http://localhost:8080
```

1. La página carga automáticamente los archivos exactos del USB incluidos en
   `assets/` (ABadAvatar vPB1.0 + payload XeUnshackle + Aurora 0.7b.2). También
   puedes cargar manualmente ZIP oficiales para usar versiones personalizadas.
2. Marca/desmarca *Incluir Aurora*.
3. Pulsa **Construir y validar** → se comprueban tamaños y SHA-256 de los
   archivos clave.
4. **Formatea tu pendrive a FAT32** (sección anterior) y marca la confirmación.
5. Elige la salida:
   - **Elegir carpeta del pendrive** → el navegador te pide permiso y escribe
     directamente en el pendrive que elijas (File System Access API). Funciona
     en cualquier web pública (HTTPS). **No requiere administrador.**
   - **Descargar ZIP del USB** → archivo `USB-abadavatar-aurora.zip`.
   - **Modo local** (solo con `node server.js`): desplegable con los pendrives
     detectados y escritura vía API.

## Permisos

- ✅ **Escribir archivos en el USB** → la *File System Access API* del navegador
  lo permite **sin permisos de administrador** (Chrome/Edge + HTTPS). Es la
  única forma estándar y segura de que una web escriba en el USB del visitante.
- ⚠ **Formatear** → la web **no formatea** (los navegadores no exponen esa
  capacidad por seguridad). El usuario debe formatear el pendrive a FAT32
  antes, como se explica arriba.

## API local del servidor (Windows, opcional)

Con `node server.js` el sitio usa tres endpoints (solo disponibles desde
`localhost`):

| Endpoint | Descripción |
|---|---|
| `GET /api/drives` | Lista los pendrives conectados (unidades removibles): letra, etiqueta, sistema de archivos, tamaño y espacio libre. |
| `POST /api/write?drive=E` | Recibe el ZIP del USB (cuerpo binario) y lo extrae en la raíz de la unidad elegida, verificando después el tamaño de cada archivo. |

> La interfaz muestra los pendrives en un desplegable con botón **Actualizar**
> para refrescar la lista. La escritura es **local**: el navegador genera el ZIP
> y el servidor lo descomprime en el pendrive. No se sube nada a internet.

## Estructura que genera (raíz del pendrive, FAT32)

```
BadUpdatePayload\
  BadUpdateExploit-2ndStage.bin
  BadUpdateExploit-3rdStage.bin
  BadUpdateExploit-4thStage.bin
  update_data.bin
  xke_update.bin
  default.xex                 ← XeUnshackle v1.03 (payload)
Content\
  E0002FF78DFBDE7B\FFFE07D1\00010000\E0002FF78DFBDE7B   ← perfil/avatar
Apps\
  Aurora\Aurora.xex + Data\ Media\ Plugins\ Skins\ User\  (si se incluye Aurora)
launch.ini                  ← Dashlaunch: Default = Usb:\Apps\Aurora\Aurora.xex
```

## Estructura del proyecto

```
web\
├── index.html          ← interfaz
├── css\style.css
├── js\
│   ├── jszip.min.js    ← librería ZIP (vendored)
│   ├── core.js         ← lógica de construcción/validación (navegador + Node)
│   └── app.js          ← interfaz
├── assets\
│   ├── badupdatepayload\   ← archivos exactos de ABadAvatar + payload
│   │   ├── BadUpdateExploit-2ndStage.bin
│   │   ├── BadUpdateExploit-3rdStage.bin
│   │   ├── BadUpdateExploit-4thStage.bin
│   │   ├── update_data.bin
│   │   ├── xke_update.bin
│   │   └── default.xex          ← XeUnshackle v1.03
│   ├── content\                ← perfil/avatar del exploit
│   │   └── E0002FF78DFBDE7B\FFFE07D1\00010000\E0002FF78DFBDE7B
│   ├── launch.ini              ← plantilla Dashlaunch (se regenera según opciones)
│   └── aurora.zip              ← Aurora 0.7b.2 empaquetado (23,837,203 B)
├── server.js           ← servidor estático mínimo
└── README.md
```

> ABadAvatar y el payload vienen incluidos **como archivos exactos ya extraídos
> y verificados** (los mismos del USB funcional), no como ZIP fuente. El modo
> manual acepta ZIP oficiales para quien quiera construir con otra build.

## Procedencia y verificación

| Componente | Fuente oficial | Verificación de los archivos incluidos |
|---|---|---|
| `badupdatepayload\*.bin` (ABadAvatar) | github.com/shutterbug2000/ABadAvatar/releases/tag/vPB1.0 (ZIP SHA-256 `036718c5…`) | 6 archivos verificados por tamaño + SHA-256 (ver `core.js`) |
| `badupdatepayload\default.xex` (payload) | github.com/Byrom90/XeUnshackle/releases (v1.03, ZIP SHA-256 `dfc8cbc8…`) | SHA-256 `4260E707…` (3,919,872 B) |
| `content\...\E0002FF78DFBDE7B` (perfil) | ABadAvatar vPB1.0 | SHA-256 `300437BF…` (335,872 B) |
| `aurora.zip` | phoenix.xboxunity.net · mirror consolemods.org (`Aurora_0.7b.2_-_Release_Package.rar`) | Aurora.xex SHA-256 `583BCD44…` (12,333,056 B) |

La lógica (`core.js`) valida tamaño + SHA-256 de los archivos clave en cada
construcción antes de permitir la salida.

## Notas

- **No modifica NAND, firmware ni hardware**: solo genera archivos para el
  pendrive. El exploit es **no persistente**.
- Para "todas las Xbox": la estructura funciona en cualquier Xbox 360 retail
  con dashboard 17559 y datos de Avatar instalados (incluidas winchester, según
  el FAQ oficial de ABadAvatar).
- Si distribuyes el sitio, ten en cuenta las implicaciones legales de alojar y
  compartir estos archivos.
- Tests: `_research/webtest/test_core.js` valida `core.js` con los assets reales.
