// Informes › Histórico: lo abierto y lo cerrado, por días. Un número de aviso o de trabajo se busca en todo.
import { useEffect, useMemo, useRef, useState } from 'react';
import { conHora, diaDe, diasEntre, enCorto, enLargo, mesDe, primerDia, sumaDias, ultimoDia, type Dia } from '../../../comun/fechas.ts';
import { aperturaDe, estaFuera, gastosDe } from '../../../comun/operaciones.ts';
import type { Modulo } from '../../../comun/permisos.ts';
import { ANTERIOR, type Trabajo } from '../../../comun/tipos.ts';
import { Ic } from '../../iconos.tsx';
import { conoce, ficha, puedo, trabajoDeBaja, trabajos, useEstado, type Vista, vuelveACargar } from '../../nucleo.ts';
import { Busca, Campo, Casilla, cierraHoja, Hoja, Hueco, ListaLarga, Menu, Meses, Nadie, NoCoincide, Puestos, recuerda, Seg, situacion, tecnicosDe, useRecuerdo, Vacio } from '../../piezas.tsx';
import { abre } from '../../ruta.ts';
import { usePorNumero } from '../../vivo.ts';
import { coincide, usaOrden } from '../comun.tsx';
import { CATEGORIAS } from '../ficha/FormTrabajo.tsx';
import { Parcial, Trozos } from '../../piezas.tsx';
import { bajaInforme, cae, cerradoEn, enMes, leeHistorico, QUE, sinRedNoHay } from './historial.ts';

type F = '' | 'hechos' | 'abiertos' | 'maximo' | 'menor' | 'material' | 'noaplica' | 'fuera';
interface Mira { /** Vacío, todos */ mod: Modulo | ''; mes: string; /** Vacías, las del mes */ desde: Dia | ''; hasta: Dia | ''; f: F; baja: boolean; cat: string; q: string }
const FI: Record<Exclude<F, ''>, [nombre: string, si: (t: Trabajo) => boolean]> = { hechos: ['Completados', (t) => t.estado === 'completado'], abiertos: ['Abiertos', (t) => t.abierto], maximo: ['MÁXIMO', (t) => t.maximo], menor: ['Obra menor', (t) => t.menor], material: ['Con material', (t) => gastosDe(t).length > 0], noaplica: ['No aplica', (t) => t.estado === 'noaplica'], fuera: ['Fuera de límite', estaFuera] };
const DE_INC: F[] = ['maximo', 'menor', 'material'], DE_LO_DEMAS: F[] = ['noaplica', 'fuera'], LIMPIA = { desde: '', hasta: '', f: '', baja: false, cat: '', q: '' } as const, MALFECHAS = 'La de inicio tiene que ser anterior a la de fin, con un año como máximo';
/** Abre el histórico con algo ya escrito en el buscador. `mod` vacío, en todo lo que lleva la persona. */
export const buscaEnHistorico = (ap: string, mod: Modulo | '', q: string, hoy: Dia) => recuerda('historico', { ...LIMPIA, mod, mes: mesDe(hoy), desde: sumaDias(hoy, -365), hasta: hoy, q } satisfies Mira, ap);
/** Abre el histórico entre dos fechas y en un módulo. */
export const enHistorico = (ap: string, mod: Modulo, desde: Dia, hasta: Dia) => recuerda('historico', { ...LIMPIA, mod, mes: mesDe(hasta), desde, hasta } satisfies Mira, ap);
const delMes = (mes: string, hoy: Dia): [Dia, Dia] => [primerDia(mes), ultimoDia(mes) < hoy ? ultimoDia(mes) : hoy];

