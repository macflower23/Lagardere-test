// Zonas, vallados y señales del plano, y lo que se deduce de lo que se les ha hecho.
import { diasEntre, mesDe, sumaDias, type Dia } from './fechas.ts';
import { numero } from './dinero.ts';
import type { Bloque } from './fichas.ts';
import { dentro, longitud, malla, separa, junta, superficie, type Puntos } from './geo.ts';
import type { Autoria, Trabajo } from './tipos.ts';

/** De más a menos exigente: es el orden de Revisiones. */
export const CATEGORIA = { pista: 'Pista', critica: 'Área crítica', tango: 'Tango', campo: 'Campo de vuelo', vallado: 'Vallado', edificios: 'Edificios', expropiadas: 'Expropiadas', exterior: 'Exterior aeropuerto', otros: 'Otros' } as const;
export type CategoriaZ = keyof typeof CATEGORIA;
export const CATEGORIAS_Z = Object.keys(CATEGORIA) as CategoriaZ[];
export const CLASE_Z = { area: { nombre: 'Zona', letra: 'Z-' }, vallado: { nombre: 'Vallado', letra: 'T-' }, senal: { nombre: 'Señal', letra: 'S-' } } as const;
export type ClaseZ = keyof typeof CLASE_Z;
export const TRAMAS = { liso: 'Liso', rayas: 'Rayas', puntos: 'Puntos', cuadros: 'Cuadros' } as const;
export type Trama = keyof typeof TRAMAS;

/** Una pasada de desbroce o un corte, resumidos. El trabajo guarda lo suyo aparte y no cambia nunca. */
export interface Hecho { dia: Dia; en: string; nombre: string; forma: number; celdas: string; m2: number; total: number }
export interface Medida { dia: Dia; en: string; nombre: string; cm: number }
export interface Zona {
  id: string;
  clase: ClaseZ;
  /** Lo pone el servidor y no se repite: los nombres sí se repiten */
  codigo: string;
  nombre: string;
  descripcion: string;
  categoria: CategoriaZ;
  puntos: Puntos;
  /** Sube cada vez que cambia el contorno */
  forma: number;
  /** Cuadros que lleva otra zona más pequeña dibujada encima */
  fuera: string;
  /** Metros cuadrados que cuentan, o metros en un vallado */
  medida: number;
  /** Dónde va el nombre, si alguien lo ha movido */
  etiqueta: string;
  trama: Trama;
  /** Relleno, de 5 a 80 por ciento */
  fuerza: number;
  /** Filas del RGS02 que se miden en esta zona */
  tramos: string[];
  hechos: Record<string, Hecho>;
  medidas: Record<string, Medida>;
  baja?: Autoria & { motivo: string };
  cambiado: Autoria;
  version: number;
}
export interface CfgVeg {
  /** Días que lo desbrozado cuenta como hecho */
  caduca: number;
  /** Días en los que repintar lo mismo se pregunta antes */
  freno: number;
  limites: Partial<Record<CategoriaZ, number>> & { resto: number };
  /** Días de antelación con que se avisa */
  aviso: number;
  mapa: { lat: number; lng: number; z: number; giro: number };
  version: number;
}
export const CFG_VEG: CfgVeg = { caduca: 60, freno: 2, limites: { pista: 20, resto: 30 }, aviso: 15, mapa: { lat: 38.8729, lng: 1.3731, z: 15, giro: 28 }, version: 0 };
export const limiteDe = (z: Pick<Zona, 'categoria'>, c: CfgVeg) => c.limites[z.categoria] ?? c.limites.resto;

