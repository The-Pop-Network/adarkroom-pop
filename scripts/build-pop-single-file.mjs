import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sourcePath = path.join(root, 'index.html');
const outputPath = path.join(root, 'pop-app-entry.html');
let html = await readFile(sourcePath, 'utf8');

// The published POP artifact is deliberately English-only so it has no
// runtime translation-file dependency inside the isolated app sandbox.
html = html.replace(
  /\s*\/\/ if a language different than english requested, load all translations\s*if\(lang && lang != 'en'\)\{[\s\S]*?\n\t\t\}/i,
  ''
);

const storageShim = `<script>
// POP code apps have an opaque sandbox origin, so browser storage is unavailable.
// Keep saves for the lifetime of this player frame without reaching outside it.
window.ADRStorage = (() => {
  const values = Object.create(null);
  return {
    get gameState() { return values.gameState; },
    set gameState(value) { values.gameState = String(value); },
    get lang() { return values.lang; },
    set lang(value) { values.lang = String(value); },
    clear() { for (const key of Object.keys(values)) delete values[key]; }
  };
})();
</script>`;

const audioStub = `<script>
// POP's app CSP intentionally blocks external audio files. Gameplay remains intact.
// Keep the catalogue global because Engine.init enumerates it before drawing the room.
window.AudioLibrary = {};
window.AudioEngine = {
  init() {},
  isAudioContextRunning() { return true; },
  loadAudioFile() { return Promise.resolve(null); },
  playBackgroundMusic() {},
  playEventMusic() {},
  playSound() {},
  setBackgroundMusicVolume() {},
  setMasterVolume() {},
  stopEventMusic() {},
  tryResumingAudioContext() {}
};
</script>`;

const viewportFit = `<script>
// A Dark Room's native surface is 700px of play area plus a 220px notice rail.
// Scale that complete 920x720 surface into the bounded POP player viewport.
(() => {
  const nativeWidth = 920;
  const nativeHeight = 720;
  const fit = () => {
    const stage = document.getElementById('pop-game-stage');
    if (!stage) return;
    const viewportWidth = document.documentElement.clientWidth || nativeWidth;
    const viewportHeight = document.documentElement.clientHeight || nativeHeight;
    const scale = Math.min(1, viewportWidth / nativeWidth, viewportHeight / nativeHeight);
    stage.style.setProperty('--pop-game-scale', String(scale));
  };
  addEventListener('resize', fit, { passive: true });
  fit();
})();
</script>`;

html = html
  .replace(/<link rel="shortcut icon"[^>]*>\s*/i, '')
  .replace(/<link rel="image_src"[^>]*>\s*/i, '')
  .replace(/<meta itemprop="image"[^>]*>\s*/i, '')
  .replace(/<script src="script\/audioLibrary\.js"><\/script>\s*/i, '')
  .replace(/<script src="script\/audio\.js"><\/script>/i, audioStub);

const scriptPattern = /<script src="([^"]+)"><\/script>/g;
for (const match of [...html.matchAll(scriptPattern)]) {
  let source = (await readFile(path.join(root, match[1]), 'utf8'))
    .replace(/\blocalStorage\b/g, 'ADRStorage')
    .replace(/\.appendTo\((['"])body\1\)/g, ".appendTo('#pop-game-stage')")
    .replace(/<\/script/gi, '<\\/script');
  if (match[1] === 'script/engine.js') {
    source = source.replace(
      `$('head').append('<link rel="stylesheet" href="css/dark.css" type="text/css" title="darkenLights" />');`,
      `darkCss = Engine.findStylesheet('darkenLights'); if (darkCss) darkCss.disabled = false;`
    );
  }
  html = html.replace(match[0], () => `<script>\n${source}\n</script>`);
}

const stylePattern = /<link rel="stylesheet" type="text\/css" href="([^"]+)"\s*\/?>/g;
for (const match of [...html.matchAll(stylePattern)]) {
  const source = await readFile(path.join(root, match[1]), 'utf8');
  html = html.replace(match[0], () => `<style>\n${source}\n</style>`);
}

const darkStyle = (await readFile(path.join(root, 'css/dark.css'), 'utf8'));

html = html
  .replace(/\blocalStorage\b/g, 'ADRStorage')
  .replace('<head>', `<head>\n\t${storageShim}`)
  .replace('<title>A Dark Room</title>', '<title>A Dark Room — POP Apps</title>')
  .replace('</head>', `<style>
html,body{width:100%;height:100%;min-height:0;margin:0;overflow:hidden}
body{display:flex;justify-content:center;align-items:flex-start;background:#fff;color:#111;color-scheme:light}
#pop-game-stage{position:relative;flex:0 0 920px;width:920px;height:720px;transform:scale(var(--pop-game-scale,1));transform-origin:top center}
#wrapper{margin:0}
#pop-game-stage .logo,#pop-game-stage .menu,#pop-game-stage #saveNotify{position:absolute}
</style>\n<style title="darkenLights" id="darkenLights">\n${darkStyle}\n</style>\n<script>document.getElementById('darkenLights').sheet.disabled=true;</script>\n</head>`)
  .replace(/<body>\s*(?=<div id="wrapper">)/, '<body>\n<main id="pop-game-stage">\n')
  .replace(/<\/body>\s*<\/html>\s*$/, `</main>\n${viewportFit}\n</body>\n</html>`);

// Keep the generated artifact reviewable without changing executable content.
html = html.replace(/[ \t]+$/gm, '').split('\n').map(line => {
  const indent = line.match(/^[ \t]+/);
  return indent ? indent[0].replace(/\t/g, '  ') + line.slice(indent[0].length) : line;
}).join('\n');

const unresolved = html.match(/<(?:script|link)[^>]+(?:src|href)="(?:lib|lang|script|css)\/[^>]*>/i);
if (unresolved) {
  throw new Error(`The POP build still contains a local dependency: ${unresolved[0]}`);
}
if (Buffer.byteLength(html, 'utf8') > 1_000_000) {
  throw new Error('The POP build exceeds the 1 MB publication limit.');
}

await writeFile(outputPath, html, 'utf8');
console.log(`${path.basename(outputPath)}: ${Buffer.byteLength(html, 'utf8')} bytes`);
