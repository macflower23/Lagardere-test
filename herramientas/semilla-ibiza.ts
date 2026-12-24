// Un aeropuerto inventado: zonas, vallados, partes y dos meses de trabajo. Ningún contorno, nombre ni cifra es real.
import { hoy, lunesDe, mesDe, primerDia, sumaDias, type Dia } from '../src/comun/fechas.ts';
import type { Bloque, Columna, Fila, Plantilla } from '../src/comun/fichas.ts';
import { deMetros, junta, ponSitio, type Sitio } from '../src/comun/geo.ts';
import type { Operacion, TipoOp } from '../src/comun/operaciones.ts';
import { CFG_VEG, todosLosCuadros, type CategoriaZ, type ClaseZ, type Zona } from '../src/comun/vegetacion.ts';
import { reglaDe, type Regla } from '../src/comun/series.ts';
import { base, ruta } from '../src/servidor/base.ts';
import { guardaSerie, guardaTipo } from '../src/servidor/preventivos.ts';
import { opera } from '../src/servidor/trabajos.ts';
import { guardaDatos, guardaReglas, guardaZona } from '../src/servidor/vegetacion.ts';

const nadie = { permiso: async () => ({ url: '', campos: {} }), existe: async () => true, enlace: () => '' };
const yo = { uid: 'jefe', nombre: 'Jefe de proyecto', id: 'semilla' }, neus = { uid: 'neus', nombre: 'Neus Ferrer', id: 'semilla' };
const C: Sitio = CFG_VEG.mapa, A = (28 * Math.PI) / 180;
/** Metros a lo largo de la pista y hacia el norte de ella. */
export const sitio = (u: number, v: number): Sitio => deMetros([u * Math.cos(A) - v * Math.sin(A), u * Math.sin(A) + v * Math.cos(A)], C);
const p = (...l: [number, number][]) => l.flatMap(([u, v]) => { const s = sitio(u, v); return [s.lat, s.lng]; });
const caja = (u: number, v: number, w: number, h: number) => p([u, v], [u + w, v], [u + w, v + h], [u, v + h]);
type Z = [id: string, clase: ClaseZ, nombre: string, cat: CategoriaZ, puntos: number[], tramos?: string[]];
const ZONAS: Z[] = [
  ['z-franja-o', 'area', 'Franja oeste', 'pista', caja(-1200, 40, 760, 90), ['f1', 'f2']], ['z-franja-e', 'area', 'Franja este', 'pista', caja(-400, 40, 900, 90), ['f3', 'f4']],
  ['z-franja-s', 'area', 'Franja sur', 'pista', p([-1200, -130], [500, -130], [500, -40], [-1200, -40]), ['f5', 'f6', 'f7']], ['z-radio', 'area', 'Entorno de la radioayuda', 'critica', caja(560, 40, 220, 160), ['c1']],
  ['z-antenas', 'area', 'Antenas', 'critica', p([-1420, 40], [-1240, 40], [-1240, 200], [-1330, 240], [-1420, 160]), ['c2']], ['z-t1', 'area', 'Tango 1', 'tango', caja(-900, 150, 60, 180), ['t1']], ['z-t2', 'area', 'Tango 2', 'tango', caja(-500, 150, 60, 180), ['t2']],
  ['z-t3', 'area', 'Tango 3', 'tango', caja(-100, 150, 60, 180), ['t3']], ['z-campo-n', 'area', 'Campo norte', 'campo', p([-820, 150], [-520, 150], [-520, 330], [-700, 360], [-820, 330])], ['z-campo-c', 'area', 'Campo centro', 'campo', caja(-420, 150, 300, 180)],
  ['z-arqueta', 'area', 'Arqueta del campo centro', 'edificios', caja(-320, 210, 60, 50)], ['z-bloque', 'area', 'Bloque técnico', 'edificios', caja(60, 360, 180, 70)], ['z-expro', 'area', 'Expropiadas del norte', 'expropiadas', p([-1100, 420], [-620, 420], [-560, 640], [-1050, 700]) ],
  ['z-camino', 'area', 'Camino exterior', 'exterior', caja(300, 460, 420, 40)],
  ['v-tr1', 'vallado', 'Tramo norte', 'vallado', p([-1420, 400], [-900, 410], [-500, 400])], ['v-tr2', 'vallado', 'Tramo del camino', 'vallado', p([-500, 400], [0, 440], [760, 440])], ['v-tr3', 'vallado', 'Tramo este', 'vallado', p([800, 440], [860, 200], [800, -160])],
  ['v-tr4', 'vallado', 'Tramo sur', 'vallado', p([800, -160], [0, -190], [-700, -180])], ['v-tr5', 'vallado', 'Tramo oeste', 'vallado', p([-700, -180], [-1440, -150], [-1460, 200])],
  ['s-se1', 'senal', 'Cartel de acceso', 'otros', p([-20, 460])], ['s-se2', 'senal', 'Letrero de rodaje', 'otros', p([-470, 20])],
];
const fila = (id: string, a: string, mas: Partial<Fila> = {}): Fila => ({ id, a, ...mas });
const F2: Fila[] = [...[1, 2, 3, 4, 5, 6, 7, 8].map((n) => fila(`f${n}`, `Franja ${n}`)), ...[1, 2, 3, 4].map((n) => fila(`c${n}`, `Área crítica ${n}`)), ...[1, 2, 3, 4, 5, 6, 7].map((n) => fila(`t${n}`, `Tango ${n}`)), fila('senales', 'Señales y letreros'),
  ...['Campo oeste', 'Campo este', 'Cabecera oeste', 'Cabecera este'].map((a, i) => fila(`x${i + 1}`, a, { grupo: 'Otras zonas' }))];
