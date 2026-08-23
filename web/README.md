# USB Configurator — ABadAvatar + XeUnshackle + Aurora

A static website that **automatically** prepares the USB stick for a retail
Xbox 360 (dashboard **17559**) with the **ABadAvatar** exploit, the
**XeUnshackle** payload and the **Aurora** dashboard (optional).

Everything is processed **in your browser** (no file is uploaded to any
server). The site includes in `assets/` the **exact ABadAvatar and payload
(XeUnshackle) files** used in a working USB, plus Aurora.

## Requirements

- A modern browser (Chrome/Edge recommended).
- For **writing directly to the USB** the site uses the *File System Access
  API* (Chrome/Edge), which works on **HTTPS or localhost** and **requires no
  administrator privileges**.
- Node.js is **optional**: only needed for the local server (`server.js`) with
  automatic drive detection and API-based writing.

## IMPORTANT: format the USB first

The tool **only writes files, it does not format**. The USB must be **FAT32**
before using it:

1. Plug the USB stick into Windows.
2. Right-click the drive → **Format** → file system **FAT32** → Start. (For
   drives larger than 32 GB, Windows does not offer FAT32; use **Rufus** or
   **guiformat**.)
3. Return to this page and write the contents.

The page shows this notice and asks you to confirm that you already formatted
the drive.

## How to use

**Public mode (recommended for a public website):** upload the folder to any
static HTTPS host (GitHub Pages, Netlify, Vercel, etc.) or use a simple local
server:

```bash
node server.js
# open http://localhost:8080
```

1. The page automatically loads the exact USB files included in `assets/`
   (ABadAvatar vPB1.0 + XeUnshackle payload + Aurora 0.7b.2). You can also load
   official ZIPs manually to build with a different build.
2. Check/uncheck *Include Aurora*.
3. Press **Build & validate** → sizes and SHA-256 of the key files are checked.
4. **Format your USB to FAT32** (section above) and check the confirmation box.
5. Choose the output:
   - **Choose USB folder** → the browser asks for permission and writes
     directly to the USB you select (File System Access API). Works on any
     public HTTPS site. **No administrator required.**
   - **Download USB ZIP** → file `USB-abadavatar-aurora.zip`.
   - **Local mode** (only with `node server.js`): dropdown with the detected
     drives and API-based writing.

## Deploy to Railway

The repository already includes the deployment config for
[Railway](https://railway.com):

1. In Railway, create a new project → **Deploy from GitHub repo** → select
   `Yosyer21/USBadUpdate`.
2. Railway detects Node.js from the root `package.json` and uses the start
   command from `railway.json` (`node web/server.js`).
3. **No environment variables are required**: Railway injects `PORT`
   automatically and the server listens on it.
4. You get a public **HTTPS** URL where the site runs in **public mode**:
   - Assets load automatically; build + SHA-256 validation run in the browser.
   - **Choose USB folder** writes directly to the visitor's USB (File System
     Access API, no administrator required).
   - The local drive API (`/api/drives`, `/api/write`) is disabled on
     Railway/Linux — the page shows a notice and the browser API is used
     instead.

Deployment files:
- `package.json` (root): `"start": "node web/server.js"`.
- `railway.json`: builder Nixpacks, `startCommand`, healthcheck `/healthz`.

To test locally exactly like Railway: `npm start` (from the repo root).

## Permissions

- ✅ **Writing files to the USB** → the browser's *File System Access API*
  allows it **without administrator privileges** (Chrome/Edge + HTTPS). It is
  the only standard, safe way for a web page to write to a visitor's USB.
- ⚠ **Formatting** → the web page **does not format** (browsers do not expose
  that capability for security reasons). The user must format the USB to FAT32
  beforehand, as explained above.

### How writing works on a public site (Railway)

On a public site (e.g. deployed on Railway), writing to the USB **works** — but
through the **browser**, not the server:

1. The visitor clicks **Choose USB folder** (File System Access API).
2. The browser asks permission and the user selects the root of their USB.
3. The site writes the structure and verifies it — all client-side.

The local server API (`/api/drives`, `/api/write`) is **only** available on
Windows with `node server.js` on localhost, because a remote server cannot reach
the visitor's USB (and WebUSB cannot access mass storage devices). On
Railway/Linux the page detects this, shows "Public mode", and guides the user to
**Choose USB folder**.

