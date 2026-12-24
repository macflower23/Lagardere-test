// Lo que comparten las tres migraciones: la cuenta de cada registro, las personas, los textos y los archivos.
import { esDia, SIN_HORA, type Dia } from '../../src/comun/fechas.ts';
import { ANTERIOR, type Autoria, type Foto, type Movimiento } from '../../src/comun/tipos.ts';
import type { Modulo } from '../../src/comun/permisos.ts';
import { huella } from '../../src/servidor/claves.ts';

export type J = Record<string, any>;
export const lista = <T = J>(v: unknown): T[] => (Array.isArray(v) ? v : v && typeof v === 'object' ? Object.values(v) : []).filter((x) => x !== null && x !== undefined) as T[];
/** Firebase guarda como lista lo que tiene claves seguidas y como objeto lo demás. */
export const claves = (v: unknown): string[] => (v && typeof v === 'object' ? Object.entries(v).filter(([, x]) => x).map(([k]) => k) : []);

/** Cada registro leído acaba en un solo sitio: migrado, unido a otro o descartado con su motivo. */
export class Libro {
  leidos = new Map<string, Set<string>>();
  fin = new Map<string, { a: 'migrado' | 'unido' | 'descartado'; nota: string }>();
  /** Cosas que tiene que mirar una persona. No impiden migrar */
  mirar: { que: string; id: string; nota: string }[] = [];
  lee(tipo: string, id: string | number) { const s = this.leidos.get(tipo) ?? new Set(); if (s.has(String(id))) throw new Error(`Leído dos veces: ${tipo} ${id}`); s.add(String(id)); this.leidos.set(tipo, s); }
  private pon(tipo: string, id: string | number, a: 'migrado' | 'unido' | 'descartado', nota: string) {
    const k = `${tipo}|${id}`;
    if (!this.leidos.get(tipo)?.has(String(id))) throw new Error(`No se había leído: ${k}`);
    if (this.fin.has(k)) throw new Error(`Con dos destinos: ${k}`);
    this.fin.set(k, { a, nota });
  }
  migra(tipo: string, id: string | number, ruta: string) { this.pon(tipo, id, 'migrado', ruta); }
  une(tipo: string, id: string | number, con: string) { this.pon(tipo, id, 'unido', con); }
  descarta(tipo: string, id: string | number, motivo: string) { this.pon(tipo, id, 'descartado', motivo); }
  mira(que: string, id: string | number, nota = '') { this.mirar.push({ que, id: String(id), nota }); }
  resumen() {
    return [...this.leidos].map(([tipo, ids]) => {
      const n = { tipo, leidos: ids.size, migrados: 0, unidos: 0, descartados: 0, perdidos: 0 };
      for (const id of ids) { const f = this.fin.get(`${tipo}|${id}`); if (!f) n.perdidos++; else n[`${f.a}s`]++; }
      return n;
    });
  }
  de(a: 'unido' | 'descartado') { return [...this.fin].filter(([, f]) => f.a === a).map(([k, f]) => { const i = k.indexOf('|'); return { tipo: k.slice(0, i), id: k.slice(i + 1), nota: f.nota }; }); }
}

/* ---------- Textos y fechas ---------- */
const CP: Record<number, number> = { 0x20ac: 0x80, 0x201a: 0x82, 0x192: 0x83, 0x201e: 0x84, 0x2026: 0x85, 0x2020: 0x86, 0x2021: 0x87, 0x2c6: 0x88, 0x2030: 0x89, 0x160: 0x8a, 0x2039: 0x8b, 0x152: 0x8c, 0x17d: 0x8e, 0x2018: 0x91, 0x2019: 0x92, 0x201c: 0x93, 0x201d: 0x94, 0x2022: 0x95, 0x2013: 0x96, 0x2014: 0x97, 0x2dc: 0x98, 0x2122: 0x99, 0x161: 0x9a, 0x203a: 0x9b, 0x153: 0x9c, 0x17e: 0x9e, 0x178: 0x9f };
/** «CÃMARA» es «CÁMARA» leída con el alfabeto equivocado. Si no encaja del todo, se deja como está. */
export function repara(t: string): string {
  if (!/[ÃÂ]/.test(t)) return t;
  const b: number[] = [];
  for (const c of t) { const n = c.codePointAt(0)!, x = CP[n] ?? n; if (x > 255) return t; b.push(x); }
  try { return new TextDecoder('utf-8', { fatal: true }).decode(new Uint8Array(b)); } catch { return t; }
}
export const limpio = (v: unknown): string => repara(typeof v === 'string' ? v : v === null || v === undefined ? '' : String(v)).replace(/\r/g, '').trim();
const MENOR = new Set(['de', 'del', 'la', 'las', 'los', 'y', 'da', 'do']);
export const enNombre = (t: string): string => t.toLowerCase().split(/\s+/).filter(Boolean).map((p, i) => (i && MENOR.has(p) ? p : p[0]!.toUpperCase() + p.slice(1))).join(' ');
/** «FONTANERÍA» pasa a «Fontanería»: las mayúsculas cuestan más de leer. */
export const enFrase = (t: string): string => { const x = t.trim(); return x && x === x.toUpperCase() ? x[0]! + x.slice(1).toLowerCase() : x; };
/** Una fecha escrita como «9/7/2026». */
export function dMA(v: unknown): Dia | '' { const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(limpio(v)), d = m ? `${m[3]}-${m[2]!.padStart(2, '0')}-${m[1]!.padStart(2, '0')}` : ''; return esDia(d) ? d : ''; }
export const mediodia = (d: Dia) => `${d}${SIN_HORA}`;
export const iso = (v: unknown): string => { const n = typeof v === 'number' ? v : Date.parse(String(v ?? '')); return Number.isFinite(n) ? new Date(n).toISOString() : ''; };
/** «7,01», «26,» o «01,36» son números; «0,2-0,4» o «Correcto» no. */
export function leeMedida(v: unknown): number | null { const t = limpio(v).replace(',', '.'); return /^-?\d+(\.\d*)?$/.test(t) ? Number(t) : null; }
const hash = (t: string, n = 16) => huella(t).slice(0, n);
export const idCorto = (t: string) => hash(t, 12);