/* ---------- Trabajos de vegetación ---------- */
export const LABOR = {
  desbroce: { nombre: 'Desbroce', en: 'area' }, corte: { nombre: 'Corte de vallado', en: 'vallado' }, altura: { nombre: 'Medida de altura', en: 'area' },
  aviso: { nombre: 'Aviso', en: '' }, peligro: { nombre: 'Peligro', en: '' }, actuacion: { nombre: 'Actuación puntual', en: '' }, extra: { nombre: 'Actuación extraordinaria', en: '' },
} as const;
export type Labor = keyof typeof LABOR;
export const LABORES = Object.keys(LABOR) as Labor[];
export const AVISOS = ['FOVS', 'Limpieza'] as const;
export const PELIGROS = ['Cañas', 'Avispas', 'Ratones', 'Hormigas', 'Cucarachas', 'Cableado eléctrico', 'Otro'] as const;
export const CABLEADO = 'Cableado eléctrico';
export const ALTURA = 'altura';
/** Lo que se rellena en cada labor. Avisos y peligros se cierran con foto; en lo demás la foto es opcional. */
export const fichaDeLabor = (l: Labor): { bloques: Bloque[]; fotoOpcional: boolean } => ({ bloques: l === 'altura' ? [{ id: ALTURA, clase: 'numero', texto: 'Altura media', unidad: 'cm' }] : [], fotoOpcional: l !== 'aviso' && l !== 'peligro' });
export const tituloLabor = (l: Labor, z: Pick<Zona, 'nombre' | 'codigo'>) => `${l === 'altura' ? 'Altura' : l === 'corte' ? 'Corte' : 'Desbroce'} ${z.codigo} ${z.nombre}`.slice(0, 160);

/** Lo que un trabajo aporta a su zona: solo si está completado y sigue en pie. */
export function aporta(t: Trabajo): { hecho?: Hecho; medida?: Medida } {
  if (!t.zonaId || !t.completado || t.baja) return {};
  const f = { dia: t.completado.dia, en: t.completado.movil ?? t.completado.en, nombre: t.completado.nombre };
  if (t.labor === 'altura') { const cm = t.respuestas[ALTURA]?.valor; return typeof cm === 'number' ? { medida: { ...f, cm } } : {}; }
  return t.pasada ? { hecho: { ...f, ...t.pasada } } : {};
}
/** Pasa lo pintado de un contorno viejo a uno nuevo: un cuadro nuevo está hecho si su centro lo estaba. */
export function repinta(viejo: Puntos, celdas: string, nuevo: Puntos): string {
  const v = malla(viejo), S = separa(celdas);
  return junta(malla(nuevo).cuadros.filter((c) => { const k = dentro(c.medio, viejo) ? v.en(c.medio) : null; return !!k && S.has(k); }).map((c) => c.k));
}
/** Superficie pintada y superficie que cuenta. */
export function midePasada(puntos: Puntos, fuera: string, celdas: string): { celdas: string; m2: number; total: number } {
  const F = separa(fuera), S = separa(celdas), vale: string[] = [];
  let m2 = 0, total = 0;
  for (const c of malla(puntos).cuadros) { if (F.has(c.k)) continue; total += c.m2; if (S.has(c.k)) { m2 += c.m2; vale.push(c.k); } }
  return { celdas: junta(vale), m2: Math.round(m2), total: Math.round(total) };
}
export const todosLosCuadros = (z: Pick<Zona, 'puntos' | 'fuera'>): string[] => { const F = separa(z.fuera); return malla(z.puntos).cuadros.filter((c) => !F.has(c.k)).map((c) => c.k); };
export const mideZona = (z: Pick<Zona, 'clase' | 'puntos' | 'fuera'>): number => (z.clase === 'senal' ? 0 : z.clase === 'vallado' ? Math.round(longitud(z.puntos)) : z.fuera ? midePasada(z.puntos, z.fuera, '').total : Math.round(superficie(z.puntos)));

