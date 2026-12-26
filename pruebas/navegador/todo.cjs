// Todos los recorridos, con datos recién cargados en cada tanda: varios cambian los mismos trabajos.
// Necesita el emulador (npm run emuladores) y la app local (npm run local) en marcha.
//   node pruebas/navegador/todo.cjs            recorridos
//   node pruebas/navegador/todo.cjs medidas    además, textos cortados, contraste, tamaños, zonas táctiles y altos iguales
//   node pruebas/navegador/todo.cjs solo       nada más que las medidas
const { spawn } = require('child_process'),
  fs = require('fs'),
  raiz = __dirname + '/../..';
const corre = (archivo, ...a) =>
  new Promise((fin) => {
    let t = '';
    const p = spawn('node', [archivo, ...a], { cwd: raiz });
    p.stdout.on('data', (d) => (t += d));
    p.stderr.on('data', (d) => (t += d));
    p.on('close', (codigo) => fin({ codigo, t }));
  });
const TANDAS = [
  // Uno por tanda los que piden el código de 6 cifras: el mismo código no vale dos veces.
  [['inicio']],
  [['repaso']],
  [['nuevo']],
  [['vigo-base']],
  [['vigo-dinero']],
  [['ibiza-oficina']],
  [['ibiza']],
  [
    ['vigo-preventivos', 'tipo'],
    ['vigo-preventivos', 'aseos'],
    ['vigo-preventivos', 'medida'],
    ['vigo-preventivos', 'plano'],
  ],
  [
    ['vigo-preventivos', 'mueve'],
    ['vigo-preventivos', 'pdf'],
    ['vigo-preventivos', 'semana'],
    ['vigo-preventivos', 'cuenta'],
    ['vigo-preventivos', 'rechazo'],
  ],
  [
    ['vigo-preventivos', 'nuevaserie'],
    ['vigo-preventivos', 'estrecho'],
  ],
  [['vigo-preventivos', 'limites']],
];
// Cada grupo recorre todos sus tamaños, en claro y en oscuro. «p» pide el código: va con los que no lo usan.
const MEDIDAS = [
  [['m'], ['i'], ['l']],
  [['s']],
  [['t'], ['p'], ['c']],
  [['o'], ['v']],
  [['e'], ['q']],
];
(async () => {
  fs.mkdirSync(__dirname + '/capturas', { recursive: true });
  let mal = 0;
  const tanda = async (l) => {
    const s = await corre('herramientas/semilla.ts');
    if (s.codigo) throw new Error('No se han podido cargar los datos: ' + s.t.slice(0, 400));
    for (const [i, r] of (await Promise.all(l.map(([a, ...x]) => corre(`pruebas/navegador/${a}.cjs`, ...x)))).entries()) {
      const n = (r.t.match(/\bbien\b|BIEN/g) ?? []).length,
        falla = r.codigo || /\bMAL\b|FALLO|ROTO|CONSOLA|^ERROR/m.test(r.t) || (!n && l[i][0] !== 'medidas'); // sin comprobar nada no vale
      if (falla) mal++;
      console.log(falla ? 'MAL ' : 'bien', l[i].join(' '), n, 'comprobaciones');
      if (falla)
        console.log(
          r.t
            .split('\n')
            .filter((x) => /MAL|FALLO|ROTO|CONSOLA|Error|waiting/.test(x))
            .join('\n'),
        );
      if (l[i][0] === 'medidas') console.log(r.t.trim());
    }
  };
  if (process.argv[2] !== 'solo') for (const l of TANDAS) await tanda(l);
  if (['medidas', 'solo'].includes(process.argv[2])) for (const l of MEDIDAS) await tanda(l.map((x) => ['medidas', ...x]));
  console.log(mal ? `${mal} con fallos` : 'Todo bien');
  process.exitCode = mal ? 1 : 0;
})();
