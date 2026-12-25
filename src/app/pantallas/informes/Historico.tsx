import { collection, getDocs, query, where } from 'firebase/firestore';
import { useEffect, useMemo, useRef, useState } from 'react';
import { refDe } from '../../../comun/certificacion.ts';
import { diasEntre, enCorto, primerDia, sumaDias } from '../../../comun/fechas.ts';
import { aperturaDe, estaFuera, fotosDe, gastosDe } from '../../../comun/operaciones.ts';
import { MODULO, type Modulo } from '../../../comun/permisos.ts';
import type { Trabajo } from '../../../comun/tipos.ts';
import { db } from '../../firebase.ts';
import { usePorNumero } from '../../vivo.ts';
import { direccion } from '../../fotos.ts';
import { Ic } from '../../iconos.tsx';
import { logoBytes } from '../../logo.ts';
import { conoce, di, ficha, puedo, useEstado, type Vista } from '../../nucleo.ts';
import { Campo, HuecoPc, Kpis, Seg, Vacio } from '../../piezas.tsx';
import { abre } from '../../ruta.ts';
import { baja } from '../ficha/Documento.tsx';
import { fotosPdf, guardaPdf, marcado } from '../ficha/Pdf.tsx';
import { Barra, Buscador, Item, coincide } from '../comun.tsx';
import { CATEGORIAS } from '../ficha/FormTrabajo.tsx';

type F = 'todos' | 'hechos' | 'abiertos' | 'maximo' | 'menor' | 'material' | 'noaplica' | 'fuera' | 'baja';
const FI: Record<F, (t: Trabajo) => boolean> = { todos: () => true, hechos: (t) => t.estado === 'completado', abiertos: (t) => t.abierto, maximo: (t) => t.maximo, menor: (t) => t.menor, material: (t) => gastosDe(t).length > 0, noaplica: (t) => t.estado === 'noaplica', fuera: (t) => estaFuera(t), baja: () => true };
// Se recuerda al abrir una ficha y volver.
let previo: { ap: string; mod: Modulo; desde: string; hasta: string; f: F; q: string; cat: string } | null = null;
/** Abre el histórico con algo ya escrito en el buscador. */
export const buscaEnHistorico = (ap: string, mod: Modulo, q: string, hoy: string) => { previo = { ap, mod, desde: sumaDias(hoy, -365), hasta: hoy, f: 'todos', q, cat: '' }; };
/** Abre el histórico en este mes y en un módulo. */
export const mesActual = (ap: string, mod: Modulo, hoy: string) => { previo = { ap, mod, desde: primerDia(hoy.slice(0, 7)), hasta: hoy, f: 'todos', q: '', cat: '' }; };
const PAG = 60;

