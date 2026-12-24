// Vegetación de Ibiza: zonas y vallados, lo desbrozado, alturas, avisos y los partes de cada día.
import { diaDe, type Dia } from '../../src/comun/fechas.ts';
import type { Bloque, Columna, Fila, Respuesta, Tipo } from '../../src/comun/fichas.ts';
import { junta, malla, pares, ponSitio, tapados, type Puntos } from '../../src/comun/geo.ts';
import { fichaDeLabor, mideZona, tituloLabor, todosLosCuadros, CATEGORIA, CFG_VEG, LABOR, type CategoriaZ, type Labor, type Zona } from '../../src/comun/vegetacion.ts';
import { CFG_PARTES, type CfgPartes } from '../../src/comun/partes.ts';
import type { Modulo } from '../../src/comun/permisos.ts';
import type { Autoria, Comentario, Trabajo } from '../../src/comun/tipos.ts';
import { ruta } from '../../src/servidor/base.ts';
import { constantes, deHtml, type Origen } from './origen.ts';
import type { SerieNueva } from './preventivos.ts';
import { claves, enNombre, idCorto, iso, leeMedida, limpio, lista, mediodia, NADIE, repara, SIN_FOTO, trabajoVacio, type Destino, type J } from './util.ts';

const AP = 'IBZ', VEG = 'vegetacion' as const;
const POR_COLOR: Record<string, CategoriaZ> = { '#F59E0B': 'tango', '#3B82F6': 'edificios', '#EF4444': 'critica', '#8B5CF6': 'pista', '#EC4899': 'vallado', '#10B981': 'campo', '#64748B': 'expropiadas', '#92400E': 'exterior' };
const sin: Autoria = { por: 'origen', nombre: NADIE, en: '' };
const OBS: Columna = { id: 'obs', texto: 'Observaciones', clase: 'corto', opcional: true };
const elige = (id: string, texto: string, opciones: string[], nombres: string[], mas: Partial<Columna> = {}): Columna => ({ id, texto, clase: 'elige', opciones, nombres, ...mas });
const COLOR: Record<string, string> = { r: 'rojo', y: 'amarillo', k: 'negro' };

function tipos(o: Origen, D: Destino): Record<'rgs02' | 'rgs03' | 'limpieza' | 'papeleras' | 'fotos', Tipo> {
  const h = constantes(o.js['js/17-hoy.js']!, ['PARTE_LIMPIEZA_ZONAS', 'CONTROL_VEG_ZONAS']), r = constantes(o.js['js/18-rgs03.js']!, ['RGS03_ELEMENTOS']);
  const f2: Fila[] = lista(h.CONTROL_VEG_ZONAS).map((z) => ({ id: z.k, a: limpio(z.l) }));
  const f3: Fila[] = lista(r.RGS03_ELEMENTOS).map((e) => { const tags = lista(e.tags), sub = [...tags.map((t) => limpio(t.t)), limpio(e.d)].filter(Boolean).join(' · '), colores = tags.map((t) => COLOR[t.bg] ?? '').filter(Boolean).slice(0, 6); return { id: e.k, a: limpio(e.c), grupo: limpio(e.cat), ...(sub && { sub }), ...(colores.length && { colores }) }; });
  const f1: Fila[] = [...lista(h.PARTE_LIMPIEZA_ZONAS).map((z) => ({ id: z.k as string, a: limpio(z.l), grupo: 'Estacionamientos', solo: ['limpieza', 'baches', 'objetos', 'obs'] })), { id: 'canaletas', a: 'Canaletas', grupo: 'Canaletas', solo: ['limpieza', 'rejillas', 'obs'] }];
  const tabla = (id: 'rgs02' | 'rgs03' | 'limpieza', texto: string, filas: Fila[], columnas: Columna[]): Bloque[] => [{ id, clase: 'tabla', texto, modelo: id, filas, columnas }];
  const t = (id: string, modulo: Modulo, nombre: string, descripcion: string, color: Tipo['color'], bloques: Bloque[], mas: Partial<Tipo> = {}): Tipo => {
    const x: Tipo = { id, modulo, activo: true, version: 1, cambiado: { ...sin, en: mediodia('2026-08-12') }, nombre, descripcion, importante: '', herramienta: '', lugar: '', color, fotoOpcional: true, bloques, ...mas };
    D.pon(ruta.tipo(AP, id), x); D.pon(`${ruta.tipo(AP, id)}/versiones/1`, x);
    return x;
  };
  return {
    rgs02: t('tv-rgs02', VEG, 'Control de alturas RGS02', 'Mide la altura media en cada zona y anota cómo está.', 'verde', tabla('rgs02', 'Zonas no pavimentadas', f2, [{ id: 'cm', texto: 'Altura', clase: 'numero', unidad: 'cm' }, elige('estado', 'Estado', ['Correcto', 'Incorrecto'], ['Correcto', 'Incorrecto'], { malo: 'Incorrecto', opcional: true }), OBS])),
    rgs03: t('tv-rgs03', VEG, 'Ayudas visuales RGS03', 'Comprueba que la vegetación no tapa luces ni letreros.', 'viola', tabla('rgs03', 'Luces y letreros', f3, [elige('estado', 'Estado', ['OK', 'X'], ['Bien', 'Tapada'], { malo: 'X' }), OBS]), { dura: 'mes' }),
    limpieza: t('tl-parte', 'limpieza', 'Parte de limpieza de plataforma', 'Recorre los estacionamientos y las canaletas y anota cómo están.', 'azul', tabla('limpieza', 'Estacionamientos y canaletas', f1, [elige('limpieza', 'Limpieza', ['B', 'R', 'M'], ['Bien', 'Regular', 'Mal'], { malo: 'M', opcional: true }), elige('baches', 'Baches', ['N', 'S'], ['No', 'Sí'], { malo: 'S' }), elige('objetos', 'Objetos', ['N', 'S'], ['No', 'Sí'], { pone: { col: 'obs', texto: 'Retirados' } }), elige('rejillas', 'Rejillas', ['B', 'R', 'M'], ['Bien', 'Regular', 'Mal'], { malo: 'M' }), OBS])),
    papeleras: t('tl-papeleras', 'limpieza', 'Papeleras', 'Vacía las papeleras.', 'cian', []),
    fotos: t('tv-fotos', VEG, 'Fotos del parte de trabajos', 'Fotos de los trabajos del día, para el informe.', 'gris', []),
  };
}

