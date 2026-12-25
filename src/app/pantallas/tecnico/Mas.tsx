// Técnico › Más: consultar lo de la oficina, los envíos y su cuenta. Cada cosa se abre en su ventana.
import type { ReactNode } from 'react';
import type { Icono } from '../../iconos.tsx';
import { ficha, manda, puedo, useEstado } from '../../nucleo.ts';
import { Franja, Hoja, Opt, sitRed, Subt, useRecuerdo } from '../../piezas.tsx';
import { consulta, ve } from '../../ruta.ts';
import { Aspecto } from '../config/Aspecto.tsx';
import { CopiasDeSeguridad } from '../config/Copias.tsx';
import { Cuenta } from '../config/Cuenta.tsx';
import { Envios } from '../config/Envios.tsx';
import { PreferenciasAvisos } from '../config/MisAvisos.tsx';
import { UsoGratuito } from '../config/Uso.tsx';
import { deCampo, soloConsulta } from '../marco/estructura.ts';
import { usaSalida } from '../marco/Salida.tsx';
import { Titulo } from './Titulo.tsx';

/** Lo que se abre encima. La clave se recuerda: desde la cabecera se llega a Envíos ya abierto. */
const VENTANA: Record<string, [string, () => ReactNode]> = {
  envios: ['Envíos', () => <Envios />], avisos: ['Notificaciones', () => <PreferenciasAvisos />], aspecto: ['Aspecto', () => <Aspecto />], cuenta: ['Cuenta', () => <Cuenta sinSalir />],
  copias: ['Copias', () => <CopiasDeSeguridad />], uso: ['Uso gratuito', () => <UsoGratuito />],
};
const TEMA = { auto: 'Automático', claro: 'Claro', oscuro: 'Oscuro' };
type Linea = readonly [k: string, i: Icono, s?: string, haz?: () => void];
export function Mas() {
  const s = useEstado(), m = ficha(s), red = sitRed(s), n = s.envios.length, mal = red.c === 'rojo', [v, pon] = useRecuerdo('mas-ventana', ''), { pide, dialogo } = usaSalida(), x = VENTANA[v];
  const grupo = (t: string, l: readonly Linea[]) => <section aria-label={t}><Subt t={t} /><div className="filas">{l.map(([k, i, sub, haz]) => <Opt key={k} i={i} t={VENTANA[k]?.[0] ?? k} {...(sub && { s: sub })} {...(k === 'envios' && mal && { k: 'rojo' })} haz={haz ?? (() => pon(k))}>{k === 'envios' && n > 0 && <span className={`cuantos${mal ? ' rojo' : ''}`}>{n}</span>}</Opt>)}</div></section>;
  return (
    <><Titulo t="Más" />{mal && <Franja i="alerta" k="rojo" t="Hay algo que no se ha enviado" haz={() => pon('envios')} />}
      <div className="grupos">
        {!soloConsulta(s) ? grupo('Oficina', [['Ir a la oficina', 'lista', '', () => ve('')]]) : grupo('Consultar', [['Histórico', 'hora', '', () => consulta('historico')], ['Análisis', 'barras', '', () => consulta('estadisticas')], ...(deCampo(m) ? [['Partes', 'sello', '', () => consulta('partes')] as const] : [])])}
        {puedo('personas', s) && grupo('Administración', [...(manda(s) ? [['copias', 'nube'] as const] : []), ['uso', 'grafico']])}
        {grupo('Tu cuenta', [['envios', red.i, red.t], ['avisos', 'campana', 'De qué quieres enterarte'], ['aspecto', 'sol', TEMA[s.tema]], ['cuenta', 'persona', m?.nombre], ['Cerrar sesión', 'salir', '', pide]])}</div>
      {x && <Hoja t={x[0]} c="auto" cierra={() => pon('')}><div className="conf">{x[1]()}</div></Hoja>}{dialogo}</>
  );
}
