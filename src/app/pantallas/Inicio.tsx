// Qué requiere atención hoy en cada aeropuerto. Cada línea lleva a su lista, ya filtrada.
import { enCorto, mesDe, nombreMes, type Dia } from '../../comun/fechas.ts';
import { mesDeCobro, mesMas, type Certificacion } from '../../comun/certificacion.ts';
import { estaAtrasado, estaFuera } from '../../comun/operaciones.ts';
import { puede } from '../../comun/permisos.ts';
import { situa } from '../../comun/vegetacion.ts';
import { Ic, Tile, type Icono } from '../iconos.tsx';
import { lee, ponAp, useEstado, type Vista } from '../nucleo.ts';
import { Est, situacion } from '../piezas.tsx';
import { abre, ve } from '../ruta.ts';
import { where } from 'firebase/firestore';
import type { Importe } from '../../comun/importes.ts';
import { copiaVieja, gasto, nivelUso, USO, type Trabajo } from '../../comun/tipos.ts';
import { useDe, useDoc, useLista } from '../vivo.ts';
import { useCopias, useUso } from './Copias.tsx';
import { Barra } from './Oficina.tsx';

/** Las razones de la portada. Trabajos usa las mismas: el número y la lista siempre coinciden. */
export const RAZON = {
  extra: { t: 'Actuaciones extraordinarias', i: 'rayo', c: 'rojo', si: (t: Vista) => t.abierto && t.labor === 'extra' },
  tarde: { t: 'Atrasados', i: 'alerta', c: 'rojo', si: (t: Vista, hoy: Dia) => estaAtrasado(t, hoy) },
  fuera: { t: 'Fuera de límite', i: 'calor', c: 'rojo', si: (t: Vista) => estaFuera(t) },
  nadie: { t: 'Sin asignar', i: 'persona', c: 'ambar', si: (t: Vista, hoy: Dia) => t.abierto && t.previsto <= hoy && !Object.keys(t.tecnicos).length },
  material: { t: 'Sin material', i: 'caja', c: 'ambar', si: (t: Vista) => t.abierto && t.estado === 'material' },
  aprobar: { t: 'Presupuestos por aprobar', i: 'euro', c: 'viola', si: (t: Vista) => t.presupuesto === 'aprobar' },
} satisfies Record<string, { t: string; i: Icono; c: string; si: (t: Vista, hoy: Dia) => boolean }>;
export type Razon = keyof typeof RAZON;
let pedido: string | null = null;
/** Lo que se ha tocado en la portada. Se usa una vez. */
export const tomaPedido = () => { const x = pedido; pedido = null; return x; };
const lleva = (ap: string, pantalla: string, que: string | null | undefined = null) => { pedido = que ?? null; if (ap !== lee().ap) ponAp(ap); ve(pantalla); };

