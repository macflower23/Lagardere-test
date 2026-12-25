// Configuración › Contrato: el importe fijo, el expediente y las empresas.
import { useState } from 'react';
import { EMPRESA, mesMas, type Contrato as ElContrato, type Empresa } from '../../../comun/certificacion.ts';
import { eur, leeImporte } from '../../../comun/dinero.ts';
import { nombreMes } from '../../../comun/fechas.ts';
import { Ic } from '../../iconos.tsx';
import { puedo, useEstado } from '../../nucleo.ts';
import { Apt, Campo, Datos, Fallida, Formulario, HuecoPc } from '../../piezas.tsx';
import { manda, mandaYa, useDoc } from '../../vivo.ts';

const MALIMP = 'Escribe el importe así: 1234,50';
export const VACIA = Object.fromEntries(Object.keys(EMPRESA).map((k) => [k, ''])) as unknown as Empresa;
export function Contrato() { const s = useEstado(), c = useDoc<ElContrato>(`aeropuertos/${s.ap}/reservado/contrato`); return c.mal ? <Fallida /> : c.d === undefined ? <HuecoPc /> : <DatosContrato key={c.d?.version ?? 0} c={c.d} />; }
function DatosContrato({ c }: { c: ElContrato | null }) {
  const s = useEstado(), puedeE = puedo('emitir', s), [d, pon] = useState({ expediente: c?.expediente ?? '', empresa: c?.empresa ?? VACIA, cliente: c?.cliente ?? VACIA }), [fijo, ponFijo] = useState(false), v = c?.version ?? 0;
  const parte = (t: string, k: 'empresa' | 'cliente') => <Apt i={k === 'empresa' ? 'obra' : 'personas'} t={t}>{(Object.entries(EMPRESA) as [keyof Empresa, string][]).map(([q, n]) => <Campo key={q} t={n}>{(id) => <input id={id} value={d[k][q]} maxLength={120} disabled={!puedeE} autoComplete="off" onChange={(e) => pon({ ...d, [k]: { ...d[k], [q]: e.target.value } })} />}</Campo>)}</Apt>;
  return (
    <div className="contrato"><Apt i="euro" t="Importe fijo mensual" c="filas"><Datos l={(c?.fijos ?? []).slice(-6).reverse().map((f) => [`Desde ${nombreMes(f.desde).toLowerCase()}`, eur(f.importe)])} />{!c?.fijos.length && <p className="nada">Sin importe fijo.</p>}{puedeE && <button className="enl" onClick={() => ponFijo(true)}>Cambiar el importe</button>}</Apt>
      <Apt i="doc" t="Contrato"><Campo t="Expediente">{(id) => <input id={id} value={d.expediente} maxLength={120} disabled={!puedeE} autoComplete="off" onChange={(e) => pon({ ...d, expediente: e.target.value })} />}</Campo></Apt>
      {parte('Contratista', 'empresa')}{parte('Cliente', 'cliente')}
      {puedeE && <button className="b1" onClick={() => void mandaYa('contrato/guardar', { version: v, ...d }, 'Datos guardados')}><Ic n="ok" />Guardar datos</button>}
      {fijo && <Formulario t="Importe fijo mensual" texto="Los meses ya emitidos no cambian." b="Guardar" cierra={() => ponFijo(false)} campos={[{ k: 'i', t: 'Importe sin IVA', tipo: 'importe' }, { k: 'desde', t: 'Vale desde', tipo: 'elige', v: s.hoy.slice(0, 7), ops: Array.from({ length: 16 }, (_, k) => mesMas(s.hoy.slice(0, 7), 3 - k)).map((m) => [m, nombreMes(m)] as const) }]}
        haz={async (x) => { const i = leeImporte(x.i ?? ''); return i === null || i < 0 ? MALIMP : manda('contrato/guardar', { version: v, ...d, fijo: { desde: x.desde, importe: i } }, 'Importe guardado'); }} />}</div>
  );
}