/** Lo abierto o cerrado entre dos fechas. Un número de aviso o de incidencia se busca en todo el histórico. */
export function Historico() {
  const s = useEstado(), mods = ficha(s)?.modulos ?? [], [x, pon] = useState(() => (previo?.ap === s.ap ? previo : { ap: s.ap, mod: mods[0]!, desde: primerDia(s.hoy.slice(0, 7)), hasta: s.hoy, f: 'todos' as F, q: '', cat: '' }));
  const [l, ponL] = useState<Trabajo[] | null | 'mal'>(null), [n, ponN] = useState(PAG), [va, ponVa] = useState(false), vez = useRef(0), malas = x.desde > x.hasta || diasEntre(x.desde, x.hasta) > 370;
  previo = x;
  const cambia = (c: Partial<typeof x>) => { ponN(PAG); pon({ ...x, ...c }); };
  useEffect(() => {
    if (malas || !x.mod) return;
    const yo = ++vez.current, r = collection(db, `aeropuertos/${s.ap}/trabajos`), m = where('modulo', '==', x.mod);
    ponL(null);
    // Las horas se guardan en hora universal: se pide un día más y se ajusta aquí.
    Promise.all([getDocs(query(r, m, where('cerrado', '>=', x.desde), where('cerrado', '<=', x.hasta))), getDocs(x.mod === 'incidencias' ? query(r, m, where('creado.en', '>=', sumaDias(x.desde, -1)), where('creado.en', '<=', sumaDias(x.hasta, 2))) : query(r, m, where('previsto', '>=', x.desde), where('previsto', '<=', x.hasta))), ...(x.mod === 'incidencias' ? [getDocs(query(r, m, where('apertura', '>=', x.desde), where('apertura', '<=', x.hasta)))] : [])])
      .then((d) => { if (vez.current === yo) ponL(d.every((k) => k.metadata.fromCache && k.empty) && !navigator.onLine ? 'mal' : [...new Map(d.flatMap((k) => k.docs.map((t) => [t.id, t.data() as Trabajo] as const))).values()].filter((t) => [t.cerrado, x.mod === 'incidencias' ? aperturaDe(t) : t.previsto].some((k) => k && k >= x.desde && k <= x.hasta))); }, () => { if (vez.current === yo) ponL('mal'); });
  }, [s.ap, x.mod, x.desde, x.hasta, malas]);
  const exacto = usePorNumero(x.q, x.mod ? [x.mod] : []);
  const T = useMemo(() => (Array.isArray(l) ? l : []).map((t) => ({ ...t, porEnviar: 0, rechazados: 0 }) as Vista), [l]);
  const B0 = x.q.trim() ? [...new Map([...exacto, ...T.filter((t) => coincide(t, x.q))].map((t) => [t.id, t])).values()] : T;
  // Una incidencia abierta en un mes y resuelta en otro sale en los dos, pero solo cuenta como completada en el segundo.
  const hecha = (t: Trabajo) => t.estado === 'completado' && (!inc || exacto.some((e) => e.id === t.id) || (t.cerrado! >= x.desde && t.cerrado! <= x.hasta));
  const G0 = x.cat ? B0.filter((t) => t.categoria === x.cat) : B0, G = G0.filter((t) => !t.baja), plan = puedo('planificar', s), inc = x.mod === 'incidencias', cats = [...new Set([...(inc ? CATEGORIAS : []), ...(x.cat ? [x.cat] : []), ...B0.map((t) => t.categoria).filter(Boolean)])].sort((a, b) => a.localeCompare(b, 'es'));
  const de = (f: F) => (f === 'baja' ? G0.filter((t) => !!t.baja) : G.filter(f === 'hechos' ? hecha : FI[f])), V = de(x.f).sort((a, b) => (b.cerrado ?? b.previsto).localeCompare(a.cerrado ?? a.previsto) || (b.numero ?? '').localeCompare(a.numero ?? '', 'es', { numeric: true })), k = (f: F) => de(f).length;
  const informeP = async () => {
    if (va) return;
    if (!V.length || x.f === 'baja') return di('No hay ninguno en esta lista', 'alerta');
    ponVa(true);
    try {
      const m = await import('../../../comun/documentos.ts');
      guardaPdf(await m.pdfPreventivos(V, `${enCorto(x.desde)} a ${enCorto(x.hasta)}`, fotosPdf, await marcado()), `${x.cat || MODULO[x.mod].nombre} ${x.desde} a ${x.hasta}`);
      di(`Informe con ${V.length} ${V.length === 1 ? 'trabajo' : 'trabajos'}`);
    } catch { di('No se ha podido crear el informe. Vuelve a intentarlo', 'alerta'); }
    ponVa(false);
  };
  const informe = async () => {
    const h = V.filter((t) => !t.baja && hecha(t)).sort((a, b) => a.completado!.dia.localeCompare(b.completado!.dia) || refDe(a).localeCompare(refDe(b)));
    if (va) return;
    if (!h.length) return di('No hay ninguna completada en esta lista', 'alerta');
    ponVa(true);
    let faltan = 0;
    try {
      const m = await import('../../../comun/documentos.ts');
      const b = await m.pdfEvidencias(h, `${enCorto(x.desde)} a ${enCorto(x.hasta)}`, s.aeropuertos[s.ap]?.nombre ?? s.ap, async (t) => (await Promise.all(fotosDe(t).slice(0, 5).map(async ([, f]) => {
        const u = await direccion(t.id, f.archivo), r = u ? await fetch(u).catch(() => null) : null;
        if (!r?.ok) { faltan++; return null; }
        return { tipo: f.tipo, bytes: new Uint8Array(await r.arrayBuffer()) };
      }))).filter((y) => y !== null), new Date().toISOString(), await logoBytes());
      baja(new Blob([b as BlobPart], { type: 'application/pdf' }), `Evidencias ${x.desde} a ${x.hasta}.pdf`);
      di(faltan ? `Informe descargado, pero faltan ${faltan} fotos que no se han podido leer` : `Informe con ${h.length} ${h.length === 1 ? 'incidencia' : 'incidencias'}`, faltan ? 'alerta' : 'ok');
    } catch { di('No se ha podido crear el informe. Vuelve a intentarlo', 'alerta'); }
    ponVa(false);
  };
  return (
    <><Barra t="Histórico"><Buscador v={x.q} pon={(q) => cambia({ q })} que="Buscar por número, aviso, trabajo o lugar" /><button className="b1" disabled={va || !Array.isArray(l)} onClick={() => void (inc ? informe() : informeP())}><Ic n="bajar" />{va ? 'Preparando' : 'Informe'}</button></Barra>
      <div className="zona-l">{mods.length > 1 && <Seg nombre="Módulo" v={x.mod} pon={(mod) => cambia({ mod, f: 'todos', cat: '' })} ops={mods.map((m) => [m, MODULO[m].nombre] as const)} />}
        <section className="caja panel rango"><Campo t="Desde">{(id) => <input id={id} type="date" value={x.desde} onChange={(e) => e.target.value && cambia({ desde: e.target.value })} />}</Campo><Campo t="Hasta">{(id) => <input id={id} type="date" value={x.hasta} onChange={(e) => e.target.value && cambia({ hasta: e.target.value })} />}</Campo><Campo t={inc ? 'Categoría' : 'Tipo'}>{(id) => <select id={id} value={x.cat} onChange={(e) => cambia({ cat: e.target.value })}><option value="">{inc ? 'Todas' : 'Todos'}</option>{cats.map((c) => <option key={c}>{c}</option>)}</select>}</Campo></section>
        {malas ? <Vacio i="plan" t="Revisa las fechas">La de inicio tiene que ser anterior a la de fin, con un año como máximo.</Vacio> : l === 'mal' ? <Vacio i="sinred" t="No se ha podido cargar" b="Volver a intentar" haz={() => cambia({ desde: x.desde, hasta: x.hasta })}>El histórico necesita conexión.</Vacio> : !l ? <HuecoPc /> : <>
          <section className="caja panel-v"><Kpis v={x.f} pon={(f) => cambia({ f })} l={[{ k: 'todos', n: k('todos'), t: 'Trabajos', c: 'sum' }, { k: 'hechos', n: k('hechos'), t: 'Completados', c: 'k-verde' }, { k: 'abiertos', n: k('abiertos'), t: 'Abiertos', c: 'k-ambar' }, ...(x.mod === 'incidencias' ? [{ k: 'maximo' as F, n: k('maximo'), t: 'MÁXIMO', c: 'k-gris' }, { k: 'menor' as F, n: k('menor'), t: 'Obra menor', c: 'k-gris' }, { k: 'material' as F, n: k('material'), t: 'Con material', c: 'k-gris' }] : [{ k: 'noaplica' as F, n: k('noaplica'), t: 'No aplica', c: 'k-gris' }, { k: 'fuera' as F, n: k('fuera'), t: 'Fuera límite', c: 'k-rojo' }]), ...(plan ? [{ k: 'baja' as F, n: k('baja'), t: 'De baja', c: 'k-gris' }] : [])]} /></section>
          <div className="gente-v suelta">{V.slice(0, n).map((t) => <Item key={t.id} t={t} sel={false} elige={() => { if (t.baja) conoce(t); abre(t.id); }} />)}
            {V.length > n && <button className="b2" onClick={() => ponN(n + PAG)}>Ver más ({V.length - n})</button>}
            {!V.length && <p className="nada">{G.length || B0.length ? 'Nada en este filtro.' : 'Nada entre esas fechas.'}</p>}</div></>}</div></>
  );
}
