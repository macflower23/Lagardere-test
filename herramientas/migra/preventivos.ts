// Preventivos de Vigo: tipos, histórico y las reglas de las que saldrá la planificación nueva.
import { diaDe, type Dia } from '../../src/comun/fechas.ts';
import { responde, type Bloque, type ColorTipo, type Plantilla, type Respuesta, type Tipo } from '../../src/comun/fichas.ts';
import { horizonte, ubicacion, veces, type Regla } from '../../src/comun/series.ts';
import type { Comentario, Gasto, Trabajo } from '../../src/comun/tipos.ts';
import { ruta } from '../../src/servidor/base.ts';
import { constantes, type Origen } from './origen.ts';
import { idCorto, iso, leeMedida, limpio, lista, mediodia, NADIE, SIN_FOTO, trabajoVacio, type Destino, type J } from './util.ts';

const AP = 'VGO', MOD = 'preventivos' as const;
export interface SerieNueva { id: string; ap: string; tipo: string; regla: Regla; /** Un día de la serie vieja: fija el paso de los trimestres y los años */ ancla: Dia; viejas: Dia[]; /** Las que ya tocaron mientras se usaba la app anterior */ antes?: Dia[]; /** Planificación de la app anterior de la que sale */ grupo?: string }
const idTipo = (v: string) => `tp-${v.toLowerCase().replace(/_/g, '-')}`;
const idBloque = (v: string) => `b-${v}`.slice(0, 64);
const COLOR: [ColorTipo, number][] = [['ambar', 40], ['verde', 110], ['cian', 188], ['azul', 217], ['viola', 270]];
/** El color de la paleta más parecido. Los rojos pasan a violeta: el rojo queda para lo que exige actuar. */
export function colorDe(hex: string): ColorTipo {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number], M = Math.max(r, g, b), d = M - Math.min(r, g, b);
  if (!(d > 0.12)) return 'gris';
  const h = ((M === r ? ((g - b) / d) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60 + 360) % 360;
  return h < 15 || h > 300 ? 'viola' : COLOR.sort((x, y) => Math.abs(x[1] - h) - Math.abs(y[1] - h))[0]![0];
}
/** Qué respuesta es la mala, según cómo está escrita la pregunta. Si no está claro, no se decide. */
export function maloDe(t: string): 'si' | 'no' | undefined {
  if (/bien\?|correct|limpi[oa]s?\b|ritmo normal|visible|todos los tornillos|estado de los soportes/i.test(t)) return 'no';
  if (/vibraci|ruido|fisura|rotura|hundimiento|bache|presencia|grafiti|anomal/i.test(t)) return 'si';
  return undefined;
}
const QUIMICO = /cloro|\bph\b/i;

