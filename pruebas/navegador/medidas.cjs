// Mide todas las pantallas en claro y en oscuro: textos cortados, contraste, letra, zona táctil, lo que se sale y altos iguales.
//   node pruebas/navegador/medidas.cjs <grupo> [ancho]
//   m entrada y técnico de Vigo · t sus fichas · i técnico de Ibiza · o marco de la oficina · e dinero e informes
//   q planificación y mantenimientos de Vigo · v Ibiza · c Configuración · p Personas, copias y uso (piden el código)
//   b el menú de abajo en los tres móviles, con cada sitio elegido · l la portada con la letra del móvil grande
//   s los totales están quietos, sus cifras a la par, y cifra y rótulo caben con aire en su celda, también con la letra grande y con importes de cinco cifras
const L = require('./base.cjs'),
  VG = require('./mapa.cjs'),
  fs = require('fs'),
  V = __dirname + '/capturas/',
  M = fs.readFileSync(__dirname + '/mide.js', 'utf8'),
  { hasta, si, val } = L;
const GRANDE = [
    [1440, 900],
    [1280, 720],
  ],
  CHICO = [
    [820, 1180],
    [768, 1024],
    [390, 844],
    [360, 740],
  ],
  TODOS = [...GRANDE, ...CHICO],
  MOVIL = [
    [360, 844],
    [390, 844],
  ],
  HOY = new Intl.DateTimeFormat('sv', { timeZone: 'Europe/Madrid' }).format(new Date());
let tot = 0,
  n = 0;
const ficha = (p) => p.locator('section.ficha').last(),
  capa = (p) => p.locator('dialog[open]').last();