To simulate the public/Railway behavior locally:
```bash
FORCE_PUBLIC=1 node server.js    # (PowerShell: $env:FORCE_PUBLIC='1'; node server.js)
```

## Local server API (Windows, optional)

With `node server.js` the site uses two endpoints (only available from
`localhost`):

| Endpoint | Description |
|---|---|
| `GET /api/drives` | Lists the connected USB drives (removable units): letter, label, file system, size and free space. |
| `POST /api/write?drive=E` | Receives the USB ZIP (binary body) and extracts it to the root of the chosen drive, then verifies the size of each file. |

> The UI shows the drives in a dropdown with an **Refresh** button to update
> the list. Writing is **local**: the browser generates the ZIP and the server
> extracts it to the USB. Nothing is uploaded to the internet.

## Generated structure (USB root, FAT32)

```
BadUpdatePayload\
  BadUpdateExploit-2ndStage.bin
  BadUpdateExploit-3rdStage.bin
  BadUpdateExploit-4thStage.bin
  update_data.bin
  xke_update.bin
  default.xex                 ← XeUnshackle v1.03 (payload)
Content\
  E0002FF78DFBDE7B\FFFE07D1\00010000\E0002FF78DFBDE7B   ← profile/avatar
Apps\
  Aurora\Aurora.xex + Data\ Media\ Plugins\ Skins\ User\  (if Aurora is included)
launch.ini                  ← Dashlaunch: Default = Usb:\Apps\Aurora\Aurora.xex
```

## Project structure

```
web\
├── index.html          ← UI
├── css\style.css
├── js\
│   ├── jszip.min.js    ← ZIP library (vendored)
│   ├── core.js         ← build/validation logic (browser + Node)
│   └── app.js          ← UI logic
├── assets\
│   ├── badupdatepayload\   ← exact ABadAvatar + payload files
│   │   ├── BadUpdateExploit-2ndStage.bin
│   │   ├── BadUpdateExploit-3rdStage.bin
│   │   ├── BadUpdateExploit-4thStage.bin
│   │   ├── update_data.bin
│   │   ├── xke_update.bin
│   │   └── default.xex          ← XeUnshackle v1.03
│   ├── content\                ← exploit profile/avatar
│   │   └── E0002FF78DFBDE7B\FFFE07D1\00010000\E0002FF78DFBDE7B
│   ├── launch.ini              ← Dashlaunch template (regenerated per options)
│   └── aurora.zip              ← Aurora 0.7b.2 packaged (23,837,203 B)
├── server.js           ← minimal static server
└── README.md
```

> ABadAvatar and the payload are included **as exact, already extracted and
> verified files** (the same ones used in the working USB), not as source ZIPs.
> The manual mode accepts official ZIPs for building with another build.

## Provenance and verification

| Component | Official source | Verification of the included files |
|---|---|---|
| `badupdatepayload\*.bin` (ABadAvatar) | github.com/shutterbug2000/ABadAvatar/releases/tag/vPB1.0 (ZIP SHA-256 `036718c5…`) | 6 files verified by size + SHA-256 (see `core.js`) |
| `badupdatepayload\default.xex` (payload) | github.com/Byrom90/XeUnshackle/releases (v1.03, ZIP SHA-256 `dfc8cbc8…`) | SHA-256 `4260E707…` (3,919,872 B) |
| `content\...\E0002FF78DFBDE7B` (profile) | ABadAvatar vPB1.0 | SHA-256 `300437BF…` (335,872 B) |
| `aurora.zip` | phoenix.xboxunity.net · consolemods.org mirror (`Aurora_0.7b.2_-_Release_Package.rar`) | Aurora.xex SHA-256 `583BCD44…` (12,333,056 B) |

The logic (`core.js`) validates size + SHA-256 of the key files on every build
before allowing the output.

## Notes

- **Does not modify NAND, firmware or hardware**: it only generates files for
  the USB. The exploit is **non-persistent**.
- For "any Xbox": the structure works on any retail Xbox 360 with dashboard
  17559 and Avatar data installed (including winchester, per the official
  ABadAvatar FAQ).
- If you distribute the site, keep in mind the legal implications of hosting
  and sharing these files.
- Tests: `_research/webtest/test_core.js` validates `core.js` with the real
  assets.
