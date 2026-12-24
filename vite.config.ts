import react from '@vitejs/plugin-react';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';

/** Deja en sw.js la lista exacta de archivos de esta versión, para abrir la app sin cobertura. */
const sinCobertura = (): Plugin => ({
  name: 'sin-cobertura',
  apply: 'build',
  closeBundle() {
    const l = (readdirSync('dist', { recursive: true, withFileTypes: true }))
      .filter((x) => x.isFile() && x.name !== 'sw.js').map((x) => `${x.parentPath}/${x.name}`.replace(/\\/g, '/').replace(/^dist/, '')).filter((x) => !/LICENCIA|icono-(512|recorte)|^\/_|\/luego-/.test(x)).sort();
    const v = createHash('sha256');
    for (const x of l) v.update(x).update(readFileSync(`dist${x}`));
    const lista = l.map((x) => (x === '/index.html' ? '/' : x));
    writeFileSync('dist/sw.js', readFileSync('publico/sw.js', 'utf8').replace('__VERSION__', v.digest('hex').slice(0, 12)).replace("['__ARCHIVOS__']", JSON.stringify(lista)));
  },
});

export default defineConfig({
  publicDir: 'publico',
  plugins: [react(), sinCobertura()],
  // Lo de leer y crear documentos solo se baja al usarlo: el móvil del técnico no carga con ello.
  build: { target: 'es2022', sourcemap: false, rollupOptions: { output: { chunkFileNames: 'assets/luego-[name]-[hash].js', assetFileNames: (a) => (a.names[0]?.endsWith('.mjs') ? 'assets/luego-pdf-[hash].js' : 'assets/[name]-[hash][extname]') } } },
});
