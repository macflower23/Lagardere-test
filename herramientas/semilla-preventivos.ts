// Tipos, series y dos meses de histórico inventados. Ni los nombres ni las cifras son de ningún aeropuerto.
import { deflateSync } from 'node:zlib';
import type { Bloque, Plantilla, Tipo } from '../src/comun/fichas.ts';
import { hoy, primerDia, sumaDias, type Dia } from '../src/comun/fechas.ts';
import { mesMas } from '../src/comun/certificacion.ts';
import { reglaDe, veces, type Frecuencia, type Regla } from '../src/comun/series.ts';
import type { Trabajo } from '../src/comun/tipos.ts';
import { base, ruta } from '../src/servidor/base.ts';
import { idDe, relleno } from '../src/servidor/planificar.ts';
import { guardaFestivos, guardaSerie, guardaTipo } from '../src/servidor/preventivos.ts';

const nadie = { permiso: async () => ({ url: '', campos: {} }), existe: async () => true, enlace: () => '' };
const yo = { uid: 'jefe', nombre: 'Jefe de proyecto', id: 'semilla' };
const b = (id: string, clase: Bloque['clase'], texto: string, mas: Partial<Bloque> = {}): Bloque => ({ id: `b-${id}`, clase, texto, ...mas });
const POZOS = [1, 2, 3].flatMap((n) => [b(`pozo${n}`, 'sino', `Pozo ${n}, ¿limpio?`, { malo: 'no' }), b(`fpozo${n}`, 'foto', `Foto del pozo ${n}`)]);
const GRASAS = [['a', 'Separador A, entrada'], ['b', 'Separador B, taller']].flatMap(([k, n]) => [b(`sub-${k}`, 'subtitulo', n!), b(`lodo-${k}`, 'numero', `Lodo en el ${k!.toUpperCase()}`, { unidad: 'cm' }), b(`limpio-${k}`, 'sino', `¿Queda limpio el ${k!.toUpperCase()}?`, { malo: 'no' })]);
const P: [string, string, Omit<Partial<Plantilla>, 'bloques'> & { nombre: string; bloques: Bloque[] }, Frecuencia][] = [
  ['tp-calor', 'VGO', { nombre: 'Temperatura del agua caliente', descripcion: 'Deja correr el agua un minuto antes de medir.', importante: 'Mide directamente en el chorro.', herramienta: 'Termómetro', color: 'ambar', bloques: [b('temp', 'numero', 'Temperatura', { unidad: '°C', min: 50 }), b('normal', 'sino', '¿Sale agua con normalidad?', { malo: 'no', donde: true })], ciclo: { cada: 'laborable', desde: '2026-04-01', empieza: 3, lugares: ['Vestuario del bloque técnico', 'Cocina del personal', 'Aseo del almacén', 'Taller', 'Vestuario de rampa', 'Oficina de operaciones', 'Sala de descanso', 'Aseo de la nave', 'Lavadero', 'Garita de acceso'] } }, 'diaria'],
  ['tp-aseos', 'VGO', { nombre: 'Ruta de aseos', descripcion: 'Revisa pilas, cisternas y secamanos.', importante: 'Avisa si quedan pocas pilas en el almacén.', lugar: 'Terminal', color: 'verde', bloques: [b('pilas', 'comprobar', 'Pilas'), b('cisternas', 'comprobar', 'Cisternas'), b('secamanos', 'comprobar', 'Secamanos'), b('mat', 'material', 'Material puesto', { lugares: ['Llegadas, mujeres', 'Llegadas, hombres', 'Llegadas, PMR', 'Salidas, mujeres', 'Salidas, hombres', 'Salidas, PMR', 'Embarque, mujeres', 'Embarque, hombres', 'Aparcamiento'], opciones: ['Pila', 'Electroválvula', 'Cartucho', 'Grifo', 'Jabonera'] })] }, 'lxv'],
  ['tp-pozos', 'VGO', { nombre: 'Limpieza de pozos', descripcion: 'Retira lodos y comprueba las boyas.', importante: 'Una foto de cada pozo.', lugar: 'Aparcamiento', color: 'gris', bloques: POZOS }, 'semanal'],
  ['tp-hierba', 'VGO', { nombre: 'Altura de la hierba', descripcion: 'Mide la altura en cada zona del plano.', importante: 'En las zonas marcadas no se entra.', herramienta: 'Metro', lugar: 'Campo de vuelo', color: 'verde', bloques: [b('plano', 'imagen', 'Plano de zonas', { archivo: 'ar-plano-prueba', tabla: [{ a: 'Z1', b: 'Franja norte' }, { a: 'Z2', b: 'Franja sur' }, { a: 'Z3', b: 'Zona de antenas' }, { a: 'Z4', b: 'Cabecera' }] }), b('z1', 'numero', 'Franja norte (Z1)', { unidad: 'cm' }), b('z2', 'numero', 'Franja sur (Z2)', { unidad: 'cm' }), b('z3', 'numero', 'Zona de antenas (Z3)', { unidad: 'cm', riesgo: true })] }, 'semanal'],
  ['tp-grasas', 'VGO', { nombre: 'Separador de grasas', descripcion: 'Mide el nivel de lodo y anota si hay olor.', importante: 'Los restos, al contenedor. Nunca al desagüe.', lugar: 'Salida del aparcamiento', color: 'cian', bloques: [...GRASAS, b('raro', 'largo', '¿Algo extraño?', { opcional: true, ayuda: 'Daños, obstrucciones, olores' })] }, 'mensual'],
  ['tp-presion', 'VGO', { nombre: 'Presión del grupo de agua', descripcion: 'Lectura de los tres manómetros.', importante: 'Anota si hay ruidos o vibraciones.', lugar: 'Sala de bombas', color: 'azul', bloques: [b('p1', 'numero', 'Manómetro 1', { unidad: 'bar' }), b('p2', 'numero', 'Manómetro 2', { unidad: 'bar' }), b('p3', 'numero', 'Manómetro 3', { unidad: 'bar' }), b('ruido', 'sino', '¿Ruidos o vibraciones?', { malo: 'si', donde: true })] }, 'mensual'],
  ['tp-juegos', 'VGO', { nombre: 'Zona infantil', descripcion: 'Revisa cada elemento y haz foto de lo que veas mal.', lugar: 'Embarque', color: 'viola', fotoOpcional: true, bloques: [b('t1', 'titulo', 'Estructura'), b('torn', 'sino', '¿Están todos los tornillos?', { malo: 'no' }), b('rot', 'sino', '¿Hay roturas?', { malo: 'si', donde: true }), b('frot', 'foto', 'Foto de las roturas', { opcional: true }), b('t2', 'titulo', 'Aspecto'), b('estado', 'elige', 'Estado general', { opciones: ['Bueno', 'Aceptable', 'Hay que cambiarla'] }), b('nota', 'corto', 'Qué cambiarías', { opcional: true })] }, 'trimestral'],
  ['tp-plataforma', 'IBZ', { nombre: 'Limpieza de plataforma', descripcion: 'Repasa las manchas de aceite.', lugar: 'Plataforma', color: 'azul', bloques: [] }, 'semanal'],
];

