# ABadAvatar — USB Preparation for Xbox 360 (dashboard 2.0.17559.0)

Project for **preparing the files** needed to run the **ABadAvatar** exploit
(*software-only hypervisor exploit for the Xbox 360 Dashboard*, by
[shutterbug2000/ABadAvatar](https://github.com/shutterbug2000/ABadAvatar)) on a
retail Xbox 360 with dashboard **17559**.

> **Scope:** this project only prepares the files to be copied to a USB stick.
> It **does not modify firmware, NAND, or console hardware.** The exploit is
> **non-persistent**: the "hacked" state lasts only while the console is on.

---

## 1. What is ABadAvatar

ABadAvatar is a fork of *Xbox360BadUpdate* (grimdoomer) that changes the exploit
entry point: instead of a game *save*, it uses an **avatar item** from the
dashboard. When the console boots, the profile selection screen loads the avatar
of the exploit profile (which contains injected Stage 0/1), and that triggers
the exploitation chain against the hypervisor.

Sources used for this project (official documentation and structure only):

- Repository: <https://github.com/shutterbug2000/ABadAvatar>
- Release (only one): **Public Beta 1.0** — tag `vPB1.0`
  <https://github.com/shutterbug2000/ABadAvatar/releases/tag/vPB1.0>
- README and structure verified against commit `0f8af01` (master).

## 2. Console requirements (your case)

| Requirement | Status | Note |
|---|---|---|
| Dashboard **17559** | ✅ 2.0.17559.0 | Only a 17559 build exists |
| Avatar update data installed | ✅ already installed | If missing, install the offline System Update 17559 from a USB |
| Console **disconnected** from Xbox Live | ✅ during testing | Disconnect Wi-Fi **and** Ethernet |

> Per the official README: *"Ensure your console has the Avatar update data. If
> you don't have an HDD, you may need to install the official offline System
> Update 17559 on a formatted USB. Don't use LIVE to update."*

## 3. Which Release/ZIP to use

**Only public release**: `vPB1.0` — *Public Beta 1.0* (15-Sep-2025, marked as
*pre-release*). Asset to download:

| Asset | Size | SHA-256 (published by GitHub, verified) |
|---|---|---|
| `ABadAvatar-publicbeta1.0.zip` | 204,279 B | `036718c53e76c8845e9459fc414b5e74b9a6f45a31e7ecf7de561d84bab51d66` |

Official download URL:
```
https://github.com/shutterbug2000/ABadAvatar/releases/download/vPB1.0/ABadAvatar-publicbeta1.0.zip
```

> **Important:** the repository's green ZIP (*Code → Download ZIP*) is **source
> code** (PowerPC assembly, C++, C#) and **cannot be used directly** on the
> console: the compiled Stage 2/3/4 `.bin` files and the profile/avatar with
> Stage 0/1 are **only** prebuilt in the release asset. Building them would
> require XePatcher (Tools.zip from the original repository) and re-packing the
> avatar item. In this project the files are already copied from the verified
> official ZIP.

## 4. Exact USB structure

The [`USB/`](USB/) folder of this project **reproduces exactly** the contents of
the official ZIP. Everything inside it must go to the **root** of the USB.

```
USB\  (drive root, formatted FAT32)
├── launch.ini                                  Dashlaunch config: launches Aurora when exiting XeUnshackle
├── BadUpdatePayload\
│   ├── BadUpdateExploit-2ndStage.bin   2175484 B   Stage 2 (PAYLOAD:\BadUpdateExploit-2ndStage.bin)
│   ├── BadUpdateExploit-3rdStage.bin     65536 B   Stage 3 (PAYLOAD:\BadUpdateExploit-3rdStage.bin)
│   ├── BadUpdateExploit-4thStage.bin     65920 B   Stage 4 · hypervisor payload
│   ├── update_data.bin                   45360 B   Update data (Stage 3)
│   ├── xke_update.bin                    20480 B   XKE unit update (Stage 3)
│   └── default.xex                   3919872 B     ★ YOUR PAYLOAD (XeUnshackle v1.03)
├── Content\
│   └── E0002FF78DFBDE7B\                         ← exploit profile (has a PIN)
│       └── FFFE07D1\                             ← Avatar content ID
│           └── 00010000\
│               └── E0002FF78DFBDE7B   335872 B   ← avatar item with injected Stage 0/1
└── Apps\
    └── Aurora\                                  ← official Aurora dashboard 0.7b.2
        ├── Aurora.xex                   12333056 B
        ├── Data\ · Media\ · Plugins\ · Skins\ · User\
        ├── live.json
        └── nxeart
```

**What each file does** (paths confirmed in the source code, retail):

| File | What it is / does |
|---|---|
| `BadUpdateExploit-2ndStage.bin` | Loads and runs the Stage 2 ROP chain (reads Stage 3). |
| `BadUpdateExploit-3rdStage.bin` | Kernel exploitation / update-block *race condition*. Reads `update_data.bin`, `BadUpdateExploit-4thStage.bin` and `xke_update.bin`. |
| `BadUpdateExploit-4thStage.bin` | Payload that runs in hypervisor mode (Stage 4). |
| `update_data.bin` | Update data used by Stage 3. |
| `xke_update.bin` | XKE unit data used by Stage 3. |
| `Content\E0002FF78DFBDE7B\...` | The exploit profile. Its avatar item contains Stage 0/1 (the README notes Stage 1 is injected into the item at offset `0x2200`). |
| `default.xex` | **Not included in ABadAvatar.** Runs at the end of the exploit (the code launches `PAYLOAD:\default.xex`). This project uses **XeUnshackle v1.03** (section 5). |
| `launch.ini` | Dashlaunch config (loaded by XeUnshackle). `Default = Usb:\Apps\Aurora\Aurora.xex` → Aurora starts automatically when XeUnshackle exits. |
| `Apps\Aurora\...` | **Aurora dashboard** (official, 0.7b.2): `Aurora.xex` + `Data`, `Media`, `Plugins`, `Skins`, `User`, `live.json`, `nxeart`. Section 15. |

`name.txt` (which existed in the original Bad Update) is **not used** in
ABadAvatar: the official ZIP does not include it and the source code does not
reference it.

## 5. The missing file: `default.xex` (payload)

The official ABadAvatar README is explicit:

> *"No xex is included. You'll need to put an xex that does what you wish in the
> BadUpdatePayload folder (odds are, this is XeUnshackle or FreeMyXe)"*

So exactly **one file is missing**: `USB\BadUpdatePayload\default.xex`. It must
be obtained from an **official source** of the chosen payload:

- **XeUnshackle** (mentioned by the repository itself):
  <https://github.com/Byrom90/XeUnshackle/releases>
  → Release `v1.03`, asset `XeUnshackle-BETA-v1_03.zip`
  (SHA-256 `dfc8cbc8ed2ddb6d2f453a52ade2079d5f0d804bbd9a4635de00bcbd236f792c`).
  Inside the ZIP, the file to copy is **`BadUpdatePayload\default.xex`**.
  *(This project already includes it at `USB\BadUpdatePayload\default.xex`,
  copied from that official ZIP, with its hash documented in
  `CHECKSUMS.sha256.txt`.)*
- **FreeMyXe**: official organization at <https://github.com/FreeMyXe/FreeMyXe>.

Any payload must be copied **with the exact name `default.xex`**.

> ⚠️ Official XeUnshackle warning: *"BACKUP YOUR NAND! ... DO NOT FLASH MODIFIED
> NAND IMAGES! ... DO NOT REPLACE FILES IN FLASH!"* This project does none of
> those things; it only prepares files. Read the `README - IMPORTANT.txt`
> included in the payload ZIP before using it.

## 6. How to prepare the USB

1. **Format** a USB stick as **FAT32** (on Windows: right-click the drive →
   *Format* → file system **FAT32**). The exploit reads files from
   `\Device\Mass0\BadUpdatePayload`, which is the `BadUpdatePayload` at the
   **root** of the USB.
2. Copy **the contents** of the [`USB/`](USB/) folder of this project to the
   **root** of the stick (the `BadUpdatePayload` and `Content` folders must be
   at the root, with no intermediate folder).
3. Verify the copy with the verification script (section 7), pointing it at the
   drive letter.

## 7. Structure verification (script)

Script: [`scripts/verify_usb.ps1`](scripts/verify_usb.ps1). It checks that all
files are present with their exact sizes and that `default.xex` exists. It does
not download or modify anything.

```powershell
# From VS Code (PowerShell terminal), at the project root:
.\scripts\verify_usb.ps1

# To verify a drive that was already copied (e.g. D:):
.\scripts\verify_usb.ps1 -Path D:\
```

Possible results:

| Result | Meaning |
|---|---|
| `COMPLETE STRUCTURE` | Ready to copy to the USB root / the USB is complete. |
| `INCOMPLETE. Only the payload default.xex is missing` | Copy your payload from its official source (section 5). |
| `INCOMPLETE. Missing files...` | Files are missing or have wrong sizes; re-copy from the official ZIP. |
| `INVALID PATH` | The given path does not exist. |

## 8. What to do on the Xbox

Steps per the official release notes (`vPB1.0`) and README:

1. **Disconnect the console from the internet** (unplug Ethernet and, if using
   Wi-Fi, disconnect it **before** shutting down, or simply never connect the
   360 to the internet). *"You should ensure that you are disconnected from both
   Wi-Fi and Ethernet before using this exploit to prevent LIVE bans."*
2. Insert the prepared USB stick.
3. Power on the console and **stay on the profile selection screen**. The
   exploit profile (`E0002FF78DFBDE7B`, with a PIN) appears there.
4. **Move the cursor** on the profile selection screen.
   *"You can tell if the exploit is running by moving the cursor on the profile
   select screen."*
5. **DO NOT** press "back" to leave the selection screen or sign in to any
   profile while it runs:
   *"Attempting to back out of the selection screen or log in at this point will
   interfere with the exploit."*
6. **DO NOT sign in to the exploit profile**: *"Don't log in to the exploit
   profile, especially while on LIVE. There is a PIN set to prevent accidental
   logins."*
7. Watch the **ring of light** (section 9). The exploit has a **30% success
   rate** and can take **up to 20 minutes**.
8. When the ring is **fully green**, the hypervisor is patched and your
   `default.xex` runs.

## 9. How to know the exploit triggered

Indicators (official notes + the original project's wiki):

- On the profile selection screen, **moving the cursor** lets you tell the
  exploit is running.
- **The 2 LEDs of the ring of light occasionally swap** during the process
  (*"the 2 LEDs on the ROL will occasionally swap"*).
- The ring of light shows **patterns** depending on the stage. The 4 ring
  segments are numbered 1–4 (segment 1 matches controller port 1). Notation:
  `O` = orange, `G` = green, `X` = off. On slim consoles there are only green
  LEDs (ignore the colors; the patterns still apply).

| Pattern | Stage | Meaning |
|---|---|---|
| `O\|X X\|X` | Stage 1 | The avatar (ROP) exploit has achieved code execution. |
| `O\|O X\|X` | Stage 2 | Stage 2 is running. |
| `O\|O O\|X` | Stage 3 (part 1) | Stage 3 is running. |
| `O\|X X\|O` / `X\|O O\|X` (alternating diagonals) | Stage 3 (race) | The block-write *race condition* was won. It flashes many times before triggering. |
| `G\|G G\|X` | Stage 3 complete | Stage 3 finished; about to run Stage 4 in hypervisor mode. |
| `O\|O O\|O` | Stage 4 | The Stage 4 payload started. |
| `G\|G G\|G` | **Complete** | Stage 4 finished; exploit done and your `default.xex` is running. |

## 10. Error codes

If something fails during Stage 3, the console shows a **system error screen
with a number**. Meaning (table from the original project's official wiki):

| Code | Cause |
|---|---|
| 00, 01, 02 | Failed to open/read `update_data.bin`. Usually a missing/corrupt file or an unreadable USB. |
| 03, 04, 05 | Failed to open/read `BadUpdateExploit-4thStage.bin`. Missing/corrupt file or unreadable USB. |
| 06, 07, 08 | Failed to lock/thrash the CPU L2 cache. |
| 09, 10 | Failed to obtain the ciphertext of the malicious data. |
| 11–15 | Out of memory when allocating update buffers. |
| 16 | Failed to open/read `xke_update.bin`. Missing/corrupt file or unreadable USB. |
| 17 | Failed to create the payload *worker* thread. |
| 18 | The Stage 4 payload failed to run. |

Codes 00–05 and 16 almost always mean **missing or corrupt files on the USB** →
run the verification script again and re-copy.

## 11. If it fails

- The exploit has a **30% success rate** and can take **up to 20 minutes** to
  trigger. This is not a problem with your preparation.
- If it does not trigger after ~20 minutes: **power off the console and repeat
  the process** (official FAQ: *"you'll need to power off your Xbox 360 console
  and repeat the process"*).
- If an error code appears (section 10) → verify the USB with the script.
- If it never gets past Stage 1/2, check that the `Content` profile/avatar is
  intact (exact size 335,872 B) and that the USB is FAT32.

## 12. Safety & warnings

- **Non-persistent:** when the console is powered off or rebooted it returns to
  its normal state (official FAQ: *"The exploit is not-persistent"*).
- **Do not modify NAND, do not flash modified images, and do not replace flash
  files** (official XeUnshackle warnings). This project does none of that.
- Use **only payloads from official sources** (section 5). Do not trust `.xex`
  files of unknown provenance.
- **Keep the console disconnected from Xbox Live** during testing.
- Do not sign in to the exploit profile (`E0002FF78DFBDE7B`) while on LIVE (it
  has a PIN, but do not rely on it).
- ABadAvatar is a *proof of concept* (official FAQ: *"should be considered a
  'proof of concept' and not something you use in place of RGH"*).

## 13. Note on the inherited README contradictions

The ABadAvatar README includes, below its own notes, the original Bad Update
README (game + save). That **does not apply** to ABadAvatar: there are no game
folders to copy, no `name.txt`, and **you do not sign in to a player profile**.
The valid instructions are ABadAvatar's own notes and the ones in this document.

## 14. Project structure

```
xbox hack\
├── README.md                    ← this document
├── CHECKSUMS.sha256.txt         ← reference hashes for each USB file
├── USB\                         ← structure ready to copy to the drive root
│   ├── BadUpdatePayload\        ← official .bin files + default.xex
│   ├── Content\                 ← exploit profile/avatar
│   ├── Apps\Aurora\             ← Aurora dashboard 0.7b.2
│   └── launch.ini               ← Dashlaunch: Default → Aurora
├── scripts\
│   └── verify_usb.ps1           ← structure integrity check
└── web\                         ← web configurator (builds the USB in the browser)
    ├── index.html · css\ · js\
    ├── assets\                  ← official packages (abadavatar, xeunshackle, aurora)
    └── server.js                ← local server: node server.js
```

The `_research\` folder (reference material) contains the verified official
ZIPs/RARs: `ABadAvatar-publicbeta1.0.zip`, `XeUnshackle-BETA-v1_03.zip` and
`Aurora_0.7b.2_-_Release_Package.rar`, with their extractions and the validation
tests in `_research\webtest\`.

## 15. Aurora — game dashboard (installed on the USB)

**What it is:** Aurora is a custom Xbox 360 dashboard (the most up-to-date,
according to the consolemods wiki) with a *coverflow* game launcher, skins,
automatic cover/update downloads, FTP, plugin support and LiNK (system link).
Its official website is **XboxUnity.net** (`phoenix.xboxunity.net`) and its
official forum is **RealModScene.com**.

**Installed version:** `0.7b.2` — official package
`Aurora_0.7b.2_-_Release_Package.rar` (official consolemods.org mirror).
`Aurora.xex` = 12,333,056 B.

**How it launches (flow with your setup):**
1. Power on the console (offline) and trigger ABadAvatar (profile screen).
2. The exploit runs `BadUpdatePayload\default.xex` → **XeUnshackle** applies the
   HV/kernel patches and loads **Dashlaunch** in memory.
3. When XeUnshackle exits, Dashlaunch reads `launch.ini` from the USB root and,
   because `Default = Usb:\Apps\Aurora\Aurora.xex`, **Aurora starts
   automatically**.

**Main controls** (per the consolemods wiki):
- **A** enter/confirm/launch · **B** view settings/back · **X** browse/search
- **Y** details · **Start** settings · **Back** system/tools · **LB/RB** categories

**USB layout:** `Apps\Aurora\Aurora.xex` + `Data`, `Media`, `Plugins`, `Skins`,
`User` folders + `live.json` + `nxeart`. Aurora keeps its settings and covers in
its `Data` folder and in the console's `Content`.

**Updating Aurora:** from Aurora → `Start` → *Settings* → *About* → *Update*
(downloads the latest build from the official XboxUnity server). After updating,
make sure `Aurora.xex` still works from `Usb:\Apps\Aurora\`.

**Usage note:** Aurora is designed for RGH/JTAG consoles but works here because
XeUnshackle leaves the console in an "unshackled" state while it is on. When
powered off, everything returns to normal (non-persistent exploit).

## 16. Web tool (automatic USB configurator)

In [`web/`](web/) there is a website that builds the USB automatically in the
browser: it loads the exact files included in `assets/` (ABadAvatar + payload +
optional Aurora), builds the structure, validates sizes and SHA-256, and lets
you **download the ZIP** or **write directly to the USB without admin rights**
(File System Access API — works on a public HTTPS site). The optional **local
mode** (`node server.js`) adds automatic drive detection and API-based writing.

> **Important:** the web tool **only writes, it does not format**. The USB must
> already be **FAT32** (Windows → Format → FAT32; for >32 GB use Rufus or
> guiformat). The page shows this notice and asks for confirmation.

To try it locally:
```bash
cd web
node server.js        # open http://localhost:8080
```

**Deploy to Railway:** the repo already includes `package.json` (start →
`node web/server.js`) and `railway.json` (Nixpacks, healthcheck `/healthz`).
Connect the repo in Railway, deploy, and the site is served over HTTPS in
public mode (write via File System Access API). No environment variables
needed. Full steps in [`web/README.md`](web/README.md).

Details and structure in [`web/README.md`](web/README.md).

## 17. Sources & hashes

| Item | Official source | SHA-256 |
|---|---|---|
| ABadAvatar repository | <https://github.com/shutterbug2000/ABadAvatar> | — |
| Release vPB1.0 (`ABadAvatar-publicbeta1.0.zip`) | <https://github.com/shutterbug2000/ABadAvatar/releases/tag/vPB1.0> | `036718c53e76c8845e9459fc414b5e74b9a6f45a31e7ecf7de561d84bab51d66` |
| XeUnshackle v1.03 (`XeUnshackle-BETA-v1_03.zip`) | <https://github.com/Byrom90/XeUnshackle/releases> | `dfc8cbc8ed2ddb6d2f453a52ade2079d5f0d804bbd9a4635de00bcbd236f792c` |
| FreeMyXe (alternative payload) | <https://github.com/FreeMyXe/FreeMyXe> | — |
| Original Bad Update wiki (LED patterns, errors) | <https://github.com/grimdoomer/Xbox360BadUpdate/wiki/How-To-Use> | — |
| Aurora (team's official site) | <https://phoenix.xboxunity.net/> (XboxUnity.net) | — |
| Aurora (official 0.7b.2 package mirror) | <https://consolemods.org/wiki/Xbox_360:Aurora> → `images/d/dd/Aurora_0.7b.2_-_Release_Package.rar` | downloaded via Wayback: 22,647,806 B |
| Aurora (official installation wiki) | <https://consolemods.org/wiki/Xbox_360:Aurora> | — |


