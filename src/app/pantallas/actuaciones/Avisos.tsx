// Actuaciones › Avisos: avisos, peligros, trabajos puntuales y extraordinarios. Un aviso no se atrasa: sale cada día hasta que se resuelve.
import { sumaDias } from '../../../comun/fechas.ts';
import { seccionDe } from '../../../comun/plan.ts';
import { trabajos, useEstado, type Vista } from '../../nucleo.ts';
import { Chip, Hueco } from '../../piezas.tsx';
import { crea } from '../marco/Crear.tsx';
import { puedeAvisar } from '../marco/estructura.ts';
import { usePendiente } from '../paneles/MisTareas.tsx';
import type { PasoF } from './Flujo.tsx';
import { Listado } from './Listado.tsx';
import { Caben, porDia } from './Tablero.tsx';

const FLUJO: readonly PasoF[] = [
  ['Aviso', 'Quien lo ve', 'Lo apunta, con foto y su sitio en el plano.', 'Pendiente', 'ambar'], ['Asignación', 'Oficina', 'Pone técnico. Mientras tanto, sale cada día.', 'Con técnico', 'viola'], ['Ejecución', 'Técnico', 'Va, lo resuelve y hace la foto.', 'En curso', 'azul'], ['Cierre', 'Técnico', 'Queda cerrado, con quién y cuándo. Aquí se ve siete días más.', 'Resuelto', 'verde'],
];
const chips = (t: Vista) => <Caben><Chip i="lugar">{t.lugar || (t.punto ? 'Punto en el plano' : 'Sin lugar')}</Chip>{t.labor === 'peligro' ? <Chip i="alerta">Peligro</Chip> : t.hora ? <Chip i="hora">{t.hora}</Chip> : t.zona && <Chip i="capas">{t.zona}</Chip>}</Caben>;
export function Avisos() {
  const s = useEstado(), { lejos } = usePendiente(), antes = (t: Vista) => t.abierto && t.previsto < s.hoy, curso = (t: Vista) => t.abierto && t.estado === 'curso', hecho = (t: Vista) => !t.abierto, de = (k: string) => (t: Vista) => seccionDe(t) === k;
  const l = trabajos(s).filter((t) => ['avisos', 'puntual', 'extra'].includes(seccionDe(t)) && (t.abierto || (t.cerrado ?? '') >= sumaDias(s.hoy, -7))), luego = l.some((t) => t.abierto && t.previsto > s.hoy);
  if (!lejos) return <Hueco altos={[192, 64, 68, 58, 194, 194]} />;
  return (
    <Listado clave="avisos" nombre="Trabajos" uno="aviso" ninguna="Ninguno" sinTarde l={l} parte={lejos === 'mal'} m={3} chips={chips} peso={(t) => (hecho(t) ? 9 - porDia(t.cerrado ?? s.hoy) : (t.rechazados || t.labor === 'extra' || t.labor === 'peligro' ? 0 : curso(t) ? 1 : 2) + porDia(t.previsto))}
      tipos={[{ k: 'avisos', t: 'Avisos', si: de('avisos') }, { k: 'puntual', t: 'Puntuales', si: de('puntual') }, { k: 'extra', t: 'Extras', si: de('extra') }]}
      estados={[{ k: 'antes', t: 'De antes', c: 'ambar', si: antes }, { k: 'hoy', t: luego ? 'Desde hoy' : 'Para hoy', c: 'ambar', si: (t) => t.abierto && !antes(t) }, { k: 'curso', t: 'En curso', c: 'azul', si: curso }, { k: 'nadie', t: 'Sin técnico', c: 'ambar', si: (t) => t.abierto && !Object.keys(t.tecnicos).length }, { k: 'peligro', t: 'Peligros', c: 'rojo', si: (t) => t.abierto && t.labor === 'peligro' }, { k: 'hecho', t: 'Resueltos', c: 'verde', si: hecho }]}
      grupos={[{ k: 'pendiente', t: 'Pendientes', c: 'ambar', estado: 'previsto', si: (t) => t.abierto && (t.estado === 'previsto' || t.estado === 'material') }, { k: 'curso', t: 'En curso', c: 'azul', estado: 'curso', si: curso }, { k: 'hecho', t: 'Resueltos', c: 'verde', estado: 'completado', si: hecho }]}
      flujo={{ s: 'Aviso · de lo visto a lo resuelto', l: FLUJO }} vacio={{ i: 'campana', t: 'Ningún aviso abierto', s: 'Cuando alguien vea algo en el campo, saldrá aquí.', ...(puedeAvisar(s) && { b: 'Crear uno', haz: () => crea('aviso') }) }} />
  );
}
