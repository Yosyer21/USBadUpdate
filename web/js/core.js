/* =====================================================================
   ABadUSBCore - USB build & validation logic
   ABadAvatar + payload + Aurora (optional), ready to copy to a FAT32
   USB stick for a retail Xbox 360 with dashboard 17559.

   Works in the browser (global ABadUSBCore) and in Node (module.exports).
   Sizes/hashes correspond to the verified official packages:
     - ABadAvatar-publicbeta1.0.zip (release vPB1.0)
     - XeUnshackle-BETA-v1_03.zip   (default.xex payload)
     - Aurora_0.7b.2_-_Release_Package.rar (dashboard, packaged as ZIP)
   ===================================================================== */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./jszip.min.js'));
  } else {
    root.ABadUSBCore = factory(root.JSZip);
  }
})(typeof self !== 'undefined' ? self : this, function (JSZip) {
  'use strict';

  var EXPECTED = {
    abad: {
      'BadUpdatePayload/BadUpdateExploit-2ndStage.bin': {
        size: 2175484, sha256: '48F0B175E6B25D2EF205A009FB282F660723C74248446950821566A391E934F5'
      },
      'BadUpdatePayload/BadUpdateExploit-3rdStage.bin': {
        size: 65536, sha256: 'C4D417CAA7AB64F9D969C9E993F7A1078384044F2589045E904AADAED2D869D1'
      },
      'BadUpdatePayload/BadUpdateExploit-4thStage.bin': {
        size: 65920, sha256: '25A75B533B110973EA1B94967BF0DFF1BBB82E621FA145F12B7862F1E13D3CC9'
      },
      'BadUpdatePayload/update_data.bin': {
        size: 45360, sha256: '141604AF68D4CCD24663CE7CAD56AD1E2A9ED9467DBB629159AD4D2D6C837CB7'
      },
      'BadUpdatePayload/xke_update.bin': {
        size: 20480, sha256: '88F456C0B0091D691B3723DEA190B428B3002443C13B7171B0AE9DAFC92B5402'
      },
      'Content/E0002FF78DFBDE7B/FFFE07D1/00010000/E0002FF78DFBDE7B': {
        size: 335872, sha256: '300437BF661F4D7AE3DBD7B0D29816A618F4FF23FE4FFB92843EBD0BBC2DCAC8'
      }
    },
    payloadXeUnshackle: {
      'BadUpdatePayload/default.xex': {
        size: 3919872, sha256: '4260E707785FA2B90811FD2D1A4052ED6FB2DEC752D554E58C87A282A4CFAB19'
      }
    },
    aurora: {
      'Aurora.xex': {
        size: 12333056, sha256: '583BCD442D8017D6FCB2645B93CDA987F4C0A43A688B652D7364CCAEDAEEFA9F'
      }
    }
  };

  function normalize(p) { return String(p).replace(/\\/g, '/'); }

  function sha256(u8) {
    return crypto.subtle.digest('SHA-256', u8).then(function (buf) {
      return Array.from(new Uint8Array(buf)).map(function (b) {
        return (b < 16 ? '0' : '') + b.toString(16);
      }).join('').toUpperCase();
    });
  }

  function unzipAll(zipData) {
    return JSZip.loadAsync(zipData).then(function (zip) {
      var out = new Map();
      var jobs = [];
      zip.forEach(function (relPath, entry) {
        if (entry.dir) return;
        var p = normalize(relPath);
        jobs.push(entry.async('uint8array').then(function (d) { out.set(p, d); }));
      });
      return Promise.all(jobs).then(function () { return out; });
    });
  }

  // Finds default.xex inside a payload ZIP.
  function findDefaultXex(map) {
    var best = null;
    map.forEach(function (data, p) {
      var np = normalize(p);
      var base = np.split('/').pop();
      if (base !== 'default.xex') return;
      if (np.indexOf('BadUpdatePayload') !== -1) { best = { path: np, data: data }; return; }
      if (!best) best = { path: np, data: data };
    });
    return best;
  }

  function makeLaunchIni(withAurora) {
    var lines = [];
    lines.push('; launch.xex V3.0 config file (official Dashlaunch format / XeUnshackle v1.03 template)');
    lines.push(withAurora
      ? '; When XeUnshackle exits, Dashlaunch launches the Default: Aurora'
      : '; No Aurora: empty Default -> returns to the official dashboard (NXE)');
    lines.push('[Paths]');
    lines.push(withAurora ? 'Default = Usb:\\Apps\\Aurora\\Aurora.xex' : 'Default = ');
    return lines.join('\r\n') + '\r\n';
  }

  // Builds the full USB structure in memory.
  // Inputs: Uint8Array of the ZIPs. Returns Promise<{ files: Map, ok, report }>.
  function buildUsb(opts) {
    var includeAurora = opts.includeAurora !== false;
    var report = [];
    var files = new Map();
    var ok = true;

    function fail(path, msg) { ok = false; report.push({ path: path, status: 'error', msg: msg }); }
    function pass(path, size) { report.push({ path: path, status: 'ok', size: size }); }

    return Promise.resolve()
      .then(function () { return unzipAll(opts.abadZip); })
      .then(function (abad) {
        Object.keys(EXPECTED.abad).forEach(function (rel) {
          var meta = EXPECTED.abad[rel];
          var f = abad.get(rel);
          if (!f) { fail(rel, 'Not found in the ABadAvatar ZIP'); return; }
          if (f.length !== meta.size) { fail(rel, 'Wrong size: ' + f.length + ' B (expected ' + meta.size + ' B)'); return; }
          files.set(rel, f);
          pass(rel, f.length);
        });
      })
      .then(function () { return unzipAll(opts.payloadZip); })
      .then(function (pz) {
        var def = findDefaultXex(pz);
        if (!def) {
          fail('BadUpdatePayload/default.xex', 'default.xex not found in the payload ZIP');
        } else {
          files.set('BadUpdatePayload/default.xex', def.data);
          if (def.data.length !== EXPECTED.payloadXeUnshackle['BadUpdatePayload/default.xex'].size) {
            fail('BadUpdatePayload/default.xex', 'Unexpected size: ' + def.data.length + ' B (XeUnshackle v1.03 = ' + EXPECTED.payloadXeUnshackle['BadUpdatePayload/default.xex'].size + ' B). Could be another version or FreeMyXe; it is used anyway.');
          } else {
            pass('BadUpdatePayload/default.xex', def.data.length);
          }
        }
      })
      .then(function () {
        if (!includeAurora) return;
        return unzipAll(opts.auroraZip).then(function (az) {
          var count = 0;
          az.forEach(function (data, p) { files.set('Apps/Aurora/' + p, data); count++; });
          var xex = az.get('Aurora.xex');
          if (!xex) { fail('Apps/Aurora/Aurora.xex', 'Aurora.xex not found in the Aurora ZIP'); }
          else if (xex.length !== EXPECTED.aurora['Aurora.xex'].size) {
            fail('Apps/Aurora/Aurora.xex', 'Unexpected size: ' + xex.length + ' B (expected ' + EXPECTED.aurora['Aurora.xex'].size + ' B)');
          } else {
            pass('Apps/Aurora/Aurora.xex', xex.length);
          }
          report.push({ path: 'Apps/Aurora/ (n files)', status: 'ok', size: count });
        });
      })
      .then(function () {
        var ini = makeLaunchIni(includeAurora);
        files.set('launch.ini', new TextEncoder().encode(ini));
        pass('launch.ini', ini.length);
      })
      .then(function () {
        return { files: files, ok: ok, report: report };
      });
  }

  // Builds the structure from direct files (without parsing ABadAvatar/payload
  // ZIPs). coreFiles: Map with the final paths of the "core" part
  // (BadUpdatePayload/* + Content/...). auroraZip: Aurora ZIP.
  function buildUsbFromFiles(opts) {
    var includeAurora = opts.includeAurora !== false;
    var report = [];
    var files = new Map();
    var ok = true;

    function fail(path, msg) { ok = false; report.push({ path: path, status: 'error', msg: msg }); }
    function pass(path, size) { report.push({ path: path, status: 'ok', size: size }); }

    var coreEntries = [];
    Object.keys(EXPECTED.abad).forEach(function (rel) { coreEntries.push([rel, EXPECTED.abad[rel]]); });
    coreEntries.push(['BadUpdatePayload/default.xex', EXPECTED.payloadXeUnshackle['BadUpdatePayload/default.xex']]);

    coreEntries.forEach(function (entry) {
      var rel = entry[0], meta = entry[1];
      var f = opts.coreFiles.get(rel);
      if (!f) { fail(rel, 'Not found in the site files'); return; }
      if (f.length !== meta.size) { fail(rel, 'Wrong size: ' + f.length + ' B (expected ' + meta.size + ' B)'); return; }
      files.set(rel, f);
      pass(rel, f.length);
    });

    function finish() {
      var ini = makeLaunchIni(includeAurora);
      files.set('launch.ini', new TextEncoder().encode(ini));
      pass('launch.ini', ini.length);
      return { files: files, ok: ok, report: report };
    }

    if (!includeAurora) return Promise.resolve(finish());
    if (!opts.auroraZip) {
      fail('Apps/Aurora/Aurora.xex', 'Aurora ZIP not loaded (uncheck the option or load it).');
      return Promise.resolve(finish());
    }
    return unzipAll(opts.auroraZip).then(function (az) {
      var count = 0;
      az.forEach(function (data, p) { files.set('Apps/Aurora/' + p, data); count++; });
      var xex = az.get('Aurora.xex');
      if (!xex) {
        fail('Apps/Aurora/Aurora.xex', 'Aurora.xex not found in the Aurora ZIP');
      } else if (xex.length !== EXPECTED.aurora['Aurora.xex'].size) {
        fail('Apps/Aurora/Aurora.xex', 'Unexpected size: ' + xex.length + ' B (expected ' + EXPECTED.aurora['Aurora.xex'].size + ' B)');
      } else {
        pass('Apps/Aurora/Aurora.xex', xex.length);
      }
      report.push({ path: 'Apps/Aurora/ (n files)', status: 'ok', size: count });
      return finish();
    });
  }

  // Validates the final structure: size + SHA-256 of the known files.
  function validateFiles(files) {
    var checks = [];
    var ok = true;
    var all = [];

    Object.keys(EXPECTED.abad).forEach(function (rel) { all.push({ path: rel, meta: EXPECTED.abad[rel] }); });
    all.push({ path: 'BadUpdatePayload/default.xex', meta: EXPECTED.payloadXeUnshackle['BadUpdatePayload/default.xex'] });
    all.push({ path: 'Apps/Aurora/Aurora.xex', meta: EXPECTED.aurora['Aurora.xex'] });

    var jobs = all.map(function (item) {
      return Promise.resolve().then(function () {
        var f = files.get(item.path);
        if (!f) { ok = false; checks.push({ path: item.path, status: 'error', msg: 'File missing' }); return; }
        if (f.length !== item.meta.size) {
          ok = false; checks.push({ path: item.path, status: 'error', msg: 'Size ' + f.length + ' B (expected ' + item.meta.size + ' B)' });
          return;
        }
        return sha256(f).then(function (h) {
          if (h !== item.meta.sha256) {
            ok = false; checks.push({ path: item.path, status: 'error', msg: 'SHA-256 does not match' });
          } else {
            checks.push({ path: item.path, status: 'ok', size: f.length, sha256: h });
          }
        });
      });
    });

    return Promise.all(jobs).then(function () {
      var ini = files.get('launch.ini');
      if (ini) {
        var txt = new TextDecoder().decode(ini);
        if (txt.indexOf('Default = Usb:\\Apps\\Aurora\\Aurora.xex') !== -1) {
          checks.push({ path: 'launch.ini', status: 'ok', msg: 'Default -> Aurora' });
        } else if (txt.indexOf('[Paths]') !== -1) {
          checks.push({ path: 'launch.ini', status: 'ok', msg: 'Empty Default (no Aurora)' });
        } else {
          ok = false; checks.push({ path: 'launch.ini', status: 'error', msg: 'Unrecognized format' });
        }
      } else {
        ok = false; checks.push({ path: 'launch.ini', status: 'error', msg: 'File missing' });
      }
      return { ok: ok, checks: checks };
    });
  }

  function toZipBuffer(files) {
    var zip = new JSZip();
    files.forEach(function (data, p) { zip.file(p, data); });
    return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
  }

  return {
    EXPECTED: EXPECTED,
    normalize: normalize,
    sha256: sha256,
    unzipAll: unzipAll,
    buildUsb: buildUsb,
    buildUsbFromFiles: buildUsbFromFiles,
    validateFiles: validateFiles,
    toZipBuffer: toZipBuffer,
    makeLaunchIni: makeLaunchIni
  };
});

