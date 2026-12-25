// Uso gratuito: cuánto se gasta de lo que no se paga. Al 60 % avisa y al 80 % urge. Lo que no se ha podido medir se dice.
import { useState } from 'react';
import { momentoCorto } from '../../../comun/fechas.ts';
import { gasto, nivelUso, USO, type Uso } from '../../../comun/tipos.ts';
import { Ic } from '../../iconos.tsx';
import { di, useEstado } from '../../nucleo.ts';
import { Apt, Datos, Nota } from '../../piezas.tsx';
import { pideD, useDoc } from '../../vivo.ts';

export const useUso = (si: boolean) => useDoc<Uso>(si ? 'sistema/uso' : null).d;
export function UsoGratuito() {
  const s = useEstado(), u = useUso(true), [va, ponVa] = useState(false), alto = u?.medidas.filter((m) => nivelUso(m)) ?? [];
  const mide = async () => { ponVa(true); const r = await pideD<Uso>('uso/ahora', {}); const sin = r.d?.medidas.filter((m) => m.mal).length ?? 0; di(!r.d ? r.mal : sin ? `Medido, salvo ${sin} de ${r.d.medidas.length}` : 'Uso medido', r.d && !sin ? 'ok' : 'alerta'); ponVa(false); };
  return (
    <Apt i="grafico" t="Uso gratuito" c="filas">
      {alto.map((m) => <Nota i="alerta" k={nivelUso(m)} key={m.id}>{USO[m.id].nombre}: {gasto(m)} % del tope</Nota>)}
      <Datos l={[['Medido', u === undefined ? 'Mirando' : u ? momentoCorto(u.en) : 'Todavía no'], ...(u?.medidas ?? []).map((m): [string, string] => [USO[m.id].nombre, m.mal || `${gasto(m)} % ${USO[m.id].plazo}`])]} />
      <p className="nada">Se mide cada noche. Del sitio web avisa Netlify por correo, al 50, 75 y 100 %.</p>
      <div className="dos"><button className="b2" disabled={va || !s.enLinea} onClick={() => void mide()}><Ic n="ok" />{va ? 'Midiendo' : 'Medir ahora'}</button></div>
    </Apt>
  );
}
