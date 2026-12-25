// La hoja de un día: todo lo que hay que cubrir, por apartados.
import { useMemo, useState, type ReactNode } from 'react';
import { diaSemana, enCorto, enLargo, sumaDias, type Dia } from '../../comun/fechas.ts';
import type { Modulo } from '../../comun/permisos.ts';
import { agrupa, corto, cuentaDe, desdeCuando, diaCerrado, hojaDe, quienDe, SECCION, type Grupo, type Seccion } from '../../comun/plan.ts';
import { DIAS } from '../../comun/series.ts';
import { cifraZ, CLASE_Z, NIVEL, situa, type Zona } from '../../comun/vegetacion.ts';
import { Ic, Tile, type Icono } from '../iconos.tsx';
import { di, ficha, opera, puedo, trabajos, useEstado, zonas, type Vista } from '../nucleo.ts';
import { Est, Hoja, HuecoPc, llano, oficio, Pil, situacion, Vacio } from '../piezas.tsx';
import { abre, ve } from '../ruta.ts';
import { usePrevistos } from '../vivo.ts';
import { FormTrabajo, type Clase } from './FormTrabajo.tsx';
import { useFestivos } from './Series.tsx';
import { empieza, laborDe } from './Zonas.tsx';

export const ICONO_S: Record<Seccion, Icono> = { extra: 'rayo', preventivos: 'plan', incidencias: 'lista', avisos: 'campana', mensual: 'regla', diario: 'limpio', desbroce: 'verde', vallado: 'puerta', puntual: 'obra', parte: 'foto' };
const NADA: Record<Seccion, string> = { extra: '', preventivos: 'Ningún preventivo este día', incidencias: 'Ninguna en marcha', diario: 'Nada en el checklist', desbroce: 'Ninguna zona asignada', avisos: 'Ningún aviso pendiente', vallado: 'Ningún tramo asignado', mensual: 'Este mes no hay control RGS03 previsto', parte: 'Sin fotos del parte de trabajos', puntual: 'Ninguna actuación' };
const MAS: Record<Seccion, [string, Partial<{ mod: Modulo; clase: Clase }>]> = { extra: ['Extraordinaria', { mod: 'vegetacion', clase: 'extra' }], preventivos: ['Preventivo', { mod: 'preventivos' }], incidencias: ['Incidencia', { mod: 'incidencias' }], diario: ['Tarea', { mod: 'limpieza', clase: 'tipo' }], desbroce: ['Zona', {}], avisos: ['Aviso', { clase: 'aviso' }], vallado: ['Tramo', {}], mensual: ['Control', { mod: 'vegetacion', clase: 'tipo' }], parte: ['Fotos', { mod: 'vegetacion', clase: 'tipo' }], puntual: ['Actuación', { mod: 'vegetacion', clase: 'actuacion' }] };

/** Lo que se dice de un trabajo en una línea, sin huecos rellenados con «sin». */
export function detalle(t: Vista, hoy: Dia, conDia = false): string {
  const q = quienDe(t), p = t.pasada;
  return [conDia || (t.abierto && !t.sinFecha && (t.hasta || t.previsto) < hoy) ? enCorto(t.previsto).slice(0, 5) : t.abierto && t.hora, t.lugar, p && t.zonaId ? `${Math.round((p.m2 / (p.total || 1)) * 100)} %, ${cifraZ({ clase: t.labor === 'corte' ? 'vallado' : 'area' }, p.m2)}` : '', q || (t.abierto && t.modulo === 'incidencias' ? 'Sin técnico' : '')].filter(Boolean).join(' · ');
}
/** `fecha`: en la lista de un mismo mantenimiento lo que distingue una fila de otra es el día, no el nombre. */
export function Fila({ t, conDia, fecha }: { t: Vista; conDia?: boolean; fecha?: boolean }) {
  const s = useEstado(), e = situacion(t, s.hoy, true), dia = diaCerrado(t), d = fecha ? [t.lugar, quienDe(t)].filter(Boolean).join(' · ') : detalle(t, s.hoy, conDia);
  return <button className={`fila b-${e[1]}`} data-k={t.id} onClick={() => abre(t.id)}><Tile n={t.abierto ? oficio(t) : t.estado === 'noaplica' ? 'x' : 'ok'} c="p" /><span><strong>{!fecha ? (conDia ? t.titulo : corto(t)) : `${DIAS[diaSemana(dia) - 1]} ${enCorto(dia).slice(0, dia.slice(0, 4) === s.hoy.slice(0, 4) ? 5 : 10)}`}</strong>{d && <small>{d}</small>}</span><Est s={e} /></button>;
}
/** Lo que quedó sin hacer, junto por clase. Abre la lista de días. */
export function FilaGrupo({ g, haz }: { g: Grupo<Vista>; haz: (g: Grupo<Vista>) => void }) {
  const n = g.l.length, solo = g.l[0]!;
  return n === 1 ? <Fila t={solo} conDia /> : <button className="fila b-rojo" onClick={() => haz(g)}><Tile n={oficio(solo)} c="p" /><span><strong>{g.t}</strong><small>Desde el {enCorto(desdeCuando(g.l)).slice(0, 5)}</small></span><Pil c="rojo">{n} días</Pil></button>;
}
export const HojaGrupo = ({ g, cierra }: { g: Grupo<Vista>; cierra: () => void }) => <Hoja t={g.t} sub={`${g.l.length} sin hacer`} cierra={cierra}><div className="filas-h">{g.l.map((t) => <Fila key={t.id} t={t} fecha />)}</div></Hoja>;

