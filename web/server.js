/* =====================================================================
   server.js - HTTP server for the USB configurator.
   Serves the site + local API to detect USB drives and write to them.

   Usage:  node server.js [port]   (default 8080)
   Open: http://localhost:8080
   Requires Node.js (tested on v24). On Windows it uses PowerShell to list
   drives; on other OSes the drive API may not be available.
   ===================================================================== */
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');

const PORT = parseInt(process.env.PORT || process.argv[2], 10) || 8080;
const ROOT = __dirname;
const MAX_UPLOAD = 200 * 1024 * 1024; // 200 MB
const IS_WINDOWS = process.platform === 'win32' && process.env.FORCE_PUBLIC !== '1';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.zip': 'application/zip',
  '.rar': 'application/x-rar-compressed',
  '.xex': 'application/octet-stream',
  '.bin': 'application/octet-stream',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.md': 'text/plain; charset=utf-8'
};

function isLocalhost(req) {
  const host = String(req.headers.host || '').split(':')[0];
  return host === 'localhost' || host === '127.0.0.1' || host === '[::1]';
}

function sendJson(res, code, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': Buffer.byteLength(body) });
  res.end(body);
}

// ---- API: list removable drives (Windows) ----
function listDrives(cb) {
  const ps = "Get-CimInstance Win32_LogicalDisk | Where-Object { $_.DriveType -eq 2 } | " +
    "ForEach-Object { [PSCustomObject]@{ DeviceID=$_.DeviceID; VolumeName=$_.VolumeName; " +
    "FileSystem=$_.FileSystem; SizeBytes=[long]$_.Size; FreeBytes=[long]$_.FreeSpace } } | " +
    "ConvertTo-Json -Compress";
  execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', ps], {
    maxBuffer: 4 * 1024 * 1024,
    windowsHide: true
  }, function (err, stdout) {
    if (err) { cb(err, null); return; }
    try {
      let data = JSON.parse(stdout.trim() || '[]');
      if (!Array.isArray(data)) data = [data];
      const drives = data.map(function (d) {
        return {
          letter: d.DeviceID,
          label: d.VolumeName || '',
          fs: d.FileSystem || '',
          sizeBytes: Number(d.SizeBytes) || 0,
          freeBytes: Number(d.FreeBytes) || 0
        };
      });
      cb(null, drives);
    } catch (e) { cb(e, null); }
  });
}

// ---- API: write the USB ZIP to a drive ----
function writeZipToDrive(res, driveLetter, bodyBuf) {
  let JSZip;
  try { JSZip = require('./js/jszip.min.js'); } catch (e) {
    sendJson(res, 500, { ok: false, error: 'Could not load JSZip on the server: ' + e.message });
    return;
  }
  const root = driveLetter + ':\\';
  JSZip.loadAsync(bodyBuf).then(function (zip) {
    const entries = [];
    zip.forEach(function (relPath, entry) { if (!entry.dir) entries.push(relPath); });
    const tasks = entries.map(function (relPath) {
      return zip.file(relPath).async('nodebuffer').then(function (buf) {
        const target = path.resolve(root, relPath);
        if (target !== root && !target.startsWith(root)) {
          throw new Error('Path not allowed: ' + relPath);
        }
        // Only create a directory if it is not the root itself (avoids EPERM: mkdir 'D:\')
        const dir = path.dirname(target);
        if (dir !== root) fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(target, buf);
        return { path: relPath, bytes: buf.length };
      });
    });
    return Promise.all(tasks);
  }).then(function (written) {
    const checks = written.map(function (w) {
      const target = path.resolve(root, w.path);
      let size = -1;
      try { size = fs.statSync(target).size; } catch (e) { /* ignore */ }
      return { path: w.path, written: w.bytes, onDisk: size, ok: size === w.bytes };
    });
    const bad = checks.filter(function (c) { return !c.ok; });
    sendJson(res, 200, { ok: bad.length === 0, drive: root, files: written.length, checks: checks, errors: bad });
  }).catch(function (e) {
    sendJson(res, 500, { ok: false, error: e.message });
  });
}

// ---- Server ----
const server = http.createServer(function (req, res) {
  const url = new URL(req.url, 'http://' + (req.headers.host || 'localhost'));
  const pathname = decodeURIComponent(url.pathname);

  // Health check (used by Railway / uptime monitors)
  if (pathname === '/healthz') {
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('ok');
    return;
  }

  // API (localhost only)
  if (pathname === '/api/drives' && req.method === 'GET') {
    if (!isLocalhost(req)) { sendJson(res, 403, { ok: false, error: 'API only available on localhost' }); return; }
    if (!IS_WINDOWS) {
      // On Railway/Linux there is no PowerShell drive detection: the site falls
      // back to the public mode (File System Access API / "Choose USB folder").
      sendJson(res, 200, { ok: true, drives: [], note: 'Drive detection is only available on Windows with the local server (node server.js). On a public site, use "Choose USB folder".' });
      return;
    }
    listDrives(function (err, drives) {
      if (err) { sendJson(res, 500, { ok: false, error: err.message }); return; }
      sendJson(res, 200, { ok: true, drives: drives });
    });
    return;
  }

  if (pathname === '/api/write' && req.method === 'POST') {
    if (!isLocalhost(req)) { sendJson(res, 403, { ok: false, error: 'API only available on localhost' }); return; }
    if (!IS_WINDOWS) {
      sendJson(res, 403, { ok: false, error: 'The local write API is only available on Windows. On a public site, use the File System Access API ("Choose USB folder").' });
      return;
    }
    const drive = String(url.searchParams.get('drive') || '').toUpperCase().replace(':', '');
    if (!/^[A-Z]$/.test(drive)) { sendJson(res, 400, { ok: false, error: 'Invalid drive parameter (e.g. ?drive=E)' }); return; }
    const chunks = [];
    let size = 0;
    req.on('data', function (chunk) {
      size += chunk.length;
      if (size > MAX_UPLOAD) { sendJson(res, 413, { ok: false, error: 'File too large' }); req.destroy(); return; }
      chunks.push(chunk);
    });
    req.on('end', function () { writeZipToDrive(res, drive, Buffer.concat(chunks)); });
    req.on('error', function (e) { sendJson(res, 500, { ok: false, error: e.message }); });
    return;
  }

  // Static files
  let filePath = pathname === '/' ? '/index.html' : pathname;
  filePath = path.normalize(path.join(ROOT, filePath));
  if (!filePath.startsWith(ROOT)) { res.writeHead(403); res.end('403'); return; }

  fs.stat(filePath, function (err, st) {
    if (err || !st.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('404 - Not found: ' + pathname);
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Content-Length': st.size,
      'Cache-Control': 'no-cache'
    });
    fs.createReadStream(filePath).pipe(res);
  });
});

server.listen(PORT, function () {
  console.log('USB configurator served at:  http://localhost:' + PORT);
  console.log('Press Ctrl+C to stop. Recommended: Chrome or Edge.');
});
