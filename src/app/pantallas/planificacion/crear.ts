// Lo que se crea desde la hoja sin pasar por un formulario: el parte de fotos de un día y el control del mes.
import { collection, getDocs, query, where } from 'firebase/firestore';
import { primerDia, ultimoDia, type Dia } from '../../../comun/fechas.ts';
import type { Tipo } from '../../../comun/fichas.ts';
import { TIPO_PARTE } from '../../../comun/plan.ts';
import { db } from '../../firebase.ts';
import { di, lee, nuevoId, opera } from '../../nucleo.ts';

/** Con la ficha puesta y sin nada más que elegir. Sin esa ficha en este aeropuerto, `sin`: hay que ir al formulario. */
async function deFicha(es: (t: Tipo) => boolean, previsto: Dia, ap: string, hasta = ''): Promise<{ id: string; nombre: string } | 'sin' | null> {
  const l = await getDocs(query(collection(db, `aeropuertos/${ap}/tipos`), where('modulo', '==', 'vegetacion'))).catch(() => null);
  if (!l || (l.empty && l.metadata.fromCache)) { di('No se ha podido leer la ficha. Comprueba la conexión', 'alerta'); return null; }
  const t = l.docs.map((x) => x.data() as Tipo).find((x) => x.activo && es(x));
  if (!t) return 'sin';
  const id = nuevoId();
  return (await opera('crear', id, { titulo: t.nombre, descripcion: t.descripcion, lugar: t.lugar, zona: '', categoria: t.nombre, previsto, hora: '', tecnicos: {}, aviso: '', maximo: false, menor: false, pedido: '', hasta, punto: '', correctiva: false, apertura: '', modulo: 'vegetacion', tipo: t.id, tipoVersion: t.version, aposta: false, ficha: { bloques: t.bloques, importante: t.importante, herramienta: t.herramienta, color: t.color, fotoOpcional: t.fotoOpcional } }, undefined, ap)) ? { id, nombre: t.nombre } : null;
}
export const creaParte = (d: Dia, ap: string) => deFicha((t) => t.id === TIPO_PARTE, d, ap);
/** Es uno por mes: nace el día 1 y dura hasta el último. */
export const creaControl = (mes: string) => deFicha((t) => t.bloques.some((b) => b.modelo === 'rgs03'), primerDia(mes), lee().ap, ultimoDia(mes));
