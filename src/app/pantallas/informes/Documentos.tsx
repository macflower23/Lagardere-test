// Informes › Documentos: cada informe que se puede descargar y dónde se eligen sus fechas.
import type { Modulo } from '../../../comun/permisos.ts';
import { ficha, puedo, useEstado } from '../../nucleo.ts';
import type { Icono } from '../../iconos.tsx';
import { Opt } from '../../piezas.tsx';
import { ve } from '../../ruta.ts';
import { mesActual } from './Historico.tsx';

export function Documentos() {
  const s = useEstado(), M = ficha(s)?.modulos ?? [], dinero = M.includes('incidencias') && puedo('importes', s), hist = (m: Modulo) => () => { mesActual(s.ap, m, s.hoy); ve('historico'); };
  const l: [unknown, Icono, string, string, () => void][] = [
    [M.includes('incidencias'), 'alerta', 'Incidencias', 'Las completadas entre dos fechas, con sus fotos', hist('incidencias')], [M.includes('preventivos'), 'escudo', 'Preventivos', 'La ficha de cada uno, con sus medidas', hist('preventivos')],
    [M.includes('vegetacion'), 'verde', 'Desbroce', 'Lo hecho entre dos fechas', hist('vegetacion')], [M.includes('limpieza'), 'limpio', 'Limpieza', 'Lo hecho entre dos fechas', hist('limpieza')], [M.includes('vegetacion'), 'sello', 'Partes', 'Los seis documentos del mes', () => ve('partes')],
    [dinero || (M.includes('incidencias') && puedo('planificar', s)), 'albaran', 'Albaranes', 'Una página por albarán, con sus archivos', () => ve('albaranes')], [dinero, 'euro', 'Certificación', 'El borrador o la emitida de un mes', () => ve('certificacion')],
  ];
  return <div className="filas">{l.filter(([x]) => x).map(([, i, t, x, haz]) => <Opt key={t} i={i} t={t} s={x} haz={haz} />)}</div>;
}
