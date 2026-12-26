// Los días se guardan como texto AAAA-MM-DD y los momentos en hora universal.
// Todo lo que se enseña usa la hora de España, sea cual sea la del aparato.
export type Dia = string;
export const ZONA = 'Europe/Madrid';

const partes = new Intl.DateTimeFormat('en-CA', { timeZone: ZONA, year: 'numeric', month: '2-digit', day: '2-digit' });
const hora = new Intl.DateTimeFormat('es-ES', { timeZone: ZONA, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const largo = new Intl.DateTimeFormat('es-ES', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' });
const mesLargo = new Intl.DateTimeFormat('es-ES', { timeZone: 'UTC', month: 'long', year: 'numeric' });

export const diaDe = (momento: string | number | Date): Dia => partes.format(new Date(momento));
export const horaDe = (momento: string | number | Date): string => hora.format(new Date(momento));
/** Lo que viene de las apps anteriores a veces solo tiene día: se guarda con esta marca y nunca se enseña una hora que nadie apuntó. */
export const SIN_HORA = 'T10:00:00.000Z';
/** La hora con lo que va delante, o nada si no se sabe. */
export const conHora = (momento: string, antes: string): string => (momento.endsWith(SIN_HORA) ? '' : `${antes}${horaDe(momento)}`);
/** A qué hora se hizo algo: la del aparato, que sin cobertura llega al servidor mucho después. Nada si se apuntó para otro día. */
export const horaHecho = (c: { dia: Dia; en: string; movil?: string }, antes = ''): string => { const m = c.movil ?? c.en; return diaDe(m) === c.dia ? conHora(m, antes) : ''; };
export const hoy = (ahora: Date = new Date()): Dia => diaDe(ahora);

export function esDia(v: unknown): v is Dia {
  if (typeof v !== 'string' || !/^20\d\d-\d\d-\d\d$/.test(v)) return false;
  const d = new Date(v + 'T00:00:00Z');
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
}
export const esHora = (v: unknown): v is string => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);

const utc = (d: Dia) => Date.parse(d + 'T00:00:00Z');
export const sumaDias = (d: Dia, n: number): Dia => new Date(utc(d) + n * 86_400_000).toISOString().slice(0, 10);
export const diasEntre = (a: Dia, b: Dia): number => Math.round((utc(b) - utc(a)) / 86_400_000);
/** 1 = lunes … 7 = domingo */
export const diaSemana = (d: Dia): number => new Date(utc(d)).getUTCDay() || 7;
export const lunesDe = (d: Dia): Dia => sumaDias(d, 1 - diaSemana(d));
export const mesDe = (d: Dia): string => d.slice(0, 7);
export const primerDia = (mes: string): Dia => `${mes}-01`;
export const ultimoDia = (mes: string): Dia => {
  const [a, m] = mes.split('-').map(Number) as [number, number];
  return new Date(Date.UTC(a, m, 0)).toISOString().slice(0, 10);
};

const mayus = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
export const enCorto = (d: Dia): string => d.split('-').reverse().join('/');
export const enLargo = (d: Dia): string => mayus(largo.format(utc(d)).replace(',', ''));
export const nombreMes = (mes: string): string => mayus(mesLargo.format(utc(mes + '-01')));

/** «Hoy», «Mañana», «Hace 2 días» o la fecha completa */
export function relativo(d: Dia, ref: Dia): string {
  const n = diasEntre(ref, d);
  if (n === 0) return 'Hoy';
  if (n === 1) return 'Mañana';
  if (n === -1) return 'Ayer';
  if (n < 0 && n > -31) return `Hace ${-n} días`;
  return enCorto(d);
}
export const momentoCorto = (m: string, ahora: Date = new Date()): string => {
  const r = relativo(diaDe(m), hoy(ahora));
  return `${r}${conHora(m, ', ')}`;
};
