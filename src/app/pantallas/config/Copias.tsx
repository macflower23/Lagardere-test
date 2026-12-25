// Copias de seguridad: cómo van, hacer una ahora y bajarse el archivo para guardarlo aparte.
import { useState } from 'react';
import { enCorto, diaDe, momentoCorto } from '../../../comun/fechas.ts';
import { numero } from '../../../comun/dinero.ts';
import { copiaVieja, type Copias } from '../../../comun/tipos.ts';
import { Ic } from '../../iconos.tsx';
import { di, useEstado } from '../../nucleo.ts';
import { Apt, Datos } from '../../piezas.tsx';
import { pideD, useDoc } from '../../vivo.ts';
import { baja } from '../ficha/Documento.tsx';

export const useCopias = (si: boolean) => useDoc<Copias>(si ? 'sistema/copias' : null).d;
const pesa = (b: number) => (b < 1e6 ? `${numero(Math.max(1, Math.round(b / 1000)))} kB` : `${numero(Math.round(b / 1e5) / 10)} MB`);
export function CopiasDeSeguridad() {
  const s = useEstado(), c = useCopias(true), [va, ponVa] = useState<'' | 'hace' | 'baja'>(''), vieja = c !== undefined && copiaVieja(c, Date.now());
  const hace = async () => { ponVa('hace'); const r = await pideD<Copias>('copias/ahora', {}); di(r.d ? `Copia hecha: ${numero(r.d.fichas)} fichas` : r.mal, r.d ? 'ok' : 'alerta'); ponVa(''); };
  const trae = async () => {
    ponVa('baja');
    const r = await pideD<{ nombre: string; zip: string }>('copias/descargar', {});
    if (r.d) { baja(new Blob([Uint8Array.from(atob(r.d.zip), (x) => x.charCodeAt(0))], { type: 'application/zip' }), r.d.nombre); di('Copia descargada. Guárdala fuera de este ordenador'); } else di(r.mal, 'alerta');
    ponVa('');
  };
  return (
    <Apt i="candado" t="Copias de seguridad" c="filas">
      {vieja && <p className="nota i c p-rojo"><Ic n="alerta" />{c?.en ? 'Hace más de un día que no se hace la copia' : 'Todavía no hay ninguna copia'}</p>}
      {c?.mal && c.mal > c.en && <p className="nota i c p-rojo"><Ic n="alerta" />La última copia falló, {momentoCorto(c.mal)}</p>}
      <Datos l={[['Última copia', c === undefined ? 'Mirando' : c?.en ? momentoCorto(c.en) : <b className="mal">Ninguna</b>], !!c?.completa && ['Última completa', enCorto(diaDe(c.completa))], !!c?.en && ['Contiene', `${numero(c.fichas)} fichas, ${pesa(c.bytes)}`]]} />
      <p className="nada">Se hace sola cada noche. Descarga una a la semana y guárdala aparte: lleva todos los datos, sin las fotos.</p>
      <div className="dos"><button className="b2" disabled={!!va || !s.enLinea} onClick={() => void hace()}><Ic n="ok" />{va === 'hace' ? 'Haciendo' : 'Hacer ahora'}</button><button className="b2" disabled={!!va || !s.enLinea || !c?.en} onClick={() => void trae()}><Ic n="bajar" />{va === 'baja' ? 'Preparando' : 'Descargar'}</button></div>
    </Apt>
  );
}