/** Cabeza y filas de un apartado. */
export const Cuadro = ({ i, t, n, mas, haz, ancho, children }: { i: Icono; t: string; n?: ReactNode; mas?: string; haz?: () => void; ancho?: boolean; children: ReactNode }) => (
  <section className={`tar aparta ${ancho ? 'ancho' : ''}`} aria-label={t}><header><Tile n={i} /><h2>{t}</h2>{n !== undefined && <b>{n}</b>}{haz && <button className="b2" onClick={haz} aria-label={`Añadir en ${t}: ${mas}`}><Ic n="mas" /><span>{mas}</span></button>}</header><div>{children}</div></section>
);
/** Los trabajos que cuentan ese día. Lo de hoy ya está en el móvil; lo demás se pide. */
export function useDia(d: Dia): { l: Vista[] | null; mal: boolean } {
  const s = useEstado(), hoy = d === s.hoy, v = usePrevistos(ficha(s)?.modulos ?? [], hoy ? null : d, d, true), T = trabajos(s);
  return useMemo(() => (hoy ? { l: s.carga === 'cargando' ? null : T, mal: s.carga === 'error' && !T.length } : { l: v.d && [...new Map([...T, ...v.d].map((t) => [t.id, t])).values()], mal: v.mal }), [hoy, T, v.d, v.mal, s.carga]);
}
export const Dias = ({ dia, hoy, pon }: { dia: Dia; hoy: Dia; pon: (d: Dia) => void }) => (
  <div className="meses" role="group" aria-label="Día"><button aria-label="Día anterior" onClick={() => pon(sumaDias(dia, -1))}><Ic n="izq" /></button><button className="cen" aria-live="polite" title="Volver a hoy" onClick={() => pon(hoy)}><b>{dia === hoy ? 'Hoy' : dia === sumaDias(hoy, 1) ? 'Mañana' : dia === sumaDias(hoy, -1) ? 'Ayer' : enCorto(dia).slice(0, 5)}</b></button><button aria-label="Día siguiente" onClick={() => pon(sumaDias(dia, 1))}><Ic n="der" /></button></div>
);
export const Avance = ({ n, de }: { n: number; de: number }) => <><i className="via" role="img" aria-label={`${n} de ${de} hechos`}><i style={{ width: `${de ? (n / de) * 100 : 0}%` }} /></i><b className="num">{n} de {de}</b></>;

export function HojaDia({ dia }: { dia: Dia }) {
  const s = useEstado(), { l, mal } = useDia(dia), mods = ficha(s)?.modulos ?? [], plan = puedo('planificar', s), fest = useFestivos()?.dias[dia], [crea, ponCrea] = useState<Seccion | null>(null), [pone, ponPone] = useState<'area' | 'vallado' | null>(null), [g, ponG] = useState<Grupo<Vista> | null>(null);
  if (mal) return <Vacio i="sinred" t="No se ha podido cargar" b="Volver a intentar" haz={() => location.reload()}>La planificación de ese día necesita conexión.</Vacio>;
  if (!l) return <HuecoPc />;
  const h = hojaDe(l, dia, s.hoy, mods), sueltas = mods.includes('incidencias') && dia === s.hoy ? l.filter((t) => t.modulo === 'incidencias' && t.abierto && t.sinFecha && t.estado !== 'curso').length : 0, G = agrupa(h.tarde), actual = g && G.find((x) => x.k === g.k);
  const mas = (k: Seccion) => (k === 'desbroce' ? ponPone('area') : k === 'vallado' ? ponPone('vallado') : ponCrea(k));
  return (
    <><section className="tar cabeza-d"><h2>{enLargo(dia)}{(fest || diaSemana(dia) > 5) && <small>{fest || 'Fin de semana'}</small>}</h2><Avance n={h.hechos} de={h.total} /></section>
      <div className="cuadros">{h.secciones.map(({ k, l: L, hechos, total }) => <Cuadro key={k} i={ICONO_S[k]} t={SECCION[k]} n={L.length ? cuentaDe(k, { l: L, hechos, total }) : undefined} ancho={k === 'extra'} {...(plan && { mas: MAS[k][0], haz: () => mas(k) })}>
        {L.map((t) => <Fila key={t.id} t={t} />)}{!L.length && <p className="nadie">{NADA[k]}</p>}
        {k === 'incidencias' && sueltas > 0 && <button className="fila mas-f" onClick={() => ve('incidencias')}><Tile n="lista" c="p" /><span><strong>{sueltas === 1 ? 'Otra abierta sin día puesto' : `Otras ${sueltas} abiertas sin día puesto`}</strong></span><Ic n="der" /></button>}</Cuadro>)}
        {G.length > 0 && <Cuadro i="alerta" t="Quedó sin hacer" n={h.tarde.length} ancho>{G.map((x) => <FilaGrupo key={x.k} g={x} haz={ponG} />)}</Cuadro>}</div>
      {crea && <FormTrabajo dia={dia} {...MAS[crea][1]} cierra={() => ponCrea(null)} />}
      {pone && <PonZonas clase={pone} dia={dia} l={l} cierra={() => ponPone(null)} />}
      {actual && <HojaGrupo g={actual} cierra={() => ponG(null)} />}</>
  );
}

