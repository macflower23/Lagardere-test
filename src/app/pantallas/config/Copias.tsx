// Copias de seguridad: cómo van, hacer una ahora y bajarse el archivo para guardarlo aparte.
import { useState } from 'react';
import { diaDe, enCorto, momentoCorto } from '../../../comun/fechas.ts';
import { numero } from '../../../comun/dinero.ts';
import { copiaVieja, type Copias } from '../../../comun/tipos.ts';
import { Ic } from '../../iconos.tsx';
import { di, useEstado } from '../../nucleo.ts';
import { Apt, Fallida, Nota, Pil } from '../../piezas.tsx';
import { pideD, useDoc } from '../../vivo.ts';
import { baja } from '../ficha/Documento.tsx';
import { Caja, Espera, FilaC } from './Filas.tsx';

export const useCopias = (si: boolean) => useDoc<Copias>(si ? 'sistema/copias' : null).d;
const pesa = (b: number) => (b < 1e6 ? `${numero(Math.max(1, Math.round(b / 1000)))} kB` : `${numero(Math.round(b / 1e5) / 10)} MB`);
/** La sección. */
export function Copiar() {
  const s = useEstado(), { d: c, mal } = useDoc<Copias>('sistema/copias'), [va, ponVa] = useState<'' | 'hace' | 'baja'>('');
  // Mientras se pide el código, el botón pulsado no se apaga: al cancelar, el foco tiene que poder volver a él.
  const hace = async () => { if (va) return; ponVa('hace'); const r = await pideD<Copias>('copias/ahora', {}); di(r.d ? `Copia hecha: ${numero(r.d.fichas)} fichas` : r.mal, r.d ? 'ok' : 'alerta'); ponVa(''); };
  const trae = async () => {
    if (va) return;
    ponVa('baja');
    const r = await pideD<{ nombre: string; zip: string }>('copias/descargar', {});
    if (r.d) { baja(new Blob([Uint8Array.from(atob(r.d.zip), (x) => x.charCodeAt(0))], { type: 'application/zip' }), r.d.nombre); di('Copia descargada. Guárdala fuera de este ordenador'); } else di(r.mal, 'alerta');
    ponVa('');
  };
  if (mal) return <Fallida t="No se ha podido cargar">Comprueba la conexión. No significa que no haya copias.</Fallida>;
  if (c === undefined) return <Espera altos={[48, 206, 138]} />;
  const vieja = copiaVieja(c, Date.now()), fallo = !!c?.mal && c.mal > c.en;
  return (
    <><Nota i="info">Se hace sola <b>cada noche</b>. Descarga una a la semana y guárdala aparte: lleva todos los datos, sin las fotos.</Nota>
      {vieja && <Nota i="alerta" k="rojo">{c?.en ? 'Hace más de un día que no se hace la copia' : 'Todavía no hay ninguna copia'}</Nota>}
      {fallo && <Nota i="alerta" k="rojo">La última copia falló: {momentoCorto(c.mal).toLowerCase()}</Nota>}
      <Caja nombre="Cómo van las copias">
        <FilaC i="nubeok" t="Última copia" s={c?.en ? momentoCorto(c.en) : 'Ninguna'} {...(vieja && { k: 'rojo' })}><Pil c={vieja ? 'rojo' : 'verde'}>{vieja ? 'Falta' : 'Al día'}</Pil></FilaC>
        {!!c?.completa && <FilaC i="capas" t="Última completa" s="Con todos los datos"><b>{enCorto(diaDe(c.completa))}</b></FilaC>}
        {!!c?.en && <FilaC i="caja" t="Contiene" s={`${numero(c.fichas)} fichas`}><b>{pesa(c.bytes)}</b></FilaC>}
      </Caja>
      <Caja nombre="Hacer y descargar">
        <FilaC i="candado" t="Hacer una copia" s="Sin esperar a la noche"><button type="button" className="b2" disabled={va === 'baja' || !s.enLinea} aria-busy={va === 'hace'} onClick={() => void hace()}>{va === 'hace' ? 'Haciendo' : 'Hacer ahora'}</button></FilaC>
        <FilaC i="bajar" t="Bajar la última" s="Para guardarla aparte"><button type="button" className="b2" disabled={va === 'hace' || !s.enLinea || !c?.en} aria-busy={va === 'baja'} onClick={() => void trae()}>{va === 'baja' ? 'Preparando' : 'Descargar'}</button></FilaC>
      </Caja>
      {!s.enLinea && <p className="pie-c1"><Ic n="sinred" />Para hacerla o descargarla hace falta conexión.</p>}</>
  );
}
/** Con su título, para «Más» del técnico. */
export const CopiasDeSeguridad = () => <Apt i="candado" t="Copias de seguridad" c="suelto"><Copiar /></Apt>;
