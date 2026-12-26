// Lo que salió al repasar el inventario: papelera, No aplica, consulta del técnico, copias, solicitudes y varias fotos.
const L = require('./base.cjs'),
  path = require('path'),
  { hasta, si, val } = L;
let mal = 0;
const ok = (c, t) => {
  console.log(c ? '  bien' : '  MAL ', t);
  if (!c) mal++;
};
const foto = (p, n) => L.foto(p, 'rep-' + n);
const JPG = path.join(__dirname, 'loseta.jpg');
const solo = process.argv.slice(2);
const mas = (d) => new Date(Date.now() + d * 864e5).toISOString().slice(0, 10);
(async () => {
  const b = await L.abre();
  const c = await L.ctx(b, { ancho: 1440, alto: 900 });
  const x = await c.newPage();
  await x.goto(L.URLB + '#/entrar');
  ok(await si(x.locator('.entra h1'), 45000), 'la entrada se abre');
  ok(await x.locator('.entra .test').count(), 'y dice TEST');
  await x.evaluate(() =>
    fetch('/api/solicitud', {
      method: 'POST',
      body: JSON.stringify({
        nombre: 'Rosa Nueva',
        correo: 'rosa@ejemplo.test',
        clave: 'clave-de-rosa-1',
      }),
    }),
  );
  await x.close();
  const p = await L.oficina(c);
  p.setDefaultTimeout(30000);
  const seguro = () => L.codigo(p),
    f = p.locator('section.ficha').last(),
    dlg = p.locator('dialog[open]').last(),
    act = (id) => p.locator(`article.act[data-k="${id}"]`),
    limpio = () => L.sinEl(p.locator('section.ficha')),
    avisa = (t) => p.locator('.toast', { hasText: t }).waitFor(),
    piden = p.locator('aside.barra nav em[aria-label*="acceso"], aside.barra em[aria-label*="acceso"]');
  /** Las incidencias de Vigo que casan con algo */
  const incidencias = async (q) => {
    await L.aer(p, 'VGO');
    await L.va(p, 'incidencias');
    await p.locator('.busca input').fill(q);
  };
  const PASOS = {
    inicio: async () => {
      await L.va(p, 'inicio');
      ok(await si(p.getByText('Todavía no hay copia de seguridad')), 'la portada avisa de que falta la copia');
      ok(await si(p.getByText('1 persona pide acceso')), 'y de que alguien pide acceso');
      ok((await piden.first().innerText()) === '1', 'el menú cuenta la solicitud');
      await foto(p, 'inicio');
    },
    // Dar permisos, o tener su mismo perfil, no basta para llegar a las copias: son solo del jefe de proyecto.
    sincopias: async () => {
      const m = 'aeropuertos/VGO/miembros/oficina',
        antes = (await L.fs(m)).fields,
        lista = (l) => ({ arrayValue: { values: l.map((x) => ({ stringValue: x })) } });
      await L.ponfs(m, { ...antes, perfil: { stringValue: 'jefe' }, permisos: lista(['trabajar', 'planificar', 'importes', 'aprobar', 'emitir', 'reabrir', 'personas']) });
      try {
        const c2 = await L.ctx(b, { ancho: 1440, alto: 900 }),
          q = await L.oficina(c2, 'oficina@ejemplo.test');
        await L.va(q, 'uso');
        ok(await si(q.locator('aside.barra nav button', { hasText: 'Personas' })), 'quien da permisos ve Personas en Configuración');
        ok(await L.sinEl(q.locator('aside.barra nav button', { hasText: 'Copias' })), 'pero no ve Copias');
        await foto(q, 'sin-copias');
        await q.goto(L.URLB + '#/copias');
        ok(await L.sinEl(q.getByRole('button', { name: 'Descargar' })), 'ni llega con la dirección escrita a mano');
        await L.va(q, 'inicio');
        await q.locator('main h1, main h2').first().waitFor();
        ok(await L.sinEl(q.getByText(/copia de seguridad/i)), 'ni se le avisa de algo que no puede mirar');
        await c2.close();
      } finally {
        await L.ponfs(m, antes);
      }
    },
    copias: async () => {
      await L.va(p, 'inicio');
      await p.locator('button', { hasText: 'Todavía no hay copia de seguridad' }).click();
      ok(await hasta(async () => /#\/copias/.test(p.url())), 'el aviso lleva a Copias');
      await p.getByRole('button', { name: 'Hacer ahora' }).click();
      await seguro();
      await avisa('Copia hecha');
      ok(true, 'copia a mano');
      const baja = p.waitForEvent('download', { timeout: 60000 });
      await p.getByRole('button', { name: 'Descargar' }).click();
      await seguro();
      const d = await baja;
      ok(/^Copia \d{4}-\d\d-\d\d\.zip$/.test(d.suggestedFilename()), `descargada: ${d.suggestedFilename()}`);
      ok(await si(p.getByText('Al día')), 'y queda al día');
      await foto(p, 'copias');
      await L.va(p, 'inicio');
      await p.locator('.barr button').first().waitFor();
      ok(await L.sinEl(p.getByText(/copia de seguridad/i)), 'el aviso se va solo');
    },
    solicitud: async () => {
      await L.va(p, 'personas');
      await seguro();
      await p.locator('.per.sol', { hasText: 'Rosa Nueva' }).waitFor();
      // Otra que llega con la lista delante se dice
      await p.evaluate(() => fetch('/api/solicitud', { method: 'POST', body: JSON.stringify({ nombre: 'Lía Tardía', correo: 'lia@ejemplo.test', clave: 'clave-de-lia-12' }) }));
      ok(await si(p.locator('.toast', { hasText: 'Pide acceso Lía Tardía' })), 'la que llega con la lista delante se anuncia');
      ok(await si(p.locator('.per.sol', { hasText: 'Lía Tardía' })), 'y sale en la lista');
      await L.foto(p, 'r8-pide');
      await p.locator('.per.sol', { hasText: 'Lía Tardía' }).getByRole('button', { name: /Rechazar|Quitar|Descartar/ }).click();
      await dlg.getByRole('button', { name: /Rechazar|Quitar|Descartar/ }).click();
      await seguro();
      ok(await L.sinEl(p.locator('.per.sol', { hasText: 'Lía Tardía' })), 'y se rechaza');
      await p.locator('.per.sol', { hasText: 'Rosa Nueva' }).getByRole('button', { name: 'Dar acceso' }).click();
      ok((await f.getByLabel('Nombre y apellidos *').inputValue()) === 'Rosa Nueva' && (await f.getByLabel('Correo *').inputValue()) === 'rosa@ejemplo.test', 'la solicitud trae nombre y correo');
      ok(!(await f.getByLabel('Correo *').isEditable()), 'el correo es el que escribió, y no se cambia');
      await f.getByRole('button', { name: 'Dar acceso' }).click();
      ok(await si(dlg.getByText('todavía no ha confirmado')), 'avisa de que el correo está sin confirmar');
      await dlg.getByRole('button', { name: 'Dar acceso' }).click();
      await seguro();
      await limpio();
      ok(await si(p.locator('.per[data-k]', { hasText: 'Rosa Nueva' })), 'y ya está en la lista');
      ok((await L.sinEl(p.getByText('Piden acceso'))) && (await L.sinEl(piden)), 'al dar acceso, la solicitud se quita sola');
      const cr = await L.ctx(b, { ancho: 1440, alto: 900 }),
        r = await cr.newPage();
      await r.goto(L.URLB);
      await r.getByLabel('Correo').fill('rosa@ejemplo.test');
      await r.getByLabel('Contraseña', { exact: true }).fill('clave-de-rosa-1');
      await r.getByRole('button', { name: 'Entrar', exact: true }).click();
      ok(await si(r.locator('.app'), 45000), 'y entra con la contraseña que eligió al pedirlo');
      await cr.close();
    },
    // Un técnico de Vigo pide otro PIN y la oficina está mirando Ibiza: es la misma persona, no una nueva.
    otroap: async () => {
      const pide = (pin) => p.evaluate((pin) => fetch('/api/solicitud', { method: 'POST', body: JSON.stringify({ nombre: 'Iago Pena', pin }) }).then((r) => r.json()), pin),
        tarjeta = p.locator('.per.sol', { hasText: 'Iago Pena' }),
        abre = async () => {
          await L.va(p, 'inicio');
          await L.va(p, 'personas');
          await seguro();
          await tarjeta.getByRole('button', { name: 'Dar acceso' }).click();
          await f.getByLabel('Quién es').waitFor();
        },
        donde = async () => (await L.fs('personas/iago')).fields.aeropuertos.arrayValue.values.map((x) => x.stringValue).join(),
        miembro = 'aeropuertos/IBZ/miembros/iago',
        clave = (await L.fs('secretos/iago')).fields;
      await L.aer(p, 'IBZ');
      await pide('730915');
      await abre();
      ok((await f.getByLabel('Quién es').locator('option:checked').innerText()) === 'Iago Pena' && (await si(f.getByText('Ya entra en Vigo'))), 'propone a quien ya entra en Vigo, y lo dice');
      ok(await L.sinEl(f.getByLabel('Nombre y apellidos *')), 'sin pedir los datos de una persona nueva');
      await foto(p, 'otroap');
      await f.getByRole('button', { name: 'Autorizar su móvil' }).click();
      await seguro();
      await limpio();
      ok(await L.sinEl(tarjeta), 'autorizar su móvil la atiende');
      ok((await donde()) === 'VGO' && !(await L.fs(miembro)).fields, 'y sigue entrando solo en Vigo');
      await pide('730916');
      await abre();
      await f.getByText('Que entre también en Ibiza').click();
      ok(await si(f.getByText('Qué puede hacer')), 'para que entre también aquí, se eligen sus permisos');
      await foto(p, 'otroap-tambien');
      await f.getByRole('button', { name: 'Dar acceso' }).click();
      await seguro();
      await limpio();
      ok(await si(p.locator('.per[data-k="iago"]')), 'sale en la lista de Ibiza siendo la misma persona');
      ok((await donde()) === 'IBZ,VGO', 'y entra en los dos');
      await p.locator('.per[data-k="iago"]').click();
      await f.getByRole('button', { name: 'Quitar acceso' }).click();
      await dlg.getByRole('button', { name: 'Quitar' }).click();
      await seguro();
      await limpio();
      ok(await hasta(async () => (await donde()) === 'VGO'), 'quitarlo de Ibiza no le quita Vigo');
      await L.ponfs('secretos/iago', clave); // los pasos siguientes entran con su PIN de siempre
      await L.aer(p, 'VGO');
    },
    papelera: async () => {
      await L.aer(p, 'VGO');
      await L.va(p, 'incidencias');
      const id = 't-puerta',
        t = await act(id).locator('h3').innerText();
      await act(id).locator('.num').click();
      await L.pes(p, 'Datos');
      await f.getByRole('button', { name: 'Dar de baja' }).click();
      await dlg.getByLabel('Motivo').fill('Repetido');
      await dlg.getByRole('button', { name: 'Dar de baja' }).click();
      ok((await limpio()) && (await L.sinEl(act(id))), 'dada de baja, sale de la lista');
      await L.va(p, 'historico');
      await p.getByRole('button', { name: /^Filtros/ }).click();
      await f.getByRole('switch', { name: /Dados de baja/ }).click();
      await f.locator('footer .b1').click();
      const fila = p.locator(`.fa[data-k="${id}"]`);
      ok((await si(fila)) && (await fila.innerText()).includes(t), `«${t}» está en Dados de baja`);
      ok(/Repetido/.test(await fila.innerText()), 'con su motivo');
      await foto(p, 'papelera');
      await fila.click();
      const rec = f.getByRole('button', { name: 'Recuperar' });
      await rec.waitFor();
      await foto(p, 'debaja');
      await rec.click();
      await L.sinEl(rec);
      if (!(await p.locator('section.ficha').count())) await L.abreF(p, id);
      await L.pes(p, 'Datos');
      ok(await si(f.getByRole('button', { name: 'Dar de baja' })), 'recuperado: vuelve a ser una ficha normal');
      await foto(p, 'recuperado');
      await L.cierra(p);
      await L.va(p, 'incidencias');
      ok(await si(act(id)), 'y vuelve a la lista');
    },
    noaplica: async () => {
      await incidencias('Placa de techo');
      await act('t-techo').locator('.num').click();
      await L.pes(p, 'Ejecución');
      await f.getByRole('button', { name: 'No aplica' }).click();
      await dlg.getByLabel('Motivo').fill('Local cerrado');
      await dlg.locator('.b1').click();
      const abre = f.getByRole('button', { name: 'Volver a abrir' });
      ok(await si(abre), 'No aplica se queda cerrada');
      ok(await si(f.getByText('Local cerrado')), 'con su motivo a la vista');
      await abre.click();
      if (await si(dlg.getByLabel('Motivo'), 1500)) {
        await dlg.getByLabel('Motivo').fill('Ya se puede entrar');
        await dlg.locator('.b1').click();
      }
      ok(await si(f.locator('.estados [role=radio][aria-checked=true]', { hasText: 'Pendiente' })), 'No aplica se puede volver a abrir');
      await L.cierra(p);
    },
    formulario: async () => {
      await L.aer(p, 'VGO');
      await L.va(p, 'incidencias');
      await L.mas(p, 'Incidencia');
      const que = f.getByLabel(/^Qué pasa/),
        ayer = mas(-3);
      await que.fill('Puerta con dos fotos');
      await f.getByLabel('Abierta el').fill(ayer);
      await p.locator('.velo').last().click({ position: { x: 20, y: 400 } });
      ok(await si(p.getByText('¿Salir sin guardar?')), 'tocar fuera pregunta antes de salir');
      await foto(p, 'salir');
      await dlg.getByRole('button', { name: 'Cancelar' }).click();
      ok((await que.inputValue()) === 'Puerta con dos fotos', 'tocar fuera no pierde lo escrito');
      await f.getByRole('button', { name: 'Añadir', exact: true }).click();
      await p.locator('.camara input[multiple]').setInputFiles([JPG, JPG, JPG]);
      ok(await hasta(async () => (await p.locator('section.ficha button.foto').count()) === 3), 'tres fotos de una vez');
      await foto(p, 'fotos');
      // Tocar una foto la abre; quitarla se puede deshacer
      const F0 = p.locator('section.ficha button.foto'),
        grande = p.locator('.camara.ver');
      await F0.nth(1).click({ position: { x: 12, y: 12 } });
      ok((await si(grande.getByText('2 de 3'))) && (await F0.count()) === 3, 'tocar una foto sin enviar la abre en grande');
      await grande.getByRole('button', { name: 'Siguiente' }).click();
      ok(await si(grande.getByText('3 de 3')), 'y se pasa a las demás');
      await grande.getByRole('button', { name: 'Quitar' }).click();
      ok((await si(p.locator('.toast', { hasText: 'Foto quitada' }))) && (await hasta(async () => (await F0.count()) === 2)), 'se quita desde ella y lo dice');
      await p.locator('.toast').getByRole('button', { name: 'Deshacer' }).click();
      ok(await hasta(async () => (await F0.count()) === 3), 'y se puede deshacer');
      await f.getByRole('button', { name: 'Crear incidencia' }).click();
      await avisa('Incidencia creada');
      ok(await limpio(), 'se cierra sin preguntar');
      await p.locator('.busca input').fill('dos fotos');
      await p.locator('article.act', { hasText: 'Puerta con dos fotos' }).locator('.num').click();
      await L.pes(p, 'Datos');
      ok(await si(f.getByText(new RegExp(`${ayer.slice(8)}/${ayer.slice(5, 7)}`))), 'sale con la fecha de apertura puesta');
      await L.pes(p, 'Ejecución');
      const F = f.locator('.fotos button.foto');
      ok(await hasta(async () => (await F.count()) === 3), `lleva sus tres fotos (${await F.count()})`);
      ok(await hasta(() => f.locator('.fotos img').evaluateAll((l) => l.length === 3 && l.every((i) => i.complete && i.naturalWidth > 0))), 'y se ven');
      await foto(p, 'tres');
      await L.cierra(p);
    },
    repite: async () => {
      await L.aer(p, 'VGO');
      await L.va(p, 'calendario'); // la dirección de antes sigue llevando a Planificación
      ok(await si(p.locator('.fecha .cen b')), 'la dirección de antes lleva al calendario');
      const dia = mas(5);
      await L.mas(p, 'Preventivo');
      await f.getByLabel('Ficha', { exact: true }).selectOption({ index: 1 });
      await f.getByLabel('Día', { exact: true }).fill(dia);
      await f.getByLabel('Trabajo', { exact: true }).fill('Suelto que se repite');
      await foto(p, 'suelto');
      await f.locator('footer .b1').click();
      if (await si(p.getByText('Ya hay uno ese día'), 1500)) await dlg.getByRole('button', { name: 'Crear otro' }).click();
      await limpio();
      await p.locator('.pes button', { hasText: 'Semana' }).first().click();
      await p.getByRole('group', { name: 'Qué se ve' }).getByRole('button', { name: 'Preventivos' }).click();
      const carta = p.locator('.sems .carta', { hasText: 'Suelto que' });
      if (!(await si(carta, 3000))) await p.getByRole('button', { name: 'Semana siguiente' }).click();
      await carta.first().click();
      await L.pes(p, 'Datos');
      await f.getByRole('button', { name: 'Repetir este trabajo' }).click();
      await f.getByLabel(/^Se repite/).last().selectOption({ label: 'Cada semana' });
      await foto(p, 'repite');
      await f.getByRole('button', { name: 'Crear la serie' }).click();
      await avisa('Serie creada');
      for (let i = 0; i < 3 && (await p.locator('section.ficha').count()); i++) await L.cierra(p);
      const col = p.locator('.sems section.col').filter({ has: p.locator('header b', { hasText: new RegExp(`^${Number(dia.slice(8))}$`) }) });
      await hasta(async () => (await L.lista('aeropuertos/VGO/trabajos')).filter((t) => val(t, 'titulo') === 'Suelto que se repite').length > 3);
      await L.quieta(p);
      const mas7 = col.locator('.cartas .b2');
      if (await mas7.count()) await mas7.click();
      const n = await col.locator('.carta', { hasText: 'Suelto que' }).count();
      ok(n === 1, `ese día sale una sola vez (${n})`);
    },
    vistas: async () => {
      for (const v of ['incidencias', 'planificacion', 'mantenimientos', 'estadisticas', 'historico', 'albaranes']) {
        await L.va(p, v);
        ok((await si(p.locator('main.lienzo h1'))) && !(await p.locator('main.lienzo').getByText(/no se ha podido/i).count()), 'se abre ' + v);
        await foto(p, 'v-' + v);
      }
    },
    tecnico: async () => {
      const t = await L.tecnico(await L.ctx(b), 'Neus Ferrer');
      t.setDefaultTimeout(30000);
      await L.va(t, 'semana');
      await foto(t, 't-semana');
      await L.va(t, 'mas');
      await foto(t, 't-mas');
      for (const [n, h] of [
        ['Histórico', 'historico'],
        ['Análisis', 'estadisticas'],
        ['Partes', 'partes'],
      ]) {
        await L.va(t, 'mas');
        await t.getByRole('button', { name: n, exact: true }).click();
        const zonas = t.locator('.pegada button:visible');
        ok((await hasta(async () => t.url().endsWith('#/' + h))) && (await si(t.locator('main.lienzo'))), `el técnico consulta ${n}`);
        const txt = (await zonas.allInnerTexts()).join('|');
        ok(!/Certificación|Presupuestos|Facturas|Configuración|Planificación/.test(txt), 'y solo ve lo suyo: ' + txt.replace(/\n/g, ' '));
        ok((await zonas.count()) >= 5 && !(await t.locator('.app').count()) && (await t.locator('.tec h1').allInnerTexts()).join() === n, 'sin salir de su vista, con su título');
        await foto(t, 't-' + h);
        await t.goBack();
        ok(await hasta(async () => t.url().endsWith('#/mas')), 'y atrás vuelve a Más');
        await L.va(t, 'mas');
        await t.getByRole('button', { name: n, exact: true }).click();
        await t.getByRole('button', { name: 'Volver', exact: true }).click();
        ok((await hasta(async () => t.url().endsWith('#/mas'))) && (await si(t.getByRole('button', { name: n, exact: true }))), 'y «Volver», también');
      }
      for (const no of ['certificacion', 'presupuestos', 'personas', 'planificacion']) {
        await L.va(t, no);
        ok(!(await t.locator('h1', { hasText: /Certificación|Presupuestos|Personas|Planificación|Facturas/ }).count()), 'y no entra en ' + no);
      }
      await L.va(t, 'partes');
      await si(t.locator('.an-parte'));
      ok(!(await t.getByRole('button', { name: /Datos de los documentos|Datos del contrato|Marcar entregado/ }).count()), 'sin botones que el servidor rechazaría');
    },
    /** Cerrar sesión pregunta siempre; sin conexión, además avisa de que no se podrá volver a entrar */
    salir: async () => {
      const cc = await L.ctx(b),
        t = await L.tecnico(cc, 'Iago Pena'),
        d = t.locator('dialog[open]').last(),
        sal = () => t.locator('.opt', { hasText: 'Cerrar sesión' }).click();
      await L.va(t, 'mas');
      await sal();
      ok(await si(d.getByText('¿Cerrar sesión?')), 'cerrar sesión pregunta antes');
      await d.getByRole('button', { name: 'Cancelar' }).click();
      ok((await L.sinEl(t.locator('dialog[open]'))) && (await t.locator('.cab').count()), 'y cancelar deja dentro');
      await cc.setOffline(true);
      await hasta(async () => {
        await sal();
        const x = await d.innerText().catch(() => '');
        await d.getByRole('button', { name: 'Cancelar' }).click();
        await L.sinEl(t.locator('dialog[open]'));
        return /no podrás volver a entrar/.test(x);
      }, 15000).then((x) => ok(x, 'sin conexión avisa de que no se podrá volver a entrar'));
      await cc.close();
    },
    /** Una zona es de un aeropuerto: el enlace la abre en el suyo, y a quien no entra en él se lo dice */
    enlace: async () => {
      await L.va(p, 'inicio');
      await L.aer(p, 'VGO');
      await p.goto(L.URLB + '#/incidencias/z:z-radio');
      const alli = p.locator('section.ficha').getByRole('button', { name: 'Abrir en Ibiza' }),
        aer = async () => await p.locator('.aer [aria-pressed=true]:visible').first().getAttribute('data-ap');
      ok(await si(alli), 'el enlace a una zona de Ibiza abierto en Vigo dice que está en Ibiza');
      ok((await aer()).includes('VGO') && !(await p.locator('section.ficha h1', { hasText: 'Z-04' }).count()), 'sin cambiar solo de aeropuerto ni enseñar nada de la zona');
      await alli.click();
      ok(await si(p.locator('section.ficha h1', { hasText: 'Z-04' })), 'al abrirla allí, enseña la zona');
      ok((await aer()).includes('IBZ'), 'en su aeropuerto');
      const cc = await L.ctx(b),
        t = await L.tecnico(cc, 'Iago Pena');
      await t.goto(L.URLB + '#/hoy/z:z-radio');
      ok((await si(t.locator('section.ficha').getByText('No se encuentra'))) && !(await t.getByText('Z-04').count()), 'a quien no entra en Ibiza no se le enseña nada suyo');
      await cc.close();
    },
    /** Una regla que da todos los días no se enseña ni se guarda como de lunes a viernes */
    repite: async () => {
      await L.va(p, 'inicio');
      await L.aer(p, 'IBZ');
      await L.va(p, 'series');
      await p.locator('.mt-per', { hasText: 'Parte de limpieza de plataforma' }).first().click();
      const s = f.getByLabel('Se repite', { exact: true }).last(),
        cual = () => s.evaluate((e) => e.selectedOptions[0].textContent);
      await s.waitFor();
      ok((await cual()) === 'Todos los días', 'la serie dice cada cuánto se repite: ' + (await cual()));
      const d = f.getByLabel(/^Desde/).last(),
        antes = await d.inputValue();
      // Un sábado: de lunes a viernes no tocaría hasta el lunes.
      await d.fill([7, 8, 9, 10, 11, 12, 13].map(mas).find((x) => new Date(x).getUTCDay() === 6));
      ok((await cual()) === 'Todos los días' && /Sábado[^]*Domingo[^]*Lunes/.test(await f.locator('.mt-prox').innerText()), 'y al mover el primer día sigue siendo de todos los días');
      await d.fill(antes);
      await p.keyboard.press('Escape');
      await limpio();
      await L.aer(p, 'VGO');
    },
    /** Nada de lo escrito en la ficha se pierde al salir sin dejar antes el campo: con «atrás», la X, otra fila, otro aeropuerto o la app en segundo plano */
    escrito: async () => {
      let t = await L.tecnico(await L.ctx(b), 'Marta Souto', 'IBZ'),
        h = t.locator('section.ficha').last();
      const de = async (ap, tipo) => val((await L.lista(`aeropuertos/${ap}/trabajos`)).filter((x) => val(x, 'tipo') === tipo && val(x, 'abierto')).sort((x, y) => val(x, 'previsto').localeCompare(val(y, 'previsto')))[0], 'id'),
        /** Una respuesta como quedó en el servidor */
        dice = async (ap, id, k) => {
          const r = (await L.fs(`aeropuertos/${ap}/trabajos/${id}`)).fields.respuestas?.mapValue.fields?.[k]?.mapValue.fields;
          return r && { valor: String(Object.values(r.valor)[0]), donde: val({ fields: r }, 'donde') };
        },
        abre = async (id) => {
          await t.evaluate((x) => (location.hash = '#/hoy/' + x), id);
          await h.locator('.preguntas input, .tabla-p input').first().waitFor();
          await L.quieta(t);
        },
        fuera = async (como) => {
          await como();
          await L.sinEl(t.locator('section.ficha'));
        },
        atras = () => fuera(() => t.goBack()),
        equis = () => fuera(() => h.locator('.cierra').click()),
        ibz = await de('IBZ', 'tv-rgs02'),
        filas = (await L.fs(`aeropuertos/IBZ/trabajos/${ibz}`)).fields.bloques.arrayValue.values.map((x) => x.mapValue.fields).find((x) => val({ fields: x }, 'clase') === 'tabla').filas.arrayValue.values.map((x) => val({ fields: x.mapValue.fields }, 'id')),
        celda = (n) => `rgs02.${filas[n]}.cm`,
        campo = (n) => h.locator('.tabla-p .fila-t').nth(n).locator('input').first(),
        escribe = async (c, x) => {
          await c.click();
          await t.keyboard.type(x);
        },
        llega = (ap, id, k, v) => hasta(async () => (await dice(ap, id, k))?.valor === v, 9000);
      t.setDefaultTimeout(15000);
      await abre(ibz);
      await escribe(campo(3), '17');
      await atras();
      ok(await llega('IBZ', ibz, celda(3), '17'), 'una medida de la tabla se guarda al salir con «atrás»');
      await abre(ibz);
      ok((await campo(3).inputValue()) === '17', 'y al volver está');
      await escribe(campo(4), '18');
      await equis();
      ok(await llega('IBZ', ibz, celda(4), '18'), 'con la X, también');
      await abre(ibz);
      await escribe(campo(5), '19');
      await t.evaluate(() => {
        Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
        document.dispatchEvent(new Event('visibilitychange'));
        delete document.hidden;
      });
      ok(await llega('IBZ', ibz, celda(5), '19'), 'y con la app en segundo plano, sin haber salido del campo');
      await escribe(campo(6), '1..5');
      ok(await si(h.locator('.fila-t').nth(6).getByText('No es un número'), 4000), 'lo que no es un número se dice con palabras');
      await foto(t, 'raro');
      await atras();
      await abre(ibz);
      ok((await campo(6).inputValue()) === '1..5' && (await h.locator('.fila-t').nth(6).getByText('No es un número').count()) === 1 && !(await dice('IBZ', ibz, celda(6))), 'y al volver sigue escrito, sin haberse guardado');
      await campo(6).fill('20');
      await atras();
      await t.locator('.cab .aer button[data-ap=VGO]').click();
      ok(await llega('IBZ', ibz, celda(6), '20'), 'corregido, se guarda en su aeropuerto aunque se cambie al otro enseguida');
      // Cambiar de aeropuerto con la ficha abierta y el campo sin soltar: no puede ir al otro, así que espera escrito
      const cambia = (x) => t.evaluate((q) => [...document.querySelectorAll('.aer button')].find((y) => y.dataset.ap === q).click(), x);
      await cambia('IBZ');
      await abre(ibz);
      await escribe(campo(7), '23');
      await cambia('VGO');
      await L.sinEl(h.locator('.tabla-p'));
      ok(!(await t.locator('.toast', { hasText: /no|No/ }).count()) && !(await dice('IBZ', ibz, celda(7))), 'con la ficha abierta, cambiar de aeropuerto no lo manda al otro');
      await cambia('IBZ');
      await abre(ibz);
      ok((await campo(7).inputValue()) === '23', 'y al volver sigue escrito');
      await atras();
      ok(await llega('IBZ', ibz, celda(7), '23'), 'y se guarda en el suyo');
      const juegos = await de('VGO', 'tp-juegos'),
        calor = await de('VGO', 'tp-calor');
      await t.context().close();
      t = await L.tecnico(await L.ctx(b), 'Iago Pena', 'VGO');
      t.setDefaultTimeout(15000);
      h = t.locator('section.ficha').last();
      await abre(juegos);
      await h.getByRole('button', { name: /roturas.*: Sí$/ }).click();
      await escribe(h.getByLabel('¿Dónde?'), 'Tobogán azul');
      await atras();
      ok(await hasta(async () => (await dice('VGO', juegos, 'b-rot'))?.donde === 'Tobogán azul', 9000), 'el «¿Dónde?» de una pregunta se guarda al salir con «atrás»');
      await abre(juegos);
      await h.getByRole('button', { name: /roturas.*: No$/ }).click();
      ok(await hasta(async () => ((x) => x?.valor === 'no' && x.donde === 'Tobogán azul')(await dice('VGO', juegos, 'b-rot')), 9000), 'y cambiar de Sí a No no lo borra');
      await escribe(h.locator('[data-pto="b-nota"]'), 'Cambiar una cadena');
      await atras();
      ok(await llega('VGO', juegos, 'b-nota', 'Cambiar una cadena'), 'una respuesta escrita se guarda al salir con «atrás»');
      await abre(calor);
      const p1 = h.locator('[data-pto="b-temp"]');
      await escribe(p1, '9');
      await h.locator('[data-mot="b-temp"]').waitFor();
      await atras();
      await abre(calor);
      ok((await p1.inputValue()) === '9' && (await h.locator('[data-mot="b-temp"]').count()) === 1 && !(await dice('VGO', calor, 'b-temp')), 'fuera de límite y sin motivo no se guarda, pero al volver sigue escrita y pide el motivo');
      await escribe(h.locator('[data-mot="b-temp"]'), 'Bomba parada');
      await atras();
      ok(await llega('VGO', calor, 'b-temp', '9'), 'y con el motivo se guarda al salir');
      await abre(calor);
      await escribe(h.getByLabel('Nota', { exact: true }), 'Mirar la válvula');
      await atras();
      const informe = async () => val(await L.fs(`aeropuertos/VGO/trabajos/${calor}`), 'informe'),
        copia = () => t.evaluate(() => sessionStorage.getItem('a-medias'));
      ok(await hasta(async () => (await informe()) === 'Mirar la válvula', 9000), 'la nota del informe, igual');
      // Recargar con el cursor dentro del campo
      await abre(calor);
      const nota = h.getByLabel('Nota', { exact: true });
      await nota.fill('Mirar la válvula y el filtro');
      await h.locator('.escribe input').fill('Mañana sigo');
      await nota.focus();
      await t.reload();
      await nota.waitFor();
      const hay = async () => [await nota.inputValue(), await h.locator('.escribe input').inputValue()].join(' | ');
      ok(await hasta(async () => (await hay()) === 'Mirar la válvula y el filtro | Mañana sigo', 9000), 'al recargar la página, lo escrito sigue en su sitio: ' + (await hay()));
      await atras().catch(() => equis());
      ok(await hasta(async () => (await informe()) === 'Mirar la válvula y el filtro', 9000), 'y la nota se guarda al salir');
      ok(!/filtro/.test(await copia()) && /Mañana sigo/.test(await copia()), 'de lo ya guardado no queda copia; del mensaje sin enviar, sí');
      await t.reload();
      await abre(calor);
      const msj = h.locator('.escribe input');
      ok((await msj.inputValue()) === 'Mañana sigo', 'y recargando con la ficha cerrada, el mensaje tampoco se pierde');
      await msj.fill('');
      await atras().catch(() => equis());
      ok(!(await copia()), 'sin nada a medias no queda copia en el navegador');
      // La oficina entra en Datos si está pendiente: con algo a medias, en Ejecución, que es donde se ve
      await L.va(p, 'inicio');
      for (const [ap, de, lista] of [
        ['VGO', 't-techo', 'incidencias'],
        ['IBZ', 'i-manchas', 'avisos'],
      ]) {
        const ruta = `aeropuertos/${ap}/trabajos/esc-nota`,
          suya = async () => val(await L.fs(ruta), 'informe'),
          cual = () => f.locator('[role=tab][aria-selected=true]').innerText(),
          n = f.getByLabel('Nota', { exact: true });
        await L.ponfs(ruta, { ...(await L.fs(`aeropuertos/${ap}/trabajos/${de}`)).fields, id: { stringValue: 'esc-nota' }, informe: { stringValue: 'De partida' }, estado: { stringValue: 'previsto' }, abierto: { booleanValue: true } });
        await L.aer(p, ap);
        await L.va(p, lista);
        await L.abreF(p, 'esc-nota');
        ok((await cual()) === 'Datos', `${ap}: la oficina entra en Datos en un trabajo pendiente`);
        await L.pes(p, 'Ejecución');
        await n.fill('De partida y algo más');
        await p.reload();
        ok((await si(n, 15000)) && (await cual()) === 'Ejecución' && (await n.inputValue()) === 'De partida y algo más', `${ap}: tras recargar vuelve a Ejecución, con lo escrito a la vista`);
        await L.cierra(p);
        ok(await hasta(async () => (await suya()) === 'De partida y algo más', 9000), `${ap}: y al cerrarla se guarda`);
        await L.abreF(p, 'esc-nota');
        ok((await cual()) === 'Datos', `${ap}: ya guardado, entra otra vez en Datos`);
        await L.cierra(p);
        ok(!(await p.evaluate(() => sessionStorage.getItem('a-medias'))), `${ap}: y no queda copia`);
        await L.quita(ruta);
      }
      await L.aer(p, 'VGO');
    },
    /** Un aviso que se empieza a escribir antes de medianoche y se envía después es del día nuevo; si se eligió el día, de ese */
    medianoche: async () => {
      const hoy = new Intl.DateTimeFormat('sv', { timeZone: 'Europe/Madrid' }).format(new Date()),
        otro = new Date(Date.parse(hoy) + 864e5).toISOString().slice(0, 10),
        // Las doce de la noche en España, sea verano o invierno
        doce = [1, 2].map((x) => Date.parse(otro) - x * 36e5).find((x) => new Date(x).toLocaleTimeString('sv', { timeZone: 'Europe/Madrid' }) === '00:00:00'),
        /** El día con el que ha llegado al servidor, y se quita */
        previsto = async (nombre) => {
          let x;
          await hasta(async () => (x = (await L.lista('aeropuertos/VGO/trabajos')).find((y) => val(y, 'titulo') === nombre)), 12000);
          if (x) await L.quita(`aeropuertos/VGO/trabajos/${val(x, 'id')}`);
          return x && val(x, 'previsto');
        };
      for (const [quien, que, dia, espera, dice] of [
        ['tec', 'Gotea de noche', '', otro, 'un aviso enviado pasada la medianoche lleva el día en que se envía'],
        ['ofi', 'Luz fundida de noche', '', otro, 'en la oficina, igual'],
        ['ofi', 'Puerta que roza de noche', hoy, hoy, 'si se eligió el día, se queda el elegido'],
      ]) {
        const nombre = `${que} ${Date.now()}`,
          c2 = await L.ctx(b, quien === 'ofi' ? { ancho: 1440, alto: 900 } : {}),
          t = quien === 'ofi' ? await L.oficina(c2) : await L.tecnico(c2, 'Iago Pena', 'VGO'),
          h = t.locator('section.ficha').last();
        t.setDefaultTimeout(15000);
        if (quien === 'ofi') {
          await L.aer(t, 'VGO');
          await L.va(t, 'incidencias');
        }
        await t.clock.setSystemTime(doce - 60e3);
        if (quien === 'ofi') await L.mas(t, 'Incidencia');
        else await t.locator('.pegada button', { hasText: 'Avisar' }).click();
        await h.getByLabel(quien === 'ofi' ? /^Qué pasa/ : /^Qué has visto/).fill(nombre);
        if (dia) for (const x of [otro, dia]) await h.getByLabel('Día', { exact: true }).fill(x);
        await t.clock.setSystemTime(doce + 60e3);
        await h.getByRole('button', { name: /^(Enviar aviso|Crear incidencia)$/ }).click();
        const d = await previsto(nombre);
        ok(d === espera, `${dice}: ${d}`);
        await c2.close();
      }
    },
    teclado: async () => {
      const foco = () => p.evaluate(() => document.activeElement?.getAttribute('aria-label') || document.activeElement?.labels?.[0]?.innerText || document.activeElement?.innerText || ''),
        en = (r) => hasta(async () => r.test(await foco()), 4000),
        pulsa = async (l) => {
          await l.focus();
          await p.keyboard.press('Enter');
        },
        anade = f.getByRole('button', { name: 'Añadir material' }),
        quieto = async (r) => (await en(r)) && (await p.waitForTimeout(1800), r.test(await foco()));
      await L.va(p, 'inicio');
      await incidencias('');
      await L.abreF(p, 't-grifo', 'Ejecución');
      await pulsa(anade);
      ok(await quieto(/^Material/i), 'Añadir material lleva al campo del material');
      await p.keyboard.type('Junta de prueba');
      await pulsa(f.getByRole('button', { name: 'Apuntar' }));
      ok(await quieto(/Añadir material/), 'al apuntarlo se vuelve a Añadir material');
      await pulsa(f.getByRole('button', { name: /^Quitar Junta de prueba/ }));
      await pulsa(dlg.getByRole('button', { name: 'Quitar', exact: true }));
      ok((await L.sinEl(f.getByText('Junta de prueba'))) && (await quieto(/Añadir material/)), 'y al quitarlo, también');
      await pulsa(anade);
      await pulsa(f.getByRole('button', { name: 'Cancelar' }));
      ok(await quieto(/Añadir material/), 'y al cancelar');
      // Nombrar a alguien sin ratón
      const m = f.getByLabel('Mensaje', { exact: true }),
        gente = f.getByRole('option'),
        marcado = () => f.locator('[role=option][aria-selected=true]').innerText();
      let sale = null;
      await p.route('**/api/**', (r) => {
        const x = r.request().postData() ?? '';
        if (x.includes('comentar')) sale = x;
        return r.continue();
      });
      await m.focus();
      await p.keyboard.type('Prueba @a');
      await gente.first().waitFor();
      const uno = await marcado();
      await p.keyboard.press('ArrowDown');
      ok(uno !== (await marcado()) && (await m.getAttribute('aria-activedescendant')) === (await f.locator('[role=option][aria-selected=true]').getAttribute('id')), 'las flechas cambian a quién se nombra');
      await p.keyboard.press('Escape');
      ok(!(await gente.count()) && (await f.count()) === 1, 'Escape quita la lista y no la ficha');
      await p.keyboard.press('Enter');
      ok((await si(f.getByRole('alert').getByText('«@a» no avisa a nadie'))) && !sale, 'una @ de nadie se avisa antes de enviar');
      await m.fill('Prueba @Mar');
      await gente.first().waitFor();
      await p.keyboard.press('Enter');
      ok(/^Prueba @Marta \S+ $/.test(await m.inputValue()) && !sale, 'Intro pone el nombre sin enviar');
      await p.keyboard.press('Enter');
      ok(await hasta(async () => /"menciones":\["[^"]+"\]/.test(sale ?? '')), 'y al enviarlo sale con su aviso');
      await p.unroute('**/api/**');
      await limpia1();
      // Quien solo mira ve en qué estado está, sin botones que no hacen nada
      const c2 = await L.ctx(b, { ancho: 1440, alto: 900 }),
        w = await L.oficina(c2, 'visor@ejemplo.test');
      await L.va(w, 'incidencias');
      await L.abreF(w, 't-grifo', 'Ejecución');
      const E = w.locator('section.ficha .solo-e');
      ok((await si(E)) && !!(await E.innerText()).trim() && !(await w.locator('section.ficha .estados, section.ficha [aria-disabled=true]').count()), 'el visor solo ve el estado: ' + (await E.innerText()));
      await c2.close();
    },
  };
  const limpia1 = async () => {
    await f.locator('.cierra').last().click();
    await limpio();
  };
  for (const [n, h] of Object.entries(PASOS))
    if (!solo.length || solo.includes(n))
      try {
        await h();
      } catch (e) {
        mal++;
        console.log('  MAL ', n, String(e.message).split('\n').slice(0, 4).join(' | '));
        await p.screenshot({ path: `${__dirname}/capturas/rep-MAL-${n}.png` }).catch(() => {});
        // Que un paso a medias no estropee el siguiente
        await p.goto('about:blank');
        await L.va(p, 'inicio');
      }
  const e = c.errs.filter((t) => !/google|localStorage|ERR_/.test(t));
  if (e.length) console.log('  consola:', [...new Set(e)].slice(0, 5));
  await b.close();
  console.log(mal ? `MAL: ${mal}` : 'TODO BIEN');
  process.exit(mal ? 1 : 0);
})();