/** Elegir qué zonas se hacen un día. Primero las que más falta hacen. */
function PonZonas({ clase, dia, l, cierra }: { clase: 'area' | 'vallado'; dia: Dia; l: Vista[]; cierra: () => void }) {
  const s = useEstado(), [q, ponQ] = useState(''), [va, ponVa] = useState(''), Z = (zonas(s) ?? []).filter((z) => z.clase === clase), labor = clase === 'area' ? 'desbroce' : 'corte';
  const puestos = new Map(l.filter((t) => t.zonaId && t.labor === labor && t.previsto === dia && t.estado !== 'noaplica' && !t.baja).map((t) => [t.zonaId!, t]));
  // El orden se queda como estaba al abrir: si no, las filas saltarían al tocarlas.
  const [orden] = useState(() => new Map([...Z].sort((a, b) => situa(b, s.hoy, s.cfgVeg).peso - situa(a, s.hoy, s.cfgVeg).peso || a.codigo.localeCompare(b.codigo, 'es', { numeric: true })).map((z, i) => [z.id, i])));
  const V = Z.filter((z) => !q.trim() || llano(`${z.codigo} ${z.nombre}`).includes(llano(q.trim()))).sort((a, b) => (orden.get(a.id) ?? 999) - (orden.get(b.id) ?? 999)), suma = Z.filter((z) => puestos.has(z.id)).reduce((a, z) => a + z.medida, 0);
  const toca = async (z: Zona) => {
    if (va) return;
    ponVa(z.id);
    const t = puestos.get(z.id);
    if (!t) await empieza(z, laborDe(z), dia, true);
    else if (!t.abierto || Object.keys(t.fotos).length || t.pasada) di(`${z.codigo} ya tiene trabajo hecho ese día`, 'alerta');
    else await opera('baja', t.id, { motivo: 'Quitado de la planificación' });
    ponVa('');
  };
  return (
    <Hoja t={clase === 'area' ? 'Zonas para desbrozar' : 'Tramos de vallado'} sub={enLargo(dia)} cierra={cierra} pie={<div className="dos"><button className="b2" onClick={() => { sessionStorage.setItem('plano-dia', dia); ve('mapa'); }}><Ic n="mapa" />En el plano</button><button className="b1" onClick={() => document.querySelector<HTMLElement>('.ficha .red')?.click()}><Ic n="ok" />{puestos.size ? `Listo, ${puestos.size}` : 'Listo'}</button></div>}>
      <p className="que pone-t" aria-live="polite">{puestos.size ? `${puestos.size} ${clase === 'area' ? (puestos.size === 1 ? 'zona' : 'zonas') : puestos.size === 1 ? 'tramo' : 'tramos'}, ${cifraZ({ clase }, suma)}` : 'Toca para poner o quitar. Arriba, lo que más falta hace.'}</p>
      <label className="bus tar"><Ic n="buscar" /><input type="search" placeholder="Código o nombre" aria-label={`Buscar ${CLASE_Z[clase].nombre.toLowerCase()}`} value={q} onChange={(e) => ponQ(e.target.value)} /></label>
      <div className="filas-h">{V.map((z) => { const x = situa(z, s.hoy, s.cfgVeg), si = puestos.has(z.id); return <button key={z.id} className="fila pone" aria-pressed={si} onClick={() => void toca(z)}><Tile n={si ? 'ok' : 'mas'} c={si ? '' : 'p'} /><span><strong>{z.codigo} {z.nombre}</strong><small>{x.motivos[0] ?? 'Sin datos'}</small></span><Pil c={NIVEL[x.nivel].c}>{NIVEL[x.nivel].nombre}</Pil></button>; })}{!V.length && <p className="nadie">Ninguna coincide.</p>}</div>
    </Hoja>
  );
}
