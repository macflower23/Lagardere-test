// El informe del ensayo, para leerlo sin ser programador, y la lista completa de lo descartado.
import type { Archivo, Libro } from './util.ts';
import { cuadra, type Cuadre } from './cuadres.ts';
import type { FotoFija } from './origen.ts';
import { eur } from '../../src/comun/dinero.ts';
import { enCorto } from '../../src/comun/fechas.ts';

const e = (t: unknown) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const n = (x: number) => x.toLocaleString('es-ES', { useGrouping: 'always' });
const cifra = (c: Cuadre, x: number) => (c.unidad === 'eur' ? eur(x) : c.unidad === 'm2' ? `${n(x)} m²` : n(x));
export interface DeSerie { nombre: string; regla: string; ap: string; viejas: number; iguales: number; distintas: string[] }
export interface Datos { foto: FotoFija; libro: Libro; cuadres: Cuadre[]; archivos: Archivo[]; sinDueno: number; series: DeSerie[]; huella: string; en: string; destino: string }

export const bien = (d: Datos) => d.libro.resumen().every((r) => !r.perdidos && r.leidos === r.migrados + r.unidos + r.descartados) && d.cuadres.every((c) => c.filas.every((f) => cuadra(c, f))) && !d.sinDueno;
export function informe(d: Datos): string {
  const R = d.libro.resumen(), s = (k: 'leidos' | 'migrados' | 'unidos' | 'descartados') => R.reduce((a, r) => a + r[k], 0), ok = bien(d), des = d.libro.de('descartado'), uni = d.libro.de('unido');
  const tabla = (cab: string[], filas: (string | number)[][], der: number[] = []) => `<div class="t"><table><thead><tr>${cab.map((c, i) => `<th${der.includes(i) ? ' class="d"' : ''}>${e(c)}</th>`).join('')}</tr></thead><tbody>${filas.map((f) => `<tr>${f.map((c, i) => `<td${der.includes(i) ? ' class="d"' : ''}>${e(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  const agrupa = <T,>(l: T[], k: (x: T) => string) => { const m = new Map<string, T[]>(); for (const x of l) m.set(k(x), [...(m.get(k(x)) ?? []), x]); return [...m]; };
  const pliega = (t: string, c: string) => `<details><summary>${t}</summary>${c}</details>`;
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Ensayo de migración</title><style>
:root{color-scheme:light dark;--f:#f4f6f3;--s:#fff;--t:#19272a;--m:#56666a;--l:#dbe2dd;--v:#2f6b00;--r:#b3261e}@media(prefers-color-scheme:dark){:root{--f:#10191b;--s:#18262a;--t:#eef3f0;--m:#a9b8b9;--l:#2c3d41;--v:#9bd46a;--r:#ff9d94}}
body{margin:0;background:var(--f);color:var(--t);font:16px/1.5 system-ui,sans-serif}main{max-width:960px;margin:0 auto;padding:32px 16px 64px}h1{font-size:28px;margin:0 0 4px}h2{font-size:20px;margin:40px 0 8px}h3{font-size:16px;margin:24px 0 8px}p{margin:0 0 12px}.m{color:var(--m)}
.t{overflow-x:auto;background:var(--s);border:1px solid var(--l);border-radius:12px;margin:0 0 12px}table{border-collapse:collapse;width:100%;font-size:14px}th,td{padding:10px 12px;text-align:left;border-bottom:1px solid var(--l);vertical-align:top}tr:last-child td{border-bottom:0}th{color:var(--m);font-weight:600}.d{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
.r{font-weight:700;font-size:18px;color:${ok ? 'var(--v)' : 'var(--r)'}}details{margin:0 0 8px}summary{cursor:pointer;padding:12px 0;font-weight:600}</style></head><body><main>
<h1>Ensayo de migración</h1><p class="m">${e(d.en)}. Destino: ${e(d.destino)}. El origen solo se ha leído.</p>
<p class="r">${ok ? 'Todo cuadra.' : 'Hay algo que no cuadra. Está marcado abajo.'}</p>
<p>Leídos ${n(s('leidos'))} registros: ${n(s('migrados'))} migrados, ${n(s('unidos'))} unidos a otro y ${n(s('descartados'))} descartados.</p>
<p>Las copias son de las bases de <b>test</b>. Para el paso definitivo harán falta copias nuevas de las bases que se usan a diario.</p>
<h2>Registros</h2>${tabla(['Qué', 'Leídos', 'Migrados', 'Unidos', 'Descartados', ''], R.map((r) => [r.tipo, n(r.leidos), n(r.migrados), n(r.unidos), n(r.descartados), r.perdidos ? `Faltan ${r.perdidos}` : 'Bien']), [1, 2, 3, 4])}
<h2>Totales, antes y después</h2>${d.cuadres.map((c) => `<h3>${e(c.titulo)}</h3>${tabla(['', 'Antes', 'Después', ''], c.filas.map((f) => [f.que, cifra(c, f.antes), cifra(c, f.despues), f.antes === f.despues ? 'Igual' : cuadra(c, f) ? 'Redondeo' : `NO CUADRA${f.nota ? `. ${f.nota}` : ''}`]), [1, 2])}`).join('')}
<h2>Planificación</h2><p>La planificación futura no se copia: la crea cada serie. La app anterior no tenía día fijo para los mensuales: los ponía en el día con menos trabajo de su semana. La nueva sí lo tiene, y por eso algunas fechas cambian. Lo que ninguna serie vaya a crear se lleva como pendiente y sale en «Para mirar».</p>${tabla(['Preventivo', 'Regla nueva', 'Fechas que había', 'Coinciden', 'No coinciden'], d.series.map((x) => [x.nombre, x.regla, n(x.viejas), n(x.iguales), x.distintas.length ? x.distintas.slice(0, 8).map(enCorto).join(', ') + (x.distintas.length > 8 ? ` y ${x.distintas.length - 8} más` : '') : '']), [2, 3])}
<h2>Para mirar</h2><p>No impiden migrar. Conviene que las decida alguien que conozca el trabajo.</p>${agrupa(d.libro.mirar, (x) => x.que).map(([k, l]) => pliega(`${e(k)} (${l.length})`, tabla(['Cuál', 'Detalle'], l.map((x) => [x.id, x.nota])))).join('')}
<h2>Descartados, uno a uno</h2>${agrupa(des, (x) => x.tipo).map(([k, l]) => pliega(`${e(k)} (${l.length})`, tabla(['Cuál', 'Por qué'], l.map((x) => [x.id, x.nota])))).join('')}
<h2>Unidos a otro registro</h2>${agrupa(uni, (x) => x.tipo).map(([k, l]) => pliega(`${e(k)} (${l.length})`, tabla(['Cuál', 'Con cuál'], l.map((x) => [x.id, x.nota])))).join('')}
<h2>De dónde sale</h2>${tabla(['App', 'Archivo', 'Bytes', 'Huella'], d.foto.piezas.map((p) => [p.app, p.archivo, n(p.bytes), p.sha256.slice(0, 16)]), [2])}<p class="m">Huella de la foto fija: ${d.foto.huella.slice(0, 16)}. Huella de lo migrado: ${d.huella.slice(0, 16)}. Si se repite el mismo día con la misma foto fija, sale la misma.</p>
</main></body></html>`;
}
const celda = (t: unknown) => `"${String(t).replace(/"/g, '""')}"`;
export const enCsv = (cab: string[], filas: unknown[][]) => '\ufeff' + [cab, ...filas].map((f) => f.map(celda).join(';')).join('\r\n');
