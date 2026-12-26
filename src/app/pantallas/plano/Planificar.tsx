// Planificar un día desde el plano: se eligen las zonas, el día y quién va, y se asignan de una vez.
import { useMemo, useState } from 'react';
import { enLargo, relativo, sumaDias, type Dia } from '../../../comun/fechas.ts';
import { cifraZ, NIVEL, situa, type Zona } from '../../../comun/vegetacion.ts';
import { Ic } from '../../iconos.tsx';
import { conoce, di, ficha, opera, trabajos, useEstado, type Vista } from '../../nucleo.ts';
import { Ava, Campo, capaCierra, cierraHoja, Elegidos, Hoja, Hueco, ListaLarga, Marcada, Nota, Radios, Trozos } from '../../piezas.tsx';
import { abre } from '../../ruta.ts';
import { puede } from '../../../comun/permisos.ts';
import { cuentaEn, sigueEn } from '../../../comun/plan.ts';
import { usePrevistos } from '../../vivo.ts';
import { diHecho } from '../estados.tsx';
import { useDia } from '../planificacion/Dia.tsx';
import { cuantos, cuantosSiguen, deshazTodo, type Hecho } from '../planificacion/Mando.tsx';
import { conHecho } from './labor.ts';
import { CuandoOtro, luego, ponEnDia, useDeOtroDia, YaPuesta } from './OtroDia.tsx';

type Gente = Record<string, string>;
const diaCorto = (d: Dia) => { const [w, n] = enLargo(d).split(' '); return `${w!.slice(0, 3)} ${n}`; };
const con = (a: ReadonlySet<string>, k: string, si: boolean) => { const x = new Set(a); if (si) x.add(k); else x.delete(k); return x; };
const NADA: ReadonlySet<string> = new Set();
/** «3 zonas y 1 tramo»: un vallado no es una zona. */
const deClases = (l: Pick<Zona, 'clase'>[]) => { const v = l.filter((z) => z.clase === 'vallado').length, a = l.length - v; return [a > 0 && cuantos(a, 'zona'), v > 0 && cuantos(v, 'tramo')].filter(Boolean).join(' y '); };