function bloques(t: J, D: Destino, tabla: { a: string; b: string }[], tipo: string): Bloque[] {
  const uno = (c: J): Bloque[] => {
    const id = idBloque(c.id), texto = limpio(c.label), b = (clase: Bloque['clase'], mas: Partial<Bloque> = {}): Bloque[] => [{ id, clase, texto: texto.slice(0, 200), ...mas }], ayuda = c.placeholder && !/^altura en cm$/i.test(c.placeholder) ? { ayuda: limpio(c.placeholder).slice(0, 160) } : {};
    switch (c.tipo) {
      case 'numero': case 'numero_critico': {
        const l = /^([<>])\s*(\d+(?:[.,]\d+)?)$/.exec(limpio(c.alerta)), n = l && Number(l[2]!.replace(',', '.')), q = QUIMICO.test(`${c.id} ${texto}`);
        if (l && q) D.libro.mira('Límite sin confirmar', `${t.nombre}: ${texto}`, `Avisaba con ${c.alerta} ${limpio(c.unidad)}. Queda sin límite hasta que se diga el bueno`);
        return b('numero', { unidad: limpio(c.unidad) || (/altura en cm/i.test(c.placeholder ?? '') ? 'cm' : ''), ...(l && !q && { [l[1] === '<' ? 'min' : 'max']: n }), ...(c.tipo === 'numero_critico' && { riesgo: true }) });
      }
      case 'sinno': { const m = maloDe(texto); if (!m) D.libro.mira('Pregunta sin respuesta mala clara', `${t.nombre}: ${texto}`, 'No se marcará en rojo ninguna de las dos'); return b('sino', { ...(m && { malo: m }), ...(m === 'si' && { donde: true }) }); }
      case 'texto': return b('corto', { ...ayuda, ...(!/baño/i.test(texto) && { opcional: true }) });
      case 'texto_largo': return b('largo', { opcional: true, ...ayuda });
      case 'foto': return b('foto', { opcional: true });
      case 'plano_imagen': return b('imagen', { archivo: D.archivo(AP, tipo, MOD, 'plano-vegetacion.jpg', 'Plano de zonas').archivo, tabla });
      default: return [];
    }
  };
  const g = lista(t.gestionBloques);
  if (!g.length) return lista(t.campos).flatMap(uno);
  return g.flatMap((x): Bloque[] => {
    const id = idBloque(x.id), oculto = x.oculto ? { oculto: true } : {};
    if (x.tipo === 'campo') return uno(x.campo).map((b) => ({ ...b, ...oculto }));
    if (x.tipo === 'titulo' || x.tipo === 'subtitulo') return [{ id, clase: x.tipo, texto: limpio(x.texto).slice(0, 200), ...oculto }];
    if (x.tipo === 'texto') return [{ id, clase: 'texto', texto: limpio(x.texto).slice(0, 2000), ...oculto }];
    if (x.tipo === 'imagen') return [{ id, clase: 'imagen', texto: '', archivo: D.archivo(AP, tipo, MOD, String(x.url)).archivo, ...oculto }];
    // Las fotos sueltas y las observaciones ya las lleva todo trabajo.
    return [];
  });
}

export function tipos(o: Origen, D: Destino): Record<string, Tipo & { viejo: J }> {
  const K = constantes(o.js['js/00-config.js']!, ['TIPOS_PREV', 'CICLO_ACS', 'CICLO_ACS_INICIO', 'CICLO_ACS_OFFSET', 'CICLO_RED_LOCAL', 'CICLO_RED_LOCAL_INICIO']), cambios = (o.preventivos.tipos_prev ?? {}) as Record<string, J>, T: Record<string, Tipo & { viejo: J }> = {};
  const tabla = [...o.js['js/05-ficha.js']!.matchAll(/\['([^'\]]{1,30})','([^'\]]{1,80})'\]/g)].map((m) => ({ a: m[1]!, b: m[2]! })).filter((x) => /^(I\d+|Viales|Zona |NDB|Fincas)/.test(x.a)), matUsados = new Set(['Pila', 'Electroválvula', ...lista<string>(o.preventivos.matsPersonalizados).map(limpio)]);
  for (const p of lista(o.preventivos.preventivos)) for (const f of lista(p.filasUbiMat)) if (limpio(f.mat)) matUsados.add(limpio(f.mat));
  const deFabrica = lista(K.TIPOS_PREV), todos: J[] = [...deFabrica.map((t) => ({ ...t, ...(cambios[t.id] ?? {}) })), ...Object.entries(cambios).filter(([k]) => !deFabrica.some((t) => t.id === k)).map(([k, t]) => ({ ...t, id: k }))];
  for (const t of todos) {
    const id = idTipo(t.id), aseos = lista(t.ubicaciones_aseos);
    D.libro.lee('Tipos de preventivo', t.id);
    let B = bloques(t, D, tabla, id);
    if (aseos.length) B = [...B.filter((b) => b.id === 'b-estado_general').map((b) => ({ ...b, opcional: true })), { id: 'b-material', clase: 'material', texto: 'Material puesto', lugares: aseos.map((x) => [x.edificio, x.planta, x.aseo, x.genero].map(limpio).join(' | ')), opciones: [...matUsados] }];
    const ciclo = lista(t.campos).some((c) => c.tipo === 'info_ciclo_acs') ? { cada: 'laborable' as const, desde: diaDe(String(K.CICLO_ACS_INICIO)), empieza: (K.CICLO_ACS_OFFSET as number) + 1, lugares: (K.CICLO_ACS as string[]).map((x) => limpio(x).slice(0, 160)) }
      : lista(t.campos).some((c) => c.tipo === 'info_ciclo_red_local') ? { cada: 'mes' as const, desde: diaDe(String(K.CICLO_RED_LOCAL_INICIO)), empieza: 1, lugares: (K.CICLO_RED_LOCAL as string[]).map(limpio) } : undefined;
    const p: Plantilla = { nombre: limpio(t.nombre).slice(0, 120), descripcion: limpio(t.descripcion).slice(0, 4000), importante: limpio(t.importante).slice(0, 600), herramienta: limpio(t.herramienta).replace(/^-$/, '').slice(0, 160), lugar: '', color: colorDe(String(t.color ?? '')), fotoOpcional: true, bloques: B, ...(ciclo && { ciclo }) };
    const n: Tipo = { ...p, id, modulo: MOD, activo: true, version: 1, cambiado: { por: 'origen', nombre: NADIE, en: '2026-08-12T00:00:00.000Z' } };
    T[t.id] = { ...n, viejo: t };
    D.pon(ruta.tipo(AP, id), n);
    D.pon(`${ruta.tipo(AP, id)}/versiones/1`, n);
    D.libro.migra('Tipos de preventivo', t.id, id);
  }
  return T;
}

