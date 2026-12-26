// Actuaciones › Incidencias: las abiertas y las cerradas hoy.
import { useEffect } from 'react';
import { puedo, trabajo, trabajoDeBaja, trabajos, trae, useEstado, type Vista } from '../../nucleo.ts';
import { Chip, Hueco, useRecuerdo, vaTarde } from '../../piezas.tsx';
import { abre } from '../../ruta.ts';
import { usePorAprobar } from '../comun.tsx';
import { usePendiente } from '../paneles/MisTareas.tsx';
import { crea } from '../marco/Crear.tsx';
import { puedeAvisar } from '../marco/estructura.ts';
import { deHoy, Listado } from './Listado.tsx';
import type { PasoF } from './Flujo.tsx';
import { Caben } from './Tablero.tsx';

const FLUJO: readonly PasoF[] = [
  ['Alta', 'Oficina o técnico', 'Apunta qué pasa y dónde.', 'Pendiente', 'ambar'], ['Asignación', 'Oficina', 'Pone técnico y día. El técnico recibe un aviso.', 'Con técnico', 'viola'], ['Ejecución', 'Técnico', 'Hace la foto y anota el material y las horas.', 'En curso', 'azul'],
  ['Cierre', 'Técnico', 'Queda cerrada con su foto. Se puede reabrir con un motivo.', 'Completada', 'verde'], ['Albarán y certificación', 'Oficina', 'El material y las obras menores pasan al mes que toca.', 'Certificada', 'gris'],
];
const chips = (t: Vista) => <Caben><Chip i="lugar">{t.lugar || 'Sin lugar'}</Chip>{t.zona && <Chip i="capas">{t.zona}</Chip>}</Caben>;
export function Incidencias() {
  const s = useEstado(), { lejos } = usePendiente(), aprueba = (t: Vista) => t.presupuesto === 'aprobar', hecha = (t: Vista) => !t.abierto && !aprueba(t), tarde = (t: Vista) => vaTarde(t, s.hoy), en = (e: string) => (t: Vista) => t.abierto && t.estado === e && !aprueba(t), suya = (e: string) => (t: Vista) => en(e)(t) && !tarde(t);
  // Una incidencia cerrada hace días ya no está entre las cargadas, pero su presupuesto puede seguir por aprobar: se trae, y sale y cuenta aquí igual que en el Resumen.
  // La primera vez se espera por ellos, dos segundos como mucho: si no, las cuentas cambiarían solas nada más salir.
  const apr = usePorAprobar(), [enteras, ponEnteras] = useRecuerdo('incidencias-enteras', false), faltan = apr?.filter((id) => !trabajo(id) && !trabajoDeBaja(id) && !s.faltan.includes(id)), ya = !!faltan && !faltan.length && s.carga === 'lista', espera = !enteras && !ya && s.enLinea && s.carga === 'lista' && puedo('importes', s);
  useEffect(() => { for (const id of faltan ?? []) trae(id); }, [apr, s.carga]);
  useEffect(() => { if (ya) ponEnteras(true); }, [ya, s.ap]);
  useEffect(() => { if (!espera) return; const t = setTimeout(() => ponEnteras(true), 2000); return () => clearTimeout(t); }, [espera, s.ap]);
  const l = trabajos(s).filter((t) => t.modulo === 'incidencias' && (deHoy(t, s.hoy) || aprueba(t))), peso = (t: Vista) => (t.rechazados || tarde(t) ? 0 : aprueba(t) ? 1 : hecha(t) ? 5 : t.estado === 'curso' ? 2 : t.estado === 'material' ? 4 : 3);
  if (espera || !lejos) return <Hueco altos={[192, 64, 68, 58, 194, 194]} />;
  return (
    <Listado clave="incidencias" nombre="Incidencias" uno="incidencia" ninguna="Ninguna" l={l} parte={lejos === 'mal'} m={3} chips={chips} peso={peso} maximo calendario="incidencias"
      tipos={[{ k: 'averia', t: 'Averías', si: (t) => !t.menor }, { k: 'obra', t: 'Obra menor', si: (t) => t.menor }, { k: 'maximo', t: 'MÁXIMO', si: (t) => t.maximo }]}
      estados={[{ k: 'tarde', t: 'Atrasadas', c: 'rojo', si: tarde }, { k: 'pendiente', t: 'Pendientes', c: 'ambar', si: suya('previsto') }, { k: 'curso', t: 'En curso', c: 'azul', si: suya('curso') }, { k: 'material', t: 'Sin material', c: 'gris', si: suya('material') }, { k: 'aprobar', t: 'Por aprobar', c: 'viola', si: aprueba }, { k: 'hoy', t: 'Hechas hoy', c: 'verde', si: hecha }]}
      grupos={[{ k: 'pendiente', t: 'Pendientes', c: 'ambar', estado: 'previsto', si: en('previsto') }, { k: 'curso', t: 'En curso', c: 'azul', estado: 'curso', si: en('curso') }, { k: 'material', t: 'Sin material', c: 'gris', estado: 'material', si: en('material') }, { k: 'aprobar', t: 'Por aprobar', c: 'viola', si: aprueba, paso: { t: 'Aprobar', i: 'sello', haz: (t) => abre(t.id, 'economica'), si: puedo('aprobar', s) } }, { k: 'hoy', t: 'Hechas hoy', c: 'verde', estado: 'completado', si: hecha }]}
      flujo={{ s: 'Incidencia · del aviso al cierre', l: FLUJO }} vacio={{ i: 'ok', t: 'Ninguna incidencia abierta', s: 'Cuando alguien avise de algo, saldrá aquí.', ...(puedeAvisar(s) && { b: 'Crear una', haz: () => crea('incidencia') }) }} />
  );
}