const Linea = ({ i, t, n, c, haz }: { i: Icono; t: string; n: number | string; c: string; haz: () => void }) => (
  <button className={`tar lin-i ${n ? `b-${c}` : 'cero'}`} disabled={!n} onClick={haz}><Tile n={i} c="p" /><span>{t}</span>{n ? <b>{n}</b> : <Ic n="ok" />}{n ? <Ic n="der" /> : <i />}</button>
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
function DeUno({ ap }: { ap: string }) {
  const s = useEstado(), m = s.fichas[ap] ?? null, { T, Z, cfg, carga } = useDe(ap), inc = !!m?.modulos.includes('incidencias'), veg = !!m?.modulos.includes('vegetacion'), dinero = inc && puede(m, 'importes');
  const meses = useSinEmitir(ap, dinero), nombre = s.aeropuertos[ap]?.nombre ?? ap;
  const cab = (n: string) => <div className="sec"><Tile n="lugar" /><h2>{nombre} {ap}</h2><b>{n}</b></div>;
  if (carga === 'cargando') return <section className="apt de-uno" aria-label={nombre}>{cab('')}<div className="lineas esq" role="status" aria-label="Cargando">{Array.from({ length: 7 }, (_, i) => <div className="tar" key={i} style={{ height: 64 }} />)}</div></section>;
  const R = (['extra', 'tarde', 'fuera', 'nadie', 'material', 'aprobar'] as Razon[]).filter((k) => (k === 'extra' ? veg : k === 'fuera' ? !!m?.modulos.includes('preventivos') : k === 'aprobar' ? inc : true));
  const cuenta = (k: Razon) => T.filter((t) => RAZON[k].si(t, s.hoy)).length, hechos = T.filter((t) => t.cerrado === s.hoy).length, total = hechos + T.filter((t) => t.abierto && t.previsto <= s.hoy).length;
  const nivel = (k: 'limite' | 'toca') => (Z ?? []).filter((z) => z.clase !== 'senal' && situa(z, s.hoy, cfg).nivel === k).length;
  const peso = (t: Vista) => (RAZON.extra.si(t) ? 0 : estaFuera(t) && t.abierto ? 1 : estaAtrasado(t, s.hoy) ? 2 : 3);
  const U = T.filter((t) => t.abierto && (peso(t) < 3 || RAZON.nadie.si(t, s.hoy))).sort((a, b) => peso(a) - peso(b) || a.previsto.localeCompare(b.previsto) || (a.hora || '99').localeCompare(b.hora || '99')).slice(0, 5);
  return (
    <section className="apt de-uno" aria-label={nombre}>{cab(`${hechos} de ${total}`)}
      {carga === 'error' && <p className="aviso ambar"><Ic n="sinred" />Puede no estar al día</p>}
      <div className="lineas"><div className="tar lin-i hoy-i"><Tile n="hora" c="p" /><span>Hecho hoy</span><i className="via" role="img" aria-label={`${hechos} de ${total} hechos`}><i style={{ width: `${total ? (hechos / total) * 100 : 0}%` }} /></i><b>{total ? `${Math.round((hechos / total) * 100)} %` : 'Nada'}</b></div>
        {R.map((k) => <Linea key={k} i={RAZON[k].i} t={RAZON[k].t} n={cuenta(k)} c={RAZON[k].c} haz={() => lleva(ap, 'trabajos', k)} />)}
        {meses && <Linea i="sello" t={meses.length > 1 ? 'Certificaciones sin emitir' : `Certificación de ${nombreMes(meses[0] ?? mesMas(mesDe(s.hoy), -1)).split(' ')[0]!.toLowerCase()}`} n={meses.length > 1 ? meses.length : meses.length ? 'Sin emitir' : 0} c="ambar" haz={() => lleva(ap, 'certificacion', meses[0])} />}
        {veg && <><Linea i="regla" t="Zonas sobre el límite" n={nivel('limite')} c="rojo" haz={() => lleva(ap, 'revisiones', 'limite')} /><Linea i="verde" t="Zonas que tocan ya" n={nivel('toca')} c="ambar" haz={() => lleva(ap, 'revisiones', 'toca')} /></>}</div>
      <div className="lineas pri"><h3 className="rot">Lo primero</h3>{U.map((t) => <button className={`tar lin-i tr-i b-${situacion(t, s.hoy, true)[1]}`} key={t.id} onClick={() => { if (ap !== s.ap) ponAp(ap); abre(t.id); }}><span><strong>{t.titulo}</strong><small>{[t.lugar || 'Sin lugar', Object.values(t.tecnicos).join(', ') || 'Sin asignar'].join(' · ')}</small></span><time>{enCorto(t.previsto).slice(0, 5)}</time><Est s={situacion(t, s.hoy, true)} /></button>)}
        {!U.length && <p className="tar nada"><Ic n="ok" /> Nada urgente</p>}</div>
    </section>
  );
}
export function Inicio() {
  const s = useEstado(), l = s.yo!.aeropuertos.filter((a) => s.fichas[a]?.activo);
  return <main><Barra t="Inicio" /><div className="lienzo"><DeLaApp /><div className={`inicio ${l.length < 2 ? 'solo' : ''}`}>{l.map((a) => <DeUno key={a} ap={a} />)}</div></div></main>;
}
/** En el móvil de quien trabaja en varios aeropuertos: lo que tiene hoy en los otros. */
export function EnOtros() {
  const s = useEstado();
  return <>{s.yo!.aeropuertos.filter((a) => a !== s.ap && s.fichas[a]?.activo).map((a) => <Otro key={a} ap={a} />)}</>;
}
function Otro({ ap }: { ap: string }) {
  const s = useEstado(), { T } = useDe(ap), n = T.filter((t) => t.abierto && t.previsto <= s.hoy && (!!t.tecnicos[s.yo!.uid] || !Object.keys(t.tecnicos).length)).length;
  return n ? <button className="tar lin-i b-azul" onClick={() => ponAp(ap)}><Tile n="lugar" c="p" /><span>También en {s.aeropuertos[ap]?.nombre ?? ap}</span><b>{n}</b><Ic n="der" /></button> : null;
}
