// Trabajos que se repiten. Se guarda la regla y de ella salen las fechas: nunca al revés.
import { diaSemana, diasEntre, esDia, sumaDias, ultimoDia, type Dia } from './fechas.ts';
import type { Modulo } from './permisos.ts';
import type { Autoria } from './tipos.ts';

export type Regla =
  /** Días de la semana, 1 = lunes. De lunes a viernes es [1,2,3,4,5] */
  | { cada: 'semana'; dias: number[] }
  | { cada: 'quincena' }
  /** Un día fijo. En los meses que no lo tienen vale el último: con 31, siempre fin de mes */
  | { cada: 'mes'; meses: number; dia: number }
  /** «El primer lunes». 5 es el último */
  | { cada: 'mes'; meses: number; orden: number; diaSemana: number };
export type Festivos = Record<Dia, string>;
export interface Vez { base: Dia; dia: Dia }

/** Meses por delante que siempre están planificados */
export const HORIZONTE_MESES = 12;
const mesMas = (d: Dia, n: number): string => { const [a, m] = d.split('-').map(Number) as [number, number], t = a * 12 + m - 1 + n; return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}`; };
export const horizonte = (hoy: Dia): Dia => ultimoDia(mesMas(hoy, HORIZONTE_MESES));

const laborable = (d: Dia, f: Festivos) => diaSemana(d) < 6 && !f[d];
export function siguienteLaborable(d: Dia, f: Festivos): Dia { while (!laborable(d, f)) d = sumaDias(d, 1); return d; }

function bases(r: Regla, desde: Dia, hasta: Dia): Dia[] {
  const l: Dia[] = [];
  if (r.cada === 'semana') { for (let d = desde; d <= hasta; d = sumaDias(d, 1)) if (r.dias.includes(diaSemana(d))) l.push(d); return l; }
  if (r.cada === 'quincena') { for (let d = desde; d <= hasta; d = sumaDias(d, 14)) l.push(d); return l; }
  for (let i = 0; ; i += r.meses) {
    const mes = mesMas(desde, i), fin = ultimoDia(mes);
    if (`${mes}-01` > hasta) return l;
    let d: Dia;
    if ('dia' in r) d = `${mes}-${String(Math.min(r.dia, Number(fin.slice(8)))).padStart(2, '0')}`;
    else if (r.orden === 5) d = sumaDias(fin, -((diaSemana(fin) - r.diaSemana + 7) % 7));
    else d = sumaDias(`${mes}-01`, ((r.diaSemana - diaSemana(`${mes}-01`) + 7) % 7) + (r.orden - 1) * 7);
    if (d >= desde && d <= hasta) l.push(d);
  }
}
/**
 * Las veces que toca entre dos días. `base` es la fecha de la regla y no cambia nunca; `dia`, cuándo se hace.
 * Un festivo pasa al siguiente laborable; si ese día ya tocaba, se omite. Por eso los diarios se saltan el festivo.
 */
export function veces(r: Regla, desde: Dia, hasta: Dia, festivos: Festivos = {}): Vez[] {
  const B = bases(r, desde, hasta), ocupado = new Set<Dia>(), l: Vez[] = [];
  const directo = (d: Dia) => !festivos[d] && (r.cada === 'semana' || diaSemana(d) < 6);
  for (const d of B) if (directo(d)) ocupado.add(d);
  for (const base of B) {
    if (directo(base)) { l.push({ base, dia: base }); continue; }
    const dia = siguienteLaborable(base, festivos);
    if (ocupado.has(dia)) continue;
    ocupado.add(dia);
    l.push({ base, dia });
  }
  return l;
}

/* ---------- Cómo se elige y cómo se lee ---------- */
export const FRECUENCIAS = { todos: 'Todos los días', diaria: 'De lunes a viernes', lxv: 'Lunes, miércoles y viernes', semanal: 'Cada semana', quincenal: 'Cada dos semanas', mensual: 'Cada mes', trimestral: 'Cada tres meses', semestral: 'Cada seis meses', anual: 'Cada año' } as const;
export type Frecuencia = keyof typeof FRECUENCIAS;
const MESES: Partial<Record<Frecuencia, number>> = { mensual: 1, trimestral: 3, semestral: 6, anual: 12 };
export const DIAS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
const ORDEN = ['', 'primer', 'segundo', 'tercer', 'cuarto', 'último'];
export const ordenDe = (d: Dia): number => { const n = Math.ceil(Number(d.slice(8)) / 7); return n > 4 ? 5 : n; };
export const esDelMes = (f: Frecuencia) => f in MESES;
/** La regla sale de la frecuencia y del primer día. `porSemana`: «el primer lunes» en vez de «el día 5». */
export function reglaDe(f: Frecuencia, desde: Dia, porSemana = false): Regla {
  if (f === 'todos') return { cada: 'semana', dias: [1, 2, 3, 4, 5, 6, 7] };
  if (f === 'diaria') return { cada: 'semana', dias: [1, 2, 3, 4, 5] };
  if (f === 'lxv') return { cada: 'semana', dias: [1, 3, 5] };
  if (f === 'semanal') return { cada: 'semana', dias: [diaSemana(desde)] };
  if (f === 'quincenal') return { cada: 'quincena' };
  const meses = MESES[f]!;
  return porSemana ? { cada: 'mes', meses, orden: ordenDe(desde), diaSemana: diaSemana(desde) } : { cada: 'mes', meses, dia: Number(desde.slice(8)) };
}
/** La frecuencia que da esa regla empezando ese día. Vacía si no la da ninguna: entonces se enseña y se guarda la suya, no una parecida. */
export function frecuenciaDe(r: Regla, desde: Dia): Frecuencia | '' {
  const igual = (x: Regla) => nombreRegla(x) === nombreRegla(r);
  return (Object.keys(FRECUENCIAS) as Frecuencia[]).find((f) => igual(reglaDe(f, desde)) || (f in MESES && igual(reglaDe(f, desde, true)))) ?? '';
}
export const enOrden = (d: Dia) => `El ${ORDEN[ordenDe(d)]} ${DIAS[diaSemana(d) - 1]}`;
export function nombreRegla(r: Regla): string {
  if (r.cada === 'quincena') return 'Cada dos semanas';
  if (r.cada === 'semana') return r.dias.length === 1 ? `Cada ${DIAS[r.dias[0]! - 1]}` : r.dias.join() === '1,2,3,4,5' ? FRECUENCIAS.diaria : r.dias.join() === '1,3,5' ? FRECUENCIAS.lxv : r.dias.length === 7 ? FRECUENCIAS.todos : r.dias.map((d, i) => `${i === 0 ? '' : i === r.dias.length - 1 ? ' y ' : ', '}${DIAS[d - 1]}`).join('').replace(/^./, (x) => x.toUpperCase());
  const c = r.meses === 1 ? 'cada mes' : r.meses === 12 ? 'cada año' : `cada ${r.meses} meses`;
  return 'dia' in r ? (r.dia === 31 ? `El último día, ${c}` : `El día ${r.dia}, ${c}`) : `El ${ORDEN[r.orden]} ${DIAS[r.diaSemana - 1]}, ${c}`;
}
const entero = (v: unknown, a: number, b: number): v is number => Number.isInteger(v) && (v as number) >= a && (v as number) <= b;
export function leeRegla(v: unknown): Regla | null {
  const r = v as Record<string, unknown> | null;
  if (!r || typeof r !== 'object') return null;
  if (r.cada === 'quincena') return { cada: 'quincena' };
  if (r.cada === 'semana') return Array.isArray(r.dias) && r.dias.length > 0 && new Set(r.dias).size === r.dias.length && r.dias.every((d) => entero(d, 1, 7)) ? { cada: 'semana', dias: [...(r.dias as number[])].sort() } : null;
  if (r.cada !== 'mes' || ![1, 2, 3, 4, 6, 12].includes(r.meses as number)) return null;
  const meses = r.meses as number;
  if (entero(r.dia, 1, 31)) return { cada: 'mes', meses, dia: r.dia };
  return entero(r.orden, 1, 5) && entero(r.diaSemana, 1, 7) ? { cada: 'mes', meses, orden: r.orden, diaSemana: r.diaSemana } : null;
}

/* ---------- Ubicaciones que van rotando ---------- */
/** El día `desde` le toca a la ubicación número `empieza`. Un festivo no desplaza la rueda. */
export interface Ciclo { cada: 'laborable' | 'mes'; desde: Dia; empieza: number; lugares: string[] }
/** Días de lunes a viernes entre dos fechas. En fin de semana cuenta como el viernes anterior. */
const cuentaLaborables = (a: Dia, b: Dia): number => {
  const n = (d: Dia) => { const t = diasEntre('2024-01-01', d), s = Math.floor(t / 7); return s * 5 + Math.min(t - s * 7, 4); };
  return n(b) - n(a);
};
const meses = (d: Dia) => Number(d.slice(0, 4)) * 12 + Number(d.slice(5, 7));
export function turno(c: Ciclo, d: Dia): number {
  const n = c.cada === 'mes' ? meses(d) - meses(c.desde) : cuentaLaborables(c.desde, d), t = c.lugares.length;
  return (((n + c.empieza - 1) % t) + t) % t;
}
export const ubicacion = (c: Ciclo, d: Dia): string => c.lugares[turno(c, d)] ?? '';

export interface Serie {
  id: string;
  modulo: Modulo;
  tipo: string;
  /** Vacío: el nombre del tipo */
  titulo: string;
  lugar: string;
  hora: string;
  tecnicos: Record<string, string>;
  regla: Regla;
  desde: Dia;
  /** Hasta cuándo está planificada */
  hecha: Dia;
  /** Versión del tipo con la que se planificó */
  tipoVersion: number;
  activa: boolean;
  cambios: (Autoria & { texto: string })[];
  version: number;
}
export const esFestivos = (v: unknown): v is Festivos => !!v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length <= 200 && Object.entries(v).every(([d, n]) => esDia(d) && typeof n === 'string' && n.trim().length > 0 && n.length <= 60);