/** Una respuesta de la app anterior. Lo que no es un número en una casilla de número se conserva como motivo. */
export function respuesta(b: Bloque, v: unknown): Omit<Respuesta, 'por' | 'nombre' | 'en'> | null {
  const t = limpio(v);
  if (!t) return null;
  if (b.clase === 'numero') { const n = leeMedida(t); return n !== null ? { valor: n } : /^n\/?a$/i.test(t) ? { valor: '', na: true } : { valor: '', na: true, motivo: `Ponía «${t}»`.slice(0, 200) }; }
  if (b.clase === 'sino') return /^s[ií]$/i.test(t) ? { valor: 'si' } : /^no$/i.test(t) ? { valor: 'no' } : null;
  return responde(b) ? { valor: t.slice(0, 2000) } : null;
}

export interface OpcionesPrev { /** Hasta este día se usó la app de verdad; lo de después es planificación */ corte: Dia; /** El día en que empieza la app nueva */ inicio: Dia; /** Desde aquí un pendiente sigue siendo trabajo por hacer */ vivo: Dia }
/**
 * Qué se hace con algo planificado y sin tocar. La serie empieza el primer día que le toca desde el inicio: si en ese mes su día
 * ya había pasado, el que estaba puesto más tarde se quedaría sin hacer, así que se lleva como pendiente.
 */
