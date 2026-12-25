// Uso gratuito: cuánto se gasta de lo que no se paga. Al 60 % avisa y al 80 % urge. Lo que no se ha podido medir se dice.
import { useState } from 'react';
import { numero } from '../../../comun/dinero.ts';
import { momentoCorto } from '../../../comun/fechas.ts';
import { gasto, nivelUso, USO, type Medida, type Uso } from '../../../comun/tipos.ts';
import { Ic, type Icono } from '../../iconos.tsx';
import { di, useEstado } from '../../nucleo.ts';
import { Apt, Fallida, Nota } from '../../piezas.tsx';
import { pideD, useDoc } from '../../vivo.ts';
import { Caja, Espera, FilaC } from './Filas.tsx';

const ICONO: Record<Medida['id'], Icono> = { lecturas: 'libro', escrituras: 'lapiz', fotos: 'imagen' };
export const useUso = (si: boolean) => useDoc<Uso>(si ? 'sistema/uso' : null).d;
/** La sección. */
export function Medir() {
  const s = useEstado(), { d: u, mal } = useDoc<Uso>('sistema/uso'), [va, ponVa] = useState(false);
  const mide = async () => { ponVa(true); const r = await pideD<Uso>('uso/ahora', {}); const sin = r.d?.medidas.filter((m) => m.mal).length ?? 0; di(!r.d ? r.mal : sin ? `Medido, salvo ${sin} de ${r.d.medidas.length}` : 'Uso medido', r.d && !sin ? 'ok' : 'alerta'); ponVa(false); };
  if (mal) return <Fallida t="No se ha podido cargar">Comprueba la conexión. No significa que no se haya gastado nada.</Fallida>;
  if (u === undefined) return <Espera altos={[48, 206, 70]} />;
  return (
    <><Nota i="info">Se mide <b>cada noche</b>. Del sitio web avisa Netlify por correo, al 50, 75 y 100 %.</Nota>
      {u?.medidas.filter((m) => nivelUso(m)).map((m) => <Nota i="alerta" k={nivelUso(m)} key={m.id}>{USO[m.id].nombre}: {gasto(m)} % del tope</Nota>)}
      {!!u?.medidas.length && <Caja nombre="Cuánto se ha gastado">{u.medidas.map((m) => { const g = gasto(m), k = nivelUso(m) || 'verde'; return (
        <FilaC key={m.id} c="mide" i={ICONO[m.id]} k={m.mal ? 'ambar' : k} t={USO[m.id].nombre} s={m.mal || `${m.id === 'fotos' ? '' : `${numero(m.usado)} de ${numero(m.tope)} `}${USO[m.id].plazo}`}>
          {g !== null ? <><i className={`mbar k-${k}`} aria-hidden="true"><u style={{ width: `${Math.min(100, g)}%` }} /></i><b className={k === 'verde' ? '' : `t-${k}`}>{g} %</b></> : <b className="t-ambar">Sin medir</b>}</FilaC>); })}</Caja>}
      <Caja nombre="Medir"><FilaC i="hora" t="Última medida" s={u ? momentoCorto(u.en) : 'Todavía no'}><button type="button" className="b2" disabled={va || !s.enLinea} aria-busy={va} onClick={() => void mide()}>{va ? 'Midiendo' : 'Medir ahora'}</button></FilaC></Caja>
      {!s.enLinea && <p className="pie-c1"><Ic n="sinred" />Para medir hace falta conexión.</p>}</>
  );
}
/** Con su título, para «Más» del técnico. */
export const UsoGratuito = () => <Apt i="grafico" t="Uso gratuito" c="suelto"><Medir /></Apt>;