/** Lo elegido y lo que ya estaba puesto ese día. Nada se guarda hasta «Asignar». */
export function usaReparto(Z: Zona[], on: boolean, ini: Dia) {
  const s = useEstado(), [dia, ponDia0] = useState(ini), [tec, ponTec] = useState<Gente | null>(null), [mas, ponMas] = useState(NADA), [menos, ponMenos] = useState(NADA), [va, ponVa] = useState(false), T = trabajos(s), d = useDia(on ? dia : s.hoy), l = d.l ?? T, O = useDeOtroDia(dia, on), [ofrece, ponOfrece] = useState<Zona | null>(null), [pasan, ponPasan] = useState(NADA);
  // Las dos semanas que vienen ya están en el aparato. Más allá hay que leer antes lo que ese día tiene puesto.
  const lee = !d.l && !d.mal && dia > sumaDias(s.hoy, 14);
  const puestos = useMemo(() => new Map(l.filter((t) => t.zonaId && t.previsto === dia && (t.labor === 'desbroce' || t.labor === 'corte') && t.estado !== 'noaplica' && !t.baja).map((t) => [t.zonaId!, t])), [l, dia]);
  const marcadas = useMemo(() => new Set([...[...puestos.keys()].filter((k) => !menos.has(k)), ...mas]), [puestos, mas, menos]);
  const nuevas = Z.filter((z) => mas.has(z.id) && !puestos.has(z.id)), fuera = [...puestos].filter(([k]) => menos.has(k)).map(([, t]) => t);
  // Quien ya tenía a alguien se queda como está: lo elegido aquí es para lo nuevo y lo que estaba por repartir.
  const otros = tec && Object.keys(tec).length ? [...puestos].filter(([k, t]) => !menos.has(k) && !conHecho(t) && !Object.keys(t.tecnicos).length).map(([, t]) => t) : [];
  const limpia = () => { ponMas(NADA); ponMenos(NADA); ponPasan(NADA); ponTec(null); ponDia0(s.hoy); };
  /** `pasa`: ya se ha dicho si lo que hay otro día se pasa a este o se queda donde está. */
  const toca = (z: Zona, pasa?: boolean) => {
    if (z.clase === 'senal' || va || O.espera) return;
    const t = puestos.get(z.id);
    if (!marcadas.has(z.id)) {
      if (t) return ponMenos(con(menos, z.id, false));
      if (pasa === undefined && O.otros.has(z.id)) return ponOfrece(z);
      ponPasan(con(pasan, z.id, !!pasa)); ponMas(con(mas, z.id, true)); return;
    }
    if (t && conHecho(t)) return di(`${z.codigo} ya tiene trabajo hecho ese día`, 'alerta', { nombre: 'Abrir', haz: () => abre(t.id) });
    ponMas(con(mas, z.id, false));
    if (t) ponMenos(con(menos, z.id, true));
  };
  const asigna = async (): Promise<boolean> => {
    ponVa(true);
    const vuelve: Hecho[] = [], total = nuevas.length + fuera.length + otros.length;
    for (const z of nuevas) { const f = await ponEnDia(z, dia, tec ?? {}, pasan.has(z.id) ? O.otros.get(z.id) : undefined, s.ap); if (f) vuelve.push(f); }
    for (const t of fuera) { conoce(t); const op = await opera('baja', t.id, { motivo: 'Quitado de la planificación' }); if (op) vuelve.push({ id: t.id, op, vuelve: () => opera('recuperar', t.id, {}) }); }
    for (const t of otros) { conoce(t); const op = await opera('editar', t.id, { cambios: { tecnicos: tec! }, antes: { tecnicos: t.tecnicos } }); if (op) vuelve.push({ id: t.id, op, vuelve: () => opera('editar', t.id, { cambios: { tecnicos: t.tecnicos }, antes: { tecnicos: tec! } }) }); }
    ponVa(false);
    if (vuelve.length < total) return false;
    const n = nuevas.length + otros.length, quien = tec && Object.values(tec).join(' y '), cuando = relativo(dia, s.hoy).toLowerCase(), de = (l: Vista[]) => l.flatMap((t) => Z.find((z) => z.id === t.zonaId) ?? []), F = de(fuera);
    diHecho(n ? `${deClases([...nuevas, ...de(otros)])} para ${cuando.replace(/^(?=\d)/, 'el ')}${quien ? `, ${quien}` : ''}${F.length ? `. Fuera, ${deClases(F)}` : ''}` : `${deClases(F)} ${F.some((z) => z.clase === 'vallado') ? 'quitado' : 'quitada'}${F.length === 1 ? '' : 's'}`, 'ok', { nombre: 'Deshacer', que: deClases([...nuevas, ...de(otros), ...F]), haz: () => void deshazTodo(vuelve) });
    limpia();
    return true;
  };
  return { dia, ponDia: (d: Dia) => { ponMenos(NADA); ponDia0(d); }, tec, ponTec, marcadas, toca, asigna, limpia, puestos, O, ofrece, ponOfrece, va: va || lee || O.espera, n: nuevas.length + fuera.length + otros.length };
}
export type Reparto = ReturnType<typeof usaReparto>;