export interface OpcionesVeg { corte: Dia; /** El día en que empieza la app nueva: lo asignado desde aquí sigue por hacer */ inicio: Dia }
export function vegetacion(o: Origen, D: Destino, op: OpcionesVeg): SerieNueva[] {
  const V = o.vegetacion, L = D.libro, P = D.personas, TP = tipos(o, D), T: Trabajo[] = [], Z = new Map<string, Zona>();
  const plan = Object.entries((V.planificacionDiaria ?? {}) as Record<Dia, J>).sort(([a], [b]) => a.localeCompare(b)), solo = P.lista.size && [...P.lista].filter(([, p]) => p.ap.has(AP)).length === 1;
  /* ---------- Zonas ---------- */
  const tramos: Record<string, string[]> = {};
  for (const [fila, v] of Object.entries((V.controlVegVinculos ?? {}) as J)) for (const z of Array.isArray(v) ? v : [v]) (tramos[String(z)] ??= []).push(fila);
  const planos = (v: unknown): Puntos => lista<unknown>(v).flatMap((q) => lista<number>(q)).map((n) => Math.round(n * 1e7) / 1e7);
  for (const [clase, l, letra] of [['area', V.zonas, 'z'], ['vallado', V.vallados, 'v']] as const) for (const z of lista(l).sort((a, b) => a.id - b.id)) {
    const que = clase === 'area' ? 'Zonas' : 'Vallados', id = `${letra}-${String(z.id).padStart(3, '0')}`;
    L.lee(que, z.id);
    let puntos = planos(z.poligono ?? z.linea);
    if (clase === 'area' && puntos.length > 6 && puntos[0] === puntos.at(-2) && puntos[1] === puntos.at(-1)) puntos = puntos.slice(0, -2);
    if (puntos.length < (clase === 'area' ? 6 : 4)) { L.descarta(que, z.id, 'No tiene contorno'); continue; }
    if (puntos.length > 400) L.mira('Zona con demasiados puntos', z.id, `${puntos.length / 2} puntos. Se ve, pero al editarla habrá que simplificarla`);
    const crudo = String(z.nombre ?? '').trim(), nombre = limpio(crudo).slice(0, 80) || (clase === 'area' ? 'Zona' : 'Vallado');
    if (repara(crudo) !== crudo) L.mira('Nombre con letras estropeadas, reparado', z.id, `«${crudo}» es «${nombre}»`);
    const cat = clase === 'vallado' ? 'vallado' : POR_COLOR[String(z.color).toUpperCase()] ?? 'otros', e = pares(planos(z.etiquetaPos ? [z.etiquetaPos] : []))[0];
    Z.set(id, { id, clase, codigo: `${clase === 'area' ? 'Z' : 'T'}-${String(z.id).padStart(2, '0')}`, nombre, descripcion: limpio(z.descripcion).slice(0, 1000), categoria: cat, puntos, forma: 1, fuera: '', medida: 0, etiqueta: e ? ponSitio(e) : '', trama: 'liso', fuerza: Math.min(80, Math.max(5, Math.round((Number(z.opacidad) || 0.25) * 100))), tramos: tramos[String(z.id)] && clase === 'area' ? tramos[String(z.id)]! : [], hechos: {}, medidas: {}, cambiado: { ...sin, en: iso(z.fecha) || mediodia(op.corte) }, version: 1 });
    L.migra(que, z.id, id);
  }
  const areas = [...Z.values()].filter((z) => z.clase === 'area');
  for (const z of Z.values()) { if (z.clase === 'area') z.fuera = junta(tapados(z.puntos, areas.filter((x) => x !== z).map((x) => x.puntos))); z.medida = mideZona(z); }

  /* ---------- Trabajos ---------- */
  const hecho = (dia: Dia, a: Autoria) => ({ estado: 'completado' as const, abierto: false, completado: { ...a, dia }, cerrado: dia });
  const nuevo = (id: string, modulo: Modulo, origen: string, dia: Dia, mas: Partial<Trabajo>): Trabajo => {
    const cr = { ...sin, en: mediodia(dia) }, t: Trabajo = { ...structuredClone(trabajoVacio), id, modulo, origen: `vegetacion/${origen}`, titulo: '', previsto: dia, estado: 'previsto', abierto: true, creado: cr, cambiado: mas.completado ? { por: mas.completado.por, nombre: mas.completado.nombre, en: mas.completado.en } : cr, ...mas };
    if (t.completado && !Object.keys(t.fotos).length && t.labor !== 'desbroce' && t.labor !== 'corte' && t.labor !== 'altura') t.sinFoto = SIN_FOTO;
    T.push(t);
    return t;
  };
  const deZona = (l: Labor, z: Zona): Partial<Trabajo> => ({ labor: l, zonaId: z.id, titulo: tituloLabor(l, z), zona: z.nombre, lugar: CATEGORIA[z.categoria], categoria: LABOR[l].nombre, ...fichaDeLabor(l) });
  const deTipo = (t: Tipo): Partial<Trabajo> => ({ titulo: t.nombre, descripcion: t.descripcion, categoria: t.nombre, tipo: t.id, tipoVersion: 1, color: t.color, fotoOpcional: true, bloques: t.bloques });
  const hechoEl = new Map<string, string>(), viejo = (l: unknown) => new Map(lista(l).map((z) => [z.id as number, z]));

  for (const [n, z] of viejo(V.zonas)) {
    const zn = Z.get(`z-${String(n).padStart(3, '0')}`), H = lista(z.desbroceHistorial).sort((a, b) => a.fecha - b.fecha), celdas = (z.desbroceCeldas ?? {}) as Record<string, number>, vistos = new Map<string, string>();
    for (const [i, h] of H.entries()) {
      const c = `Zona ${n}/${i + 1}`, dia = diaDe(h.fecha), id = `des-${n}-${i + 1}`;
      L.lee('Desbroces', c);
      if (!zn) { L.descarta('Desbroces', c, 'La zona no tiene contorno'); continue; }
      const m2 = Math.round(Number(h.areaHecha) || 0), total = Math.round(Number(h.areaTotal) || 0), a = { ...sin, en: iso(h.fecha) }, vale = new Set(malla(zn.puntos).cuadros.map((q) => q.k));
      const suyas = Object.entries(celdas).filter(([, t]) => t === h.fecha).map(([k]) => k), bien = suyas.filter((k) => vale.has(k)), todo = h.pct >= 99.9;
      if (bien.length < suyas.length) L.mira('Cuadros pintados fuera del contorno', c, `${suyas.length - bien.length} de ${suyas.length}. La superficie es la que estaba guardada`);
      if (!todo && !bien.length) L.mira('Pasada sin dibujo', c, `${m2} m² el ${dia}. Lo pintado se borró al repasar después; quedan los metros`);
      const clave = `${dia}|${m2}`, antes = vistos.get(clave);
      if (antes) L.mira('Posible desbroce repetido', c, `Mismo día y mismos metros que ${antes}: ${m2} m² el ${dia}. Se conservan los dos`); else vistos.set(clave, c);
      const pasada = { forma: 1, celdas: todo ? junta(todosLosCuadros(zn)) : junta(bien), m2, total };
      nuevo(id, VEG, `zona ${n}, desbroce ${i + 1}`, dia, { ...deZona('desbroce', zn), pasada, fotos: D.fotos(AP, id, VEG, c, h.fotos, a), ...hecho(dia, a) });
      zn.hechos[id] = { dia, en: a.en, nombre: a.nombre, ...pasada };
      if (!hechoEl.has(`${zn.id}|${dia}`)) hechoEl.set(`${zn.id}|${dia}`, id);
      L.migra('Desbroces', c, id);
    }
  }
  for (const [n, z] of viejo(V.vallados)) {
    const zn = Z.get(`v-${String(n).padStart(3, '0')}`);
    for (const [i, h] of lista(z.cortadoHistorial).sort((a, b) => a.fecha - b.fecha).entries()) {
      const c = `Vallado ${n}/${i + 1}`, dia = diaDe(h.fecha), id = `cor-${n}-${i + 1}`, a = { ...sin, en: iso(h.fecha) };
      L.lee('Cortes de vallado', c);
      if (!zn || h.cortado === false) { L.descarta('Cortes de vallado', c, zn ? 'Consta como «sin cortar»' : 'El vallado no tiene trazado'); continue; }
      const pasada = { forma: 1, celdas: '', m2: zn.medida, total: zn.medida };
      nuevo(id, VEG, `vallado ${n}, corte ${i + 1}`, dia, { ...deZona('corte', zn), pasada, fotos: D.fotos(AP, id, VEG, c, h.fotos, a), ...hecho(dia, a) });
      zn.hechos[id] = { dia, en: a.en, nombre: a.nombre, ...pasada };
      hechoEl.set(`${zn.id}|${dia}`, id);
      L.migra('Cortes de vallado', c, id);
    }
  }

  /* ---------- Día a día ---------- */
  const rgs02: Record<Dia, Record<string, number>> = {};
  for (const [dia, d] of plan) {
    const autor = (n: unknown, en = mediodia(dia)): Autoria => ({ ...P.busca(n), en });
    for (const [que, asig, letra] of [['Zonas asignadas a un día', d.zonasAsignadas, 'z'], ['Vallados asignados a un día', d.valladosAsignados, 'v']] as const) for (const n of claves(asig)) {
      const c = `${dia}/${n}`, zn = Z.get(`${letra}-${n.padStart(3, '0')}`), ya = zn && hechoEl.get(`${zn.id}|${dia}`);
      L.lee(que, c);
      if (!zn) { L.descarta(que, c, `Apuntaba al número ${n}, que ya no existe en el plano`); L.mira('Asignación a una zona borrada', c); continue; }
      if (ya) { L.une(que, c, `Es el mismo trabajo que ${ya}`); continue; }
      const id = `asi-${letra}${n}-${dia}`, labor: Labor = letra === 'z' ? 'desbroce' : 'corte';
      const falta = dia >= op.inicio;
      nuevo(id, VEG, `planificación ${c}`, dia, { ...deZona(labor, zn), ...(!falta && { estado: 'noaplica', abierto: false, cerrado: dia, motivo: 'Asignado ese día y sin registro de que se hiciera' }) });
      if (!falta) L.mira('Asignado y sin registro', c, `${zn.codigo} ${zn.nombre}`);
      L.migra(que, c, id);
    }
    const pap = d.checklist?.papeleras;
    if (d.checklist !== undefined) {
      L.lee('Papeleras', dia);
      if (!pap?.hecho) L.descarta('Papeleras', dia, 'La casilla estaba sin marcar');
      else { const a = autor(pap.quien, iso(pap.fecha) || mediodia(dia)), id = `pap-${dia}`; nuevo(id, 'limpieza', `papeleras ${dia}`, dia, { ...deTipo(TP.papeleras), ...hecho(dia, a) }); L.migra('Papeleras', dia, id); }
    }
    if (d.parteLimpieza !== undefined) {
      const p = d.parteLimpieza as J, id = `lim-${dia}`, a = autor(p.realizadoPor), respuestas: Record<string, Respuesta> = {};
      L.lee('Partes de limpieza', dia);
      const pon = (fila: string, v: J) => { for (const [k, c] of [['limpieza', 'limpieza'], ['baches', 'baches'], ['objetos', 'objetos'], ['rejillas', 'rejillas'], ['observaciones', 'obs']] as const) { const t = limpio(v?.[k]); if (t) respuestas[`limpieza.${fila}.${c}`] = { ...a, valor: t }; } };
      for (const [k, v] of Object.entries((p.estacionamientos ?? {}) as J)) pon(k, v as J);
      if (p.canaletas) pon('canaletas', p.canaletas as J);
      if (!Object.keys(respuestas).length) { L.descarta('Partes de limpieza', dia, 'Parte abierto y vacío'); }
      else {
        if (!limpio(p.realizadoPor)) L.mira('Parte de limpieza sin firmar', dia, solo ? 'No dice quién lo hizo. Solo había una persona' : 'No dice quién lo hizo');
        nuevo(id, 'limpieza', `parte de limpieza ${dia}`, dia, { ...deTipo(TP.limpieza), respuestas, informe: limpio(p.observaciones).slice(0, 2000), ...hecho(dia, a) });
        L.migra('Partes de limpieza', dia, id);
      }
    }
    if (d.parteTrabajosFotos !== undefined) {
      const id = `fot-${dia}`, a = autor('');
      L.lee('Fotos del parte de trabajos', dia);
      if (!lista(d.parteTrabajosFotos).length) L.descarta('Fotos del parte de trabajos', dia, 'Sin fotos');
      else { nuevo(id, VEG, `fotos del ${dia}`, dia, { ...deTipo(TP.fotos), fotos: D.fotos(AP, id, VEG, `Parte ${dia}`, d.parteTrabajosFotos, a), ...hecho(dia, a) }); L.migra('Fotos del parte de trabajos', dia, id); }
    }
    for (const [i, x] of lista(d.actuaciones).entries()) {
      const c = `${dia}/${i + 1}`, id = `act-${dia}-${i + 1}`, a = autor('', iso(x.fecha) || mediodia(dia));
      L.lee('Actuaciones puntuales', c);
      nuevo(id, VEG, `actuación ${c}`, dia, { labor: 'actuacion', categoria: LABOR.actuacion.nombre, ...fichaDeLabor('actuacion'), titulo: (limpio(x.titulo) || limpio(x.texto) || 'Actuación puntual').slice(0, 160), descripcion: limpio(x.descripcion).slice(0, 4000), lugar: limpio(x.ubicacion).slice(0, 160), fotos: D.fotos(AP, id, VEG, `Actuación ${c}`, x.fotos, a), ...(x.hecho ? hecho(dia, a) : { estado: 'noaplica', abierto: false, cerrado: dia, motivo: 'Sin marcar como hecha en la app anterior' }) });
      if (!x.hecho) L.mira('Actuación sin marcar como hecha', c, limpio(x.titulo));
      L.migra('Actuaciones puntuales', c, id);
    }
    if (d.controlVegetacion !== undefined) {
      const cv = d.controlVegetacion as J, id = `rgs02-${dia}`, a = autor(cv.realizadoPor), respuestas: Record<string, Respuesta> = {};
      L.lee('Controles de altura RGS02', dia);
      for (const [k, v] of Object.entries((cv.zonas ?? {}) as Record<string, J>)) {
        const cm = leeMedida(v.altura), e = limpio(v.estado);
        if (cm !== null) { respuestas[`rgs02.${k}.cm`] = { ...a, valor: cm }; (rgs02[dia] ??= {})[k] = cm; } else if (limpio(v.altura)) L.mira('Altura que no es un número', `${dia}/${k}`, limpio(v.altura));
        if (e) respuestas[`rgs02.${k}.obs`] = { ...a, valor: e.slice(0, 200) };
      }
      if (!Object.keys(respuestas).length) { L.descarta('Controles de altura RGS02', dia, 'Vacío'); }
      else {
        nuevo(id, VEG, `RGS02 ${dia}`, dia, { ...deTipo(TP.rgs02), respuestas, ...hecho(dia, a) });
        for (const z of areas) { const cm = Math.max(-1, ...z.tramos.map((f) => rgs02[dia]?.[f] ?? -1)); if (cm >= 0) z.medidas[id] = { dia, en: a.en, nombre: a.nombre, cm }; }
        L.migra('Controles de altura RGS02', dia, id);
      }
    }
    if (d.rgs03 !== undefined) {
      const E = Object.values((d.rgs03.elementos ?? {}) as Record<string, J>);
      L.lee('Comprobaciones RGS03', dia);
      if (E.some((e) => limpio(e.estado) || limpio(e.observaciones))) throw new Error(`Hay un RGS03 con datos el ${dia}: falta migrarlo`);
      L.descarta('Comprobaciones RGS03', dia, 'Abierto y sin ninguna respuesta');
    }
    if (d.banner !== undefined) {
      const t = limpio(d.banner.titulo), x = limpio(d.banner.descripcion), id = `ext-${dia}`;
      L.lee('Avisos del día', dia);
      if (!t && !x) L.descarta('Avisos del día', dia, 'En blanco');
      else { const pasado = dia <= op.corte; nuevo(id, VEG, `aviso del día ${dia}`, dia, { labor: 'extra', categoria: LABOR.extra.nombre, ...fichaDeLabor('extra'), titulo: enTitulo(t || x), descripcion: x.slice(0, 4000), ...(dia < op.inicio && { estado: 'noaplica', abierto: false, cerrado: dia, motivo: pasado ? 'Aviso del día. La app anterior no anotaba si se hizo' : 'Aviso de un día posterior a la última actividad guardada' }) }); L.migra('Avisos del día', dia, id); }
    }
    for (const k of Object.keys(d)) if (!['zonasAsignadas', 'valladosAsignados', 'checklist', 'parteLimpieza', 'parteTrabajosFotos', 'actuaciones', 'controlVegetacion', 'rgs03', 'banner'].includes(k)) throw new Error(`Hay algo sin tratar en la planificación del ${dia}: ${k}`);
  }

  /* ---------- Alturas ---------- */
  for (const [n, z] of viejo(V.zonas)) {
    const zn = Z.get(`z-${String(n).padStart(3, '0')}`);
    for (const [i, h] of lista(z.alturaHistorial).sort((a, b) => a.fecha - b.fecha).entries()) {
      const c = `Zona ${n}/${i + 1}`, dia = diaDe(h.fecha), cm = leeMedida(h.valor), id = `alt-${n}-${i + 1}`, del = zn && Object.values(rgs02[dia] ?? {}).length ? zn.medidas[`rgs02-${dia}`]?.cm : undefined;
      L.lee('Alturas de una zona', c);
      if (!zn || cm === null) { L.descarta('Alturas de una zona', c, zn ? `No es un número: «${limpio(h.valor)}»` : 'La zona no tiene contorno'); continue; }
      if (del !== undefined) {
        // La app anterior copiaba en la zona cada cifra según se tecleaba en el RGS02.
        if (del === cm) L.une('Alturas de una zona', c, `Es la del RGS02 del ${dia}`);
        else { L.descarta('Alturas de una zona', c, `Decía ${cm} cm y el RGS02 del mismo día, ${del} cm. Manda el registro firmado`); L.mira('Dos alturas el mismo día', c, `${cm} cm y ${del} cm el ${dia}. Se queda la del RGS02, ${del} cm`); }
        continue;
      }
      const a = { ...sin, en: iso(h.fecha) };
      nuevo(id, VEG, `zona ${n}, altura ${i + 1}`, dia, { ...deZona('altura', zn), respuestas: { altura: { ...a, valor: cm } }, ...hecho(dia, a) });
      zn.medidas[id] = { dia, en: a.en, nombre: a.nombre, cm };
      L.migra('Alturas de una zona', c, id);
    }
  }

  /* ---------- Avisos ---------- */
  for (const v of lista(V.avisos).sort((a, b) => a.id - b.id)) {
    const id = `avi-${v.id}`, H = lista(v.historial), fin = v.estado === 'COMPLETADO', cierre = [...H].reverse().find((h) => /Completado$/i.test(limpio(h.texto))), en = iso(cierre?.fecha) || iso(v.updatedAt) || iso(v.fecha), a: Autoria = { ...P.busca(cierre?.autor || v.tecnico), en }, abre = diaDe(v.fecha), dia = limpio(v.fechaCompletado) || diaDe(en), texto = limpio(v.descripcion), comentarios: Record<string, Comentario> = {};
    L.lee('Avisos de vegetación', v.id);
    for (const [i, h] of H.entries()) { const c = `${v.id}/${i + 1}`; L.lee('Historial de avisos', c); D.movimiento(AP, { id: `h-${id}-${i + 1}`, trabajo: id, modulo: VEG, tipo: 'origen', ...P.busca(h.autor), en: iso(h.fecha) || en, cambios: [{ campo: limpio(h.texto).slice(0, 300) || 'Cambio', antes: '', despues: '' }], reservado: false }); L.migra('Historial de avisos', c, id); }
    const cat = /fov/i.test(v.categoria) ? 'FOVS' : 'Limpieza';
    nuevo(id, VEG, `aviso ${v.id}`, abre, { labor: 'aviso', categoria: cat, ...fichaDeLabor('aviso'), fotoOpcional: false, titulo: enTitulo(limpio(v.titulo) || texto), descripcion: texto.slice(0, 4000), apertura: abre, tecnicos: P.tecnicos(v.tecnico), comentarios, fotos: D.fotos(AP, id, VEG, `Aviso ${v.id}`, v.fotos, a), creado: { ...P.busca(H[0]?.autor), en: iso(v.fecha) }, ...(fin && hecho(dia, a)) });
    L.migra('Avisos de vegetación', v.id, id);
  }

  /* ---------- Todo junto ---------- */
  const cuenta: Partial<Record<Modulo, number>> = {};
  for (const t of T.sort((a, b) => a.previsto.localeCompare(b.previsto) || a.id.localeCompare(b.id))) { const n = (cuenta[t.modulo] = (cuenta[t.modulo] ?? 0) + 1); t.numero = `${t.modulo === 'limpieza' ? 'L' : 'V'}-${String(n).padStart(3, '0')}`; D.pon(ruta.trabajo(AP, t.id), t); }
  const max = (c: string) => Math.max(0, ...[...Z.values()].filter((z) => z.clase === c).map((z) => Number(z.codigo.slice(2))));
  D.pon(ruta.contador(AP), { ...cuenta, 'zona-area': max('area'), 'zona-vallado': max('vallado') });
  for (const z of Z.values()) { D.pon(ruta.zona(AP, z.id), z); D.pon(ruta.formaZ(AP, z.id, 1), { puntos: z.puntos }); }
  const lat = [...Z.values()].flatMap((z) => pares(z.puntos)), medio = (l: number[]) => (Math.min(...l) + Math.max(...l)) / 2;
  D.pon(ruta.cfgVeg(AP), { ...CFG_VEG, mapa: { ...CFG_VEG.mapa, lat: medio(lat.map((s) => s.lat)), lng: medio(lat.map((s) => s.lng)) }, version: 1 });
  D.pon(ruta.cfgPartes(AP), partes(o.js['js/19-rgs01.js']!, D));
  const resto = (tipo: string, l: string[], motivo: string) => l.forEach((k) => { L.lee(tipo, k); L.descarta(tipo, k, motivo); });
  resto('Cuentas de vegetación', Object.keys(V.users ?? {}).map(idCorto), 'No se migran cuentas ni contraseñas: cada persona recibe una invitación');
  resto('Posición de los técnicos', Object.keys(V.ubicacionesTecnicos ?? {}).map(idCorto), 'Seguimiento de personas: la app nueva no lo hace');
  resto('Registro de copias de vegetación', Object.keys(V.backupsHistorial ?? {}), 'Apuntes de copias antiguas, sin datos de trabajo');
  return series(plan, op.corte);
}
/** La primera frase, para que sirva de título. */
export const enTitulo = (t: string): string => { const l = limpio(t).split('\n')[0]!.trim(), f = l.length <= 90 ? l : (/^(.{20,90}?)[.;:]\s/.exec(l)?.[1] ?? `${l.slice(0, 88).replace(/\s+\S*$/, '')}…`); return f.replace(/[.\s]+$/, '') || 'Sin título'; };