const ELIGE = (id: string, texto: string, opciones: string[], nombres: string[], mas: Partial<Columna> = {}): Columna => ({ id, texto, clase: 'elige', opciones, nombres, ...mas });
const MODELOS: [string, 'vegetacion' | 'limpieza', Partial<Plantilla> & { nombre: string; bloques: Bloque[] }, Regla[]][] = [
  ['tv-rgs02', 'vegetacion', { nombre: 'Control de alturas RGS02', descripcion: 'Mide la altura en cada zona y anota cómo está.', color: 'verde', fotoOpcional: true, bloques: [{ id: 'rgs02', clase: 'tabla', texto: 'Zonas no pavimentadas', modelo: 'rgs02', filas: F2,
    columnas: [{ id: 'cm', texto: 'Altura', clase: 'numero', unidad: 'cm' }, ELIGE('estado', 'Estado', ['Correcto', 'Incorrecto'], ['Correcto', 'Incorrecto'], { malo: 'Incorrecto' })] }] }, [{ cada: 'mes', meses: 1, orden: 2, diaSemana: 3 }, { cada: 'mes', meses: 1, orden: 5, diaSemana: 3 }]],
  ['tv-rgs03', 'vegetacion', { nombre: 'Ayudas visuales RGS03', descripcion: 'Comprueba que la vegetación no tapa luces ni letreros.', color: 'viola', fotoOpcional: true, dura: 'mes', bloques: [{ id: 'rgs03', clase: 'tabla', texto: 'Luces y letreros', modelo: 'rgs03',
    filas: [...Array.from({ length: 88 }, (_, i) => fila(`lt${i + 1}`, `LT${String(i + 1).padStart(2, '0')}`, { grupo: 'Letreros', sub: `${['Guiado a rodaje', 'Punto de espera', 'Salida de pista', 'Posición'][i % 4]} ${(i % 9) + 1}`, colores: [['amarillo', 'negro'], ['rojo'], ['negro', 'amarillo'], ['azul']][i % 4]! })), ...[1, 2, 3, 4].map((n) => fila(`papi${n}`, `PAPI ${n}`, { grupo: 'PAPI' })), ...['Eje', 'Borde', 'Umbral', 'Extremo'].map((n, i) => fila(`luz${i + 1}`, `Luces de ${n.toLowerCase()}`, { grupo: 'Luces' }))],
    columnas: [ELIGE('estado', 'Estado', ['OK', 'X'], ['Bien', 'Tapada'], { malo: 'X' }), { id: 'obs', texto: 'Observaciones', clase: 'corto', opcional: true }] }] }, [{ cada: 'mes', meses: 1, dia: 1 }]],
  ['tv-limpieza', 'limpieza', { nombre: 'Parte de limpieza de plataforma', descripcion: 'Recorre los puestos y anota cómo están.', color: 'azul', fotoOpcional: true, bloques: [{ id: 'limpieza', clase: 'tabla', texto: 'Puestos y canaletas', modelo: 'limpieza',
    filas: [...Array.from({ length: 39 }, (_, i) => fila(`p${i + 1}`, `Puesto ${i + 1}`, { grupo: 'Estacionamientos', solo: ['limpieza', 'baches', 'objetos', 'obs'] })), ...['Canaleta norte', 'Canaleta sur'].map((a, i) => fila(`k${i + 1}`, a, { grupo: 'Canaletas', solo: ['limpieza', 'rejillas', 'obs'] }))],
    columnas: [ELIGE('limpieza', 'Limpieza', ['B', 'R', 'M'], ['Bien', 'Regular', 'Mal'], { malo: 'M', opcional: true }), ELIGE('baches', 'Baches', ['N', 'S'], ['No', 'Sí'], { malo: 'S' }), ELIGE('objetos', 'Objetos', ['N', 'S'], ['No', 'Sí'], { pone: { col: 'obs', texto: 'Retirados' } }), ELIGE('rejillas', 'Rejillas', ['B', 'M'], ['Bien', 'Mal'], { malo: 'M' }), { id: 'obs', texto: 'Observaciones', clase: 'corto', opcional: true }] }] }, [{ cada: 'semana', dias: [1, 2, 3, 4, 5, 6, 7] }]],
  ['tv-papeleras', 'limpieza', { nombre: 'Papeleras', descripcion: 'Vacía las papeleras del lado aire y de los accesos.', color: 'cian', fotoOpcional: true, bloques: [] }, [reglaDe('diaria', hoy())]],
  ['tv-fotos', 'vegetacion', { nombre: 'Fotos del parte de trabajos', descripcion: 'Una foto de cada tajo del día, para el informe.', color: 'gris', fotoOpcional: false, bloques: [] }, [reglaDe('diaria', hoy())]],
];

