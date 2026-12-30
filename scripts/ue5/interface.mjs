// Bundle only the existing presentation layer. The viewport, combat and input live in UE.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { build, normalizePath } from 'vite';
import react from '@vitejs/plugin-react';
import { styles } from '../styles.ts';

const ref = JSON.parse(readFileSync('docs/ue5/ordinary-12345.json'));
const dir = 'artifacts/ue5/u06';
mkdirSync(dir, { recursive: true });
const temp = mkdtempSync(join(dir, 'desktop-'));
const bundle = await build({
  configFile: false, publicDir: false, logLevel: 'error', css: styles,
  plugins: [react(), {
    name: 'desktop-rules', enforce: 'pre',
    resolveId(id, importer) {
      if (id === 'virtual:rules') return '\0desktop:rules';
      // Keep the React screen and inscription. The native viewport owns the file.
      if (id === '../picture' && importer?.replaceAll('\\', '/').endsWith('/src/ui/screens/Picture.tsx')) {
        // With the backslashes of Windows it would be another module than the one desktop.tsx answers to.
        return normalizePath(resolve('scripts/ue5/interface/print.ts'));
      }
    },
    load(id) { if (id === '\0desktop:rules') return 'export const RULES=' + JSON.stringify(ref.rules); },
  }],
  define: { 'process.env.NODE_ENV': '"production"', 'import.meta.env.VITE_DESKTOP': '"1"' },
  build: {
    lib: { entry: 'scripts/ue5/interface/desktop.tsx', name: 'HonKiemScreen', formats: ['iife'] },
    write: false, target: ['safari16', 'chrome110'], minify: 'oxc',
  },
});
const outputs = (Array.isArray(bundle) ? bundle[0] : bundle).output;
const chunk = outputs.find(f => f.type === 'chunk');
assert(chunk && outputs.length === 1, 'UI must be a single offline bundle');
for (const id of Object.keys(chunk.modules)) {
  assert(!/\/(three\/build|engine\/GameApp|game\/sim|audio\/Soundscape)/.test(id), 'renderer or game code: ' + id);
}
const require = createRequire(import.meta.url);
const notices = ['react', 'react-dom', 'scheduler', '@fontsource/be-vietnam-pro', '@fontsource/cormorant-garamond']
  .map(name => {
    const dir = dirname(require.resolve(name + '/package.json', { paths: [dirname(require.resolve('react-dom')), process.cwd()] }));
    return name + '\n' + readFileSync(join(dir, 'LICENSE'), 'utf8').trim();
  }).join('\n\n');
assert(!notices.includes('-->'));
const script = chunk.code.replace(/<\/script/gi, '<\\/script');
const hash = createHash('sha256').update(script).digest('base64');
const html = '<!doctype html><html lang="en"><meta charset="utf-8">' +
  '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; base-uri \'none\'; form-action \'none\'; ' +
  'font-src data:; img-src data: blob:; style-src \'unsafe-inline\'; script-src \'sha256-' + hash + '\'">' +
  '<!--\n' + notices + '\n-->' +
  '<body><div id="root"></div><script>' + script + '</script></body></html>';
assert(!/https?:\/\/(cdn|fonts)\./i.test(html));
const filename = 'Interface.html';
const candidate = join(temp, filename);
writeFileSync(candidate, html, { flag: 'wx' });
let result = candidate;
if (process.argv.includes('--install')) {
  result = join('unreal/HonKiem/Content/PondUI', filename);
  mkdirSync(dirname(result), { recursive: true });
  if (existsSync(result)) assert(readFileSync(result, 'utf8').startsWith('<!doctype html><html lang="en"><meta charset="utf-8">'), result);
  renameSync(candidate, result);
}
console.log(result, Buffer.byteLength(html), createHash('sha256').update(html).digest('hex'));
