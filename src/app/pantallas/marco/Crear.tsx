// El botón «+»: lo propio de la pantalla primero y, después, lo que se puede crear en este aeropuerto.
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { Dia } from '../../../comun/fechas.ts';
import type { Editable } from '../../../comun/operaciones.ts';
import { Ic, type Icono } from '../../iconos.tsx';
import { ficha, puedo, trabajos, useEstado } from '../../nucleo.ts';
import { cierraHoja, flechas, Hoja, Opt } from '../../piezas.tsx';
import { abre } from '../../ruta.ts';
import { EditaAlbaran } from '../dinero/Albaranes.tsx';
import { FormTrabajo, type Clase } from '../ficha/FormTrabajo.tsx';
import { useDia } from '../planificacion/Dia.tsx';
import { PonZonas } from '../planificacion/PonZonas.tsx';
import { deCampo, soloConsulta } from './estructura.ts';

/* ---------- Lo que crea cada pantalla ---------- */
export interface OpCrear { i: Icono; t: string; s: string; haz: () => void }
const propias = new Map<object, { l: OpCrear[]; firma: string }>(), oyen = new Set<() => void>();
let vez = 0;
const avisa = () => { vez++; for (const f of oyen) f(); };
/** Lo que crea la pantalla abierta. Sale el primero en el «+». Con `[]` no añade nada. */
export function usaCrear(l: OpCrear[]) {
  const yo = useRef({}), firma = l.map((x) => x.t).join('|');
  useEffect(() => { const p = propias.get(yo.current); if (p) p.l = l; });
  useEffect(() => { propias.set(yo.current, { l, firma }); avisa(); return () => { propias.delete(yo.current); avisa(); }; }, [firma]);
}
/** El día que enseña la pantalla. Lo que se crea con el «+» nace en él. */
let visto: Dia | null = null;
export const usaDia = (dia: Dia) => useEffect(() => { visto = dia; return () => { visto = null; }; }, [dia]);
/* ---------- Crear desde cualquier sitio ---------- */
export type Que = 'incidencia' | 'presupuesto' | 'preventivo' | 'albaran' | 'desbroce' | 'vallado' | 'aviso' | 'peligro' | 'actuacion' | 'extra' | 'mantenimiento';
type Pedido = { que: Que; dia?: Dia; con?: Partial<Editable> };
let pedido: Pedido | null = null;
const pon = (p: Pedido | null) => { pedido = p; avisa(); };
/** Abre el formulario de algo nuevo: `crea('preventivo', { dia })`. */
export const crea = (que: Que, x: { dia?: Dia; con?: Partial<Editable> } = {}) => pon({ que, ...x });
const useCosas = () => useSyncExternalStore((f) => { oyen.add(f); return () => oyen.delete(f); }, () => vez);

const TODAS: Record<Que, [Icono, string, string]> = {
  incidencia: ['alerta', 'Incidencia', 'Avería u obra menor'], presupuesto: ['euro', 'Presupuesto', 'Crea la obra y pone su importe'], preventivo: ['escudo', 'Preventivo', 'Suelto o que se repite'], albaran: ['albaran', 'Albarán', 'Con el material de un trabajo'],
  desbroce: ['verde', 'Desbroce', 'Zonas para un día'], vallado: ['verde', 'Vallado', 'Tramos para un día'], aviso: ['campana', 'Aviso', 'Algo que hay que mirar'], peligro: ['alerta', 'Peligro', 'Algo que puede hacer daño'], actuacion: ['llave', 'Actuación', 'Un trabajo suelto'], extra: ['rayo', 'Extraordinaria', 'Fuera de lo previsto'], mantenimiento: ['repite', 'Mantenimiento', 'Con ficha, suelto o que se repite'],
};
/** Sin planificar solo se avisa: una incidencia en Vigo y un aviso en Ibiza. */
function comunes(s: ReturnType<typeof useEstado>): Que[] {
  const m = ficha(s), M = m?.modulos ?? [], plan = puedo('planificar', s), inc = M.includes('incidencias'), veg = M.includes('vegetacion');
  if (soloConsulta(s) || !(plan || puedo('trabajar', s))) return [];
  return ([[inc, 'incidencia'], [inc && plan && puedo('importes', s), 'presupuesto'], [M.includes('preventivos') && plan, 'preventivo'], [inc && plan, 'albaran'], [veg && plan, 'desbroce'], [deCampo(m), 'aviso'], [veg && plan, 'actuacion'], [deCampo(m) && plan, 'mantenimiento']] as const).filter(([x]) => x).map(([, k]) => k);
}
/** `en`: la pestaña abierta. Lo suyo va primero. En Mantenimientos de Vigo, el preventivo. */
const SUYO: Record<string, Que> = { incidencias: 'incidencia', presupuestos: 'presupuesto', preventivos: 'preventivo', albaranes: 'albaran', desbroce: 'desbroce', avisos: 'aviso', mantenimientos: 'mantenimiento' };
/** Donde no se crea nada, salvo lo que la propia pantalla añada. */
const SIN = ['estadisticas', 'mapa', 'historico', 'documentos', 'partes'];

