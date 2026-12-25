// Configuración › Notificaciones: de qué quiere enterarse cada uno. Cada interruptor se guarda solo.
import { useState } from 'react';
import { AVISO, AVISOS, type TipoAviso } from '../../../comun/avisos.ts';
import type { Icono } from '../../iconos.tsx';
import { ficha, useEstado } from '../../nucleo.ts';
import { Interruptor, Nota } from '../../piezas.tsx';
import { mandaYa } from '../../vivo.ts';
import { Caja, FilaC } from './Filas.tsx';

const FILA: Record<TipoAviso, [Icono, string]> = {
  mencion: ['nota', 'Con @ y tu nombre'], asignado: ['persona', 'Te lo pone la oficina'],
  nueva: ['alerta', 'Entra algo que hay que mirar'], limite: ['calor', 'Un valor que no toca'], presupuesto: ['euro', 'Se aprueba, rechaza o avanza'],
};
export function PreferenciasAvisos() {
  // Se ve al momento; si no se guarda, vuelve a como estaba.
  const s = useEstado(), m = ficha(s), no = m?.sinAviso ?? [], [va, ponVa] = useState<[TipoAviso, boolean] | null>(null), l = AVISOS.filter((k) => (k === 'presupuesto' ? m?.permisos.includes('importes') && m.modulos.includes('incidencias') : k === 'nueva' || k === 'limite' ? m?.permisos.includes('planificar') : true)), ofi: TipoAviso[] = l.filter((k) => k !== 'mencion' && k !== 'asignado');
  const cambia = async (k: TipoAviso, on: boolean) => { ponVa([k, on]); await mandaYa('avisos/preferencias', { sinAviso: on ? no.filter((x) => x !== k) : [...no, k] }); ponVa(null); };
  const grupo = (t: string, x: TipoAviso[]) => <>{ofi.length > 0 && <h2 className="tit">{t}</h2>}<Caja nombre={t}>{x.map((k) => <FilaC key={k} i={FILA[k][0]} t={AVISO[k]} s={FILA[k][1]}><Interruptor t={AVISO[k]} no={!!va} on={va?.[0] === k ? va[1] : !no.includes(k)} pon={(on) => void cambia(k, on)} /></FilaC>)}</Caja></>;
  return <>{grupo('Contigo', l.filter((k) => !ofi.includes(k)))}{ofi.length > 0 && grupo('En la oficina', ofi)}</>;
}
/** La sección, con lo que hace. */
export function MisAvisos() {
  const s = useEstado();
  return <><Nota i="info">Elige de qué te avisa <b>{s.aeropuertos[s.ap]?.nombre ?? s.ap}</b>. Sale en <b>Notificaciones</b>, arriba a la derecha.</Nota><PreferenciasAvisos /></>;
}