/** Lo mismo que tocar en el plano, por orden de urgencia y, al final, lo que ya está puesto otro día. `busca`: al marcar una, el plano va a ella. */
export function LoQueToca({ Z, r, busca }: { Z: Zona[]; r: Reparto; busca: (id: string) => void }) {
  const s = useEstado(), { otros, espera, solo } = r.O, otro = (z: Zona) => (r.puestos.has(z.id) ? undefined : otros.get(z.id)), l = useMemo(() => Z.filter((z) => z.clase !== 'senal').sort((a, b) => Number(luego(otro(a), s.hoy)) - Number(luego(otro(b), s.hoy)) || situa(b, s.hoy, s.cfgVeg).peso - situa(a, s.hoy, s.cfgVeg).peso || a.codigo.localeCompare(b.codigo, 'es', { numeric: true })), [Z, s.hoy, s.cfgVeg, otros, r.puestos]);
  const Una = (z: Zona) => { const n = NIVEL[situa(z, s.hoy, s.cfgVeg).nivel], on = r.marcadas.has(z.id), o = otro(z); return <button type="button" key={z.id} className="opt" role="checkbox" aria-checked={on} onClick={() => { r.toca(z); if (!on) busca(z.id); }}><Marcada on={on} /><span><b className="dosl">{z.codigo} {z.nombre}</b><Trozos l={[o && <CuandoOtro t={o} va={z.clase === 'vallado'} hoy={s.hoy} />, <span className={`t-${n.c}`}>{n.nombre}</span>, cifraZ(z, z.medida)]} /></span></button>; };
  return <aside className="caja toca" aria-label="Lo que toca antes"><h2>Lo que toca antes</h2>{solo && <Nota i="info">Solo se sabe lo que hay puesto en este aparato</Nota>}<div className="rueda">{espera ? <Hueco altos={Array(6).fill(76)} /> : <ListaLarga l={l} paso={12} mas={60} c="filas">{Una}</ListaLarga>}</div></aside>;
}
/** Cuánto se lleva elegido, para qué día y con quién. */
export function BarraReparto({ Z, r, cierra }: { Z: Zona[]; r: Reparto; cierra: () => void }) {
  const [ver, ponVer] = useState<'dia' | 'tec' | null>(null), P = Z.filter((z) => r.marcadas.has(z.id)), A = P.filter((z) => z.clase === 'area'), V = P.filter((z) => z.clase === 'vallado'), suma = (l: Zona[]) => (l[0] ? cifraZ(l[0], l.reduce((a, z) => a + z.medida, 0)).replace(' ', '\u00A0') : '');
  const cuantas = deClases(P), quien = r.tec && (Object.values(r.tec).map((n) => n.split(' ')[0]).join(', ') || 'Sin técnico');
  return (
    <><p className="sr" role="status">{P.length ? `${cuantas}, ${[suma(A), suma(V)].filter(Boolean).join(' y ')}` : 'Ninguna zona elegida'}</p><Elegidos t={P.length ? `${cuantas} · ${[suma(A), suma(V)].filter(Boolean).join(' y ')}` : 'Toca las zonas'} fuera={() => { r.limpia(); cierra(); }} n={3}>
      <button type="button" className="b2" aria-label={`Día: ${enLargo(r.dia)}`} onClick={() => ponVer('dia')}><Ic n="plan" />{diaCorto(r.dia)}</button>
      <button type="button" className="b2" aria-label={`Técnico: ${quien || 'sin elegir'}`} onClick={() => ponVer('tec')}><Ic n="persona" /><span className="una">{quien || 'Técnico'}</span></button>
      <button type="button" className="b1" disabled={!r.n || r.va} onClick={() => void r.asigna().then((ok) => ok && cierra())}><Ic n="ok" />Asignar</button></Elegidos>
      {r.ofrece && r.O.otros.has(r.ofrece.id) && <YaPuesta z={r.ofrece} t={r.O.otros.get(r.ofrece.id)!} dia={r.dia} elige={(pasa) => r.toca(r.ofrece!, pasa)} cierra={() => r.ponOfrece(null)} />}
      {ver === 'dia' && <QueDia v={r.dia} pon={r.ponDia} cierra={() => ponVer(null)} />}
      {ver === 'tec' && <Quien v={r.tec} n={cuantas} dia={r.dia} pon={r.ponTec} cierra={() => ponVer(null)} />}</>
  );
}
/** Qué tiene ya cada día, de todos los módulos. Hasta que se ha leído, y sin conexión, no se dice nada: «Libre» sería mentira. */
function QueDia({ v, pon, cierra }: { v: Dia; pon: (d: Dia) => void; cierra: () => void }) {
  const s = useEstado(), L = Array.from({ length: 7 }, (_, i) => sumaDias(s.hoy, i)), p = usePrevistos(ficha(s)?.modulos ?? [], s.hoy, L[6]!, true), T = p.d && [...new Map([...trabajos(s), ...p.d].map((t) => [t.id, t])).values()], [d, ponD] = useState(v), [otro, ponOtro] = useState(!L.includes(v));
  return (
    <Hoja t="¿Para qué día?" c="auto" cierra={cierra} pie={<><button type="button" className="b2" onClick={() => capaCierra()}>Cancelar</button><button type="button" className="b1" disabled={!d} onClick={() => { pon(d); cierraHoja(); }}>{d ? `El ${enLargo(d).toLowerCase().split(' ').slice(0, 2).join(' ')}` : 'Elige un día'}</button></>}>
      <Radios nombre="Día" c="dias-z">{L.map((x, i) => { const on = !otro && x === d, n = T?.filter((y) => cuentaEn(y) === x).length, k = T?.filter((y) => sigueEn(y, x)).length, t = enLargo(x).split(' de ')[0]!; return <button type="button" key={x} className="opt" role="radio" aria-checked={on} onClick={() => { ponOtro(false); ponD(x); }}><b>{i < 2 ? `${relativo(x, s.hoy)}, ${t.toLowerCase()}` : t}</b><em>{n === undefined ? '' : n ? cuantos(n) : k ? cuantosSiguen(k) : 'Libre'}</em><Marcada on={on} r /></button>; })}
        <button type="button" className="opt" role="radio" aria-checked={otro} onClick={() => ponOtro(true)}><b>Otro día</b><em /><Marcada on={otro} r /></button></Radios>
      {otro && <Campo t="Fecha">{(id) => <input id={id} type="date" autoFocus value={d} onChange={(e) => ponD(e.target.value)} />}</Campo>}
    </Hoja>
  );
}
function Quien({ v, n, dia, pon, cierra }: { v: Gente | null; n: string; dia: Dia; pon: (v: Gente) => void; cierra: () => void }) {
  const s = useEstado(), { l } = useDia(dia), [e, ponE] = useState(v ? Object.keys(v)[0] ?? '' : ''), cuando = dia === s.hoy ? 'hoy' : 'ese día';
  const lleva = (uid: string) => { if (!l) return '\u00A0'; const n = l.filter((t) => cuentaEn(t) === dia && (t.completado ? t.completado.por === uid : uid in t.tecnicos)).length, k = l.filter((t) => sigueEn(t, dia) && uid in t.tecnicos).length; return [n > 0 && `${cuantos(n)} ${cuando}`, k > 0 && `${n ? 'sigue' : 'Sigue'} con ${k === 1 ? 'uno' : k} de varios días`].filter(Boolean).join(' · ') || `Libre ${cuando}`; };
  const G = s.equipo.filter((p) => p.activo && p.modulos.includes('vegetacion') && puede(p, 'trabajar') && p.perfil === 'tecnico'), L = [...G.map((p) => ({ uid: p.uid, nombre: p.nombre, s: lleva(p.uid) })), { uid: '', nombre: 'Sin técnico', s: 'Queda por repartir' }];
  return (
    <Hoja t="¿Quién lo hace?" c="auto" sub={`${n && `${n} · `}${enLargo(dia)}`} cierra={cierra} pie={<><button type="button" className="b2" onClick={() => capaCierra()}>Cancelar</button><button type="button" className="b1" onClick={() => { const p = G.find((x) => x.uid === e); pon(p ? { [p.uid]: p.nombre } : {}); cierraHoja(); }}>Poner</button></>}>
      <Radios nombre="Técnico">{L.map((p) => <button type="button" key={p.uid} className="opt" role="radio" aria-checked={p.uid === e} onClick={() => ponE(p.uid)}><Ava n={p.uid ? p.nombre : '?'} c={p.uid ? 'p' : 'p sin'} /><span className="una"><b className="una">{p.nombre}</b><small className="una">{p.s}</small></span><Marcada on={p.uid === e} r /></button>)}</Radios>
    </Hoja>
  );
}
