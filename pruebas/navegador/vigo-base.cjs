// Recorridos completos contra el emulador: la foto del técnico, sin red, comprobaciones, personas y dos a la vez
const L = require('./base.cjs'),
  { fs, val, hasta, si } = L,
  r = L.cuenta(),
  { ok } = r;
const ficha = (p) => p.locator('section.ficha').last(),
  pie = (p) => ficha(p).locator('footer .b1');
/** El motivo de no llevar foto, desde la ficha */
const sinFoto = async (p, motivo) => {
  await ficha(p).getByRole('button', { name: 'Sin foto' }).click();
  const d = p.locator('dialog[open]');
  await d.getByLabel('Motivo').fill(motivo);
  await d.getByRole('button', { name: 'Guardar' }).click();
  await L.sinEl(d);
};
(async () => {
  const b = await L.abre();
  const pruebas = {
    async foto() {
      // foto en <=4 toques desde Hoy
      const c = await L.ctx(b),
        p = await L.tecnico(c, 'Iago Pena'),
        t = L.de(p, 't-luz');
      let n = 0;
      const toca = async (l) => {
        await l.click();
        n++;
      };
      await toca(t.locator('button.cam'));
      await p.waitForSelector('.disp:not(:disabled)');
      await L.foto(p, 'r-cam');
      await toca(p.locator('.disp'));
      await pie(p).filter({ hasText: 'Completar' }).waitFor();
      await L.foto(p, 'r-foto');
      await toca(pie(p));
      await p.locator('.toast').hover(); // con el dedo encima no se va
      ok('trabajo con foto en ' + n + ' toques', n <= 4);
      ok('llega al servidor', await hasta(async () => val(await fs('aeropuertos/VGO/trabajos/t-luz'), 'estado') === 'completado'));
      await p.screenshot({ path: __dirname + '/capturas/r-hecho.png' });
      await p.getByRole('button', { name: 'Deshacer' }).click();
      ok('deshacer', await hasta(async () => val(await fs('aeropuertos/VGO/trabajos/t-luz'), 'estado') !== 'completado'));
      await L.va(p, 'hoy');
      ok('deshacer se ve', await hasta(async () => (await t.locator('button.cam').count()) === 1 && (await t.locator('span.cam.h').count()) === 0));
      return c.errs;
    },
    async sinred() {
      // sin cobertura, se cierra la pestaña y se reabre
      const c = await L.ctx(b),
        p = await L.tecnico(c, 'Iago Pena'),
        globo = (x) => x.locator('.pegada .globo');
      await p.waitForFunction(() => navigator.serviceWorker.controller || navigator.serviceWorker.ready.then(() => true));
      await p.waitForTimeout(800);
      await c.setOffline(true);
      await p.waitForFunction(() => !navigator.onLine);
      await L.de(p, 't-grasas').locator('.num').click();
      const F = ficha(p);
      await F.getByRole('button', { name: 'Hacer foto' }).first().click();
      await p.locator('.disp:not(:disabled)').click();
      ok('dice cuántas respuestas faltan', await si(F.locator('footer', { hasText: 'Faltan 4' })));
      await F.getByLabel('Lodo en el A', { exact: true }).fill('12');
      for (const x of ['A', 'B']) await F.getByRole('button', { name: `limpio el ${x}?: Sí` }).click();
      await F.getByRole('button', { name: 'Lodo en el B: no aplica' }).click();
      await F.locator('footer', { hasText: 'Completar' }).waitFor();
      await pie(p).click();
      await p.waitForSelector('.toast');
      await L.foto(p, 'r-sinred');
      ok('sin red: por enviar', await hasta(async () => (await globo(p).innerText().catch(() => '')) === '6', 20000), await globo(p).innerText().catch(() => 'nada'));
      await p.close();
      const q = await c.newPage();
      await q.goto(L.URLB);
      ok('abre sin cobertura', !!(await q.waitForSelector('.cab', { timeout: 45000 }).catch(() => null)));
      ok('conserva los envíos', await hasta(async () => (await globo(q).innerText().catch(() => '')) === '6'));
      await L.foto(q, 'r-reabre');
      await L.va(q, 'hoy');
      ok('trabajo sigue hecho', await hasta(async () => (await L.de(q, 't-grasas').locator('span.cam.h').count()) === 1));
      ok('avisa de que no hay conexión', await si(q.locator('.sinred')));
      await c.setOffline(false);
      ok('se envía solo', await hasta(async () => val(await fs('aeropuertos/VGO/trabajos/t-grasas'), 'estado') === 'completado', 30000));
      ok('sin pendientes', await L.sinEl(globo(q)));
      const d = await fs('aeropuertos/VGO/trabajos/t-grasas'),
        re = d.fields.respuestas.mapValue.fields;
      ok('las cuatro respuestas llegan', Object.keys(re).length === 4 && JSON.stringify(re).includes('"12"'));
      ok('una sola foto', Object.keys(d.fields.fotos.mapValue.fields).length === 1);
      await L.de(q, 't-grasas').locator('.num').click();
      ok(
        'la foto se ve',
        await hasta(() =>
          ficha(q)
            .locator('.foto img')
            .first()
            .evaluate((x) => x.naturalWidth > 100)
            .catch(() => false),
        ),
      );
      return c.errs.filter((x) => !/ERR_INTERNET|localStorage|Could not reach|webchannel/i.test(x));
    },
    async ruta() {
      // comprobaciones y medida con motivo
      const c = await L.ctx(b),
        p = await L.tecnico(c, 'Iago Pena');
      await L.de(p, 't-aseos').locator('.num').click();
      await sinFoto(p, 'Sin luz');
      ok('pide comprobaciones', await hasta(async () => /Faltan 3/.test(await pie(p).innerText()), 20000), await pie(p).innerText());
      for (const k of ['Pilas', 'Cisternas']) await p.getByRole('button', { name: k + ': Bien' }).click();
      await p.getByRole('button', { name: 'Secamanos: Mal' }).click();
      ok('ya se puede completar', await hasta(async () => /Completar/.test(await pie(p).innerText()), 20000));
      await L.foto(p, 'r-comp');
      await L.cierra(p);
      await L.de(p, 't-calor').locator('.num').click();
      await sinFoto(p, 'Vapor');
      ok('pide la medida', await hasta(async () => /Faltan 2/.test(await pie(p).innerText()), 20000), await pie(p).innerText());
      await p.getByRole('button', { name: /normalidad\?: Sí/ }).click();
      await ficha(p).getByRole('textbox', { name: /^Temperatura/ }).fill('41,5');
      ok('pide el motivo', await hasta(async () => /motivo/.test(await pie(p).innerText()), 20000), await pie(p).innerText());
      await L.foto(p, 'r-med');
      await p.locator('[data-mot]').fill('Caldera parada');
      ok('sin salir del campo', await hasta(async () => /Completar/.test(await pie(p).innerText()), 20000));
      await pie(p).click();
      ok(
        'medida guardada',
        await hasta(async () => {
          const d = await fs('aeropuertos/VGO/trabajos/t-calor');
          return val(d, 'estado') === 'completado' && JSON.stringify(d.fields.respuestas).includes('41.5');
        }),
      );
      return c.errs;
    },
    async personas() {
      const c = await L.ctx(b, { ancho: 1440, alto: 900 }),
        p = await L.oficina(c);
      await L.aer(p, 'VGO');
      await L.foto(p, 'r-vgo');
      await p.locator('aside.barra').getByRole('button', { name: 'Configuración' }).click();
      await p.locator('aside.barra nav').getByRole('button', { name: 'Personas' }).click();
      await L.codigo(p);
      ok('la lista de personas pide el código', await si(p.locator('.per[data-k="iago"]')));
      await L.foto(p, 'r-gente');
      const f = p.locator('section.ficha').last(),
        pide = p.locator('.per.sol', { hasText: 'Uxía Lago' }),
        m = await L.ctx(b),
        t = await m.newPage(),
        pin = async (x) => {
          for (const k of x) await t.getByRole('button', { name: k, exact: true }).click();
        },
        /** Lo que cuenta la oficina se vuelve a leer al entrar en la pantalla */
        relee = async () => {
          await L.va(p, 'cuenta');
          await L.va(p, 'personas');
          await L.codigo(p);
          await pide.waitFor();
        },
        sale = async () => {
          await t.locator('.pegada button', { hasText: 'Más' }).click();
          await t.getByRole('button', { name: 'Cerrar sesión' }).click();
          const si2 = t.locator('dialog[open]').getByRole('button', { name: /Cerrar sesión|Salir/ });
          if (await si(si2, 1500)) await si2.click();
          await t.getByRole('button', { name: 'Acceso de técnicos' }).click();
        };
      // El técnico pide acceso desde la entrada, sin que nadie le mande nada.
      await t.goto(L.URLB);
      await t.getByRole('button', { name: 'Acceso de técnicos' }).click();
      await t.getByLabel('Nombre y apellidos').fill('Uxía Lago');
      await t.getByRole('button', { name: 'Elegir mi PIN' }).click();
      await t.getByText('Elige tu PIN').waitFor();
      await L.foto(t, 'r-pin');
      await pin('481592');
      await t.getByText('Repite').waitFor();
      await pin('481593');
      ok('dos PIN distintos no valen', await si(t.getByText('No coinciden')));
      await pin('481592');
      await t.getByText('Repite').waitFor();
      await pin('481592');
      const numero = await t.locator('.ent-n b').innerText();
      ok('le da un número para decírselo a la oficina', /^\d{4}$/.test(numero), numero);
      await L.foto(t, 'r-espera');
      await relee();
      ok('la oficina ve su nombre y el mismo número', (await pide.innerText()).includes(numero));
      await L.foto(p, 'r-piden');
      await pide.getByRole('button', { name: 'Dar acceso' }).click();
      ok('y viene como técnico, para entrar con PIN', (await f.getByLabel('Nombre y apellidos *').inputValue()) === 'Uxía Lago' && (await f.innerText()).includes('PIN en su móvil') && !(await f.getByLabel('Correo').count()));
      await L.foto(p, 'r-alta');
      await f.getByRole('button', { name: 'Dar acceso' }).click();
      await L.codigo(p);
      await L.sinEl(pide);
      await t.getByRole('button', { name: 'Comprobar ahora' }).click({ timeout: 3000 }).catch(() => {});
      ok('el móvil se entera y le pide su PIN', await si(t.getByText('Escribe tu PIN'), 20000));
      await pin('481592');
      ok('entra con su PIN', !!(await t.waitForSelector('.cab', { timeout: 45000 }).catch(() => null)));
      await L.foto(t, 'r-uxia');
      await sale();
      ok('sale', await si(t.getByText('Escribe tu PIN')));
      await pin('111111');
      ok('PIN malo avisa', await si(t.locator('.falla'), 20000), await t.locator('.falla').innerText().catch(() => ''));
      await L.foto(t, 'r-malo');
      // PIN olvidado: elige otro y la oficina lo aprueba para la misma persona.
      await t.getByRole('button', { name: '¿Olvidaste el PIN?' }).click();
      await t.getByText('Elige un PIN nuevo').waitFor();
      await pin('736104');
      await t.getByText('Repite').waitFor();
      await pin('736104');
      await t.locator('.ent-n').waitFor();
      await relee();
      await pide.getByRole('button', { name: 'Dar acceso' }).click();
      ok('si ya estaba, propone su nombre', (await f.getByLabel('Quién es').locator('option:checked').innerText()) === 'Uxía Lago');
      await L.foto(p, 'r-movil');
      await f.getByRole('button', { name: 'Autorizar su móvil' }).click();
      await L.codigo(p);
      await L.sinEl(pide);
      ok('no se duplica', (await p.locator('.per[data-k]', { hasText: 'Uxía Lago' }).count()) === 1);
      await t.getByRole('button', { name: 'Comprobar ahora' }).click({ timeout: 3000 }).catch(() => {});
      await t.getByText('Escribe tu PIN').waitFor();
      await pin('736104');
      await t.waitForSelector('.cab');
      ok('y entra con el PIN nuevo', true);
      // Alta de alguien que no lo ha pedido: se explica lo que falta.
      await L.mas(p);
      await p.getByLabel('Nombre y apellidos').fill('Brais Otero');
      await p.getByRole('button', { name: 'Dar de alta' }).click();
      await L.codigo(p);
      ok('un alta directa dice que falta su móvil', await si(p.getByRole('img', { name: 'Dirección de la app' })));
      await L.foto(p, 'r-inv');
      await L.cierra(p);
      await p.locator('.per', { hasText: 'Uxía' }).click();
      await p.getByRole('button', { name: 'Quitar acceso' }).click();
      await p.locator('dialog[open]').getByRole('button', { name: 'Quitar', exact: true }).click();
      await L.codigo(p);
      ok('la baja la echa al momento', await si(t.getByText(/No tienes acceso|Acceso de técnicos/), 25000));
      await L.foto(t, 'r-baja');
      ok('en la lista queda sin acceso', await si(p.locator('.per.fuera', { hasText: 'Uxía' })));
      return [...c.errs, ...m.errs];
    },
    async choque() {
      // dos personas cambian lo mismo
      const c = await L.ctx(b, { ancho: 1440, alto: 900 }),
        p = await L.oficina(c, 'oficina@ejemplo.test'),
        edita = async (x, campo, v) => {
          await ficha(x).getByRole('button', { name: 'Editar', exact: true }).click();
          await x.getByLabel(campo, { exact: true }).fill(v);
        },
        guarda = (x) => x.getByRole('button', { name: 'Guardar cambios' }).click();
      await L.abreF(p, 't-puerta', 'Datos');
      await edita(p, 'Dónde', 'Sala B');
      const o = await L.ctx(b, { ancho: 1440, alto: 900 }),
        q = await L.oficina(o);
      await L.aer(q, 'VGO');
      await L.abreF(q, 't-puerta', 'Datos');
      await edita(q, 'Dónde', 'Sala A');
      await guarda(q);
      ok('primer cambio', await hasta(async () => val(await fs('aeropuertos/VGO/trabajos/t-puerta'), 'lugar') === 'Sala A'));
      await p.locator('.choque').waitFor();
      await guarda(p);
      await p.waitForTimeout(600);
      ok('no pisa el cambio ajeno', val(await fs('aeropuertos/VGO/trabajos/t-puerta'), 'lugar') === 'Sala A');
      await L.foto(p, 'r-ch1');
      await p.getByRole('button', { name: 'Poner lo mío' }).click();
      await guarda(p);
      ok('poner lo mío', await hasta(async () => val(await fs('aeropuertos/VGO/trabajos/t-puerta'), 'lugar') === 'Sala B'));
      // El mismo choque, pero sin red: se resuelve en la lista de envíos
      await L.sinEl(p.getByRole('button', { name: 'Guardar cambios' }));
      await c.setOffline(true);
      await p.waitForFunction(() => !navigator.onLine);
      await edita(p, 'Zona', 'Zona de Carmen');
      await guarda(p);
      await L.sinEl(q.getByRole('button', { name: 'Guardar cambios' }));
      await edita(q, 'Zona', 'Zona del jefe');
      await guarda(q);
      ok('gana quien tiene red', await hasta(async () => val(await fs('aeropuertos/VGO/trabajos/t-puerta'), 'zona') === 'Zona del jefe'));
      await c.setOffline(false);
      await L.cierra(p);
      await p.locator('.cab').getByRole('button', { name: /^Envíos/ }).click();
      const abre = p.getByRole('button', { name: /^Abrir: Datos de/ });
      ok('avisa del choque', await si(abre, 20000));
      await abre.click();
      ok('enseña lo suyo y lo mío', /Zona del jefe/.test(await p.locator('.choque').innerText()) && /Zona de Carmen/.test(await p.locator('.choque').innerText()));
      await L.foto(p, 'r-ch2');
      await p.getByRole('button', { name: 'Poner lo mío' }).click();
      ok('se resuelve', await hasta(async () => val(await fs('aeropuertos/VGO/trabajos/t-puerta'), 'zona') === 'Zona de Carmen'));
      return [...c.errs, ...o.errs].filter((x) => !/ERR_INTERNET|Could not reach|webchannel/i.test(x));
    },
    async listas() {
      // Actuaciones en el móvil: el orden no cambia y el foco no se pierde al cambiar de vista
      const c = await L.ctx(b),
        p = await L.oficina(c),
        foco = (x) => hasta(() => p.evaluate((t) => document.activeElement?.innerText?.trim() === t && document.activeElement.getAttribute('aria-pressed') === 'true', x), 4000);
      await L.aer(p, 'VGO');
      for (const k of ['incidencias', 'preventivos', 'presupuestos']) {
        await L.va(p, k);
        for (const v of k === 'presupuestos' ? ['Kanban', 'Lista'] : ['Kanban', 'Calendario', 'Lista']) {
          const x = p.locator('.lienzo .vis').getByRole('button', { name: v, exact: true });
          await x.focus();
          await p.keyboard.press('Enter');
          ok(`${k}: el foco sigue en ${v}`, await foco(v), await p.evaluate(() => document.activeElement?.outerHTML.slice(0, 90)));
        }
      }
      await L.va(p, 'preventivos');
      const alto = (l) => l.first().evaluate((x) => x.getBoundingClientRect().top),
        orden = async () => [await alto(p.locator('.lienzo .total')), await alto(p.locator('.lienzo .acceso')), await alto(p.locator('.lienzo .fecha')), await alto(p.locator('.lienzo .busca')), await alto(p.locator('.lienzo .vis'))];
      const o = await orden();
      ok('total, flujo, mes, buscar y vista, por este orden', o.every((x, i) => !i || x > o[i - 1]), o.map(Math.round).join());
      for (let i = 0; i < 3; i++) await p.getByRole('button', { name: 'Mes anterior' }).click();
      ok('otro mes no mueve nada de sitio', await hasta(async () => (await orden().catch(() => [])).map(Math.round).join() === o.map(Math.round).join(), 8000));
      ok('la lista tiene su título', (await p.locator('.lienzo h2').count()) > 0);
      // Un presupuesto por aprobar cuenta igual en Incidencias que en su lista, aunque su trabajo se cerrara hace días
      const cel = (t) => p.locator('.total .cel', { hasText: t }).locator('b').innerText();
      await L.va(p, 'presupuestos');
      const pend = await cel('Por aprobar');
      await L.va(p, 'incidencias');
      ok('por aprobar, los mismos en las dos listas', +pend > 0 && (await hasta(async () => (await cel('Por aprobar')) === pend, 15000)), `${pend} y ${await cel('Por aprobar')}`);
      // Lo abierto cuenta igual en Resumen que en Análisis, y lo que está sin material, igual que en Actuaciones
      const sinM = (await cel('Sin material')).trim();
      await L.va(p, 'inicio');
      const abiertas = /(\d+)\s+incidencias/i.exec(await p.locator('.lienzo', { hasText: /\d+\s*incidencias/i }).innerText())?.[1];
      await L.va(p, 'estadisticas');
      const gr = p.locator('.an-carr');
      await gr.locator('.ley').waitFor();
      const suma = async () => String(+(await gr.locator('.anillo text').textContent()) - (await ley('Completado'))),
        ley = async (t) => gr.locator('.ley > div', { hasText: t }).locator('b').evaluate((x) => x.firstChild.textContent.trim());
      ok('Análisis cuenta las mismas abiertas', +abiertas > 0 && (await hasta(async () => (await suma()) === abiertas, 8000)), `${abiertas} y ${await suma()}`);
      ok('y las mismas sin material', (await ley('Sin material')) === sinM, `${sinM} y ${await ley('Sin material')}`);
      await L.va(p, 'incidencias');
      await p.setViewportSize({ width: 360, height: 740 });
      await p.locator('.lienzo .vis').getByRole('button', { name: 'Kanban', exact: true }).click();
      await p.locator('.act.kan').first().waitFor();
      const mal = await p.evaluate(() => [...document.querySelectorAll('.act.kan')].filter((a) => { const f = a.querySelector('.flecha').getBoundingClientRect(); return [...a.children[1].children].some((e) => { const x = e.getBoundingClientRect(), u = e.querySelector('.una') ?? e; return u.scrollWidth > u.clientWidth + 1 || x.right > a.getBoundingClientRect().right - 8 || (x.right > f.left && x.bottom > f.top); }); }).map((a) => a.children[1].innerText));
      ok('Kanban a 360: el técnico se lee entero y no pisa las flechas', !mal.length, mal.join(' / '));
      return c.errs;
    },
    async ibiza() {
      // La oficina de Ibiza: medir dice con palabras si pasa, y lo entregado se puede volver a sacar
      const c = await L.ctx(b),
        p = await L.oficina(c);
      await L.aer(p, 'IBZ');
      await L.va(p, 'revisiones');
      await p.getByRole('button', { name: /^Medir / }).first().click();
      const cm = p.getByLabel('Altura media, en cm'),
        dice = p.locator('dialog[open] [role=status]');
      await cm.fill('99');
      ok('por encima, lo dice', await hasta(async () => /Sobre el límite: 99 de \d+ cm/.test(await dice.innerText())), await dice.innerText());
      ok('y va con su campo', ((await cm.getAttribute('aria-describedby')) ?? '').split(' ').some(Boolean) && (await p.evaluate(() => { const e = document.activeElement; return (e.getAttribute('aria-describedby') ?? '').split(' ').some((x) => /límite/.test(document.getElementById(x)?.innerText ?? '')); })));
      await cm.fill('5');
      ok('por debajo, también', await hasta(async () => /Dentro del límite/.test(await dice.innerText())), await dice.innerText());
      await p.getByRole('dialog').getByRole('button', { name: 'Cancelar' }).click();
      await L.va(p, 'estadisticas');
      const T = await p.locator('.an-cels', { hasText: /trabajados/i }).innerText(),
        n = (x) => new RegExp(`([\\d.]+) m²\\s+${x}`, 'i').exec(T)?.[1];
      ok('sin repetir zona, trabajado y cubierto son lo mismo', !!n('trabajados') && n('trabajados') === n('cubiertos'), T.replace(/\s+/g, ' '));
      await L.va(p, 'partes');
      for (const width of [360, 390, 412])
        for (const d of ['RGS02', 'RGS01']) {
          await p.setViewportSize({ width, height: 844 });
          await p.locator('.an-doc6 .cel', { hasText: d }).click();
          await p.locator('.an-tit').waitFor();
          ok(`${d} a ${width}: la cuenta va con la última palabra`, await p.evaluate(() => { const s = document.querySelector('.an-tit span'), r = document.createRange(); r.selectNodeContents(s.firstChild); const a = r.getBoundingClientRect(), c = s.querySelector('em').getBoundingClientRect(); return c.left > a.right && Math.abs(a.top + a.bottom - c.top - c.bottom) < 12; }));
        }
      await p.setViewportSize({ width: 390, height: 844 });
      const f = p.locator('.an-parte', { hasText: 'Por entregar' }).first(),
        cual = (await f.locator('b').innerText()).trim(),
        F = p.locator('.an-parte', { hasText: cual });
      await f.click();
      await p.locator('.docu').getByRole('button', { name: 'Marcar entregado' }).click();
      ok('entregado', await hasta(async () => /Entregado/.test(await F.innerText())), cual);
      await L.sinEl(p.locator('.docu'));
      await F.click();
      const M = p.locator('.menu [role^=menuitem]');
      ok('lo entregado se puede ver o volver a sacar', await hasta(async () => (await M.count()) >= 2, 5000), (await M.allInnerTexts()).join(' / '));
      await M.filter({ hasText: /Ver el entregado/ }).click();
      await p.locator('.docu').getByRole('button', { name: 'Quitar' }).click();
      await p.locator('dialog[open]').last().getByRole('button', { name: 'Quitar', exact: true }).last().click();
      ok('y queda como estaba', await hasta(async () => /Por entregar/.test(await F.innerText())));
      // Los textos del informe a medio escribir siguen al ir a otra pantalla o al otro aeropuerto, y no se mezclan
      await p.setViewportSize({ width: 1440, height: 900 });
      await p.locator('.an-doc6').getByRole('button', { name: /Informe/ }).click();
      const X = p.locator('.an-textos textarea').last(),
        barra = p.getByRole('group', { name: 'Cambios sin guardar' });
      await X.waitFor();
      ok('sin tocar nada no pide guardar', !(await barra.count()));
      const era = await X.inputValue();
      await X.fill('Consideraciones a medias');
      ok('avisa de que hay textos sin guardar', await si(barra));
      await L.aer(p, 'VGO');
      await L.aer(p, 'IBZ');
      await L.va(p, 'historico');
      await L.va(p, 'partes');
      ok('el borrador sigue ahí al volver', await hasta(async () => (await X.inputValue().catch(() => '')) === 'Consideraciones a medias', 15000), await X.inputValue().catch(() => 'no está'));
      await barra.getByRole('button', { name: 'Descartar' }).click();
      ok('y se puede descartar', (await L.sinEl(barra)) && (await X.inputValue()) === era, await X.inputValue());
      // El PDF del día lleva lo mismo que la hoja y devuelve el foco
      await L.va(p, 'planificacion');
      const D = p.getByRole('button', { name: 'Resumen del día' });
      await D.focus();
      await p.keyboard.press('Enter');
      await p.locator('.docu canvas').first().waitFor({ timeout: 60000 });
      const [pdf] = await Promise.all([p.waitForEvent('download'), p.locator('.docu').getByRole('button', { name: /Descargar/ }).first().click()]);
      ok('baja el resumen del día', require('fs').statSync(await pdf.path()).size > 5000, pdf.suggestedFilename());
      await p.keyboard.press('Escape');
      await L.sinEl(p.locator('.docu'));
      ok('y el foco vuelve a su botón', await hasta(() => D.evaluate((x) => x === document.activeElement), 5000), await p.evaluate(() => document.activeElement.outerHTML.slice(0, 90)));
      return c.errs;
    },
    async opciones() {
      // Elegir una entre varias, en las cuatro ventanas de repartir: una sola parada de tabulador, flechas, Inicio y Fin, saltando lo que no se puede elegir
      const c = await L.ctx(b, { ancho: 1440, alto: 900 }),
        p = await L.oficina(c);
      p.setDefaultTimeout(30000);
      await L.aer(p, 'IBZ');
      const G = p.getByRole('radiogroup').last(),
        aqui = () => G.evaluate((g) => { const l = [...g.querySelectorAll('[role=radio]')]; return { i: l.indexOf(document.activeElement), n: l.length, si: l.map((x, k) => (x.getAttribute('aria-disabled') === 'true' ? -1 : k)).filter((k) => k >= 0), on: l.findIndex((x) => x.getAttribute('aria-checked') === 'true'), tab: l.filter((x) => x.tabIndex === 0).length }; });
      const mira = async (t) => {
        await G.waitFor();
        await L.quieta(p);
        const a = await aqui();
        ok(`${t}: una sola parada`, a.tab === 1 && a.n > 1, JSON.stringify(a));
        await G.locator('[role=radio][tabindex="0"]').focus();
        await p.keyboard.press('Home');
        const uno = (await aqui()).i;
        const visto = [uno];
        for (let k = 1; k < a.si.length; k++) { await p.keyboard.press('ArrowDown'); visto.push((await aqui()).i); }
        ok(`${t}: las flechas pasan por todas las que se pueden`, visto.join() === a.si.join(), `${visto} de ${a.n}`);
        ok(`${t}: moverse no elige`, (await aqui()).on === a.on);
        await p.keyboard.press('ArrowDown');
        ok(`${t}: de la última a la primera`, (await aqui()).i === a.si[0]);
        await p.keyboard.press('End');
        await p.keyboard.press('ArrowUp');
        await p.keyboard.press('Space');
        const x = await aqui();
        ok(`${t}: Espacio elige y el foco sigue ahí`, x.i === a.si.at(-2) && x.on === x.i && x.tab === 1, JSON.stringify(x));
        await p.keyboard.press('Tab');
        ok(`${t}: con el tabulador se sale`, (await aqui()).i === -1);
        await p.keyboard.press('Shift+Tab');
        await L.foto(p, `r-opciones-${t.replace(/\W+/g, '')}`);
        ok(`${t}: y se vuelve a la elegida`, (await aqui()).i === x.on);
        await p.keyboard.press('Escape');
        // Con algo elegido puede preguntar antes de salir
        await p.waitForTimeout(400);
      };
      await L.va(p, 'planificacion');
      await p.locator('.falta').getByRole('button', { name: /^Repartir/ }).first().click();
      await mira('Planificación, quién');
      await p.locator('.elegidos').getByRole('button', { name: 'Día', exact: true }).click();
      await mira('Planificación, día');
      await p.locator('.elegidos').getByRole('button', { name: 'Cancelar' }).click();
      await L.va(p, 'mapa');
      await p.getByRole('button', { name: /^(Planificar|Repartir|Elegir zonas)/ }).first().click();
      await p.getByRole('button', { name: /^Día: / }).click();
      await mira('Plano, día');
      await p.getByRole('button', { name: /^Técnico: / }).click();
      await mira('Plano, quién');
      return c.errs;
    },
    async panel() {
      // El panel del total en el móvil: celdas de 48 iguales, con las cifras de cada renglón a la misma altura, y las vistas con su icono sean dos o tres
      for (const ancho of [360, 390, 412]) {
        const c = await L.ctx(b, { ancho, alto: 844 }),
          p = await L.oficina(c);
        for (const [ap, K] of [['VGO', ['incidencias', 'presupuestos', 'preventivos', 'albaranes']], ['IBZ', ['desbroce', 'revisiones', 'avisos']]]) {
          await L.aer(p, ap);
          for (const k of K) {
            await L.va(p, k);
            await p.locator('.total .cel').first().waitFor();
            const x = await p.evaluate(() => {
              const C = [...document.querySelectorAll('.total .cel')].map((c) => ({ y: Math.round(c.getBoundingClientRect().y), h: Math.round(c.getBoundingClientRect().height), b: Math.round(c.querySelector('b').getBoundingClientRect().y) })),
                V = [...document.querySelectorAll('.lienzo .vis button')].map((v) => ({ w: v.offsetWidth, i: !!v.querySelector('.ic')?.getClientRects().length }));
              return { altos: [...new Set(C.map((c) => c.h))], filas: new Set(C.map((c) => c.y)).size, cifras: new Set(C.map((c) => c.b)).size, iconos: V.every((v) => v.i), anchos: new Set(V.map((v) => v.w)).size, vistas: V.length };
            });
            ok(`${ancho} ${ap} ${k}: panel y vistas`, x.altos.join() === '48' && x.filas === x.cifras && x.iconos && x.anchos <= 1, JSON.stringify(x));
          }
        }
        await c.close();
      }
    },
    async lejos() {
      // Lo abierto para dentro de más de dos semanas: está en la lista, en las cuentas, en el buscador y se puede cambiar. En los dos aeropuertos
      const dia = new Date(Date.now() + 26 * 864e5).toISOString().slice(0, 10),
        clona = async (ap, deQuien, id, mas) => {
          const t = (await L.lista(`aeropuertos/${ap}/trabajos`)).find((x) => val(x, 'abierto') && !x.fields.baja && deQuien(x));
          await L.ponfs(`aeropuertos/${ap}/trabajos/${id}`, { ...t.fields, id: { stringValue: id }, titulo: { stringValue: 'Rejilla lejana' }, previsto: { stringValue: dia }, estado: { stringValue: 'previsto' }, sinFecha: { booleanValue: false }, presupuesto: { stringValue: '' }, ...mas });
        },
        abiertas = async (ap, si) => (await L.lista(`aeropuertos/${ap}/trabajos`)).filter((x) => val(x, 'abierto') && !x.fields.baja && si(x)).length,
        inc = (x) => val(x, 'modulo') === 'incidencias',
        aviso = (x) => ['aviso', 'peligro'].includes(val(x, 'labor'));
      await clona('VGO', inc, 'r-lejos', { numero: { stringValue: '0971' } });
      await clona('IBZ', aviso, 'r-lejos', { numero: { stringValue: 'V-971' } });
      const c = await L.ctx(b, { ancho: 1440, alto: 900 }),
        p = await L.oficina(c),
        num = async (l) => Number((await l.locator('b').first().innerText().catch(() => '')) || -1),
        cas = (t) => p.locator('.cas button', { has: p.getByText(t, { exact: true }) });
      for (const [ap, k, vale, nombre, uno] of [['VGO', 'incidencias', inc, 'Incidencias', 'incidencia'], ['IBZ', 'avisos', aviso, 'Avisos', 'aviso']]) {
        await L.aer(p, ap);
        await L.va(p, 'inicio');
        // Los demás recorridos van abriendo y cerrando a la vez: se espera a que las dos cuentas digan lo mismo.
        ok(`${ap}: el Resumen cuenta todo lo abierto`, await hasta(async () => (await num(cas(nombre))) === (await abiertas(ap, vale)), 15000), `${await num(cas(nombre))} de ${await abiertas(ap, vale)}: ${(await L.lista(`aeropuertos/${ap}/trabajos`)).filter((x) => val(x, 'abierto') && !x.fields.baja && vale(x) && !/^[st]-/.test(val(x, 'id'))).map((x) => `${val(x, 'id')} ${val(x, 'previsto')}`).join(', ')}`);
        // Análisis no se las quita a los demás: sigue el globo, y al volver siguen todas.
        const globo = p.locator('.cab .bdeg.t3 .globo');
        await L.va(p, 'estadisticas');
        await p.locator('.an-carr .ley').waitFor();
        ok(`${ap}: en Análisis sigue la cuenta de Mis tareas`, await hasta(async () => /^\d+$/.test((await globo.innerText({ timeout: 500 }).catch(() => '')).trim()), 5000));
        await L.va(p, k);
        await p.locator('.busca input').fill('lejana');
        const t = L.de(p, 'r-lejos');
        ok(`${ap}: la de dentro de 26 días sale en su lista`, (await L.si(t)) && (await hasta(async () => (await p.locator('.lienzo p.sr[role=status]').allInnerTexts()).some((x) => x.trim() === `1 ${uno}`), 5000)));
        await p.keyboard.press('Control+k');
        await p.locator('.busco input').fill('rejilla lejana');
        ok(`${ap}: y en el buscador general`, await si(p.locator('.busco .opt', { hasText: 'Rejilla lejana' }), 5000));
        await p.keyboard.press('Escape');
        await t.locator('.est').click();
        await p.getByRole('menuitemradio', { name: 'En curso' }).click();
        ok(`${ap}: se le cambia el estado desde la tarjeta`, await hasta(async () => val(await fs(`aeropuertos/${ap}/trabajos/r-lejos`), 'estado') === 'curso', 15000));
      }
      await L.aer(p, 'VGO');
      await L.va(p, 'estadisticas');
      const total = () => p.evaluate(() => [...document.querySelectorAll('.an-carr .ley>div')].filter((x) => /Pendiente|En curso|Sin material/.test(x.textContent)).reduce((a, x) => a + Number(x.querySelector('b').firstChild.textContent), 0));
      ok('Análisis cuenta las mismas abiertas', await hasta(async () => (await total()) === (await abiertas('VGO', inc)), 15000), `${await total()} de ${await abiertas('VGO', inc)}`);
      // Lo que haga otra persona llega sin recargar: la trae a mañana, la vuelve a llevar lejos
      await L.va(p, 'incidencias');
      const T = L.de(p, 'r-lejos'), pone = (d) => L.pon('aeropuertos/VGO/trabajos/r-lejos', { previsto: { stringValue: d } }), en = (d) => hasta(async () => (await T.innerText().catch(() => '')).includes(d.split('-').reverse().join('/')), 15000), pronto = new Date(Date.now() + 864e5).toISOString().slice(0, 10);
      await pone(pronto);
      ok('si otra persona la adelanta, sigue una sola y con su día', (await en(pronto)) && (await p.locator('[data-k="r-lejos"]:visible').count()) === 1);
      await pone(dia);
      ok('y si la vuelve a llevar lejos, también', (await en(dia)) && (await p.locator('[data-k="r-lejos"]:visible').count()) === 1);
      // Sin conexión siguen estando, con su cuenta: ya se han leído.
      await c.setOffline(true);
      ok('sin conexión no se pierde', (await si(L.de(p, 'r-lejos'), 3000)) && (await p.locator('.lienzo .total').count()) === 1);
      await c.setOffline(false);
      for (const ap of ['VGO', 'IBZ']) await L.quita(`aeropuertos/${ap}/trabajos/r-lejos`);
      ok('y si se quita, desaparece sola', await L.sinEl(T));
      return c.errs;
    },
    async vegetacion() {
      // Análisis de Ibiza: el rótulo dice lo que se cuenta, con el mismo nombre que en Personas
      const c = await L.ctx(b, { ancho: 1440, alto: 900 }),
        p = await L.oficina(c);
      await L.aer(p, 'IBZ');
      await L.va(p, 'estadisticas');
      const que = p.getByRole('group', { name: 'Qué se mide' });
      await que.getByRole('button', { name: 'Vegetación' }).click();
      ok('la cifra grande dice vegetación', await si(p.locator('.an-grande', { hasText: 'Trabajos de vegetación completados' }), 15000));
      ok('no hay ninguna pestaña «Desbroce»', !(await que.getByRole('button', { name: 'Desbroce' }).count()));
      ok('se dice qué entra en la cuenta', await si(p.locator('.an-sec', { hasText: 'Análisis interactivo' }).getByText(/Desbroce, vallado, alturas, revisiones y avisos/)));
      const reparto = (await p.locator('section', { hasText: 'Completados por tipo' }).last().locator('.an-rank em').allInnerTexts()).reduce((a, x) => a + Number(x), 0),
        grande = Number(await p.locator('.an-grande b').innerText());
      ok('y el reparto por tipo suma la cifra grande', reparto === grande, `${reparto} y ${grande}`);
      return c.errs;
    },
    async cuantos() {
      // Todo buscador dice de viva voz cuántos quedan, también cuando no queda ninguno
      const c = await L.ctx(b, { ancho: 1440, alto: 900 }),
        p = await L.oficina(c),
        dice = (q, x) => hasta(async () => (await p.locator('p.sr[role=status]').allInnerTexts()).some((t) => x.test(t.trim())), 6000).then((v) => ok(`${q}`, v));
      await L.aer(p, 'VGO');
      for (const [k, bien] of [['personas', 'marta'], ['fichas', 'a'], ['series', 'a'], ['mantenimientos', 'a'], ['precios', 'a'], ['albaranes', 'a'], ['historico', 'a'], ['certificacion', 'a']]) {
        await L.va(p, k);
        if (k === 'personas') await L.codigo(p);
        const x = p.locator('.lienzo .busca input');
        await x.waitFor();
        await x.fill('zzzz');
        await dice(`${k}: dice que no queda ninguno`, /^Ningún resultado$/);
        await x.fill(bien);
        await dice(`${k}: dice cuántos quedan`, /^\d+ resultados?$/);
        await x.fill('');
      }
      await L.aer(p, 'IBZ');
      await L.va(p, 'planificacion');
      await L.mas(p, 'Desbroce');
      await p.locator('.pon-z input[type=search]').fill('zzzz');
      await dice('Zonas para desbrozar: dice que no queda ninguna', /^Ningún resultado$/);
      return c.errs;
    },
    async falta() {
      // «Completado» desde la lista cuando falta algo: el aviso nombra lo que falta
      const c = await L.ctx(b, { ancho: 1440, alto: 900 }),
        p = await L.oficina(c),
        t = (await fs('aeropuertos/VGO/trabajos/t-luz')).fields;
      await L.ponfs('aeropuertos/VGO/trabajos/r-falta', { ...t, id: { stringValue: 'r-falta' }, numero: { stringValue: '0972' }, titulo: { stringValue: 'Sin su foto' }, estado: { stringValue: 'previsto' }, abierto: { booleanValue: true }, fotos: { mapValue: {} } });
      await L.aer(p, 'VGO');
      await L.va(p, 'incidencias');
      await p.locator('.busca input').fill('sin su foto');
      await L.de(p, 'r-falta').locator('.est').click();
      await p.getByRole('menuitemradio', { name: 'Completado' }).click();
      ok('dice que falta la foto', await si(p.locator('.toast', { hasText: 'Para completarla falta la foto' })), await p.locator('.toast').innerText().catch(() => 'nada'));
      ok('y abre la ficha donde se hace', await si(pie(p).filter({ hasText: 'Hacer foto' })));
      await L.quita('aeropuertos/VGO/trabajos/r-falta');
      return c.errs;
    },
    async debaja() {
      // Lo que se apunta sin red en un trabajo que mientras tanto dan de baja: una sola fila, qué hacer y un solo Descartar
      const R = 'aeropuertos/VGO/trabajos/r-debaja',
        t = (await fs('aeropuertos/VGO/trabajos/t-luz')).fields;
      await L.ponfs(R, { ...t, id: { stringValue: 'r-debaja' }, numero: { stringValue: '0973' }, titulo: { stringValue: 'Luz dada de baja' }, estado: { stringValue: 'previsto' }, abierto: { booleanValue: true }, fotos: { mapValue: {} } });
      const c = await L.ctx(b),
        p = await L.tecnico(c, 'Iago Pena'),
        dice = (x) => `0973 · ${x} cosas`;
      await L.de(p, 'r-debaja').waitFor();
      await L.abreF(p, 'r-debaja');
      await c.setOffline(true);
      const F = ficha(p);
      await F.getByLabel(/^Mensaje/).fill('Cambiada, queda probada');
      await F.getByRole('button', { name: 'Enviar', exact: true }).click();
      await F.getByRole('button', { name: 'Hacer foto' }).first().click();
      await p.locator('.disp:not(:disabled)').click();
      await pie(p).filter({ hasText: 'Completar' }).click();
      await p.locator('.toast').waitFor();
      const d = await fs(R);
      await L.pon(R, { baja: { mapValue: { fields: { por: { stringValue: 'jefe' }, nombre: { stringValue: 'Jefe de proyecto' }, en: { stringValue: new Date().toISOString() }, motivo: { stringValue: 'Repetida' } } } }, abierto: { booleanValue: false }, version: { integerValue: String(Number(val(d, 'version') || 1) + 1) } });
      await c.setOffline(false);
      await p.locator('.cab .bdeg.mal').waitFor({ timeout: 60000 });
      await p.locator('.cab .bdeg.mal').click();
      const X = p.locator('.envi');
      ok('tres rechazos, una sola fila', (await hasta(async () => (await X.count()) === 1 && (await X.innerText()).includes(dice(3)), 30000)), (await X.allInnerTexts()).join(' / ').replace(/\s+/g, ' '));
      await L.foto(p, 'r-debaja');
      await p.getByRole('button', { name: `Abrir: ${dice(3)}` }).click();
      const H = p.getByRole('dialog', { name: dice(3) });
      ok('dice qué hacer', await si(H.getByText(/Habla con la oficina: si lo recupera, pulsa Reintentar/)));
      ok('y qué se había apuntado', (await H.locator('.env-l li').count()) === 3, (await H.locator('.env-l').innerText()).replace(/\s+/g, ' '));
      ok('Reintentar no es el botón principal', !(await H.locator('footer .b1').count()) && (await H.getByRole('button', { name: 'Reintentar' }).count()) === 1);
      await L.foto(p, 'r-debaja-ab');
      await H.getByRole('button', { name: 'Descartar' }).click();
      const Q = p.locator('dialog[open]', { hasText: '¿Descartar las 3 cosas?' });
      ok('Descartar pregunta una vez', await si(Q));
      await Q.getByRole('button', { name: 'Descartar' }).click();
      ok('y se va todo', await hasta(async () => !(await p.locator('.cab .bdeg.mal').count()) && !(await X.filter({ hasText: '0973' }).count()), 10000));
      await L.quita(R);
      return c.errs;
    },
  };
  await L.corre(b, pruebas, r);
})();
