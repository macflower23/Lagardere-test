// Qué requiere atención hoy en el aeropuerto elegido. Lo del otro no sale aquí.
import { useState } from 'react';
import { where } from 'firebase/firestore';
import { diaSemana, enLargo, lunesDe, mesDe, nombreMes, sumaDias, type Dia } from '../../comun/fechas.ts';
import { mesDeCobro, mesMas, type Certificacion } from '../../comun/certificacion.ts';
import type { Importe } from '../../comun/importes.ts';
import { estaFuera } from '../../comun/operaciones.ts';
import { puede, type Modulo } from '../../comun/permisos.ts';
import { agrupa, cuentaDe, enDia, hojaDe, SECCION, seccionDe } from '../../comun/plan.ts';
import { DIAS } from '../../comun/series.ts';
import { copiaVieja, gasto, nivelUso, USO, type Trabajo } from '../../comun/tipos.ts';
import { situa } from '../../comun/vegetacion.ts';
import { Ic, Tile, type Icono } from '../iconos.tsx';
import { ficha, trabajos, useEstado, zonas, type Vista } from '../nucleo.ts';
import { Hoja, HuecoPc } from '../piezas.tsx';
import { ve } from '../ruta.ts';
import { useDoc, useLista, usePrevistos } from '../vivo.ts';
import { alDia } from './Calendario.tsx';
import { useCopias, useUso } from './Copias.tsx';
import { Avance, Cuadro, Fila, FilaGrupo, ICONO_S } from './Dia.tsx';
import { Barra } from './Oficina.tsx';
import { useFestivos } from './Series.tsx';
import { Atrasada, Fallida } from './Tecnico.tsx';

/** Lo que pide que alguien haga algo. El número y la lista que abre salen del mismo sitio. */
const RAZON = {
  extra: { t: 'Actuaciones extraordinarias', i: 'rayo', c: 'rojo', en: 'vegetacion', si: (t: Vista) => t.abierto && t.labor === 'extra' },
  tarde: { t: 'Quedó sin hacer', i: 'alerta', c: 'rojo', en: null, si: (t: Vista, hoy: Dia) => enDia(t, hoy, hoy) === 'tarde' },
  fuera: { t: 'Medidas fuera de límite', i: 'calor', c: 'rojo', en: 'preventivos', si: (t: Vista) => estaFuera(t) },
  avisos: { t: 'Avisos sin resolver', i: 'campana', c: 'ambar', en: 'vegetacion', si: (t: Vista) => t.abierto && seccionDe(t) === 'avisos' },
  aprobar: { t: 'Presupuestos por aprobar', i: 'euro', c: 'viola', en: 'incidencias', si: (t: Vista) => t.presupuesto === 'aprobar' },
  material: { t: 'Incidencias sin material', i: 'caja', c: 'ambar', en: 'incidencias', si: (t: Vista) => t.modulo === 'incidencias' && t.abierto && t.estado === 'material' },
  nadie: { t: 'Incidencias sin técnico', i: 'persona', c: 'ambar', en: 'incidencias', si: (t: Vista) => t.modulo === 'incidencias' && t.abierto && !Object.keys(t.tecnicos).length },
} satisfies Record<string, { t: string; i: Icono; c: string; en: Modulo | null; si: (t: Vista, hoy: Dia) => boolean }>;
type Razon = keyof typeof RAZON;
let pedido: string | null = null;
/** Lo que se ha tocado en la portada. Se usa una vez. */
export const tomaPedido = () => { const x = pedido; pedido = null; return x; };
const lleva = (pantalla: string, que: string | null = null) => { pedido = que; ve(pantalla); };

