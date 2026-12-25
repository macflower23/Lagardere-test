// Configuración › Contrato: el importe fijo, el expediente y las dos empresas que salen en la certificación.
import { useRef, useState } from 'react';
import { EMPRESA, mesMas, vigente, type Contrato as ElContrato, type Empresa } from '../../../comun/certificacion.ts';
import { eur, leeImporte } from '../../../comun/dinero.ts';
import { mesDe, nombreMes } from '../../../comun/fechas.ts';
import { Ic } from '../../iconos.tsx';
import { di, puedo, useEstado } from '../../nucleo.ts';
import { aCampo, Ajuste, Fallida, Formulario, Hueco, Nota, useRecuerdo } from '../../piezas.tsx';
import { manda, useDoc } from '../../vivo.ts';

const MALIMP = 'Escribe el importe así: 1234,50', CAMPOS = Object.entries(EMPRESA) as [keyof Empresa, string][];
export const VACIA = Object.fromEntries(Object.keys(EMPRESA).map((k) => [k, ''])) as unknown as Empresa;
export function Contrato() {
  const s = useEstado(), c = useDoc<ElContrato>(`aeropuertos/${s.ap}/reservado/contrato`);
  return c.mal ? <Fallida t="No se ha podido cargar el contrato">Comprueba la conexión.</Fallida> : c.d === undefined ? <Hueco altos={[200, 150, 540]} /> : <DatosContrato key={s.ap} c={c.d} />;
}
interface Escrito { expediente: string; empresa: Empresa; cliente: Empresa }
function DatosContrato({ c }: { c: ElContrato | null }) {
  const s = useEstado(), puede = puedo('emitir', s), era: Escrito = { expediente: c?.expediente ?? '', empresa: c?.empresa ?? VACIA, cliente: c?.cliente ?? VACIA }, version = c?.version ?? 0;
  // Solo se guarda aparte lo que se ha tocado: lo que cambie otra persona se sigue viendo. Lo escrito sigue ahí al ir a otra pantalla o a otro aeropuerto.
  const [t, pon] = useRecuerdo<{ expediente?: string; empresa?: Partial<Empresa>; cliente?: Partial<Empresa> }>('contrato', {}), [fijo, ponFijo] = useState(false), [va, ponVa] = useState(false), [mal, ponMal] = useState(''), ult = useRef<HTMLElement>(null), alCampo = () => aCampo(ult.current ?? document.querySelector<HTMLElement>('.contr input'));
  const d: Escrito = { expediente: t.expediente ?? era.expediente, empresa: { ...era.empresa, ...t.empresa }, cliente: { ...era.cliente, ...t.cliente } }, sucio = JSON.stringify([d.expediente, ...CAMPOS.map(([k]) => d.empresa[k] + '|' + d.cliente[k])]) !== JSON.stringify([era.expediente, ...CAMPOS.map(([k]) => era.empresa[k] + '|' + era.cliente[k])]);
  const guarda = async () => { if (va) return; ponVa(true); const m = await manda('contrato/guardar', { version, ...d }, 'Datos guardados'); ponVa(false); ponMal(m); if (!m) { alCampo(); pon({}); } };
  const hoy = mesDe(s.hoy), fijos = c?.fijos ?? [], ahora = fijos.filter((f) => f.desde <= hoy).at(-1);
  const dato = (n: string, v: string, cambia: (x: string) => void, tipo = 'text') => <Ajuste key={n} t={n}>{puede ? <input className="ent-c" type={tipo} aria-label={n} value={v} maxLength={120} autoComplete="off" onChange={(e) => { ult.current = e.target; ponMal(''); cambia(e.target.value); }} /> : <span className={v ? 'dato' : 'dato t-mut'}>{v || 'Sin poner'}</span>}</Ajuste>;
  const parte = (n: string, frase: string, k: 'empresa' | 'cliente') => <section className="caja sec an-sec contr" aria-label={n}><h2>{n}</h2><p>{frase}</p>{CAMPOS.map(([q, x]) => dato(x, d[k][q], (v) => pon({ ...t, [k]: { ...t[k], [q]: v } }), q === 'correo' ? 'email' : q === 'telefono' ? 'tel' : 'text'))}</section>;
  return (
    <>{!puede && <Nota i="info">Lo cambia quien puede emitir la certificación.</Nota>}
      <section className="caja sec an-sec contr" aria-label="Importe fijo mensual"><h2>Importe fijo mensual</h2><p>Lo que se cobra cada mes, sin IVA. Los meses ya emitidos no cambian.</p>
        {!fijos.length && <Ajuste t="Sin importe" s="Hace falta para emitir la certificación">{puede && <button type="button" className="b2" onClick={() => ponFijo(true)}>Poner</button>}</Ajuste>}
        {fijos.slice(-6).reverse().map((f) => <Ajuste key={f.desde} t={eur(f.importe)} s={`${f === ahora ? 'Ahora, desde' : 'Desde'} ${nombreMes(f.desde).toLowerCase()}`}>{puede && f === fijos.at(-1) && <button type="button" className="b2" onClick={() => ponFijo(true)}>Cambiar</button>}</Ajuste>)}</section>
      <section className="caja sec an-sec contr" aria-label="Contrato"><h2>Contrato</h2><p>El número sale en la cabecera de cada certificación.</p>{dato('Expediente', d.expediente, (expediente) => pon({ ...t, expediente }))}</section>
      <div className="junto contr-2">{parte('Contratista', 'Quien hace el trabajo y lo cobra.', 'empresa')}{parte('Cliente', 'A quien se le certifica.', 'cliente')}</div>
      {puede && sucio && <div className="caja guarda-c" role="group" aria-label="Cambios sin guardar">{mal ? <p className="t-rojo" role="alert"><Ic n="alerta" /><span>{mal}</span></p> : <p><Ic n="lapiz" /><span>Hay cambios sin guardar</span></p>}<button type="button" className="b2" aria-disabled={va || undefined} onClick={() => { if (va) return; alCampo(); ponMal(''); pon({}); di('Cambios descartados', 'volver'); }}>Descartar</button><button type="button" className="b1" aria-busy={va} onClick={() => void guarda()}>{va ? 'Guardando' : 'Guardar'}</button></div>}
      {fijo && <Formulario t="Importe fijo mensual" i="euro" texto="Los meses ya emitidos no cambian." b="Guardar" cierra={() => ponFijo(false)} campos={[{ k: 'i', t: 'Importe sin IVA', tipo: 'importe' }, { k: 'desde', t: 'Vale desde', tipo: 'elige', v: vigente(fijos, hoy) === null ? hoy : mesMas(hoy, 1), ops: Array.from({ length: 16 }, (_, k) => mesMas(hoy, 3 - k)).map((m) => [m, nombreMes(m)] as const) }]}
        haz={async (x) => { const i = leeImporte(x.i ?? ''); return i === null || i < 0 ? MALIMP : manda('contrato/guardar', { version, ...era, fijo: { desde: x.desde, importe: i } }, 'Importe guardado'); }} />}</>
  );
}