/* ---------- Datos del contrato y textos del informe ---------- */
export function partes(codigo: string, D: Destino): CfgPartes {
  const parrafos = (de: string, a: string) => { const i = codigo.indexOf(de), j = codigo.indexOf(a, i + de.length); if (i < 0) return ''; return [...codigo.slice(i, j < 0 ? undefined : j).matchAll(/parrafo\('((?:[^'\\]|\\.)*)'\)|^\s*'((?:[^'\\]|\\.)*)',?\s*$/gm)].map((m) => (m[1] !== undefined ? deHtml(m[1]) : `- ${deHtml(m[2]!)}`)).join('\n'); };
  const dato = (n: string) => { const m = new RegExp(`${n}</td><td style="'\\+tdG\\+'">([^<]*)</td>`).exec(codigo); return m ? deHtml(m[1]!) : ''; };
  const contactos = [...codigo.matchAll(/<b>([^<]+)<\/b><br>([^<]+)<\/td><td style="'\+tdG\+'">([\d ]{9,})<\/td><td style="'\+tdG\+'">([^<]+)<\/td>/g)].map((m) => ({ cargo: deHtml(m[1]!), nombre: deHtml(m[2]!), telefono: m[3]!.trim(), correo: m[4]!.trim() }));
  const firma = (n: string) => { const m = new RegExp(`${n}:<br><span[^>]*>([^<]+)</span>`).exec(codigo); return m ? enNombre(deHtml(m[1]!)) : ''; }, director = contactos.find((c) => /director/i.test(c.cargo))?.nombre ?? '', otro = firma('DIRECTOR DEL EXPEDIENTE');
  if (otro && director && otro !== enNombre(director)) D.libro.mira('Dos directores del expediente distintos', 'Documentos de Ibiza', `El RGS01 lleva a ${otro} y el informe mensual, a ${director}. Se ha puesto el del informe`);
  const c: CfgPartes = {
    datos: { expediente: dato('N&uacute;mero de Expediente'), titulo: dato('T&iacute;tulo del Expediente'), servicio: dato('T&iacute;tulo del Expediente'), empresa: dato('Empresa Adjudicataria'), cif: dato('CIF'), inicio: dato('Fecha inicio'), responsable: firma('RESPONSABLE EMPRESA ADJUDICATARIA'), director, codigo: CFG_PARTES.datos.codigo },
    textos: { objeto: parrafos("tituloSeccion('1. OBJETO')", 'tituloSeccion('), alcance: parrafos("tituloSeccion('2. ALCANCE", 'tituloSeccion('), descripcion: parrafos("tituloSeccion('4. DESCRIP", 'tituloSeccion('), localizacion: parrafos("tituloSeccion('3. LOCALIZA", '<img'), plataforma: '', actuacion: 'Trabajos de desbroce y corte de vegetación' },
    contactos, version: 1, logo: D.archivo(AP, 'partes', VEG, 'aena-logo.png', 'Logotipo').archivo,
  };
  const falta = [...Object.entries(c.datos), ...Object.entries(c.textos)].filter(([k, v]) => !v && k !== 'plataforma').map(([k]) => k);
  if (falta.length || !contactos.length) D.libro.mira('Dato de los documentos sin encontrar', 'Documentos de Ibiza', [...falta, ...(contactos.length ? [] : ['contactos'])].join(', '));
  return c;
}
/** Los partes diarios se repiten de lunes a viernes. El RGS03 es mensual y el RGS02 no tenía un día fijo. */
function series(plan: [Dia, J][], corte: Dia): SerieNueva[] {
  const dias = (k: string) => plan.filter(([d, p]) => p[k] !== undefined && d <= corte).map(([d]) => d), lv = { cada: 'semana' as const, dias: [1, 2, 3, 4, 5] };
  return [{ id: 's-limpieza', tipo: 'tl-parte', regla: lv, k: 'parteLimpieza' }, { id: 's-papeleras', tipo: 'tl-papeleras', regla: lv, k: 'checklist' }, { id: 's-fotos', tipo: 'tv-fotos', regla: lv, k: 'parteTrabajosFotos' }].map(({ k, ...s }) => ({ ...s, ap: AP, ancla: dias(k)[0] ?? corte, viejas: [] }))
    .concat([{ id: 's-rgs03', ap: AP, tipo: 'tv-rgs03', regla: { cada: 'mes', meses: 1, dia: 1 } as never, ancla: '2026-07-01', viejas: [] }]);
}
