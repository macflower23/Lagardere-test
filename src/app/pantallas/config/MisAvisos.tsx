// Configuración › Notificaciones: de qué quiere enterarse cada uno. Cada interruptor se guarda solo.
import { useState } from 'react';
import { AVISO, AVISOS } from '../../../comun/avisos.ts';
import { ficha, useEstado } from '../../nucleo.ts';
import { Ajuste, Interruptor } from '../../piezas.tsx';
import { mandaYa } from '../../vivo.ts';

export function PreferenciasAvisos() {
  const s = useEstado(), m = ficha(s), no = m?.sinAviso ?? [], [va, ponVa] = useState(false), l = AVISOS.filter((k) => (k === 'presupuesto' ? m?.permisos.includes('importes') : k === 'nueva' || k === 'limite' ? m?.permisos.includes('planificar') : true));
  return <div className="panel ajus">{l.map((k) => <Ajuste key={k} t={AVISO[k]}><Interruptor t={AVISO[k]} no={va} on={!no.includes(k)} pon={async (on) => { ponVa(true); await mandaYa('avisos/preferencias', { sinAviso: on ? no.filter((x) => x !== k) : [...no, k] }); ponVa(false); }} /></Ajuste>)}</div>;
}