/* ---------- Personas ---------- */
/** Autor de lo que no lo decía. */
export const NADIE = ANTERIOR;
export class Personas {
  lista = new Map<string, { nombre: string; ap: Set<string> }>();
  /** Nombres incompletos que solo pueden ser otra persona de la lista: no se crea nadie más. */
  iguales: { corto: string; largo: string }[] = [];
  constructor(porAp: Record<string, string[]>) { for (const [ap, l] of Object.entries(porAp)) for (const n of l) { const id = this.id(n), p = this.lista.get(id) ?? { nombre: enNombre(limpio(n)), ap: new Set() }; p.ap.add(ap); this.lista.set(id, p); }
    for (const [id, p] of [...this.lista]) {
      const c = [...this.lista.values()].filter((x) => x !== p && p.nombre.includes(' ') && x.nombre.toUpperCase().startsWith(`${p.nombre.toUpperCase()} `));
      if (c.length !== 1) continue;
      for (const ap of p.ap) c[0]!.ap.add(ap);
      this.lista.delete(id);
      this.iguales.push({ corto: p.nombre, largo: c[0]!.nombre });
    }
  }
  private id(n: string) { return `p-${idCorto(limpio(n).toUpperCase())}`; }
  /** Quién es ese nombre. Un nombre incompleto vale si solo puede ser una persona. */
  busca(n: unknown): { por: string; nombre: string } {
    const t = limpio(n);
    if (!t) return { por: 'origen', nombre: NADIE };
    const ya = this.lista.get(this.id(t));
    if (ya) return { por: this.id(t), nombre: ya.nombre };
    const c = [...this.lista].filter(([, p]) => t.includes(' ') && p.nombre.toUpperCase().startsWith(t.toUpperCase()));
    if (c.length === 1) return { por: c[0]![0], nombre: c[0]![1].nombre };
    return { por: 'origen', nombre: enNombre(t.split('@')[0]!) };
  }
  tecnicos(n: unknown): Record<string, string> { const p = this.busca(n); return p.por === 'origen' ? {} : { [p.por]: p.nombre }; }
}

/* ---------- Archivos ---------- */
export interface Archivo { ap: string; id: string; origen: string; nombre: string; tipo: string; trabajo: string; modulo: Modulo }
const EXT: Record<string, string> = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', pdf: 'application/pdf', ods: 'application/vnd.oasis.opendocument.spreadsheet', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' };

/** Todo lo que sale de una migración, sin haber escrito nada todavía. */
export class Destino {
  fichas = new Map<string, J>();
  archivos = new Map<string, Archivo>();
  libro = new Libro();
  personas: Personas;
  constructor(personas: Personas) { this.personas = personas; }
  pon(ruta: string, v: object) { if (this.fichas.has(ruta)) throw new Error(`Ficha repetida: ${ruta}`); this.fichas.set(ruta, v as J); }
  archivo(ap: string, trabajo: string, modulo: Modulo, url: string, nombre = ''): { archivo: string; tipo: string } {
    const id = `ar-${hash(`${trabajo}|${url}`, 20)}`, tipo = EXT[url.split('.').pop()!.toLowerCase()] ?? 'application/octet-stream';
    this.archivos.set(`${ap}/${id}`, { ap, id, origen: url, nombre, tipo, trabajo, modulo });
    return { archivo: id, tipo };
  }
  /** Las fotos de un trabajo. Una repetida dentro del mismo se une a la primera. */
  fotos(ap: string, trabajo: string, modulo: Modulo, id: string, urls: unknown, a: Autoria, bloque?: string, ya: Record<string, Foto> = {}): Record<string, Foto> {
    for (const [i, u] of lista<unknown>(urls).entries()) {
      const url = typeof u === 'string' ? u : String((u as J).url ?? ''), clave = `${id}${bloque ? `/${bloque}` : ''}/${i + 1}`;
      this.libro.lee('Fotos', clave);
      const x = this.archivo(ap, trabajo, modulo, url), k = `f-${x.archivo.slice(3)}`;
      if (ya[k]) { this.libro.une('Fotos', clave, 'La misma foto estaba dos veces en el trabajo'); continue; }
      ya[k] = { ...a, ...x, ...(bloque && { bloque }) };
      this.libro.migra('Fotos', clave, `${trabajo}/${k}`);
    }
    return ya;
  }
  movimiento(ap: string, m: Movimiento) { this.pon(`aeropuertos/${ap}/historial/${m.id}`, m); }
  corta(v: unknown, max: number, que: string, id: string | number): string { const t = limpio(v); if (t.length > max) this.libro.mira('Texto recortado', id, `${que}: tenía ${t.length} caracteres y caben ${max}. El completo queda en la copia del origen`); return t.slice(0, max).trim(); }
}
export const trabajoVacio = { descripcion: '', lugar: '', zona: '', categoria: '', hora: '', tecnicos: {}, motivo: '', bloques: [], respuestas: {}, importante: '', herramienta: '', fotos: {}, sinFoto: '', comentarios: {}, aviso: '', maximo: false, menor: false, pedido: '' as const, horaInicio: '', horaFin: '', informe: '', materiales: {}, porCobrar: false, version: 1 };
export const SIN_FOTO = 'Sin foto en la app anterior';