/* ---------- Cómo está cada zona ---------- */
export type Nivel = 'limite' | 'toca' | 'pronto' | 'bien';
export const NIVEL: Record<Nivel, { nombre: string; c: string }> = { limite: { nombre: 'Sobre el límite', c: 'rojo' }, toca: { nombre: 'Toca ya', c: 'ambar' }, pronto: { nombre: 'Toca pronto', c: 'azul' }, bien: { nombre: 'Al día', c: 'verde' } };
export const NIVELES = Object.keys(NIVEL) as Nivel[];
export interface Situa {
  nivel: Nivel;
  motivos: string[];
  /** Parte hecha que todavía cuenta, de 0 a 100 */
  pct: number;
  m2: number;
  total: number;
  /** Último día en que se trabajó */
  ultimo: Dia | null;
  /** Días que faltan para que lo hecho deje de contar */
  quedan: number | null;
  altura: Medida | null;
  limite: number;
  /** Días hasta el límite, al ritmo de las dos últimas medidas */
  previsto: number | null;
  /** Centímetros al día */
  ritmo: number | null;
  /** Orden de urgencia: más alto, antes */
  peso: number;
}
const hace = (n: number) => (n === 0 ? 'hoy' : n === 1 ? 'ayer' : `hace ${n} días`);
/** Último día en que se hizo cada cuadro, con el contorno de ahora. */
export function porCuadro(z: Zona): Map<string, Hecho> {
  const m = new Map<string, Hecho>();
  for (const h of Object.values(z.hechos)) if (h.forma === z.forma) for (const k of separa(h.celdas)) { const a = m.get(k); if (!a || a.dia < h.dia) m.set(k, h); }
  return m;
}
const memoZ = new WeakMap<Zona, { k: string; v: Situa }>();
export function situa(z: Zona, hoy: Dia, c: CfgVeg = CFG_VEG): Situa {
  const clave = `${hoy}|${c.version}|${c.caduca}`, ya = memoZ.get(z);
  if (ya?.k === clave) return ya.v;
  const H = Object.values(z.hechos).sort((a, b) => a.dia.localeCompare(b.dia) || a.en.localeCompare(b.en)), ult = H.at(-1), limite = limiteDe(z, c), fresco = (d: Dia) => diasEntre(d, hoy) < c.caduca;
  let total = z.medida, m2 = 0, quedan: number | null = null;
  if (z.clase === 'vallado') { if (ult && fresco(ult.dia)) { m2 = total; quedan = c.caduca - diasEntre(ult.dia, hoy); } }
  else if (z.clase === 'area') {
    const F = separa(z.fuera), C = porCuadro(z), edades: [number, number][] = [];
    total = 0;
    for (const q of malla(z.puntos).cuadros) { if (F.has(q.k)) continue; total += q.m2; const h = C.get(q.k); if (h && fresco(h.dia)) { m2 += q.m2; edades.push([c.caduca - diasEntre(h.dia, hoy), q.m2]); } }
    // Cuándo bajará de la mitad: lo que decide que haya que volver.
    let resto = m2;
    for (const [q, a] of edades.sort((x, y) => x[0] - y[0])) { resto -= a; if (resto < total / 2) { quedan = q; break; } }
  }
  const pct = total ? Math.min(100, (m2 / total) * 100) : 0;
  const M = Object.values(z.medidas).sort((a, b) => a.dia.localeCompare(b.dia) || a.en.localeCompare(b.en)).filter((m) => !ult || m.dia > ult.dia || (m.dia === ult.dia && m.en > ult.en)), altura = M.at(-1) ?? null;
  // Dos medidas del mismo desbroce y separadas al menos una semana: con menos, el ritmo no dice nada.
  const antes = altura && M.filter((m) => diasEntre(m.dia, altura.dia) >= 7).at(-1), ritmo = antes ? (altura.cm - antes.cm) / diasEntre(antes.dia, altura.dia) : null;
  const previsto = altura && ritmo && ritmo > 0 ? Math.max(0, Math.round((limite - altura.cm) / ritmo) - diasEntre(altura.dia, hoy)) : null;
  const motivos: string[] = [], pasa = !!altura && altura.cm > limite, poco = z.clase === 'vallado' ? !m2 : pct < 50, pronto = (previsto !== null && previsto <= c.aviso) || (quedan !== null && quedan <= c.aviso);
  if (pasa) motivos.push(`Mide ${altura.cm} cm y el límite son ${limite}`);
  if (poco) motivos.push(!ult ? (z.clase === 'vallado' ? 'Sin cortar' : 'Sin desbrozar') : m2 ? `Hecho el ${Math.round(pct)} %` : `Último, ${hace(diasEntre(ult.dia, hoy))}`);
  if (!pasa && previsto !== null && previsto <= c.aviso) motivos.push(previsto ? `Llega al límite en ${previsto} días` : 'Ya habrá llegado al límite');
  if (!poco && quedan !== null && quedan <= c.aviso) motivos.push(`Toca repasar en ${quedan} días`);
  if (!motivos.length && ult) motivos.push(`Hecho ${hace(diasEntre(ult.dia, hoy))}`);
  // Si el cálculo dice que ya ha llegado al límite, toca ir, no esperar.
  const nivel: Nivel = pasa ? 'limite' : poco || previsto === 0 ? 'toca' : pronto ? 'pronto' : 'bien';
  const v: Situa = { nivel, motivos, pct, m2: Math.round(m2), total: Math.round(total), ultimo: ult?.dia ?? null, quedan, altura, limite, previsto, ritmo,
    peso: (3 - NIVELES.indexOf(nivel)) * 1e6 + (pasa ? ((altura!.cm - limite) / limite) * 1e4 : 0) + (poco ? (ult ? Math.min(999, diasEntre(ult.dia, hoy)) : 999) * 10 : 0) + (pronto ? 999 - Math.min(previsto ?? 999, quedan ?? 999) : 0) };
  if (z.clase !== 'senal') memoZ.set(z, { k: clave, v });
  return v;
}

