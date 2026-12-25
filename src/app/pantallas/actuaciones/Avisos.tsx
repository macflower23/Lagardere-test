// Actuaciones › Avisos: avisos, peligros, trabajos puntuales y extraordinarios. Un aviso no se atrasa: sale cada día hasta que se resuelve.
import { sumaDias } from '../../../comun/fechas.ts';
import { seccionDe } from '../../../comun/plan.ts';
import { trabajos, useEstado, type Vista } from '../../nucleo.ts';
import { crea } from '../marco/Crear.tsx';
import { puedeAvisar } from '../marco/estructura.ts';
import type { PasoF } from './Flujo.tsx';
import { Listado } from './Listado.tsx';

const FLUJO: readonly PasoF[] = [
  ['Aviso', 'Quien lo ve lo apunta, con foto y su sitio en el plano.', 'ambar'], ['Asignación', 'La oficina pone técnico. Mientras tanto, sale cada día.', 'ambar'], ['En curso', 'El técnico va, lo resuelve y hace la foto.', 'azul'], ['Resuelto', 'Queda cerrado, con quién y cuándo.', 'verde'],
];
export function Avisos() {
  const s = useEstado(), hecho = (t: Vista) => !t.abierto && t.cerrado === s.hoy, antes = (t: Vista) => t.abierto && t.previsto < s.hoy, curso = (t: Vista) => t.abierto && t.estado === 'curso', luego = (t: Vista) => t.abierto && t.previsto > s.hoy;
  const l = trabajos(s).filter((t) => ['avisos', 'puntual', 'extra'].includes(seccionDe(t)) && (t.abierto || (t.cerrado ?? '') >= sumaDias(s.hoy, -7))), de = (k: string) => (t: Vista) => seccionDe(t) === k;
  return (
    <Listado clave="avisos" nombre="Avisos" uno="aviso" ninguna="Ninguno" sinTarde l={l} m={3} peso={(t) => (!t.abierto ? 9 : t.rechazados || t.labor === 'extra' || t.labor === 'peligro' ? 0 : t.estado === 'curso' ? 1 : antes(t) ? 2 : 3)}
      tipos={[{ k: 'avisos', t: 'Avisos', si: de('avisos') }, { k: 'puntual', t: 'Puntuales', si: de('puntual') }, { k: 'extra', t: 'Extras', si: de('extra') }]}
      estados={[{ k: 'antes', t: 'De antes', c: 'ambar', si: antes }, { k: 'hoy', t: 'Para hoy', c: 'ambar', si: (t) => t.abierto && !antes(t) && !luego(t) }, ...(l.some(luego) ? [{ k: 'luego', t: 'Después', c: 'azul', si: luego }] : []), { k: 'curso', t: 'En curso', c: 'azul', si: curso }, { k: 'nadie', t: 'Sin técnico', c: 'ambar', si: (t) => t.abierto && !Object.keys(t.tecnicos).length }, { k: 'peligro', t: 'Peligros', c: 'rojo', si: (t) => t.abierto && t.labor === 'peligro' }, { k: 'hecho', t: 'Hechos hoy', c: 'verde', si: hecho }]}
      grupos={[{ k: 'pendiente', t: 'Pendientes', c: 'ambar', estado: 'previsto', si: (t) => t.abierto && (t.estado === 'previsto' || t.estado === 'material') }, { k: 'curso', t: 'En curso', c: 'azul', estado: 'curso', si: curso }, { k: 'hecho', t: 'Resueltos', c: 'verde', estado: 'completado', si: (t) => !t.abierto }]}
      flujo={{ s: 'Aviso · de lo visto a lo resuelto', l: FLUJO }} vacio={{ i: 'campana', t: 'Ningún aviso abierto', s: 'Cuando alguien vea algo en el campo, saldrá aquí.', ...(puedeAvisar(s) && { b: 'Crear uno', haz: () => crea('aviso') }) }} />
  );
}