/** Un plano inventado, dibujado punto a punto: no hay ningún plano real en el repositorio. */
function plano(): Uint8Array {
  const W = 1200, H = 760, px = Buffer.alloc((W * 3 + 1) * H, 0);
  const caja = (x: number, y: number, w: number, h: number, [r, g, a]: number[]) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) { const o = j * (W * 3 + 1) + 1 + i * 3; px[o] = r!; px[o + 1] = g!; px[o + 2] = a!; } };
  caja(0, 0, W, H, [236, 240, 234]); caja(60, 330, 1080, 90, [120, 128, 132]);
  for (let i = 0; i < 12; i++) caja(110 + i * 84, 371, 44, 8, [250, 250, 250]);
  caja(60, 150, 1080, 160, [150, 196, 110]); caja(60, 440, 700, 130, [120, 172, 86]); caja(780, 440, 360, 130, [232, 170, 90]); caja(60, 600, 420, 110, [176, 210, 142]);
  // Números de zona con segmentos
  const S: Record<string, string> = { 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc' };
  const num = (n: number, x: number, y: number) => { const t = 14, l = 46, K: Record<string, number[]> = { a: [0, 0, l, t], b: [l, 0, t, l], c: [l, l, t, l + t], d: [0, 2 * l, l, t], e: [0, l, t, l + t], f: [0, 0, t, l + t], g: [0, l, l, t] }; for (const s of S[n]!) { const [a, c, w, h] = K[s]!; caja(x + a!, y + c!, w!, h!, [25, 39, 42]); } };
  num(1, 560, 175); num(2, 380, 452); num(3, 930, 452); num(4, 240, 602);
  const crc = (d: Buffer) => { let c = ~0; for (const v of d) { c ^= v; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)); } return ~c >>> 0; };
  const trozo = (t: string, d: Buffer) => { const x = Buffer.concat([Buffer.from(t), d]), l = Buffer.alloc(4), c = Buffer.alloc(4); l.writeUInt32BE(d.length); c.writeUInt32BE(crc(x)); return Buffer.concat([l, x, c]); };
  const cab = Buffer.alloc(13); cab.writeUInt32BE(W); cab.writeUInt32BE(H, 4); cab[8] = 8; cab[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), trozo('IHDR', cab), trozo('IDAT', deflateSync(px)), trozo('IEND', Buffer.alloc(0))]);
}
export async function tipos(guarda?: (id: string, x: Uint8Array) => Promise<void>) {
  const { db } = base();
  await guarda?.('ar-plano-prueba', plano());
  await db.doc(ruta.archivo('VGO', 'ar-plano-prueba')).set({ trabajo: 'tp-hierba', modulo: 'preventivos', tipo: 'image/png', bytes: 9000, por: 'jefe', en: new Date().toISOString() });
  for (const [id, ap, t] of P) await guardaTipo(yo, { ap, id, version: 0, tipo: { modulo: ap === 'VGO' ? 'preventivos' : 'limpieza', ...t } }, nadie);
}