/* ---------- Cuentas del mes ---------- */
/** Trabajada: suma de todas las pasadas. Cubierta: lo que se ha pisado al menos una vez. No son lo mismo si se repite. */
export interface CuentaZ { trabajada: number; cubierta: number; total: number; veces: number }
export function cuentaMes(z: Zona, mes: string): CuentaZ {
  const H = Object.values(z.hechos).filter((h) => mesDe(h.dia) === mes), trabajada = H.reduce((a, h) => a + h.m2, 0), total = z.medida;
  if (z.clase === 'vallado') return { trabajada, cubierta: H.length ? total : 0, total, veces: H.length };
  const F = H.filter((h) => h.forma === z.forma).map((h) => separa(h.celdas)), S = new Set(F.flatMap((x) => [...x])), cubierta = Math.min(S.size ? midePasada(z.puntos, z.fuera, junta(S)).m2 : 0, total);
  // Cada pasada se guardó redondeada al metro: si ninguna repite nada, lo trabajado es lo cubierto, no un metro más o menos.
  const unaVez = F.length === H.length && S.size === F.reduce((a, x) => a + x.size, 0);
  return { trabajada: unaVez ? cubierta : trabajada, cubierta, total, veces: H.length };
}
/** Lo de hace más de cuatrocientos días ya no decide nada: queda en los trabajos. */
export const poda = <T extends { dia: Dia }>(o: Record<string, T>, hoy: Dia): Record<string, T> => { const d = sumaDias(hoy, -400); return Object.fromEntries(Object.entries(o).filter(([, h]) => h.dia >= d)); };
/** Las zonas con lo que hay en este móvil encima, enviado o no. */
export function conTrabajos(Z: Zona[], T: Trabajo[]): Zona[] {
  const por = new Map<string, Trabajo[]>();
  for (const t of T) if (t.zonaId && t.labor) { const l = por.get(t.zonaId); if (l) l.push(t); else por.set(t.zonaId, [t]); }
  return Z.map((z) => {
    const l = por.get(z.id);
    if (!l) return z;
    const hechos = { ...z.hechos }, medidas = { ...z.medidas };
    let toca = false;
    for (const t of l) {
      const a = aporta(t.labor === 'corte' && t.completado && !t.pasada ? { ...t, pasada: { forma: z.forma, celdas: '', m2: z.medida, total: z.medida } } : t), h = hechos[t.id], m = medidas[t.id];
      if (a.hecho) { if (!h || h.dia !== a.hecho.dia || (h.forma === a.hecho.forma && h.celdas !== a.hecho.celdas)) { hechos[t.id] = a.hecho; toca = true; } } else if (h) { delete hechos[t.id]; toca = true; }
      if (a.medida) { if (!m || m.dia !== a.medida.dia || m.cm !== a.medida.cm) { medidas[t.id] = a.medida; toca = true; } } else if (m) { delete medidas[t.id]; toca = true; }
    }
    return toca ? { ...z, hechos, medidas } : z;
  });
}
export const m2 = (n: number): string => `${numero(Math.round(n))} m²`;
export const cifraZ = (z: Pick<Zona, 'clase'>, n: number) => (z.clase === 'vallado' ? m2(n).replace('m²', 'm') : m2(n));
