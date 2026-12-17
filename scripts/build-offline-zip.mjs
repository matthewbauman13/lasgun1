import esbuild from 'esbuild';
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';

const rootDir = process.cwd();
const distDir = path.join(rootDir, 'dist');
const publicDir = path.join(rootDir, 'public');

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function createZip(entries) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  // DOS time/date for 2026-01-01 12:00:00
  const dosTime = (12 << 11) | (0 << 5) | 0;
  const dosDate = ((2026 - 1980) << 9) | (1 << 5) | 1;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name, 'utf8');
    const dataBuf = Buffer.isBuffer(entry.data)
      ? entry.data
      : Buffer.from(entry.data, 'utf8');
    const crc = crc32(dataBuf);
    const compressed = zlib.deflateRawSync(dataBuf, { level: 9 });

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0); // local file header signature
    localHeader.writeUInt16LE(20, 4); // version needed to extract
    localHeader.writeUInt16LE(0x0800, 6); // UTF-8 flag
    localHeader.writeUInt16LE(8, 8); // compression method: deflate
    localHeader.writeUInt16LE(dosTime, 10);
    localHeader.writeUInt16LE(dosDate, 12);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(compressed.length, 18);
    localHeader.writeUInt32LE(dataBuf.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28); // extra length

    localParts.push(localHeader, nameBuf, compressed);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0); // central file header signature
    centralHeader.writeUInt16LE(20, 4); // version made by
    centralHeader.writeUInt16LE(20, 6); // version needed
    centralHeader.writeUInt16LE(0x0800, 8); // UTF-8 flag
    centralHeader.writeUInt16LE(8, 10); // compression method: deflate
    centralHeader.writeUInt16LE(dosTime, 12);
    centralHeader.writeUInt16LE(dosDate, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(compressed.length, 20);
    centralHeader.writeUInt32LE(dataBuf.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30); // extra length
    centralHeader.writeUInt16LE(0, 32); // comment length
    centralHeader.writeUInt16LE(0, 34); // disk number start
    centralHeader.writeUInt16LE(0, 36); // internal attrs
    centralHeader.writeUInt32LE(0, 38); // external attrs
    centralHeader.writeUInt32LE(offset, 42); // relative offset

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + compressed.length;
  }

  const centralDir = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0); // end of central dir signature
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralDir.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralDir, eocd]);
}

async function buildOfflineZip() {
  const assetsDir = path.join(distDir, 'assets');
  if (!fs.existsSync(assetsDir)) {
    throw new Error('dist/assets not found. Run vite build first.');
  }

  const cssFiles = fs.readdirSync(assetsDir).filter((f) => f.endsWith('.css'));
  const cssContent = cssFiles
    .map((f) => fs.readFileSync(path.join(assetsDir, f), 'utf8'))
    .join('\n')
    .replace(/<\/style>/gi, '<\\/style>');

  const jsResult = await esbuild.build({
    entryPoints: [path.join(rootDir, 'src/main-offline.tsx')],
    bundle: true,
    minify: true,
    format: 'iife',
    platform: 'browser',
    target: ['es2020'],
    write: false,
    define: {
      'process.env.NODE_ENV': '"production"',
    },
  });

  const jsContent = jsResult.outputFiles[0].text.replace(/<\/script>/gi, '<\\/script>');

  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Sunlance — Imperial Lasgun Arena (Offline)</title>
    <style>${cssContent}</style>
  </head>
  <body class="bg-stone-950 text-stone-100 antialiased dark">
    <div id="root"></div>
    <script>${jsContent}</script>
  </body>
</html>
`;

  const batLauncher = [
    '@echo off',
    'title Sunlance - Imperial Lasgun Arena',
    'setlocal',
    'set "GAME=%~dp0Sunlance.html"',
    'where msedge >nul 2>nul && (start "" msedge --app="file:///%GAME:\\=/%" & exit /b 0)',
    'if exist "%ProgramFiles(x86)%\\Microsoft\\Edge\\Application\\msedge.exe" (start "" "%ProgramFiles(x86)%\\Microsoft\\Edge\\Application\\msedge.exe" --app="file:///%GAME:\\=/%" & exit /b 0)',
    'if exist "%ProgramFiles%\\Microsoft\\Edge\\Application\\msedge.exe" (start "" "%ProgramFiles%\\Microsoft\\Edge\\Application\\msedge.exe" --app="file:///%GAME:\\=/%" & exit /b 0)',
    'where chrome >nul 2>nul && (start "" chrome --app="file:///%GAME:\\=/%" & exit /b 0)',
    'if exist "%ProgramFiles%\\Google\\Chrome\\Application\\chrome.exe" (start "" "%ProgramFiles%\\Google\\Chrome\\Application\\chrome.exe" --app="file:///%GAME:\\=/%" & exit /b 0)',
    'start "" "%GAME%"',
    '',
  ].join('\r\n');

  const readme = [
    'SUNLANCE — IMPERIAL LASGUN ARENA (OFFLINE EDITION)',
    '===================================================',
    '',
    'How to Play Offline:',
    '1. Extract all files from this ZIP archive into a folder.',
    '2. Windows: Double-click "Play Sunlance.bat" to launch in a standalone game window,',
    '   or double-click "Sunlance.html" to open directly in any browser.',
    '3. macOS / Linux: Double-click "Sunlance.html" to open in your browser.',
    '',
    'Controls:',
    '  W A S D        Move unit',
    '  Mouse          Aim lasgun / mouse-look in 1st Person',
    '  Left Click     Fire lasgun',
    '  Right Click/Q  Switch Pulse or Beam mode',
    '  Space / Shift  Evasive dash',
    '  R              Vent thermal coil',
    '  V              Switch camera (1st Person / 3D Tilt / Overhead)',
    '  Esc / P        Pause & Difficulty settings',
    '',
  ].join('\r\n');

  const zipBuf = createZip([
    { name: 'Sunlance/Play Sunlance.bat', data: batLauncher },
    { name: 'Sunlance/Sunlance.html', data: html },
    { name: 'Sunlance/README.txt', data: readme },
  ]);

  if (!fs.existsSync(publicDir)) fs.mkdirSync(publicDir, { recursive: true });
  fs.writeFileSync(path.join(publicDir, 'sunlance-offline.zip'), zipBuf);
  fs.writeFileSync(path.join(distDir, 'sunlance-offline.zip'), zipBuf);

  console.log(
    `Built offline archive (${(zipBuf.length / 1024).toFixed(1)} KB) -> public/sunlance-offline.zip & dist/sunlance-offline.zip`
  );
}

buildOfflineZip().catch((err) => {
  console.error(err);
  process.exit(1);
});