export function destino(fecha: Dia, inicio: Dia, serie: Pick<SerieNueva, 'regla' | 'ancla'> | undefined): 'serie' | 'pasa' | 'antiguo' {
  if (fecha < inicio) return 'antiguo';
  if (!serie || serie.regla.cada !== 'mes') return 'serie';
  const primera = veces(serie.regla, serie.ancla, horizonte(inicio)).find((v) => v.base >= inicio)?.base;
  return !primera || (fecha < primera && fecha.slice(0, 7) !== primera.slice(0, 7)) ? 'pasa' : 'serie';
}
export function preventivos(o: Origen, D: Destino, op: OpcionesPrev): SerieNueva[] {
  const L = D.libro, P = D.personas, T = tipos(o, D), l = lista(o.preventivos.preventivos).sort((a, b) => String(a.fecha).localeCompare(b.fecha) || a.id - b.id), futuras = new Map<string, Dia[]>();
  const grupoDe = (p: J) => `${p.tipoId}|${p.recurrenciaGrupo ?? ''}`;
  for (const p of l) if (T[p.tipoId as string]) futuras.set(grupoDe(p), [...(futuras.get(grupoDe(p)) ?? []), p.fecha as Dia]);
  const S = series(T, futuras, D, op.corte);
  let k = 0;
  for (const p of l) {
    const n = p.id as number, tipo = T[p.tipoId as string], fecha = p.fecha as Dia;
    L.lee('Preventivos', n);
    if (!tipo) { L.descarta('Preventivos', n, `Es de un tipo que ya no existe: ${p.tipoId}`); continue; }
    const hecho = p.estado === 'COMPLETADO';
    const datos = limpio(p.observaciones) || lista(p.fotos).length || lista(p.comentarios).length || Object.values((p.valores ?? {}) as J).some((v) => (Array.isArray(v) ? v.length : limpio(v))) || lista(p.filasUbiMat).some((f) => limpio(f.mat) || limpio(f.ubi));
    if (!hecho && fecha > op.corte && !datos) {
      const que = destino(fecha, op.inicio, S.find((s) => s.grupo === grupoDe(p)));
      if (que !== 'pasa') { L.descarta('Preventivos', n, que === 'serie' ? `Planificado para el ${fecha} y sin tocar: lo genera la serie` : `Planificado para el ${fecha} y sin tocar. En la copia nadie usó la app después del ${op.corte}, así que no se sabe si se hizo`); continue; }
      L.mira('Planificado que no crea la serie', n, `${tipo.nombre} del ${fecha}. En la app nueva su día de ese mes ya habría pasado: se lleva como pendiente`);
    }
    const id = `prev-${n}`, { viejo: _, ...tp } = tipo, en = iso(p.completadoAt) || iso(p.updatedAt) || mediodia(fecha), a = { ...P.busca(p.tecnico), en }, dia = p.completadoAt ? diaDe(p.completadoAt) : fecha, V = (p.valores ?? {}) as J;
    const respuestas: Record<string, Respuesta> = {}, fotos = D.fotos(AP, id, MOD, `Preventivo ${n}`, p.fotos, a);
    for (const [c, v] of Object.entries(V)) {
      const b = tp.bloques.find((x) => x.id === idBloque(c));
      if (Array.isArray(v) || b?.clase === 'foto') { D.fotos(AP, id, MOD, `Preventivo ${n}`, v, a, idBloque(c), fotos); continue; }
      if (!limpio(v)) continue;
      L.lee('Respuestas de preventivos', `${n}/${c}`);
      const r = b && respuesta(b, v);
      if (!r) { L.descarta('Respuestas de preventivos', `${n}/${c}`, b ? `«${limpio(v)}» no vale para esa pregunta` : `La pregunta ya no está en la ficha. Decía «${limpio(v)}»`); continue; }
      if (r.motivo) L.mira('Medida que no es un número', n, `${b!.texto}: «${limpio(v)}». Queda como N/A con lo que ponía`);
      respuestas[b!.id] = { ...a, ...r };
      L.migra('Respuestas de preventivos', `${n}/${c}`, id);
    }
    const materiales: Record<string, Gasto> = {};
    for (const [i, f] of lista(p.filasUbiMat).entries()) {
      const mat = limpio(f.mat), ubi = limpio(f.ubi);
      if (!mat && !ubi) continue;
      const c = `${n}/${i + 1}`;
      L.lee('Material de preventivos', c);
      const uds = leeMedida(f.uds);
      if (!mat) { L.mira('Ubicación sin material', n, ubi); L.descarta('Material de preventivos', c, `Ubicación «${ubi}» sin decir qué material`); continue; }
      materiales[`g-${String(i + 1).padStart(4, '0')}`] = { ...a, nombre: mat, cantidad: uds && uds > 0 ? uds : 1, ...(ubi && { lugar: ubi }) };
      L.migra('Material de preventivos', c, id);
    }
    const comentarios: Record<string, Comentario> = {};
    for (const [i, c] of lista(p.comentarios).entries()) { L.lee('Comentarios de preventivos', `${n}/${i + 1}`); comentarios[`c-${String(i + 1).padStart(4, '0')}`] = { ...P.busca(c.autor), en: iso(c.ts) || en, texto: limpio(c.texto) }; L.migra('Comentarios de preventivos', `${n}/${i + 1}`, id); }
    const dudoso = !hecho && !!p.completadoAt, sin = !hecho && fecha < op.vivo;
    if (dudoso) L.mira('Pendiente con fecha de cierre', n, `${tp.nombre} del ${fecha}. Consta cerrado el ${dia} y luego vuelto a abrir`);
    const est = hecho ? 'completado' as const : sin ? 'noaplica' as const : 'previsto' as const, cr = { por: 'origen', nombre: NADIE, en: mediodia(fecha) };
    D.pon(ruta.trabajo(AP, id), {
      ...structuredClone(trabajoVacio), id, modulo: MOD, numero: `P-${String(++k).padStart(3, '0')}`, origen: `preventivos/${n}`, titulo: limpio(p.nombre).slice(0, 160) || tp.nombre, descripcion: tp.descripcion, importante: tp.importante, herramienta: tp.herramienta, categoria: tp.nombre, bloques: tp.bloques, color: tp.color, fotoOpcional: true, tipo: tp.id, tipoVersion: 1,
      lugar: tp.ciclo ? ubicacion(tp.ciclo, fecha) : tp.lugar, previsto: fecha, tecnicos: P.tecnicos(p.tecnico), estado: est, motivo: sin ? (dudoso ? 'Consta cerrado y vuelto a abrir en la app anterior' : 'Sin registro en la app anterior') : '', abierto: est === 'previsto',
      respuestas, fotos, materiales, comentarios, informe: D.corta(p.observaciones, 2000, 'Observaciones', n), ...(hecho && !Object.keys(fotos).length && { sinFoto: SIN_FOTO }), ...(hecho && { completado: { ...a, dia }, cerrado: dia }), ...(sin && { cerrado: fecha }), creado: cr, cambiado: { ...cr, en: iso(p.updatedAt) || en },
    } satisfies Trabajo);
    for (const [i, h] of lista(p.historial).entries()) {
      const c = `${n}/${i + 1}`, cs = Object.entries((h.cambios ?? {}) as J).map(([x, v]) => ({ campo: tp.bloques.find((b) => b.id === idBloque(x))?.texto || ({ observaciones: 'Nota para el informe', tecnico: 'Técnico', estado: 'Estado', fotos: 'Fotos', fecha: 'Previsto', filasUbiMat: 'Material' } as J)[x] || x, antes: '', despues: Array.isArray(v) ? `${v.length} ${v.length === 1 ? 'elemento' : 'elementos'}` : limpio(v).slice(0, 300) || 'Vacío' }));
      L.lee('Historial de preventivos', c);
      if (!cs.length) { L.une('Historial de preventivos', c, 'No decía qué cambió'); continue; }
      D.movimiento(AP, { id: `h-${id}-${i + 1}`, trabajo: id, modulo: MOD, tipo: 'origen', ...P.busca(h.autor), en: iso(h.ts) || en, cambios: cs, reservado: false });
      L.migra('Historial de preventivos', c, id);
    }
    L.migra('Preventivos', n, id);
  }
  D.pon(ruta.contador(AP), { incidencias: Math.max(...lista(o.incidencias.inc).map((i) => i.id as number)), preventivos: k, albaranes: lista(o.incidencias.albaranes).length });
  const resto = (tipo: string, ks: string[], motivo: string) => ks.forEach((x) => { L.lee(tipo, x); L.descarta(tipo, x, motivo); });
  resto('Cuentas de preventivos', Object.keys(o.preventivos.users ?? {}).map(idCorto), 'No se migran cuentas ni contraseñas: cada persona recibe una invitación');
  resto('Registro de copias de preventivos', Object.keys(o.preventivos.backupsHistorial ?? {}), 'Apuntes de copias antiguas, sin datos de trabajo');
  return S;
}

