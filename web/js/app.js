/* =====================================================================
   app.js - UI for the USB configurator (ABadAvatar + payload + Aurora)
   Dependencies: jszip.min.js, core.js (global ABadUSBCore)
   ===================================================================== */
(function () {
  'use strict';

  var C = window.ABadUSBCore;
  if (!C) { alert('Error: core.js did not load.'); return; }

  var state = {
    abad: null,
    payload: null,
    aurora: null,
    build: null
  };

  var $ = function (id) { return document.getElementById(id); };
  var filesLoaded = { abad: false, payload: false, aurora: false };

  function setDropState(key, text, cls) {
    var el = $('state' + key.charAt(0).toUpperCase() + key.slice(1));
    el.textContent = text;
    el.className = 'drop-state' + (cls ? ' ' + cls : '');
  }

  function log(container, text, cls) {
    var div = document.createElement('div');
    div.className = 'logline' + (cls ? ' ' + cls : '');
    div.textContent = text;
    container.appendChild(div);
  }

  function clear(container) { container.innerHTML = ''; }

  function fmt(n) {
    if (n >= 1048576) return (n / 1048576).toFixed(1) + ' MB';
    if (n >= 1024) return (n / 1024).toFixed(0) + ' KB';
    return n + ' B';
  }

  function readInputAsUint8(file) {
    return file.arrayBuffer().then(function (buf) { return new Uint8Array(buf); });
  }

  function bindFileInput(inputId, dropId, key) {
    $(inputId).addEventListener('change', function (ev) {
      var f = ev.target.files && ev.target.files[0];
      if (!f) return;
      readInputAsUint8(f).then(function (data) {
        state[key] = data;
        setDropState(key, f.name + ' (' + fmt(data.length) + ')', 'ok');
        filesLoaded[key] = true;
        $('btnBuild').disabled = !(filesLoaded.abad && filesLoaded.payload);
      }).catch(function (e) {
        setDropState(key, 'read error', 'err');
        console.error(e);
      });
    });
    $(dropId).addEventListener('click', function () { $(inputId).click(); });
  }

  // ---- Automatic mode (exact files bundled in assets/) ----
  function loadAssets() {
    var btn = $('btnAuto');
    var hint = $('autoHint');
    btn.disabled = true;
    hint.textContent = 'Loading USB files (ABadAvatar + payload + Aurora)…';
    var coreFiles = new Map();
    var urls = [
      { path: 'BadUpdatePayload/BadUpdateExploit-2ndStage.bin', url: 'assets/badupdatepayload/BadUpdateExploit-2ndStage.bin' },
      { path: 'BadUpdatePayload/BadUpdateExploit-3rdStage.bin', url: 'assets/badupdatepayload/BadUpdateExploit-3rdStage.bin' },
      { path: 'BadUpdatePayload/BadUpdateExploit-4thStage.bin', url: 'assets/badupdatepayload/BadUpdateExploit-4thStage.bin' },
      { path: 'BadUpdatePayload/update_data.bin', url: 'assets/badupdatepayload/update_data.bin' },
      { path: 'BadUpdatePayload/xke_update.bin', url: 'assets/badupdatepayload/xke_update.bin' },
      { path: 'BadUpdatePayload/default.xex', url: 'assets/badupdatepayload/default.xex' },
      { path: 'Content/E0002FF78DFBDE7B/FFFE07D1/00010000/E0002FF78DFBDE7B', url: 'assets/content/E0002FF78DFBDE7B/FFFE07D1/00010000/E0002FF78DFBDE7B' }
    ];
    var jobs = urls.map(function (u) {
      return fetch(u.url).then(function (r) {
        if (!r.ok) throw new Error(u.path + ': HTTP ' + r.status);
        return r.arrayBuffer().then(function (buf) {
          coreFiles.set(u.path, new Uint8Array(buf));
          hint.textContent = 'Loaded ' + u.path + ' (' + fmt(buf.byteLength) + ')';
        });
      });
    });
    jobs.push(fetch('assets/aurora.zip').then(function (r) {
      if (!r.ok) throw new Error('Aurora: HTTP ' + r.status);
      return r.arrayBuffer().then(function (buf) {
        state.aurora = new Uint8Array(buf);
        setDropState('aurora', 'Aurora (' + fmt(buf.byteLength) + ')', 'ok');
        filesLoaded.aurora = true;
      });
    }));
    return Promise.all(jobs).then(function () {
      state.coreFiles = coreFiles;
      setDropState('abad', 'ABadAvatar (' + coreFiles.size + ' exact files)', 'ok');
      setDropState('payload', 'Payload (default.xex included)', 'ok');
      filesLoaded.abad = true;
      filesLoaded.payload = true;
      hint.textContent = 'USB files ready. Press "Build and validate structure".';
      $('btnBuild').disabled = false;
    }).catch(function (e) {
      hint.textContent = 'Error loading assets: ' + e.message + '. Are you serving the site over HTTP (not file://)? Use the manual mode or `node server.js`.';
    }).finally(function () { btn.disabled = false; });
  }

  // ---- Build and validation ----
  function doBuild() {
    var out = $('report');
    clear(out);
    $('btnZip').disabled = true;
    $('btnUsb').disabled = true;
    clear($('usbResult'));

    if (!state.coreFiles && (!state.abad || !state.payload)) {
      log(out, 'ABadAvatar or the payload is missing. Load the site files or the ZIPs manually.', 'err');
      return;
    }
    var includeAurora = $('inclAurora').checked;
    if (includeAurora && !state.aurora) {
      log(out, 'Aurora is checked but its ZIP is not loaded. Load it or uncheck the option.', 'warn');
      return;
    }

    log(out, 'Building the structure…');
    var prom;
    if (state.coreFiles) {
      // Automatic mode: exact files bundled in the site.
      prom = C.buildUsbFromFiles({ coreFiles: state.coreFiles, auroraZip: state.aurora, includeAurora: includeAurora });
    } else {
      // Manual mode: official ZIPs loaded by the user.
      prom = C.buildUsb({
        abadZip: state.abad,
        payloadZip: state.payload,
        auroraZip: includeAurora ? state.aurora : null,
        includeAurora: includeAurora
      });
    }
    prom.then(function (res) {
      state.build = res;
      res.report.forEach(function (r) {
        var line = document.createElement('div');
        line.className = 'rline';
        var st = document.createElement('span');
        st.className = 'st ' + r.status;
        st.textContent = r.status === 'ok' ? 'OK' : 'ERROR';
        var p = document.createElement('span');
        p.className = 'p';
        p.textContent = r.path + (r.msg ? ' — ' + r.msg : '');
        var d = document.createElement('span');
        d.className = 'd';
        d.textContent = r.size != null ? fmt(r.size) : '';
        line.appendChild(st); line.appendChild(p); line.appendChild(d);
        out.appendChild(line);
      });
      if (res.ok) log(out, 'Validating sizes and SHA-256 of the key files…');
      return C.validateFiles(res.files).then(function (val) {
        val.checks.forEach(function (c) {
          var line = document.createElement('div');
          line.className = 'rline';
          var st = document.createElement('span');
          st.className = 'st ' + c.status;
          st.textContent = c.status === 'ok' ? 'OK' : 'ERROR';
          var p = document.createElement('span');
          p.className = 'p';
          p.textContent = c.path + (c.msg ? ' — ' + c.msg : '');
          var d = document.createElement('span');
          d.className = 'd';
          d.textContent = c.size != null ? fmt(c.size) : '';
          line.appendChild(st); line.appendChild(p); line.appendChild(d);
          out.appendChild(line);
        });
        var final = val.ok && res.ok;
        log(out, final
          ? 'RESULT: VALID STRUCTURE (' + res.files.size + ' files).'
          : 'RESULT: ERRORS FOUND. Check the loaded files.', final ? 'ok' : 'err');
        if (final) {
          $('btnZip').disabled = false;
          updateWriteButtons();
        }
      });
    }).catch(function (e) {
      log(out, 'Error: ' + e.message, 'err');
      console.error(e);
    });
  }

  // ---- Download USB ZIP ----
  function downloadZip() {
    if (!state.build) return;
    C.toZipBuffer(state.build.files).then(function (u8) {
      var blob = new Blob([u8], { type: 'application/zip' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'USB-abadavatar-aurora.zip';
      document.body.appendChild(a);
      a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
    });
  }

  // ---- Drive selector (local server API) ----
  var serverMode = false;
  var drives = [];

  function updateWriteButtons() {
    var ready = state.build && state.build.ok && $('chkFat32').checked;
    var supports = !!window.showDirectoryPicker;
    $('btnUsb').disabled = !ready || !supports;
    $('btnWriteDrive').disabled = !(ready && serverMode && $('driveSelect').value);
    $('usbHint').textContent = supports
      ? ''
      : 'This browser does not support direct USB writing (File System Access API). Use Chrome or Edge, or download the USB ZIP and copy it to the drive manually.';
  }

  function refreshDrives() {
    return fetch('/api/drives').then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).then(function (data) {
      if (!data.ok) throw new Error(data.error || 'API error');
      serverMode = true;
      drives = data.drives || [];
      var sel = $('driveSelect');
      sel.innerHTML = '';
      if (data.note && !drives.length) {
        // Public site / non-Windows: the local drive API is not available.
        sel.innerHTML = '<option value="">— not available —</option>';
        sel.disabled = true;
        $('driveFs').style.display = 'none';
        $('driveName').textContent = 'Local drive API not available';
        $('driveInfo').textContent = data.note;
        updateWriteButtons();
        return true;
      }
      if (!drives.length) {
        sel.innerHTML = '<option value="">— no USB drive detected —</option>';
        sel.disabled = true;
        $('driveFs').style.display = 'none';
        $('driveName').textContent = 'No USB drives';
        $('driveInfo').textContent = 'Plug in the USB stick and press Refresh.';
      } else {
        drives.forEach(function (d) {
          var o = document.createElement('option');
          o.value = d.letter.replace(':', '');
          o.textContent = d.letter + '  ·  ' + (d.label || '(no label)') + '  ·  ' + d.fs + '  ·  ' + fmt(d.sizeBytes) + '  ·  free ' + fmt(d.freeBytes);
          sel.appendChild(o);
        });
        sel.disabled = false;
        sel.selectedIndex = 0;
        var first = drives[0];
        $('driveName').textContent = 'USB drive detected: ' + first.letter;
        $('driveInfo').textContent = first.fs + ' · ' + fmt(first.sizeBytes) + ' · free ' + fmt(first.freeBytes);
        $('driveFs').style.display = '';
        $('driveFs').textContent = first.fs === 'FAT32'
          ? 'Ready to write (FAT32)'
          : 'The USB is NOT FAT32 — format it in Windows before writing.';
        $('driveFs').style.color = first.fs === 'FAT32' ? 'var(--ok)' : 'var(--warn)';
      }
      updateWriteButtons();
      return true;
    }).catch(function () {
      serverMode = false;
      $('driveName').textContent = 'Public mode (no local API)';
      $('driveInfo').textContent = 'On this site, writing is done with "Choose USB folder" (File System Access API) — no permissions needed.';
      $('driveFs').style.display = 'none';
      $('driveSelect').disabled = true;
      updateWriteButtons();
      return false;
    });
  }

  function writeToDriveApi() {
    var result = $('usbResult');
    clear(result);
    if (!state.build) return;
    if (!$('chkFat32').checked) { log(result, 'Check the FAT32 confirmation box first.', 'warn'); return; }
    var sel = $('driveSelect');
    if (!sel.value) { log(result, 'Select a USB drive first.', 'warn'); return; }
    var drive = sel.value;
    var total = 0;
    state.build.files.forEach(function (d) { total += d.length; });
    if (!confirm('Will write ' + state.build.files.size + ' files (' + fmt(total) + ') to ' + drive + ':.\n\nBadUpdatePayload, Content, Apps and launch.ini will be overwritten.\n\nContinue?')) return;

    log(result, 'Generating the USB ZIP…');
    C.toZipBuffer(state.build.files).then(function (u8) {
      log(result, 'Sending to ' + drive + ': (' + fmt(u8.length) + ')…');
      return fetch('/api/write?drive=' + encodeURIComponent(drive), {
        method: 'POST',
        headers: { 'Content-Type': 'application/zip' },
        body: u8
      }).then(function (r) { return r.json(); }).then(function (data) {
        if (!data.ok) throw new Error(data.error || 'Write error');
        log(result, 'Write completed on ' + data.drive + ' (' + data.files + ' files).', 'ok');
        (data.checks || []).forEach(function (c) {
          log(result, (c.ok ? 'OK ' : 'ERROR ') + c.path + '  (' + fmt(c.onDisk) + ')', c.ok ? 'ok' : 'err');
        });
        if (data.ok) log(result, 'VERIFICATION: USB complete and correct. You can safely remove it.', 'ok');
        else log(result, 'Verification found errors. Check the USB.', 'err');
      });
    }).catch(function (e) {
      log(result, 'Error: ' + e.message, 'err');
      console.error(e);
    });
  }

  // ---- Direct write (File System Access API, fallback) ----
  function writeToUsbFsAccess() {
    var result = $('usbResult');
    clear(result);
    if (!state.build) return;
    if (!$('chkFat32').checked) { log(result, 'Check the FAT32 confirmation box first.', 'warn'); return; }
    if (!window.showDirectoryPicker) {
      log(result, 'This browser does not support the File System Access API. Use Chrome/Edge and serve the site on localhost or HTTPS.', 'err');
      return;
    }
    var files = state.build.files;
    var total = 0;
    files.forEach(function (d) { total += d.length; });
    if (!confirm('Will write ' + files.size + ' files (' + fmt(total) + ') to the folder you choose.\n\nSelect the ROOT of your USB stick (e.g. E:).\n\nContinue?')) return;

    window.showDirectoryPicker({ mode: 'readwrite' }).then(function (root) {
      log(result, 'Folder chosen: ' + root.name, '');
      var writeOne = function (p, data) {
        var parts = p.split('/');
        var dir = root;
        var chain = Promise.resolve();
        for (var i = 0; i < parts.length - 1; i++) {
          (function (name, prev) {
            chain = chain.then(function () { return prev.getDirectoryHandle(name, { create: true }); });
          })(parts[i], dir);
        }
        return chain.then(function () {
          return dir.getFileHandle(parts[parts.length - 1], { create: true }).then(function (fh) {
            return fh.createWritable().then(function (w) {
              return w.write(data).then(function () { return w.close(); });
            });
          });
        });
      };
      var jobs = [];
      files.forEach(function (data, p) { jobs.push(writeOne(p, data)); });
      return Promise.all(jobs).then(function () {
        log(result, 'Write completed (' + files.size + ' files).', 'ok');
        var verify = function (p) {
          var parts = p.split('/');
          var dir = root;
          var chain = Promise.resolve();
          for (var i = 0; i < parts.length - 1; i++) {
            (function (name, prev) {
              chain = chain.then(function () { return prev.getDirectoryHandle(name); });
            })(parts[i], dir);
          }
          return chain.then(function () {
            return dir.getFileHandle(parts[parts.length - 1]).then(function (fh) { return fh.getFile(); });
          });
        };
        var keys = [
          'BadUpdatePayload/BadUpdateExploit-2ndStage.bin',
          'BadUpdatePayload/default.xex',
          'Content/E0002FF78DFBDE7B/FFFE07D1/00010000/E0002FF78DFBDE7B',
          'launch.ini'
        ];
        if (files.get('Apps/Aurora/Aurora.xex')) keys.push('Apps/Aurora/Aurora.xex');
        var vj = keys.map(function (p) {
          return verify(p).then(function (f) {
            var ok = f.size === files.get(p).length;
            log(result, (ok ? 'OK ' : 'ERROR ') + p + '  (' + fmt(f.size) + ')', ok ? 'ok' : 'err');
            return ok;
          });
        });
        return Promise.all(vj).then(function (oks) {
          if (oks.every(Boolean)) log(result, 'VERIFICATION: USB complete and correct. You can safely remove it.', 'ok');
          else log(result, 'Verification found errors. Check the USB.', 'err');
        });
      });
    }).catch(function (e) {
      if (e && e.name === 'AbortError') { log(result, 'Folder selection cancelled.', 'warn'); }
      else { log(result, 'Error: ' + e.message, 'err'); console.error(e); }
    });
  }

  // ---- init ----
  bindFileInput('fileAbad', 'dropAbad', 'abad');
  bindFileInput('filePayload', 'dropPayload', 'payload');
  bindFileInput('fileAurora', 'dropAurora', 'aurora');
  $('btnAuto').addEventListener('click', loadAssets);
  $('btnBuild').addEventListener('click', doBuild);
  $('btnZip').addEventListener('click', downloadZip);
  $('btnUsb').addEventListener('click', writeToUsbFsAccess);
  $('btnWriteDrive').addEventListener('click', writeToDriveApi);
  $('btnRefreshDrives').addEventListener('click', refreshDrives);
  $('chkFat32').addEventListener('change', updateWriteButtons);
  $('driveSelect').addEventListener('change', function () {
    var d = drives[$('driveSelect').selectedIndex];
    if (d) {
      $('driveName').textContent = 'USB drive detected: ' + d.letter;
      $('driveInfo').textContent = d.fs + ' · ' + fmt(d.sizeBytes) + ' · free ' + fmt(d.freeBytes);
      $('driveFs').style.display = '';
      $('driveFs').textContent = d.fs === 'FAT32'
        ? 'Ready to write (FAT32)'
        : 'The USB is NOT FAT32 — format it in Windows before writing.';
      $('driveFs').style.color = d.fs === 'FAT32' ? 'var(--ok)' : 'var(--warn)';
      updateWriteButtons();
    }
  });
  $('btnBuild').disabled = true;

  // Load assets automatically on open (when served over HTTP).
  if (window.location.protocol === 'http:' || window.location.protocol === 'https:') {
    loadAssets();
    refreshDrives();
  } else {
    $('autoHint').textContent = 'Opened from file://: automatic mode needs an HTTP server. Use the manual mode or `node server.js`.';
  }
})();