const H = hoy();
const proximo = (dia: number): Dia => { let d = H; while ((new Date(d).getUTCDay() || 7) !== dia) d = sumaDias(d, 1); return d; };
export async function preventivos() {
  const { db } = base();
  const uno = proximo(1), DESDE: Record<string, Dia> = { 'tp-pozos': proximo(2), 'tp-hierba': proximo(4) };
  await guardaFestivos(yo, { ap: 'VGO', version: 0, dias: Object.fromEntries([Number(H.slice(0, 4)), Number(H.slice(0, 4)) + 1].flatMap((a) => [[`${a}-01-01`, 'Año Nuevo'], [`${a}-01-06`, 'Reyes'], [`${a}-05-01`, 'Día del Trabajo'], [`${a}-12-25`, 'Navidad']])) });
  const V = P.filter(([, ap]) => ap === 'VGO');
  // Dos meses hechos, casi todo en su día
  const ini = primerDia(mesMas(H.slice(0, 7), -2)), l: Trabajo[] = [], T = Object.fromEntries(await Promise.all(V.map(async ([id]) => [id, (await db.doc(ruta.tipo('VGO', id)).get()).data() as Tipo] as const)));
  let k = 0;
  for (const [id, , , f] of V) for (const v of veces(reglaDe(f, DESDE[id] ? sumaDias(DESDE[id], -7 * 13) : ini), DESDE[id] ? sumaDias(DESDE[id], -7 * 13) : ini, sumaDias(H, -1))) {
    if (v.dia < ini) continue;
    const t = T[id]!, n = ++k, pend = n % 29 === 0, dia = n % 7 === 0 ? sumaDias(v.dia, 2) : v.dia, hecho = !pend && dia < H, en = `${dia}T09:${String(n % 60).padStart(2, '0')}:00.000Z`, a = { por: 'iago', nombre: 'Iago Pena', en }, na = n % 11 === 0;
    const valor = (x: Bloque) => (x.clase === 'numero' ? (x.min ? Math.round((x.min + 3 + (n % 9) * 0.7) * 10) / 10 : Math.round((3 + (n % 12) * 0.4) * 10) / 10) : x.clase === 'sino' ? (x.malo === 'si' ? 'no' : 'si') : x.clase === 'comprobar' ? (n % 13 === 0 ? 'mal' : 'bien') : x.clase === 'elige' ? x.opciones![0]! : '');
    const resp = Object.fromEntries(t.bloques.flatMap((x) => { const y = valor(x); return y === '' ? [] : [[x.id, na && x.clase === 'numero' ? { ...a, valor: '', na: true } : { ...a, valor: y }]]; })), mat = t.bloques.find((x) => x.clase === 'material');
    const cr = { por: 'jefe', nombre: 'Jefe de proyecto', en: `${ini}T06:00:00.000Z` };
    l.push({
      zona: '', aviso: '', maximo: false, menor: false, pedido: '', motivo: '', sinFoto: hecho && !t.fotoOpcional ? 'Sin foto en los datos de prueba' : '', comentarios: {}, horaInicio: '', horaFin: '', informe: hecho && n % 9 === 0 ? 'Todo en orden.' : '', porCobrar: false, fotos: {},
      ...relleno(t, v.base, { titulo: '', lugar: '', hora: '', tecnicos: n % 5 === 0 ? {} : { iago: 'Iago Pena' } }), id: idDe(`viejo-${id}`, v.base), modulo: 'preventivos', tipo: id, serie: `viejo-${id}`, base: v.base, plan: v.dia, previsto: v.dia,
      estado: hecho ? 'completado' : 'previsto', abierto: !hecho, respuestas: hecho ? resp : {}, materiales: hecho && mat && n % 2 ? { 'g-1000': { ...a, nombre: mat.opciones![n % 5]!, cantidad: 1 + (n % 3), lugar: mat.lugares![n % 9]! }, 'g-2000': { ...a, nombre: 'Pila', cantidad: 2, lugar: mat.lugares![(n * 5) % 9]! } } : {},
      ...(hecho && { completado: { ...a, dia }, cerrado: dia }), creado: cr, cambiado: hecho ? a : cr, version: hecho ? 4 : 1,
    } as Trabajo);
  }
  l.sort((a, z) => a.previsto.localeCompare(z.previsto)).forEach((t, i) => { t.numero = `P-${String(i + 200).padStart(3, '0')}`; });
  for (let i = 0; i < l.length; i += 200) { const w = db.batch(); for (const t of l.slice(i, i + 200)) w.set(db.doc(ruta.trabajo('VGO', t.id)), t); await w.commit(); }
  await db.doc(ruta.contador('VGO')).set({ preventivos: 200 + l.length }, { merge: true });
  for (const [id, , , f] of V) {
    const desde = f === 'diaria' || f === 'lxv' ? H : DESDE[id] ?? (f === 'mensual' ? uno : sumaDias(uno, 21)), regla: Regla = reglaDe(f, desde, f === 'mensual');
    await guardaSerie(yo, { ap: 'VGO', id: `s-${id}`, version: 0, serie: { tipo: id, titulo: '', lugar: '', hora: f === 'diaria' ? '09:00' : '', tecnicos: f === 'trimestral' ? {} : { iago: '' }, regla, desde } });
  }
}