export async function ibiza() {
  const { db } = base(), H = hoy(), D = (n: number) => sumaDias(H, n);
  for (const [id, clase, nombre, categoria, puntos, tramos] of ZONAS) await guardaZona(yo, { ap: 'IBZ', id, version: 0, zona: { clase, nombre, descripcion: '', categoria, puntos, etiqueta: '', trama: 'liso', fuerza: 25, tramos: tramos ?? [] } });
  await guardaReglas(yo, { ap: 'IBZ', version: 0, reglas: { ...CFG_VEG, mapa: { ...C, lat: sitio(-300, 180).lat, lng: sitio(-300, 180).lng, z: 15, giro: 28 } } });
  await guardaDatos(yo, { ap: 'IBZ', version: 0, datos: { datos: { expediente: 'IBZ 000/00', titulo: 'Mantenimiento de zonas verdes y desbroces (prueba)', servicio: 'Vegetación y limpieza de plataforma', empresa: 'Empresa de prueba', cif: 'B00000000', inicio: '01/05/26', responsable: 'Responsable de prueba', director: 'Dirección de prueba', codigo: 'IBZ-OPE-65' },
    textos: { objeto: 'Informe de los trabajos hechos durante el mes en el contrato de prueba.', alcance: 'Desbroce de las zonas no pavimentadas, corte junto al vallado y limpieza de plataforma.', localizacion: 'Los trabajos se hacen en las zonas señaladas en el plano.', descripcion: 'Cada zona se desbroza con desbrozadora o tractor según la pendiente.\nLos restos se retiran el mismo día.', plataforma: 'Repaso diario de los puestos, las canaletas y las papeleras.', actuacion: 'Desbroce y retirada de restos' },
    contactos: [{ nombre: 'Persona de prueba', cargo: 'Coordinación', telefono: '600 000 000', correo: 'coordinacion@ejemplo.test' }] } }, nadie);
  let n = 0;
  const haz = <T extends TipoOp>(quien: typeof yo, t: string, dia: Dia, tipo: T, datos: Extract<Operacion, { tipo: T }>['datos']) => opera(quien, { id: `op-ib-${++n}`, ap: 'IBZ', trabajo: t, tipo, datos, momento: `${dia}T08:${String(n % 60).padStart(2, '0')}:00.000Z` } as Operacion, nadie);
  const crea = (t: string, dia: Dia, mas: Record<string, unknown>) => haz(yo, t, D(0) < dia ? D(0) : dia, 'crear', { modulo: 'vegetacion', titulo: '-', descripcion: '', lugar: '', zona: '', categoria: '', hora: '', tecnicos: {}, previsto: dia, ...mas } as never);
  const zona = async (id: string) => (await db.doc(ruta.zona('IBZ', id)).get()).data() as Zona;
  const desbroza = async (id: string, dia: Dia, parte: [number, number] = [0, 1]) => {
    const z = await zona(id), k = todosLosCuadros(z), t = `d-${id}-${dia}`;
    await crea(t, dia, { labor: 'desbroce', zonaId: id });
    await haz(neus, t, dia, 'pintar', { forma: z.forma, celdas: junta(k.slice(Math.floor(k.length * parte[0]), Math.ceil(k.length * parte[1]))), m2: 1, total: 1, antes: '' });
    await haz(neus, t, H, 'completar', { dia });
  };
  const alto = async (id: string, dia: Dia, cm: number) => { const t = `h-${id}-${dia}`; await crea(t, dia, { labor: 'altura', zonaId: id }); await haz(neus, t, dia, 'responder', { bloque: 'altura', valor: cm, antes: null }); await haz(neus, t, H, 'completar', { dia }); };
  const corta = async (id: string, dia: Dia) => { const t = `c-${id}-${dia}`; await crea(t, dia, { labor: 'corte', zonaId: id }); await haz(neus, t, H, 'completar', { dia }); };
  const ini = primerDia(mesDe(D(-40)));
  await desbroza('z-franja-o', D(-20)); await desbroza('z-franja-e', D(-24), [0, 0.7]); await desbroza('z-franja-e', D(-23), [0.7, 1]); await desbroza('z-franja-s', D(-50)); await desbroza('z-t1', D(-6)); await desbroza('z-t2', D(-5)); await desbroza('z-campo-c', D(-1), [0, 0.45]);
  await desbroza('z-bloque', sumaDias(ini, 3)); await desbroza('z-camino', D(-70)); await desbroza('z-antenas', D(-12), [0, 0.4]);
  await alto('z-franja-o', D(-12), 9); await alto('z-franja-o', D(-2), 16); await alto('z-radio', D(-3), 36); await alto('z-t1', D(-3), 8); await alto('z-franja-s', D(-20), 14); await alto('z-franja-s', D(-8), 24);
  await corta('v-tr1', D(-15)); await corta('v-tr2', D(-52)); await corta('v-tr4', D(-3));
  // Lo de hoy y lo atrasado
  await crea('i-campo', H, { labor: 'desbroce', zonaId: 'z-campo-c', tecnicos: { neus: '' }, hora: '08:00' }); await crea('i-t3', H, { labor: 'desbroce', zonaId: 'z-t3', tecnicos: { neus: '' } }); await crea('i-v3', D(-2), { labor: 'corte', zonaId: 'v-tr3', tecnicos: { neus: '' } });
  await crea('i-fovs', H, { labor: 'aviso', titulo: 'Restos junto a la cabecera', categoria: 'FOVS', lugar: 'Cabecera oeste', punto: ponSitio(sitio(-1180, 10)) }); await crea('i-avispas', D(-1), { labor: 'peligro', titulo: 'Avispero en la arqueta', categoria: 'Avispas', lugar: 'Campo centro', punto: ponSitio(sitio(-290, 240)) });
  await crea('i-cable', D(-4), { labor: 'peligro', titulo: 'Cable a la vista junto al camino', categoria: 'Cableado eléctrico', lugar: 'Camino exterior', punto: ponSitio(sitio(420, 470)) }); await crea('i-manchas', H, { modulo: 'limpieza', labor: 'aviso', titulo: 'Mancha de aceite en el puesto 12', categoria: 'Limpieza', lugar: 'Puesto 12' });
  await crea('i-puntual', H, { labor: 'actuacion', titulo: 'Retirar una rama caída', lugar: 'Tramo norte' }); await crea('i-extra', H, { labor: 'extra', titulo: 'Visita de inspección', descripcion: 'Zona de antenas sin maquinaria hasta las 12:00.', lugar: 'Antenas' });
  for (const [id, modulo, t, reglas] of MODELOS) {
    await guardaTipo(yo, { ap: 'IBZ', id, version: 0, tipo: { modulo, importante: '', herramienta: '', lugar: '', ...t } }, nadie);
    for (const [i, regla] of reglas.entries()) await guardaSerie(yo, { ap: 'IBZ', id: `s-${id}-${i}`, version: 0, serie: { tipo: id, titulo: '', lugar: '', hora: '', tecnicos: { neus: '' }, regla, desde: H } });
  }
  // Un control de alturas y dos partes de limpieza ya cerrados
  const cierra = async (tp: string, dia: Dia, b: Bloque, valor: (f: Fila, c: Columna, i: number) => number | string | null, horas = false) => {
    const t = `m-${tp}-${dia}`, cambios = Object.fromEntries(b.filas!.flatMap((f, i) => b.columnas!.filter((c) => !f.solo || f.solo.includes(c.id)).flatMap((c) => { const v = valor(f, c, i); return v === null ? [] : [[`${b.id}.${f.id}.${c.id}`, { valor: v, antes: null }]]; })));
    await haz(yo, t, dia, 'crear', { modulo: tp === 'tv-limpieza' ? 'limpieza' : 'vegetacion', titulo: tp === 'tv-limpieza' ? 'Parte de limpieza de plataforma' : tp === 'tv-rgs02' ? 'Control de alturas RGS02' : 'Ayudas visuales RGS03', descripcion: '', lugar: '', zona: '', categoria: '', hora: '', tecnicos: { neus: '' }, previsto: dia, tipo: tp } as never);
    await haz(neus, t, dia, 'tabla', { bloque: b.id, cambios });
    if (horas) await haz(neus, t, dia, 'parte', { cambios: { horaInicio: '07:00', horaFin: '09:30' }, antes: {} });
    await haz(neus, t, H, 'completar', { dia });
  };
  const B = Object.fromEntries(MODELOS.map(([id, , t]) => [id, t.bloques[0]!])), ls = lunesDe(D(-7));
  await cierra('tv-rgs02', sumaDias(ls, 2), B['tv-rgs02']!, (_, c, i) => (c.id === 'cm' ? 6 + ((i * 5) % 17) : i === 9 ? 'Incorrecto' : 'Correcto'));
  for (const d of [D(-2), D(-1)]) await cierra('tv-limpieza', d, B['tv-limpieza']!, (_, c, i) => (c.id === 'limpieza' ? (i % 11 === 4 ? 'R' : 'B') : c.id === 'rejillas' ? 'B' : c.id === 'obs' ? (i === 6 ? 'Retirados' : null) : c.id === 'objetos' && i === 6 ? 'S' : 'N'), true);
  const ant = primerDia(mesDe(sumaDias(primerDia(mesDe(H)), -1)));
  await cierra('tv-rgs03', sumaDias(ant, 9), B['tv-rgs03']!, (_, c, i) => (c.id === 'estado' ? (i % 23 === 5 ? 'X' : 'OK') : i % 23 === 5 ? 'Recortar alrededor' : null));
}