/** Mide lo que se ve, primero en claro y luego en oscuro, sin volver a llegar hasta allí */
const mide = (g, w) => async (p, k) => {
  for (const osc of [0, 1]) {
    // Sin transiciones: a medio cambiar de color el contraste no vale
    await p.emulateMedia({ colorScheme: osc ? 'dark' : 'light', reducedMotion: 'reduce' });
    await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    await L.quieta(p, 8000);
    const r = await p.evaluate(M + ';mide()'),
      nom = `${g}${w}${osc ? 'o' : 'c'}-${k}`;
    n++;
    tot += r.length;
    await p.screenshot({ path: `${V}a-${nom}.png` });
    if (r.length) console.log(nom, r.slice(0, 12));
  }
  await p.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
};
/** Con la letra del móvil al 130 %, la ficha abierta no se desliza de lado y ningún botón se sale de ella */
const grande = async (p, k) => {
  const letra = () => ficha(p).evaluate((f) => parseFloat(getComputedStyle(f.querySelector('.nom-t')).fontSize)),
    antes = await letra(),
    est = await p.addStyleTag({ content: 'html{-webkit-text-size-adjust:130%!important;text-size-adjust:130%!important}' });
  await L.quieta(p, 8000);
  const r = await ficha(p).evaluate((f) => {
    const c = f.querySelector('.cuerpo'),
      x = c.scrollWidth > c.clientWidth + 1 ? [`se desliza: ${c.scrollWidth} de ${c.clientWidth}`] : [],
      { left, right } = f.getBoundingClientRect();
    for (const b of f.querySelectorAll('button')) {
      const q = b.getBoundingClientRect();
      if (b.checkVisibility() && q.width && (q.left < left + 9 || q.right > right - 9)) x.push(`${b.innerText || b.ariaLabel}: ${Math.round(q.left)}-${Math.round(q.right)}`);
    }
    return x;
  });
  // Solo crece si el navegador va en modo móvil: sin esto, la comprobación no miraría nada
  if ((await letra()) < antes * 1.2) r.push('la letra no ha crecido');
  n++;
  tot += r.length;
  await p.screenshot({ path: `${V}a-${k}-130.png` });
  if (r.length) console.log(k, 'con letra grande', r.slice(0, 12));
  await est.evaluate((e) => e.remove());
};
/** Cierra lo de encima, una cosa cada vez, y de paso comprueba que se puede */
const cierra = async (p) => {
  const cuantas = () => p.locator('section.ficha,.cajon,.busco,.menu,.camara,.plena,.crear,dialog[open]').count(),
    antes = await cuantas();
  await p.keyboard.press('Escape');
  await hasta(async () => (await cuantas()) < antes, 8000);
};
const cierraTodo = async (p) => {
  for (let i = 0; i < 6 && (await p.locator('section.ficha,.cajon,.busco,.menu,.camara,.plena,.crear,dialog[open]').count()); i++) {
    await cierra(p);
    const sale = p.locator('dialog[open]').getByRole('button', { name: 'Salir', exact: true });
    if (await sale.count()) await sale.click();
  }
};
const vista = (p, t) => p.locator('.vis button', { hasText: t }).click();
/** Día, Semana o Mes */
const plazo = (p, t) => p.locator('.herr').getByRole('button', { name: t, exact: true }).or(p.locator('.herr').getByRole('tab', { name: t, exact: true })).first().click();
/** Solo los preventivos: con el conmutador y, donde no cabe, en «Filtros» */
const prev = async (p) => {
  await L.quieta(p);
  const b = p.getByRole('group', { name: /^Qué se (ve|mide)$/ }).getByRole('button', { name: 'Preventivos' });
  if (await b.isVisible()) return b.click();
  await p.getByRole('button', { name: /^Filtros/ }).click();
  const f = ficha(p);
  await f.getByLabel('Qué se ve').selectOption({ label: 'Preventivos' });
  await f.getByRole('button', { name: /^Ver \d+/ }).click();
  await L.sinEl(p.locator('section.ficha'), 5000);
};
const ofi = async (b, w, h, ap, { mapa = false, correo } = {}) => {
  const c = await (mapa ? VG.nuevo : L.ctx)(b, { ancho: w, alto: h, extra: { deviceScaleFactor: 1 } }),
    p = await L.oficina(c, correo);
  p.setDefaultTimeout(30000);
  await L.aer(p, ap);
  return p;
};
const G = {
  /** La letra del móvil al 115 y al 130 %: la página no puede quedar más ancha que la pantalla, ni un botón más allá de su margen */
  l: {
    anchos: [
      [360, 740],
      [375, 812],
      [390, 844],
      [412, 900],
    ],
    async haz(b, w, h, m) {
      for (const letra of [115, 130]) {
        const c = await L.ctx(b, { ancho: w, alto: h, extra: { isMobile: true, hasTouch: true } }),
          p = await c.newPage(),
          boton = (t) => p.getByRole('button', { name: t, exact: true }),
          cabe = async (k) => {
            const x = await p.evaluate(() => ({ pagina: document.documentElement.scrollWidth, pantalla: screen.width, derecha: Math.round(Math.max(...[...document.querySelectorAll('.entra :is(button,input,h1,p)')].filter((y) => !y.closest('.sr')).map((y) => y.getBoundingClientRect().right))) }));
            if (x.pagina > w || x.derecha > w - 20) {
              tot++;
              console.log(`l${w} al ${letra} %, ${k}: SE SALE`, JSON.stringify(x));
            }
            await m(p, `${letra}-${k}`);
          };
        p.setDefaultTimeout(30000);
        await p.goto(L.URLB);
        await boton('Acceso de técnicos').waitFor();
        await p.evaluate((x) => document.documentElement.style.setProperty('-webkit-text-size-adjust', x + '%', 'important'), letra);
        await cabe('entra');
        await boton('Entrar').click();
        await cabe('correomal');
        await boton('¿Olvidaste la contraseña?').click();
        await cabe('olvido');
        await boton('Volver a la entrada').click();
        await boton('Solicitar acceso').click();
        await boton('Enviar solicitud').click();
        await cabe('pedir');
        await boton('Volver a la entrada').click();
        await boton('Acceso de técnicos').click();
        await cabe('movilnuevo');
        await p.getByLabel('Nombre y apellidos').fill('Maximiliano Fernández-Villaverde');
        await boton('Elegir mi PIN').click();
        await cabe('pinnuevo');
        await c.close();
      }
    },
  },
  /** Los totales, quietos: ni su alto ni el de sus celdas cambia en 40 cuadros. Lo que se mide para alinear las cifras no puede depender de cómo hayan quedado */
  s: {
    anchos: [
      [1080, 810],
      [1024, 768],
      [820, 1180],
      [768, 1024],
      [744, 1133],
      [712, 1000],
      [390, 844],
      [360, 740],
    ],
    async haz(b, w, h) {
      const c = await L.ctx(b, { ancho: w, alto: h, extra: { isMobile: true, hasTouch: true } }),
        p = await L.oficina(c);
      p.setDefaultTimeout(30000);
      for (const [ap, x, largo] of [
        ['VGO', 'certificacion'],
        ['VGO', 'certificacion', true],
        ['VGO', 'incidencias'],
        ['VGO', 'preventivos'],
        ['VGO', 'presupuestos'],
        ['VGO', 'albaranes'],
        ['VGO', 'estadisticas'],
        ['VGO', 'estadisticas', true],
        ['IBZ', 'desbroce'],
        ['IBZ', 'avisos'],
        ['IBZ', 'revisiones'],
        ['IBZ', 'partes'],
        ['IBZ', 'estadisticas'],
      ]) {
        await L.aer(p, ap);
        for (const letra of [100, 115, 130]) {
          await L.va(p, x);
          await p.locator(x === 'estadisticas' ? '.an-cels' : '.celdas').first().waitFor();
          await p.evaluate((z) => document.documentElement.style.setProperty('-webkit-text-size-adjust', z + '%', 'important'), letra);
          // Un mes de cinco cifras: lo que se escribe aquí lo borra la pantalla al volver a pintarse
          if (largo) await p.evaluate(() => { for (const y of document.querySelectorAll('.cel:not(.toda) b')) if (/€$/.test(y.textContent)) y.textContent = '14.880,00 €'; });
          await p.waitForTimeout(400);
          const r = await p.evaluate(async (min) => {
            const alto = (e) => Math.round(e.getBoundingClientRect().height),
              A = [];
            for (let i = 0; i < 40; i++) {
              A.push([...document.querySelectorAll('.total,.celdas,.an-cels')].map(alto).join());
              await new Promise((f) => requestAnimationFrame(f));
            }
            const impar = [];
            for (const g of document.querySelectorAll('.celdas,.an-cels')) {
              const filas = {};
              for (const e of g.querySelectorAll('.cel')) (filas[Math.round(e.getBoundingClientRect().top)] ??= new Set()).add(Math.round(e.querySelector('b').getBoundingClientRect().top));
              for (const f of Object.values(filas)) if (Math.max(...f) - Math.min(...f) > 1) impar.push([...f].join('/'));
            }
            // Aire de la cifra y del rótulo a los lados, y lo suyo en medio de arriba abajo
            const justo = [],
              z = document.createRange();
            for (const e of document.querySelectorAll('.celdas .cel,.an-cels .cel')) {
              const c = e.getBoundingClientRect(),
                [b, s] = ['b', 'span'].map((q) => e.querySelector(q));
              for (const y of [b, s]) {
                z.selectNodeContents(y);
                const aire = Math.min(...[...z.getClientRects()].filter((q) => q.width).map((q) => Math.min(q.left - c.left, c.right - q.right) - 1));
                if (aire < min - 0.6) justo.push(`${y.textContent}: ${aire.toFixed(1)}`);
              }
              const sube = b.getBoundingClientRect().top - c.top,
                baja = c.bottom - s.getBoundingClientRect().bottom;
              if (Math.min(sube, baja) < 4 || Math.abs(sube - baja) > 3) justo.push(`${s.textContent}: ${sube.toFixed(1)} arriba y ${baja.toFixed(1)} abajo`);
            }
            return { cambios: A.filter((x, i) => i && x !== A[i - 1]).length, valores: [...new Set(A)].slice(0, 3), impar, justo };
          }, w > 700 ? 8 : w > 383 ? 6 : 4);
          n++;
          if (r.cambios || r.impar.length || r.justo.length) {
            tot++;
            console.log(`s${w} ${ap} ${x}${largo ? ' de cinco cifras' : ''} al ${letra} %:`, r.cambios ? `TIEMBLA, ${r.cambios} cambios en 40 cuadros` : r.impar.length ? 'CIFRAS DESIGUALES' : 'SIN AIRE', JSON.stringify(r));
          }
        }
      }
      await c.close();
    },
  },
  /** El menú de abajo: el rótulo elegido va en negrita y es el que más ocupa */
  b: {
    anchos: [
      [360, 740],
      [375, 812],
      [390, 844],
    ],
    async haz(b, w, h, m) {
      const p = await ofi(b, w, h, 'IBZ');
      for (const [ap, rutas] of [['IBZ', ['planificacion', 'desbroce', 'mapa', 'cuenta']], ['VGO', ['inicio', 'incidencias', 'facturas']]]) {
        await L.aer(p, ap);
        for (const x of rutas) {
          await L.va(p, x);
          await m(p, x);
        }
      }
    },
  },
  /** Entrada y técnico de Vigo */
  m: {
    anchos: MOVIL,
    async haz(b, w, h, m) {
      const c = await L.ctx(b, { ancho: w, alto: h });
      let p = await c.newPage();
      p.setDefaultTimeout(30000);
      await p.goto(L.URLB);
      await p.getByRole('button', { name: 'Acceso de técnicos' }).waitFor();
      await m(p, 'entra');
      await p.getByRole('button', { name: 'Acceso de técnicos' }).click();
      await m(p, 'movilnuevo');
      await p.getByLabel('Nombre y apellidos').fill('Maximiliano Fernández-Villaverde de la Encarnación');
      await p.getByRole('button', { name: 'Elegir mi PIN' }).click();
      await m(p, 'pinnuevo');
      await p.getByRole('button', { name: 'Volver a la entrada' }).click();
      await p.getByRole('button', { name: '¿Olvidaste la contraseña?' }).click();
      await m(p, 'olvido');
      await p.getByRole('button', { name: 'Volver a la entrada' }).click();
      await p.getByRole('button', { name: 'Entrar', exact: true }).click();
      await m(p, 'correomal');
      await p.getByRole('button', { name: 'Solicitar acceso' }).click();
      await m(p, 'pedir');
      await p.getByRole('button', { name: 'Enviar solicitud' }).click();
      await m(p, 'pedirmal');
      await p.close();
      p = await L.tecnico(c, 'Iago Pena');
      p.setDefaultTimeout(30000);
      await m(p, 'hoy');
      await L.de(p, 't-aseos').locator('.num').click();
      await ficha(p).waitFor();
      await m(p, 'ruta');
      await ficha(p).getByRole('button', { name: 'Sin foto' }).click();
      await m(p, 'preg');
      await capa(p).getByRole('button', { name: 'Cancelar' }).click();
      await ficha(p).locator('.fotos').last().getByRole('button', { name: 'Añadir', exact: true }).click();
      await p.locator('.camara').waitFor();
      await m(p, 'cam');
      await cierra(p);
      await ficha(p).getByRole('button', { name: /Historial/ }).click();
      await m(p, 'hist');
      await L.pes(p, 'Datos');
      await m(p, 'datos');
      await cierraTodo(p);
      for (const x of ['Semana', 'Buscar', 'Más']) {
        await p.locator('.pegada button', { hasText: x }).click();
        if (x === 'Buscar') await p.locator('input[type=search]').fill('agua');
        await m(p, x);
        if (x === 'Semana') {
          await p.locator('.dia-t').first().click();
          await m(p, 'dia');
        }
      }
      for (const x of ['Envíos', 'Notificaciones', 'Aspecto', 'Cuenta']) {
        await p.locator('.opt', { hasText: x }).first().click();
        await m(p, 'mas' + x.split(' ')[0]);
        await cierraTodo(p);
      }
      await p.locator('.pegada button', { hasText: 'Avisar' }).click();
      await ficha(p).waitFor();
      await m(p, 'avisar');
      await cierraTodo(p);
      // Sin cobertura y con algo por enviar: salir pregunta antes
      await L.va(p, 'hoy');
      await c.setOffline(true);
      await p.waitForFunction(() => !navigator.onLine);
      await m(p, 'sinred');
      await L.de(p, 't-grasas').locator('.num').click();
      await ficha(p).getByRole('button', { name: 'Hacer foto' }).first().click();
      await p.locator('.disp:not(:disabled)').click();
      await L.sinEl(p.locator('.camara'));
      await m(p, 'fotoespera');
      await cierraTodo(p);
      await p.locator('.pegada button', { hasText: 'Más' }).click();
      await p.locator('.opt', { hasText: 'Envíos' }).click();
      await m(p, 'enviosesp');
      await cierraTodo(p);
      await p.locator('.pegada button', { hasText: 'Más' }).click();
      await p.locator('.opt', { hasText: 'Cerrar sesión' }).click();
      await capa(p).waitFor();
      await m(p, 'salir');
    },
  },
  /** Las fichas de cada mantenimiento, en el móvil */
  t: {
    anchos: MOVIL,
    async haz(b, w, h, m) {
      const p = await L.tecnico(await L.ctx(b, { ancho: w, alto: h }), 'Iago Pena');
      p.setDefaultTimeout(30000);
      const T = await L.lista('aeropuertos/VGO/trabajos');
      for (const [i, tp] of ['calor', 'aseos', 'hierba', 'grasas', 'pozos', 'presion'].entries()) {
        const t = T.filter((x) => val(x, 'tipo') === 'tp-' + tp && val(x, 'abierto') && val(x, 'previsto') >= HOY && !/^vol-/.test(val(x, 'id'))).sort((x, y) => val(x, 'previsto').localeCompare(val(y, 'previsto')))[0];
        await L.va(p, 'hoy/' + val(t, 'id'));
        await ficha(p).locator('.preg').first().waitFor();
        await m(p, String(i));
        await cierraTodo(p);
      }
      await L.va(p, 'semana');
      await p.getByRole('button', { name: 'Semana anterior' }).click();
      await m(p, 'sem');
    },
  },
  /** El marco y Actuaciones */
  o: {
    anchos: TODOS,
    async haz(b, w, h, m) {
      const p = await ofi(b, w, h, 'VGO'),
        grande = w > 1023;
      await L.va(p, 'incidencias');
      await p.locator('.act').first().waitFor();
      await m(p, 'trab');
      await p.locator('.act .est').first().click();
      await m(p, 'estado');
      await cierra(p);
      await p.getByRole('button', { name: /^Filtros/ }).click();
      await m(p, 'filtros');
      await cierraTodo(p);
      await vista(p, 'Kanban');
      await m(p, 'kanban');
      await vista(p, 'Calendario');
      await m(p, 'calen');
      await vista(p, 'Lista');
      await p.locator('.acceso', { hasText: 'Flujo' }).click();
      await m(p, 'flujo');
      await cierraTodo(p);
      await p.locator('button.mas:visible').click();
      await m(p, 'crear');
      await p.locator('.crear .opt', { hasText: 'Incidencia' }).click();
      await ficha(p).waitFor();
      await m(p, 'nueva');
      await cierraTodo(p);
      await L.de(p, 't-techo').locator('.num').click();
      await ficha(p).waitFor();
      await m(p, 'ficha');
      await L.pes(p, 'Económica');
      await m(p, 'eco');
      await L.pes(p, 'Ejecución');
      await m(p, 'ejec');
      await L.pes(p, 'Datos');
      await ficha(p).getByRole('button', { name: 'Editar' }).click();
      await m(p, 'editar');
      await cierraTodo(p);
      await L.va(p, 'incidencias');
      const cab = p.locator('header.cab');
      await cab.getByRole('button', { name: /^Mis tareas/ }).click();
      await m(p, 'tareas');
      await cierraTodo(p);
      await cab.getByRole('button', { name: /^Notificaciones/ }).click();
      await m(p, 'avisos');
      await cierraTodo(p);
      await (grande ? p.locator('.lupa') : cab.getByRole('button', { name: 'Buscar' })).first().click();
      await p.keyboard.type('puerta');
      await m(p, 'busca');
      await cierraTodo(p);
      if (await p.locator('.pie-m .past button:visible', { hasText: 'Más' }).count()) {
        await p.locator('.pie-m .past button', { hasText: 'Más' }).click();
        await m(p, 'mas');
        await cierraTodo(p);
      }
      for (const v of ['preventivos', 'presupuestos']) {
        await L.va(p, v);
        await m(p, v);
        await vista(p, 'Kanban');
        await m(p, v + 'k');
      }
      await L.va(p, 'cuenta');
      await m(p, 'ajustes');
    },
  },
  /** Dinero e informes */
  e: {
    anchos: TODOS,
    async haz(b, w, h, m) {
      const p = await ofi(b, w, h, 'VGO');
      await L.va(p, 'presupuestos');
      await p.locator('.fact').first().waitFor();
      await m(p, 'pres');
      await p.locator('.fact .num').first().click();
      await L.pes(p, 'Económica');
      await m(p, 'preshoja');
      await cierraTodo(p);
      await L.va(p, 'albaranes');
      await m(p, 'alb');
      await p.locator('.fact .num').first().click();
      await ficha(p).waitFor();
      await m(p, 'albhoja');
      await cierraTodo(p);
      await L.va(p, 'certificacion');
      await p.locator('#tot').waitFor();
      await m(p, 'cert');
      await p.locator('.cierre').click();
      await m(p, 'certb');
      await L.mas(p, 'Penalización');
      await capa(p).waitFor();
      await m(p, 'pen');
      await cierraTodo(p);
      await L.va(p, 'precios');
      await p.locator('.precio').first().waitFor();
      await m(p, 'precios');
      await L.va(p, 'contrato');
      await m(p, 'contrato');
      await L.va(p, 'historico');
      await p.locator('.fa').first().waitFor();
      await m(p, 'hist');
      await p.getByRole('button', { name: /^Filtros/ }).click();
      await m(p, 'histfil');
      await cierraTodo(p);
      await L.va(p, 'documentos');
      await m(p, 'docs');
      await L.va(p, 'estadisticas');
      await m(p, 'est');
      await p.locator('header.cab').getByRole('button', { name: /^Notificaciones/ }).click();
      await m(p, 'avisos');
    },
  },
  /** Planificación y mantenimientos de Vigo */
  q: {
    anchos: TODOS,
    async haz(b, w, h, m) {
      const p = await ofi(b, w, h, 'VGO'),
        f = ficha(p);
      await L.va(p, 'inicio');
      await p.locator('.barr button').first().waitFor();
      await hasta(async () => !(await p.locator('main.lienzo').innerText()).includes('…'), 15000); // las cuentas de la semana llegan después
      await m(p, 'inicio');
      await p.locator('.aten .ver').click();
      await m(p, 'atencion');
      await L.va(p, 'mantenimientos');
      await p.locator('.man').first().waitFor();
      await m(p, 'mantenimientos');
      await vista(p, 'Kanban');
      await m(p, 'mantk');
      await vista(p, 'Cuadrícula');
      await p.locator('.man').first().click();
      await f.waitFor();
      await m(p, 'programa');
      await cierraTodo(p);
      await L.va(p, 'planificacion');
      await prev(p);
      await plazo(p, 'Día');
      await m(p, 'dia');
      await plazo(p, 'Semana');
      await p.locator('.sems section.col').locator('visible=true').first().waitFor();
      await m(p, 'sem');
      // Una altura de la hierba de las de siempre, con su plano
      const t = (await L.lista('aeropuertos/VGO/trabajos')).find((x) => val(x, 'tipo') === 'tp-hierba' && val(x, 'abierto') && val(x, 'previsto') >= HOY && !/^vol-/.test(val(x, 'id')));
      await L.abreF(p, val(t, 'id'), 'Ejecución');
      await f.locator('.foto.plano').waitFor();
      await m(p, 'ficha');
      await f.locator('.foto.plano').click();
      await p.locator('.plano-v img').waitFor();
      await m(p, 'plano');
      await cierraTodo(p);
      await L.va(p, 'planificacion');
      await prev(p);
      await plazo(p, 'Mes');
      await p.locator('.mes button').first().waitFor();
      await m(p, 'mes');
      await L.mas(p, 'Preventivo');
      await f.getByLabel('Ficha', { exact: true }).selectOption({ label: 'Limpieza de pozos' });
      await f.getByRole('switch', { name: /Se repite/ }).click();
      await f.getByLabel('Se repite', { exact: true }).last().selectOption({ label: 'Cada mes' });
      await m(p, 'nuevo');
      await cierraTodo(p);
      const fila = (t) => p.locator('.mt-per', { hasText: t }).first();
      await L.va(p, 'fichas');
      await fila('Ruta de aseos').waitFor();
      await m(p, 'tipos');
      await fila('Ruta de aseos').click();
      for (const t of ['Pilas', 'Material puesto']) {
        await p.locator('.mt-nom', { hasText: t }).first().click();
        await m(p, 'tipo-' + t[0]);
      }
      await cierraTodo(p);
      await fila('Temperatura').click();
      await f.waitFor();
      await m(p, 'ciclo');
      await cierraTodo(p);
      await L.va(p, 'series');
      await p.locator('.mt-per').first().waitFor();
      await m(p, 'series');
      await p.locator('.mt-per').first().click();
      await f.waitFor();
      await m(p, 'serie');
      await cierraTodo(p);
      await L.va(p, 'limites');
      await p.locator('.fil-l').first().waitFor();
      await m(p, 'lim');
      await L.va(p, 'festivos');
      await m(p, 'fest');
      await L.va(p, 'estadisticas');
      await prev(p);
      await m(p, 'est');
      await L.va(p, 'historico');
      await prev(p);
      await p.locator('.fa').first().waitFor();
      await m(p, 'his');
    },
  },
  /** La oficina de Ibiza */
  v: {
    anchos: TODOS,
    async haz(b, w, h, m) {
      const p = await ofi(b, w, h, 'IBZ', { mapa: true }),
        f = ficha(p),
        boton = (t) => p.getByRole('button', { name: t });
      await L.va(p, 'desbroce');
      await m(p, 'trab');
      await L.va(p, 'inicio');
      await m(p, 'inicio');
      await L.va(p, 'mapa');
      await p.locator('.mapa .rotulo').first().waitFor();
      await m(p, 'mapa');
      await boton('Por categoría').click();
      await m(p, 'mapacat');
      await boton('Por estado').click();
      await boton('Capas').click();
      await m(p, 'capas');
      await boton('Reglas de desbroce').click();
      await m(p, 'reglas');
      await cierraTodo(p);
      await p.locator('.p-herr .b1').click();
      await p.locator('.elegidos').waitFor();
      await p.locator('.toca .opt').first().click();
      await m(p, 'plani');
      await p.locator('.elegidos').getByRole('button', { name: /^Día/ }).click();
      await m(p, 'planidia');
      await cierraTodo(p);
      await L.va(p, 'inicio');
      await L.va(p, 'mapa');
      await p.locator('.p-herr').getByRole('button', { name: 'Nuevo' }).click();
      await p.locator('.menu').getByText('Zona', { exact: true }).click();
      await p.locator('.plena').waitFor();
      await m(p, 'dibuja');
      await cierraTodo(p);
      await L.va(p, 'revisiones');
      await p.locator('.fact').first().waitFor();
      await m(p, 'rev');
      await vista(p, 'Kanban');
      await m(p, 'revk');
      await vista(p, 'Lista');
      await p.locator('.fact .num').first().click();
      await f.waitFor();
      await m(p, 'zona');
      await f.getByRole('button', { name: 'Medir altura' }).click();
      await m(p, 'altura');
      await capa(p).getByRole('button', { name: 'Cancelar' }).click();
      await f.getByRole('button', { name: 'Editar', exact: true }).click();
      await m(p, 'zonaed');
      await cierraTodo(p);
      await L.va(p, 'partes');
      await p.locator('.an-parte').first().waitFor();
      await m(p, 'rgs01');
      for (const x of ['Limpieza', 'Informe', 'RGS02', 'Diario']) {
        await p
          .getByRole('group', { name: 'Documento' })
          .getByRole('button', { name: new RegExp(x) })
          .click();
        await m(p, x);
      }
      await boton(/^Datos de los documentos/).click();
      await m(p, 'contrato');
      await cierraTodo(p);
      await L.va(p, 'estadisticas');
      const mas = p.locator('main [aria-expanded=false]').first();
      if (await mas.count()) await mas.click();
      await m(p, 'est');
      await L.va(p, 'planificacion');
      await p.locator('.dia').waitFor();
      await m(p, 'cal');
      await p.locator('.falta').getByRole('button', { name: 'Repartir' }).or(p.locator('.ojo.p-ambar')).locator('visible=true').first().click();
      await m(p, 'repartir');
      await cierraTodo(p);
      await L.va(p, 'inicio');
      await L.va(p, 'planificacion');
      await p
        .getByRole('button', { name: /: Zonas$/ })
        .first()
        .click();
      await m(p, 'ponzonas');
      await cierraTodo(p);
      await plazo(p, 'Semana');
      await m(p, 'sem');
      await plazo(p, 'Mes');
      await m(p, 'mes');
      await L.va(p, 'avisos');
      await m(p, 'avisos');
      await L.va(p, 'mantenimientos');
      await m(p, 'mant');
      await L.va(p, 'fichas');
      await m(p, 'tipos');
      await p.locator('.mt-per', { hasText: 'Ayudas visuales RGS03' }).first().click();
      await p.locator('.mt-nom').first().click();
      await m(p, 'tabla');
    },
  },
  /** Técnico de Ibiza */
  i: {
    anchos: MOVIL,
    async haz(b, w, h, m) {
      const c = await VG.nuevo(b, { ancho: w, alto: h, extra: { deviceScaleFactor: 1, isMobile: true } }),
        p = await L.tecnico(c, 'Neus', 'IBZ'),
        f = ficha(p);
      p.setDefaultTimeout(30000);
      await m(p, 'hoy');
      for (const r of ['plano', 'revisa', 'semana', 'mas']) {
        await L.va(p, r);
        await m(p, r);
      }
      await L.va(p, 'revisa');
      // Cada sesión, su zona: es la misma persona dos veces. Ninguna hecha hace poco, que entonces pregunta.
      await p.locator('.busca input').fill(w === 390 ? 'Z-13' : 'Z-09');
      await p.locator('.fact .num').first().click();
      await f.waitFor();
      await m(p, 'zona');
      await f.getByRole('button', { name: 'Apuntar desbroce' }).click();
      await p.locator('.mini').waitFor();
      await m(p, 'desb');
      await p.getByRole('button', { name: 'Marcar parte' }).click();
      await p.locator('.plena .cuanto').waitFor();
      await m(p, 'pinta');
      await cierraTodo(p);
      const T = await L.lista('aeropuertos/IBZ/trabajos'),
        uno = (re) => val(T.filter((t) => re.test(val(t, 'id')) && val(t, 'abierto') && val(t, 'previsto') >= HOY).sort((x, y) => val(x, 'previsto').localeCompare(val(y, 'previsto')))[0], 'id');
      for (const [id, k] of [
        [uno(/^s-tv-limpieza/), 'lim'],
        [uno(/^s-tv-rgs03/), 'rg3'],
        [uno(/^s-tv-rgs02/), 'rg2'],
      ]) {
        await L.va(p, 'hoy/' + id);
        await p.locator('.tabla-p').waitFor();
        await p.locator('.tabla-p').evaluate((x) => x.scrollIntoView());
        await p.locator('.nom-t').first().click();
        await m(p, k);
        await grande(p, `i${w}-${k}`);
        await cierraTodo(p);
      }
      await p.locator('.pegada button', { hasText: 'Avisar' }).click();
      await f.waitFor();
      await m(p, 'aviso');
      await f.getByRole('button', { name: 'Peligro', exact: true }).click();
      await m(p, 'pel');
    },
  },
  /** Configuración, sin lo que pide el código */
  c: {
    anchos: TODOS,
    async haz(b, w, h, m) {
      const p = await ofi(b, w, h, 'VGO');
      await L.va(p, 'configuracion');
      await m(p, 'lista');
      for (const k of ['cuenta', 'envios', 'mis-avisos', 'aspecto', 'contrato', 'copias', 'uso']) {
        await L.va(p, k);
        await m(p, k);
      }
    },
  },
  /** Con el código: una sola sesión que va cambiando de tamaño */
  p: {
    anchos: [[1440, 900]],
    async haz(b, w, h) {
      const p = await ofi(b, w, h, 'VGO');
      await L.va(p, 'personas');
      await capa(p).or(p.getByRole('textbox', { name: 'Código', exact: true })).first().waitFor();
      const V2 = async (k, t = [...GRANDE, ...CHICO]) => {
        for (const [w1, h1] of t) {
          await p.setViewportSize({ width: w1, height: h1 });
          await mide('p', w1)(p, k);
        }
        await p.setViewportSize({ width: w, height: h });
      };
      await V2('codigo');
      await L.codigo(p);
      await p.locator('.per[data-k]').first().waitFor();
      await V2('gente');
      await p.locator('.per[data-k=iago]').click();
      await ficha(p).waitFor();
      await V2('persona');
      await cierraTodo(p);
      await L.mas(p);
      await ficha(p).waitFor();
      await V2('nueva');
    },
  },
};
(async () => {
  const b = await L.abre(),
    [g, ancho] = process.argv.slice(2),
    cola = Object.entries(G)
      .filter(([k]) => !g || k === g)
      .flatMap(([k, x]) => x.anchos.filter(([w]) => !ancho || ancho === String(w)).map(([w, h]) => [k, w, h]));
  await Promise.all(
    Array.from({ length: 2 }, async () => {
      while (cola.length) {
        const [k, w, h] = cola.shift(),
          c0 = b.contexts().length;
        let ult = 'la entrada';
        const m = mide(k, w);
        try {
          await G[k].haz(b, w, h, async (p, x) => {
            await m(p, x);
            ult = x;
          });
        } catch (e) {
          tot++;
          console.log('ERROR', k + w, 'después de', ult + ':', e.message.split('\n').slice(0, 4).join(' '));
          for (const c of b.contexts().slice(c0 ? -1 : 0)) for (const p of c.pages()) await p.screenshot({ path: `${V}a-ERROR-${k}${w}.png` }).catch(() => {});
        }
      }
    }),
  );
  console.log('vistas', n, 'avisos', tot);
  await b.close();
})();