/* ---------- Reglas ---------- */
/** De varias reglas posibles, la que más se parece a las fechas que ya había. */
export function mejorRegla(rs: Regla[], fechas: Dia[]): Regla {
  const F = [...fechas].sort(), nota = (r: Regla) => { const s = new Set(veces(r, F[0]!, F.at(-1)!).map((v) => v.dia)); return F.filter((d) => s.has(d)).length; };
  return rs.map((r) => ({ r, n: nota(r) })).sort((a, b) => b.n - a.n)[0]!.r;
}
function series(T: Record<string, Tipo & { viejo: J }>, F: Map<string, Dia[]>, D: Destino, corte: Dia): SerieNueva[] {
  const l: SerieNueva[] = [], P: Record<string, number> = { MENSUAL: 1, TRIMESTRAL: 3, SEMESTRAL: 6, ANUAL: 12 };
  for (const [viejo, t] of Object.entries(T)) {
    const grupos = [...F].filter(([g]) => g.startsWith(`${viejo}|`)), aMano = grupos.filter(([g]) => !g.endsWith('|')), auto = grupos.find(([g]) => g.endsWith('|'))?.[1] ?? [], per = String(t.viejo.periodicidad), dw = t.viejo.dia_semana as number | undefined;
    const pon = (regla: Regla, fechas: Dia[], n = '', grupo = `${viejo}|`) => { const f = [...fechas].sort(); l.push({ id: `s-${idTipo(viejo).slice(3)}${n}`.slice(0, 48), ap: AP, tipo: t.id, regla, ancla: f[0]!, viejas: f.filter((d) => d > corte), antes: f.filter((d) => d <= corte), grupo }); };
    if (per === 'DIARIO') pon({ cada: 'semana', dias: [1, 2, 3, 4, 5] }, auto);
    else if (per === '3D_SEMANA') pon({ cada: 'semana', dias: [1, 3, 5] }, auto);
    else if (per === 'SEMANAL') pon({ cada: 'semana', dias: [dw!] }, auto);
    else if (aMano.length) {
      for (const [i, [g, fs]] of aMano.entries()) { const f = [...fs].sort(), dia = moda(f.map((d) => Number(d.slice(8)))), meses = distancia(f) ?? P[per] ?? 1; pon({ cada: 'mes', meses, dia }, f, i ? `-${i + 1}` : '', g); }
      if (auto.length) D.libro.mira('Dos planificaciones del mismo preventivo', t.nombre, `Se ha pasado la que se creó a mano (día ${moda(aMano[0]![1].map((d) => Number(d.slice(8))))}). La automática tenía ${auto.sort().join(', ')}`);
    } else if (auto.length) {
      const m = P[per] ?? 1, cand: Regla[] = [{ cada: 'mes', meses: m, dia: 1 }, ...[1, 2, 3, 4].flatMap((orden) => [1, 2].map((dSem) => ({ cada: 'mes' as const, meses: m, orden, diaSemana: dSem })))];
      pon(mejorRegla(cand, auto), auto);
    } else D.libro.mira('Tipo sin ninguna planificación', t.nombre, `Figura como ${per.toLowerCase()} y no tenía ninguna fecha puesta`);
  }
  return l;
}
const moda = (l: number[]): number => { const c = new Map<number, number>(); for (const n of l) c.set(n, (c.get(n) ?? 0) + 1); return [...c].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0]![0]; };
/** Meses entre una vez y la siguiente, si siempre son los mismos. */
function distancia(f: Dia[]): number | null { const m = f.map((d) => Number(d.slice(0, 4)) * 12 + Number(d.slice(5, 7))), s = moda(m.slice(1).map((x, i) => x - m[i]!).filter((x) => x > 0)); return [1, 2, 3, 4, 6, 12].includes(s) ? s : null; }
