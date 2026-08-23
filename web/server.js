/* =====================================================================
   server.js - Servidor HTTP para el configurador USB.
   Sirve el sitio + API local para detectar pendrives y escribir en ellos.

   Uso:  node server.js [puerto]   (por defecto 8080)
   Abre: http://localhost:8080
   Requiere Node.js (probado en v24). Windows: usa PowerShell para listar
   unidades; en otros SO la API de unidades puede no estar disponible.
   ===================================================================== */
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');

const PORT = parseInt(process.argv[2], 10) || 8080;
const ROOT = __dirname;
const MAX_UPLOAD = 200 * 1024 * 1024; // 200 MB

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

// ---- API: listar unidades removibles (Windows) ----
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

// ---- API: escribir ZIP del USB en una unidad ----
function writeZipToDrive(res, driveLetter, bodyBuf) {
  let JSZip;
  try { JSZip = require('./js/jszip.min.js'); } catch (e) {
    sendJson(res, 500, { ok: false, error: 'No se pudo cargar JSZip en el servidor: ' + e.message });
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
          throw new Error('Ruta no permitida: ' + relPath);
        }
        // Solo crear directorio si no es la propia raiz (evita EPERM: mkdir 'D:\')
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

// ---- Servidor ----
const server = http.createServer(function (req, res) {
  const url = new URL(req.url, 'http://' + (req.headers.host || 'localhost'));
  const pathname = decodeURIComponent(url.pathname);

  // API (solo localhost)
  if (pathname === '/api/drives' && req.method === 'GET') {
    if (!isLocalhost(req)) { sendJson(res, 403, { ok: false, error: 'API solo disponible en localhost' }); return; }
    listDrives(function (err, drives) {
      if (err) { sendJson(res, 500, { ok: false, error: err.message }); return; }
      sendJson(res, 200, { ok: true, drives: drives });
    });
    return;
  }

  if (pathname === '/api/write' && req.method === 'POST') {
    if (!isLocalhost(req)) { sendJson(res, 403, { ok: false, error: 'API solo disponible en localhost' }); return; }
    const drive = String(url.searchParams.get('drive') || '').toUpperCase().replace(':', '');
    if (!/^[A-Z]$/.test(drive)) { sendJson(res, 400, { ok: false, error: 'Parametro drive invalido (ej: ?drive=E)' }); return; }
    const chunks = [];
    let size = 0;
    req.on('data', function (chunk) {
      size += chunk.length;
      if (size > MAX_UPLOAD) { sendJson(res, 413, { ok: false, error: 'Archivo demasiado grande' }); req.destroy(); return; }
      chunks.push(chunk);
    });
    req.on('end', function () { writeZipToDrive(res, drive, Buffer.concat(chunks)); });
    req.on('error', function (e) { sendJson(res, 500, { ok: false, error: e.message }); });
    return;
  }

  // Archivos estaticos
  let filePath = pathname === '/' ? '/index.html' : pathname;
  filePath = path.normalize(path.join(ROOT, filePath));
  if (!filePath.startsWith(ROOT)) { res.writeHead(403); res.end('403'); return; }

  fs.stat(filePath, function (err, st) {
    if (err || !st.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('404 - No encontrado: ' + pathname);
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
  console.log('Configurador USB servido en:  http://localhost:' + PORT);
  console.log('Cierra con Ctrl+C. Recomendado: Chrome o Edge.');
});