export function Historico() {
  const s = useEstado(), mods = ficha(s)?.modulos ?? [], act = mesDe(s.hoy), plan = puedo('planificar', s), [x, pon] = useRecuerdo<Mira>('historico', { ...LIMPIA, mod: '', mes: act }), M = x.mod && mods.includes(x.mod) ? [x.mod] : mods, [d0, d1] = delMes(x.mes, s.hoy), desde = x.desde || d0, hasta = x.hasta || d1, clave = [s.ap, M.join(), desde, hasta].join('|');
  const [d, ponD] = useState<{ k: string; l: Trabajo[] | 'mal'; parte: boolean } | null>(null), [otra, ponOtra] = useState(0), [va, ponVa] = useState(false), [filtra, ponFiltra] = useState(false), [menu, ponMenu] = useState<HTMLElement | null>(null), bInf = useRef<HTMLButtonElement>(null), cambia = (c: Partial<Mira>) => pon({ ...x, ...c });
  useEffect(() => {
    let vive = true;
    ponD(null);
    if (M.length) leeHistorico(s.ap, M, desde, hasta).then((r) => vive && ponD({ k: clave, ...r }), () => vive && ponD({ k: clave, l: 'mal', parte: false }));
    return () => { vive = false; };
  }, [clave, otra]);
  const listo = d?.k === clave ? d : null, l = listo && listo.l !== 'mal' ? listo.l : null, parte = !!listo?.parte, exacto = usePorNumero(x.q, M);
  // Lo leído, con lo que se acaba de crear, completar, dar de baja o recuperar aquí.
  const sabe = useRef<{ l: Trabajo[] | null; m: Map<string, Vista> }>({ l: null, m: new Map() }), T = useMemo(() => {
    if (!l) return [];
    if (sabe.current.l !== l) sabe.current = { l, m: new Map(l.map((t) => [t.id, { ...t, porEnviar: 0, rechazados: 0 } as Vista])) };
    const { m } = sabe.current;
    for (const t of trabajos(s)) if (M.includes(t.modulo)) m.set(t.id, t);
    for (const id of m.keys()) { const b = trabajoDeBaja(id); if (b) m.set(id, b); }
    return [...m.values()].filter((t) => cae(t, desde, hasta));
  }, [l, s.crudos, s.envios, s.confirmados]);
  const lejos = x.q.trim() ? exacto.filter((e) => !T.some((t) => t.id === e.id)) : [], B = x.q.trim() ? [...lejos, ...T.filter((t) => exacto.some((e) => e.id === t.id) || coincide(t, x.q))] : T;
  // Una incidencia abierta en un mes y resuelta en otro sale en los dos, pero solo cuenta como completada en el segundo.
  const pasa = (t: Vista, f: F, m: Pick<Mira, 'cat' | 'baja'>) => !!t.baja === m.baja && (!m.cat || t.categoria === m.cat) && (!f || (FI[f][1](t) && (f !== 'hechos' || t.modulo !== 'incidencias' || exacto.some((e) => e.id === t.id) || cerradoEn(t, desde, hasta))));
  const dia = (t: Trabajo) => (cerradoEn(t, desde, hasta) ? t.cerrado! : t.modulo === 'incidencias' ? aperturaDe(t) : t.previsto), fuera = new Set(lejos.map((t) => t.id)), en = (t: Trabajo) => t.completado?.en ?? '';
  const V = B.filter((t) => pasa(t, x.f, x)).map((t) => ({ t, g: fuera.has(t.id) ? '' : dia(t) })).sort((a, b) => Number(!!a.g) - Number(!!b.g) || b.g.localeCompare(a.g) || en(b.t).localeCompare(en(a.t)) || (b.t.numero ?? '').localeCompare(a.t.numero ?? '', 'es', { numeric: true }));
  usaOrden(V.map(({ t }) => t.id));
  // De lo que solo hay trozos no se dan cuentas: parecerían las del mes.
  const cerrados = T.filter((t) => !t.baja && cerradoEn(t, desde, hasta)).length, nota = parte ? 'Solo lo guardado' : l ? `${cerrados} ${cerrados === 1 ? 'cerrado' : 'cerrados'}` : ' ', suyas = !!(x.desde || x.hasta), quita = { f: '', baja: false, cat: '' } as const;
  const puestos: [string, () => void][] = [...(x.f ? [[FI[x.f][0], () => cambia({ f: '' })] as [string, () => void]] : []), ...(x.cat ? [[x.cat, () => cambia({ cat: '' })] as [string, () => void]] : []), ...(x.baja ? [['Dados de baja', () => cambia({ baja: false })] as [string, () => void]] : [])];
  const informe = async (mod: Modulo) => { if (va) return; ponVa(true); await bajaInforme(s.ap, mod, V.map(({ t }) => t).filter((t) => mod !== 'incidencias' || pasa(t, 'hechos', x)), desde, hasta, x.cat); ponVa(false); };
  const linea = (t: Vista, g: string) => {
    const [, c, e] = situacion(t, s.hoy, true), hecho = t.estado === 'completado', despues = hecho && !!g && !cerradoEn(t, desde, hasta), quien = !t.completado ? tecnicosDe(t) : t.completado.nombre === ANTERIOR ? 'Sin firmar' : t.completado.nombre;
    const r = t.baja ? [t.numero, `Lo dio de baja ${t.baja.nombre}`, t.baja.motivo] : t.estado === 'noaplica' ? [t.numero, t.motivo ? `No aplica: ${t.motivo}` : 'No aplica'] : [t.numero, estaFuera(t) && 'Fuera de límite', t.maximo && 'MÁXIMO', e !== 'Completado' && e !== 'Fuera de límite' && e, t.lugar, despues ? `Completada el ${enCorto(t.completado!.dia)}` : `${quien}${hecho && diaDe(t.completado!.en) === t.completado!.dia ? conHora(t.completado!.en, ', ') : ''}`];
    return <button type="button" data-k={t.id} className={`fa k-${t.baja ? 'gris' : c}`} onClick={() => { if (t.baja || fuera.has(t.id)) conoce(t); abre(t.id); }}><i /><span className="una"><b className="una">{t.titulo}</b>{hecho && !despues && !t.baja && <span className="sr">Completado. </span>}<Trozos l={[!g && enCorto(t.cerrado ?? t.previsto), ...r]} /></span><Ic n="der" /></button>;
  };
  return (
    <><div className={`herr pla inf${mods.length > 1 ? '' : ' an-uno'}`}>{mods.length > 1 && <Seg nombre="Qué se ve" v={M.length > 1 ? '' : M[0]!} pon={(mod) => cambia({ mod, f: '', cat: '' })} ops={[['', 'Todo'], ...mods.map((m) => [m, QUE[m][0]] as [Modulo, string])] as [Modulo | '', string][]} />}
      {suyas ? <div className="caja fecha an-fechas" role="group" aria-label="Fechas"><span className="cen"><b>{enCorto(desde)} a {enCorto(hasta)}</b><small>{nota}</small></span><button type="button" aria-label="Quitar estas fechas" onClick={() => cambia({ desde: '', hasta: '' })}><Ic n="x" /></button></div>
        : <Meses mes={x.mes} pon={(mes) => cambia({ mes })} max={act} hoy={s.hoy} nota={nota} />}
      <button type="button" ref={bInf} className="b2" aria-label="Informe" disabled={!l} aria-busy={va} onClick={() => va || (parte || !s.enLinea ? sinRedNoHay() : M.length > 1 ? ponMenu(bInf.current) : void informe(M[0]!))}><Ic n="bajar" /><span>{va ? 'Preparando' : 'Informe'}</span></button></div>
      <Busca hay={l ? V.length : undefined} v={x.q} pon={(q) => cambia({ q })} que="Buscar trabajo…" n={puestos.length} filtros={() => ponFiltra(true)} /><Puestos l={puestos} todo={() => cambia(quita)} />
      {listo?.l === 'mal' ? <Vacio mal i="sinred" t="No se ha podido cargar" b="Reintentar" haz={() => ponOtra(otra + 1)}>El histórico necesita conexión.</Vacio> : !l ? <Hueco altos={[30, 66, 66, 30, 66, 66, 66]} /> : <>
        {parte && <Parcial haz={() => { vuelveACargar(); ponOtra(otra + 1); }} />}
        {V.length ? <ListaLarga l={V} c="filas an-dias" nombre="Trabajos" clave={`${clave}|${x.f}|${x.cat}|${x.baja}|${x.q}`}>{({ t, g }, i) => <div key={t.id}>{(!i || V[i - 1]!.g !== g) && <h2 className="tit">{g ? `${enLargo(g)}${g.slice(0, 4) === s.hoy.slice(0, 4) ? '' : ` de ${g.slice(0, 4)}`}` : 'Fuera de estas fechas'}</h2>}{linea(t, g)}</div>}</ListaLarga>
          : puestos.length || x.q.trim() ? <NoCoincide uno="Ninguno" quita={() => cambia({ ...quita, q: '' })} /> : parte ? <Nadie>No hay nada guardado de estas fechas</Nadie> : <Vacio i="hora" t={suyas ? 'Nada entre esas fechas' : `Nada en ${enMes(x.mes, s.hoy)}`}>Prueba con otro mes o elige las fechas en Filtros.</Vacio>}</>}
      {menu && <Menu t="Informe de" junto={menu} cierra={() => ponMenu(null)} l={mods.map((m) => ({ t: QUE[m][0], i: QUE[m][1], haz: () => void informe(m) }))} />}
      {filtra && <Filtros x={x} desde={desde} hasta={hasta} M={M} B={l ? B : null} parte={parte} plan={plan} pasa={pasa} cierra={() => ponFiltra(false)} pon={(c) => { const [a, b] = delMes(x.mes, s.hoy); cambia(c.desde === a && c.hasta === b ? { ...c, desde: '', hasta: '' } : c); }} />}</>
  );
}
/** Los filtros, con cuántos hay de cada. Nada cambia detrás hasta pulsar «Ver». */
function Filtros({ x, desde, hasta, M, B, parte, plan, pasa, pon, cierra }: { x: Mira; desde: Dia; hasta: Dia; M: Modulo[]; B: Vista[] | null; /** Solo hay trozos: sin cuentas */ parte: boolean; plan: boolean; pasa: (t: Vista, f: F, m: Pick<Mira, 'cat' | 'baja'>) => boolean; pon: (c: Partial<Mira>) => void; cierra: () => void }) {
  const ini = { f: x.f, cat: x.cat, baja: x.baja, desde, hasta }, [d, ponD] = useState<typeof ini>(ini), inc = M.includes('incidencias'), solo = M.length === 1 && inc, igual = d.desde === desde && d.hasta === hasta && !!B && !parte, mal = !d.desde || !d.hasta || d.desde > d.hasta || diasEntre(d.desde, d.hasta) > 370, n = (f: F, m: Pick<Mira, 'cat' | 'baja'> = d) => (B ?? []).filter((t) => pasa(t, f, m)).length;
  const cats = [...new Set([...(inc ? CATEGORIAS : []), ...(x.cat ? [x.cat] : []), ...(B ?? []).map((t) => t.categoria).filter(Boolean)])].sort((a, b) => a.localeCompare(b, 'es')), F: F[] = ['', 'hechos', 'abiertos', ...(inc ? DE_INC : []), ...(solo ? [] : DE_LO_DEMAS)], puestos = Number(!!d.f) + Number(!!d.cat) + Number(d.baja), con = (t: string, k: number) => (igual ? `${t} (${k})` : t);
  return (
    <Hoja t="Filtros" c="auto" sub={puestos ? `${puestos} ${puestos === 1 ? 'filtro puesto' : 'filtros puestos'}` : 'Ninguno puesto'} cierra={cierra} pie={<><button type="button" className="b2" onClick={() => ponD({ ...ini, f: '', cat: '', baja: false })}>Limpiar</button><button type="button" className="b1" disabled={mal} onClick={() => { pon(d); cierraHoja(); }}>{igual ? `Ver ${n(d.f)}` : 'Ver'}</button></>}>
      <div className="filas junta"><div className="par">{([['desde', 'Desde'], ['hasta', 'Hasta']] as const).map(([k, t]) => <Campo key={k} t={t}>{(id) => <input id={id} type="date" aria-invalid={mal} value={d[k]} onChange={(e) => ponD({ ...d, [k]: e.target.value })} />}</Campo>)}</div>{mal && <p className="falla" role="alert"><Ic n="alerta" />{MALFECHAS}</p>}
        <Campo t={solo ? 'Categoría' : inc ? 'Categoría o tipo' : 'Tipo'}>{(id) => <select id={id} value={d.cat} onChange={(e) => ponD({ ...d, cat: e.target.value })}><option value="">{solo ? 'Todas' : 'Todos'}</option>{cats.map((c) => <option key={c} value={c}>{con(c, n(d.f, { ...d, cat: c }))}</option>)}</select>}</Campo>
        <Campo t="Situación">{(id) => <select id={id} value={d.f} onChange={(e) => ponD({ ...d, f: e.target.value as F })}>{F.map((f) => <option key={f} value={f}>{con(f ? FI[f][0] : 'Todas', n(f))}</option>)}</select>}</Campo>
        {plan && <Casilla t="Dados de baja" s={igual ? `${n('', { cat: d.cat, baja: true })} en estas fechas. Se abren para recuperarlos` : 'Se abren para recuperarlos'} on={d.baja} pon={(baja) => ponD({ ...d, baja })} />}</div>
    </Hoja>
  );
}
