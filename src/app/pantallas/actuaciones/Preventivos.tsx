// Actuaciones › Preventivos: lo atrasado y lo que toca hoy, con lo que ya se ha hecho.
import { estaFuera } from '../../../comun/operaciones.ts';
import { enDia } from '../../../comun/plan.ts';
import { puedo, trabajos, useEstado, type Vista } from '../../nucleo.ts';
import { oficio, vaTarde } from '../../piezas.tsx';
import { crea } from '../marco/Crear.tsx';
import type { PasoF } from './Flujo.tsx';
import { Listado } from './Listado.tsx';

const FLUJO: readonly PasoF[] = [
  ['Plan', 'La oficina dice cada cuánto toca y quién lo hace.', 'ambar'], ['Sale solo', 'El trabajo aparece el día que toca. En festivo pasa al siguiente.', 'ambar'], ['Ejecución', 'El técnico responde la ficha, mide y hace la foto.', 'azul'],
  ['Fuera de límite', 'Si una medida se pasa, se anota por qué y avisa a la oficina.', 'rojo'], ['Hecho', 'Queda en el histórico y cuenta para el informe del mes.', 'verde'],
];
const clase = (t: Vista) => (['agua', 'calor'].includes(oficio(t)) ? 'agua' : oficio(t) === 'limpio' ? 'aseo' : 'otro');
export function Preventivos() {
  const s = useEstado(), tarde = (t: Vista) => vaTarde(t, s.hoy), hecho = (t: Vista) => !t.abierto && !estaFuera(t), en = (e: string) => (t: Vista) => t.abierto && t.estado === e && !tarde(t) && !estaFuera(t), abierto = (e: string) => (t: Vista) => t.abierto && t.estado === e;
  const l = trabajos(s).filter((t) => t.modulo === 'preventivos' && (enDia(t, s.hoy, s.hoy) !== null || (t.abierto && estaFuera(t)))), tipo = (k: string) => (t: Vista) => clase(t) === k;
  return (
    <Listado clave="preventivos" nombre="Preventivos" uno="preventivo" ninguna="Ninguno" l={l} m={3} peso={(t) => (estaFuera(t) || t.rechazados ? 0 : tarde(t) ? 1 : !t.abierto ? 5 : t.estado === 'curso' ? 2 : t.estado === 'material' ? 4 : 3)} calendario="preventivos"
      tipos={[{ k: 'agua', t: 'Agua y calor', si: tipo('agua') }, { k: 'aseo', t: 'Aseos', si: tipo('aseo') }, { k: 'otro', t: 'Otros', si: tipo('otro') }]}
      estados={[{ k: 'tarde', t: 'Atrasados', c: 'rojo', si: (t) => tarde(t) && !estaFuera(t) }, { k: 'pendiente', t: 'Por hacer', c: 'ambar', si: en('previsto') }, { k: 'curso', t: 'En curso', c: 'azul', si: en('curso') }, { k: 'material', t: 'Sin material', c: 'gris', si: en('material') }, { k: 'fuera', t: 'Fuera', c: 'rojo', si: estaFuera }, { k: 'hoy', t: 'Hechos', c: 'verde', si: hecho }]}
      grupos={[{ k: 'pendiente', t: 'Por hacer', c: 'ambar', estado: 'previsto', si: abierto('previsto') }, { k: 'curso', t: 'En curso', c: 'azul', estado: 'curso', si: abierto('curso') }, { k: 'material', t: 'Sin material', c: 'gris', estado: 'material', si: abierto('material') }, { k: 'hoy', t: 'Hechos hoy', c: 'verde', estado: 'completado', si: (t) => !t.abierto }]}
      flujo={{ s: 'Preventivo · se repite solo', l: FLUJO }} vacio={{ i: 'plan', t: 'Hoy no toca ningún preventivo', s: 'Los de otros días están en el Calendario.', ...(puedo('planificar', s) && { b: 'Crear uno', haz: () => crea('preventivo') }) }} />
  );
}
