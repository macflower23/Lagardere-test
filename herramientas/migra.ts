// Ensayo de migración, que se puede repetir. No modifica el origen.
//   node herramientas/migra.ts                 hace una foto fija nueva y la carga en el emulador
//   node herramientas/migra.ts --foto CARPETA  repite el ensayo con una foto fija anterior
//   node herramientas/migra.ts --sin-cargar    solo transforma y cuenta
import './entorno-local.ts';
import { copyFile, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import type { Certificacion } from '../src/comun/certificacion.ts';
import { diaDe, diasEntre, hoy, sumaDias } from '../src/comun/fechas.ts';
import { PERFIL, type Miembro, type Modulo } from '../src/comun/permisos.ts';
import { horizonte, nombreRegla, veces } from '../src/comun/series.ts';
import type { Trabajo } from '../src/comun/tipos.ts';
import type { Zona } from '../src/comun/vegetacion.ts';
import { claveArchivo } from '../src/servidor/archivos.ts';
import { base, ruta } from '../src/servidor/base.ts';
import { cifra, guardaPin, huella } from '../src/servidor/claves.ts';
import { guardaSerie } from '../src/servidor/preventivos.ts';
import { cuadres } from './migra/cuadres.ts';
import { incidencias } from './migra/incidencias.ts';
import { bien, enCsv, informe, type Datos, type DeSerie } from './migra/informe.ts';
import { fotografia, leeFoto, type FotoFija, type Origen } from './migra/origen.ts';
import { preventivos, type SerieNueva } from './migra/preventivos.ts';
import { Destino, limpio, lista, Personas } from './migra/util.ts';
import { vegetacion } from './migra/vegetacion.ts';
import { borra, CLAVE, DISPOSITIVO, PIN, SECRETO } from './semilla.ts';

const RAIZ = resolve(import.meta.dirname, '../.local/migracion');
export const MODULOS: Record<string, { nombre: string; modulos: Modulo[] }> = { VGO: { nombre: 'Vigo', modulos: ['incidencias', 'preventivos'] }, IBZ: { nombre: 'Ibiza', modulos: ['vegetacion', 'limpieza'] } };

/** El importe fijo del contrato solo estaba escrito dentro del programa. Se lee de ahí y no se copia a ningún sitio más. */
export const fijoDe = (codigo: string): number => { const m = /S\.certif=\{fijo:(\d+(?:\.\d+)?)/.exec(codigo); if (!m) throw new Error('No está el importe fijo en el origen'); return Math.round(Number(m[1]) * 100); };
/** Último día en que alguien trabajó de verdad con la app. Lo posterior es planificación. */
export const ultimaActividad = (o: Origen): string => diaDe(Math.max(...lista(o.preventivos.preventivos).flatMap((p) => [Date.parse(p.completadoAt ?? '') || 0, Date.parse(p.updatedAt ?? '') || 0])));

/** Si la copia es reciente, la app se estaba usando: todo lo anterior a hoy es trabajo de verdad. Si es vieja, solo hasta la última actividad. */
export const corteDe = (ultima: string, inicio: string): string => (diasEntre(ultima, inicio) <= 7 ? sumaDias(inicio, -1) : ultima);
export function transforma(o: Origen, inicio = hoy()): { D: Destino; series: SerieNueva[]; fijo: number; corte: string } {
  const D = new Destino(new Personas({ VGO: [...lista<string>(o.incidencias.tecs), ...lista<string>(o.preventivos.tecs)], IBZ: lista<string>(o.vegetacion.tecs) })), fijo = fijoDe(o.js['js/06-certificacion.js']!), corte = process.env.ORIGEN === 'produccion' ? sumaDias(inicio, -1) : corteDe(ultimaActividad(o), inicio);
  for (const x of D.personas.iguales) D.libro.mira('Dos nombres que parecen la misma persona', x.corto, `Se ha tomado como ${x.largo}`);
  for (const [ap, a] of Object.entries(MODULOS)) D.pon(ruta.aeropuerto(ap), { id: ap, ...a });
  incidencias(o, D, { fijo, desde: '2026-04', enMarcha: inicio.slice(0, 7) });
  // Lo que quedó pendiente antes de junio es de cuando la app aún no se usaba.
  const s = [...preventivos(o, D, { corte, inicio, vivo: '2026-06-01' }), ...vegetacion(o, D, { corte, inicio })];
  for (const [r] of D.fichas) if (r.split('/').some((x) => !x)) throw new Error(`Ruta no válida: ${r}`);
  return { D, series: s, fijo, corte };
}
export const huellaDe = (D: Destino) => huella([...D.fichas].sort(([a], [b]) => (a < b ? -1 : 1)).map(([r, v]) => `${r}${JSON.stringify(v)}`).join('\n'));

async function personas(D: Destino) {
  const { db, auth, cfg } = base(), pin = await guardaPin(PIN, cfg.clave), w = db.batch();
  const alta = async (uid: string, nombre: string, correo: string, aps: string[], perfil: Miembro['perfil']) => {
    await auth.createUser({ uid, displayName: nombre, ...(correo && { email: correo, password: CLAVE }) });
    w.set(db.doc(ruta.persona(uid)), { nombre, correo, acceso: correo ? 'correo' : 'pin', activa: true, aeropuertos: [...aps].sort(), ...(perfil === 'jefe' && { direccion: true, segundo: true }) });
    w.set(db.doc(ruta.secreto(uid)), correo ? { totp: cifra(SECRETO, cfg.clave) } : pin);
    for (const ap of aps) w.set(db.doc(ruta.miembro(ap, uid)), { nombre, perfil, activo: true, modulos: MODULOS[ap]!.modulos, permisos: PERFIL[perfil].permisos } satisfies Miembro);
  };
  await alta('jefe', 'Jefe de proyecto', 'jefe@ejemplo.test', ['VGO', 'IBZ'], 'jefe');
  for (const [uid, p] of D.personas.lista) await alta(uid, p.nombre, '', [...p.ap], 'tecnico');
  w.set(db.doc(ruta.dispositivo(DISPOSITIVO.id)), { secreto: huella(DISPOSITIVO.secreto), personas: [...D.personas.lista.keys()] });
  await w.commit();
}
/** En el ensayo no se descarga nada de la cuenta de fotos: cada una se sustituye por una imagen que lo dice. */
async function archivos(D: Destino, foto: FotoFija) {
  const { db, cfg } = base(), muestra = resolve(import.meta.dirname, 'migra/muestras'), POR: Record<string, string> = { 'image/jpeg': 'foto.jpg', 'image/png': 'foto.png', 'application/pdf': 'documento.pdf' }, propios: Record<string, string> = { 'plano-vegetacion.jpg': 'preventivos', 'aena-logo.png': 'vegetacion' };
  const l = [...D.archivos.values()];
  for (let i = 0; i < l.length; i += 400) {
    const w = db.batch();
    for (const a of l.slice(i, i + 400)) {
      const de = propios[a.origen] ? join(foto.carpeta, propios[a.origen]!, a.origen) : POR[a.tipo] && join(muestra, POR[a.tipo]!), en = join(cfg.archivos, claveArchivo(a.ap, a.id, a.modulo));
      await mkdir(join(en, '..'), { recursive: true });
      if (de) await copyFile(de, en); else await rm(en, { force: true });
      w.set(db.doc(ruta.archivo(a.ap, a.id)), { trabajo: a.trabajo, modulo: a.modulo, tipo: a.tipo, bytes: de ? (await readFile(de)).length : 0, por: 'origen', en: foto.en });
    }
    await w.commit();
  }
}
/** Lo que se le pide al servidor para dar de alta cada serie. Se empieza hoy, pero en el paso que llevaba: un trimestral no puede cambiar de mes. Si el de este mes ya tocó en la app anterior, se empieza en el siguiente. */
const yaToco = (s: SerieNueva, d: string) => { const mes = (x: string) => x.slice(0, 7) === d.slice(0, 7); return s.regla.cada === 'mes' && !!s.antes?.some(mes) && !s.viejas.some(mes); };
export const altas = (series: SerieNueva[], H = hoy()) => series.flatMap((s) => { const desde = veces(s.regla, s.ancla, horizonte(H)).find((v) => v.base >= H && !yaToco(s, v.base))?.base; return desde ? [{ ap: s.ap, id: s.id, version: 0, serie: { tipo: s.tipo, titulo: '', lugar: '', hora: '', tecnicos: {}, regla: s.regla, desde } }] : []; });
async function cargaLocal(D: Destino, foto: FotoFija, series: SerieNueva[]) {
  const { db } = base(), l = [...D.fichas];
  await borra();
  for (let i = 0; i < l.length; i += 400) { const w = db.batch(); for (const [r, v] of l.slice(i, i + 400)) w.set(db.doc(r), v); await w.commit(); }
  await personas(D);
  await archivos(D, foto);
  const yo = { uid: 'jefe', nombre: 'Jefe de proyecto', id: 'migracion' };
  for (const d of altas(series)) await guardaSerie(yo, d);
}
export type Lector = <T>(coleccion: string) => Promise<T[]>;
export async function cuenta(o: Origen, D: Destino, fijo: number, corte: string, deBase: Lector | null) {
  const lee: Lector = deBase ?? (async <T,>(c: string) => [...D.fichas].filter(([r]) => r.startsWith(`${c}/`) && r.slice(c.length + 1).split('/').length === 1).map(([, v]) => v as T));
  const [VGO, IBZ, zonas, certs] = await Promise.all([lee<Trabajo>('aeropuertos/VGO/trabajos'), lee<Trabajo>('aeropuertos/IBZ/trabajos'), lee<Zona>('aeropuertos/IBZ/zonas'), lee<Certificacion>('aeropuertos/VGO/certificaciones')]);
  const cs = cuadres(o, { VGO, IBZ, zonas, certs }, fijo, corte), usados = new Set([...VGO, ...IBZ].flatMap((t) => Object.values(t.fotos).map((f) => f.archivo))), l = [...D.archivos.values()];
  // Ninguna foto puede quedarse sin su trabajo, su presupuesto, su albarán o su ficha.
  const texto = JSON.stringify([...D.fichas.values()]), sinDueno = l.filter((a) => !usados.has(a.id) && !texto.includes(a.id)).length;
  cs.at(-1)!.filas[0]!.despues = new Set(l.filter((a) => a.origen.startsWith('https://')).map((a) => a.origen)).size;
  return { cs, sinDueno };
}

/** Una carga en marcha: la hace, deja leer lo que ha quedado y dice dónde. */
export interface Donde { nombre: string; lee: Lector | null; carga(D: Destino, foto: FotoFija, series: SerieNueva[]): Promise<void> }
export async function ensayo({ nombre, lee, carga }: Donde) {
  const i = process.argv.indexOf('--foto');
  const foto: FotoFija = i > 0 ? { ...JSON.parse(await readFile(join(process.argv[i + 1]!, 'foto.json'), 'utf8')), carpeta: resolve(process.argv[i + 1]!) } : await fotografia(resolve(import.meta.dirname, '../..'), RAIZ);
  const o = await leeFoto(foto.carpeta), { D, series, fijo, corte } = transforma(o), h = huellaDe(D);
  await carga(D, foto, series);
  const { cs, sinDueno } = await cuenta(o, D, fijo, corte, lee), nombres = new Map([...D.fichas].filter(([r]) => /\/tipos\/[^/]+$/.test(r)).map(([, v]) => [v.id as string, v.nombre as string]));
  const DS: DeSerie[] = series.map((s) => { const fin = s.viejas.at(-1), v = new Set(fin ? veces(s.regla, s.ancla, fin).map((x) => x.dia).filter((d) => d > corte) : []), iguales = s.viejas.filter((d) => v.has(d)); return { nombre: nombres.get(s.tipo) ?? s.tipo, regla: nombreRegla(s.regla), ap: s.ap, viejas: s.viejas.length, iguales: iguales.length, distintas: s.viejas.filter((d) => !v.has(d)) }; });
  const d: Datos = { foto, libro: D.libro, cuadres: cs, archivos: [...D.archivos.values()], sinDueno, series: DS, huella: h, en: new Intl.DateTimeFormat('es-ES', { dateStyle: 'long', timeStyle: 'short', timeZone: 'Europe/Madrid' }).format(new Date()), destino: nombre };
  await writeFile(join(foto.carpeta, 'informe.html'), informe(d));
  await writeFile(join(foto.carpeta, 'descartados.csv'), enCsv(['Tipo', 'Cuál', 'Motivo'], D.libro.de('descartado').map((x) => [x.tipo, x.id, x.nota])));
  await writeFile(join(foto.carpeta, 'para-mirar.csv'), enCsv(['Qué', 'Cuál', 'Detalle'], D.libro.mirar.map((x) => [x.que, x.id, x.nota])));
  await writeFile(join(foto.carpeta, 'fotos.csv'), enCsv(['Aeropuerto', 'Archivo nuevo', 'Tipo', 'Trabajo', 'Dirección de origen', 'Nombre'], d.archivos.map((a) => [a.ap, a.id, a.tipo, a.trabajo, a.origen, a.nombre])));
  await writeFile(join(foto.carpeta, 'huella.txt'), `${h}\n`, { flag: 'a' });
  const R = D.libro.resumen(), s = (k: 'leidos' | 'migrados' | 'unidos' | 'descartados') => R.reduce((a, r) => a + r[k], 0);
  console.log(`${bien(d) ? 'Todo cuadra' : 'NO CUADRA'}. Leídos ${s('leidos')}, migrados ${s('migrados')}, unidos ${s('unidos')}, descartados ${s('descartados')}. Última actividad: ${limpio(corte)}. Huella ${h.slice(0, 16)}.\n${join(foto.carpeta, 'informe.html')}`);
  for (const r of R) console.log(`  ${r.tipo}: ${r.leidos} = ${r.migrados} + ${r.unidos} + ${r.descartados}${r.perdidos ? `  FALTAN ${r.perdidos}` : ''}`);
  for (const c of cs) console.log(`  ${c.titulo}: ${c.filas.map((f) => `${f.que}: ${f.antes}${f.antes === f.despues ? '' : ` → ${f.despues}`}`).slice(0, 60).join(' · ')}`);
  for (const x of DS) console.log(`  serie ${x.nombre}: ${x.regla}, ${x.iguales}/${x.viejas} ${x.distintas.slice(0, 5).join(',')}`);
  process.exit(bien(d) ? 0 : 1);
}
if (process.argv[1]?.endsWith('migra.ts'))
  await ensayo(process.argv.includes('--sin-cargar') ? { nombre: 'ninguno, solo se ha transformado', lee: null, carga: async () => {} }
    : { nombre: 'emulador de este ordenador', lee: async <T,>(c: string) => (await base().db.collection(c).get()).docs.map((d) => d.data() as T), carga: cargaLocal });