const Linea = ({ i, t, n, c, haz }: { i: Icono; t: string; n: number | string; c: string; haz: () => void }) => (
  <button className={`fila lin b-${c}`} onClick={haz}><Tile n={i} c="p" /><span><strong>{t}</strong></span><b className={c}>{n}</b><Ic n="der" /></button>
);
/** Meses ya pasados sin certificar. Mira todo lo que queda por cobrar, no solo el mes anterior: lo olvidado no se cobra. */
function useSinEmitir(ap: string, si: boolean): string[] | null {
  const s = useEstado(), R = `aeropuertos/${ap}`, act = mesDe(s.hoy), certs = useLista<Certificacion>(si ? `certs-${ap}` : null, `${R}/certificaciones`).d, ts = useLista<Trabajo>(si ? `cobrar-${ap}` : null, `${R}/trabajos`, where('modulo', '==', 'incidencias'), where('porCobrar', '==', true)).d, im = useLista<Importe>(si ? `impv-${ap}` : null, `${R}/importes`, where('vivo', '==', true)).d;
  if (!certs || !ts || !im) return null;
  const em = new Set(certs.filter((c) => c.estado === 'emitida').map((c) => c.id)), por = new Map(im.map((i) => [i.id, i]));
  return [...new Set([mesMas(act, -1), ...certs.map((c) => c.id), ...ts.map((t) => mesDeCobro(t, por.get(t.id), em) ?? act)])].filter((m) => m < act && !em.has(m)).sort();
}
/** Lo que hay que mirar de la propia app: una copia que no se ha hecho o alguien que pide acceso. */
function DeLaApp() {
  const s = useEstado(), si = s.yo!.aeropuertos.find((a) => puede(s.fichas[a] ?? null, 'personas')), c = useCopias(!!si), n = usePiden(!!si), u = useUso(!!si);
  if (!si) return null;
  const alto = (u?.medidas ?? []).filter((m) => nivelUso(m)).sort((a, b) => gasto(b)! - gasto(a)!)[0];
  const mal = c !== undefined && (copiaVieja(c, Date.now()) || c!.mal > c!.en);
  return <>{mal && <button className="aviso rojo" onClick={() => ve('ajustes')}><Ic n="alerta" />{c?.en ? 'La copia de seguridad no se está haciendo. Ver' : 'Todavía no hay copia de seguridad. Ver'}</button>}{alto && <button className={`aviso ${nivelUso(alto)}`} onClick={() => ve('ajustes')}><Ic n="alerta" />{USO[alto.id].nombre}: {gasto(alto)} % del tope gratuito. Ver</button>}{n > 0 && <button className="aviso ambar" onClick={() => lleva(si, 'personas')}><Ic n="correo" />{n === 1 ? 'Una persona pide acceso. Ver' : `${n} personas piden acceso. Ver`}</button>}</>;
}
export const usePiden = (si: boolean) => useDoc<{ n: number }>(si ? 'sistema/solicitudes' : null).d?.n ?? 0;
/** Solo el aeropuerto elegido: qué toca hoy, qué pide que alguien haga algo y cómo va la semana. */
export function Inicio() {
  const s = useEstado(), ap = s.ap, m = ficha(s), mods = m?.modulos ?? [], T = trabajos(s), inc = mods.includes('incidencias'), veg = mods.includes('vegetacion'), dinero = inc && puede(m, 'importes'), lunes = lunesDe(s.hoy);
  const meses = useSinEmitir(ap, dinero), sem = usePrevistos(mods, lunes, sumaDias(lunes, 6), true), fest = useFestivos()?.dias ?? {}, [abre1, ponAbre] = useState<Razon | null>(null), Z = zonas(s) ?? [];
  const h = hojaDe(T, s.hoy, s.hoy, mods), S = h.secciones.filter((x) => x.l.length), nivel = (k: 'limite' | 'toca') => Z.filter((z) => z.clase !== 'senal' && situa(z, s.hoy, s.cfgVeg).nivel === k).length, sobre = veg ? nivel('limite') : 0, toca = veg ? nivel('toca') : 0;
  const R = (Object.keys(RAZON) as Razon[]).map((k) => ({ k, l: T.filter((t) => RAZON[k].si(t, s.hoy)) })).filter(({ k, l }) => l.length && (!RAZON[k].en || mods.includes(RAZON[k].en))), G = abre1 && R.find((x) => x.k === abre1), nada = !R.length && !sobre && !toca && !meses?.length;
  const carga = s.carga === 'cargando';
  return (
    <main><Barra t={s.aeropuertos[ap]?.nombre ?? ap} /><div className="lienzo"><DeLaApp />{s.carga === 'error' && !T.length ? <Fallida /> : carga ? <HuecoPc /> : <>
      {s.carga === 'error' && <Atrasada />}
      <button className="tar cabeza-d" onClick={() => alDia(ap, s.hoy)}><h2>{enLargo(s.hoy)}{fest[s.hoy] && <small>{fest[s.hoy]}</small>}</h2><Avance n={h.hechos} de={h.total} /><Ic n="der" /></button>
      <div className="cuadros">
        <Cuadro i="plan" t="Para hoy">{S.map(({ k, l, hechos, total }) => <button key={k} className={`fila lin b-${hechos === total ? 'verde' : 'ambar'}`} onClick={() => alDia(ap, s.hoy)}><Tile n={total && hechos === total ? 'ok' : ICONO_S[k]} c="p" /><span><strong>{SECCION[k]}</strong></span><b>{cuentaDe(k, { l, hechos, total })}</b><Ic n="der" /></button>)}{!S.length && <p className="nadie">Hoy no hay nada previsto</p>}</Cuadro>
        <Cuadro i="alerta" t="Pendiente de ti">{R.map(({ k, l }) => <Linea key={k} i={RAZON[k].i} t={RAZON[k].t} n={l.length} c={RAZON[k].c} haz={() => ponAbre(k)} />)}
          {sobre > 0 && <Linea i="regla" t="Zonas sobre el límite" n={sobre} c="rojo" haz={() => lleva('revisiones', 'limite')} />}{toca > 0 && <Linea i="verde" t="Zonas que tocan ya" n={toca} c="ambar" haz={() => lleva('revisiones', 'toca')} />}
          {!!meses?.length && <Linea i="sello" t={meses.length > 1 ? 'Meses sin certificar' : `Certificación de ${nombreMes(meses[0]!).split(' ')[0]!.toLowerCase()}`} n={meses.length > 1 ? meses.length : 'Sin emitir'} c="ambar" haz={() => lleva('certificacion', meses[0]!)} />}
          {nada && <p className="nadie">Todo al día</p>}</Cuadro>
        <Cuadro i="grafico" t="Esta semana" ancho><div className="dias-i">{Array.from({ length: 7 }, (_, i) => sumaDias(lunes, i)).map((d) => { const x = sem.d && hojaDe(sem.d, d, s.hoy, mods), falta = !!x && d < s.hoy && x.hechos < x.total; return <button key={d} className={`${d === s.hoy ? 'hoy' : ''} ${fest[d] || diaSemana(d) > 5 ? 'libre' : ''}`} aria-label={`${enLargo(d)}: ${x ? `${x.hechos} de ${x.total} hechos` : 'sin cargar'}`} onClick={() => alDia(ap, d)}><span>{DIAS[diaSemana(d) - 1]!.slice(0, 3)}</span><b>{Number(d.slice(8))}</b><small className={falta ? 'mal' : ''}>{!x ? '' : !x.total ? 'Libre' : d > s.hoy ? x.total : `${x.hechos} de ${x.total}`}</small><i className="via"><i className={falta ? 'mal' : ''} style={{ width: `${x?.total ? (x.hechos / x.total) * 100 : 0}%` }} /></i></button>; })}</div></Cuadro>
      </div></>}</div>
      {G && <Hoja t={RAZON[G.k].t} sub={`${G.l.length} en ${s.aeropuertos[ap]?.nombre ?? ap}`} cierra={() => ponAbre(null)}><Lista k={G.k} l={G.l} /></Hoja>}</main>
  );
}
const Lista = ({ k, l }: { k: Razon; l: Vista[] }) => { const [g, pon] = useState<string | null>(null), G = agrupa(l), x = G.find((y) => y.k === g); return x ? <><button className="b2" onClick={() => pon(null)}><Ic n="izq" />{x.t}</button><div className="filas-h">{x.l.map((t) => <Fila key={t.id} t={t} fecha />)}</div></> : <div className="filas-h">{k === 'tarde' ? G.map((y) => <FilaGrupo key={y.k} g={y} haz={(z) => pon(z.k)} />) : l.map((t) => <Fila key={t.id} t={t} conDia={!t.sinFecha} />)}</div>; };