export function BotonCrear({ en, conf }: { en: string; conf: boolean }) {
  const s = useEstado(), [ver, ponVer] = useState(false);
  useCosas();
  const suyas = [...propias.values()].flatMap((x) => x.l), C = conf || SIN.includes(en) ? [] : comunes(s), k = en === 'mantenimientos' && !C.includes('mantenimiento') ? 'preventivo' : SUYO[en], orden = k && C.includes(k) ? [k, ...C.filter((x) => x !== k)] : C;
  const l: OpCrear[] = [...suyas, ...orden.map((q) => ({ i: TODAS[q][0], t: TODAS[q][1], s: TODAS[q][2], haz: () => crea(q, visto && visto !== s.hoy ? { dia: visto } : {}) }))];
  // Quien crea cosas en otras pantallas no ve moverse la pastilla en las que no: su sitio queda guardado.
  if (!l.length) return comunes(s).length ? <span className="mas-h" aria-hidden="true" /> : null;
  const uno = l.length === 1;
  return <><button type="button" className="mas" aria-label={uno ? (/^(Nuev|Añadir|Programar)/.test(l[0]!.t) ? l[0]!.t : `Crear: ${l[0]!.t}`) : 'Crear'} aria-haspopup="dialog" onClick={() => (uno ? l[0]!.haz() : ponVer(true))}><Ic n="mas" /></button>{ver && <Hoja t="¿Qué quieres crear?" c="auto" cuerpo="crear" cierra={() => ponVer(false)}><div className="filas" onKeyDown={flechas}>{l.map((x) => <Opt key={x.t} i={x.i} t={x.t} s={x.s} crece haz={() => { cierraHoja(); x.haz(); }} />)}</div></Hoja>}</>;
}
/** Zonas para un día que no es hoy: antes hay que leer lo que ya tiene puesto. */
function ZonasDe({ clase, dia, cierra }: { clase: 'area' | 'vallado'; dia: Dia; cierra: () => void }) {
  const s = useEstado(), { l, mal } = useDia(dia);
  return l || mal ? <PonZonas clase={clase} dia={dia} l={l ?? trabajos(s)} cierra={cierra} /> : null;
}
/** El formulario que se haya pedido con `crea`. Va una vez, en el marco. */
export function Creando() {
  const s = useEstado();
  useCosas();
  const p = pedido, fin = () => pon(null);
  if (!p) return null;
  const dia = p.dia && { dia: p.dia }, con = p.con && { con: p.con }, form = (mod: 'incidencias' | 'preventivos' | 'vegetacion' | 'limpieza', clase?: Clase) => <FormTrabajo key={p.que} mod={mod} {...(clase && { clase })} {...dia} {...con} cierra={fin} {...(p.que === 'presupuesto' && { obra: true, hecho: (id: string) => abre(id, 'economica') })} />;
  const campo = ficha(s)?.modulos.includes('vegetacion') ? 'vegetacion' : 'limpieza';
  switch (p.que) {
    case 'incidencia': case 'presupuesto': return form('incidencias');
    case 'preventivo': return form('preventivos');
    case 'albaran': return <EditaAlbaran a={null} cierra={fin} />;
    case 'desbroce': case 'vallado': return <ZonasDe clase={p.que === 'desbroce' ? 'area' : 'vallado'} dia={p.dia ?? s.hoy} cierra={fin} />;
    case 'mantenimiento': return form(campo, 'tipo');
    default: return form(campo, p.que);
  }
}
