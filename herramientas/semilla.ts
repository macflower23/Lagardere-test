// Llena el emulador con datos inventados. Se niega a funcionar fuera de él.
import './entorno-local.ts';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Operacion } from '../src/comun/operaciones.ts';
import { hoy, sumaDias } from '../src/comun/fechas.ts';
import { PERFIL, type Miembro, type Modulo, type Perfil } from '../src/comun/permisos.ts';
import { claveArchivo } from '../src/servidor/archivos.ts';
import { base, ruta } from '../src/servidor/base.ts';
import { cifra, guardaPin, huella } from '../src/servidor/claves.ts';
import { opera } from '../src/servidor/trabajos.ts';
import { economiaDePrueba } from './semilla-economia.ts';
import { ibiza } from './semilla-ibiza.ts';
import { preventivos, tipos } from './semilla-preventivos.ts';
import { volumen } from './semilla-volumen.ts';

export const PIN = '274915';
export const CLAVE = 'prueba-local-1';
export const SECRETO = 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP';
export const DISPOSITIVO = { id: 'movil-de-pruebas', secreto: 'secreto-del-movil-de-pruebas' };

const VGO: Modulo[] = ['incidencias', 'preventivos'], IBZ: Modulo[] = ['vegetacion', 'limpieza'];
type Alta = [uid: string, nombre: string, correo: string, donde: Record<string, [Perfil, Modulo[]]>];
const GENTE: Alta[] = [
  ['jefe', 'Jefe de proyecto', 'jefe@ejemplo.test', { VGO: ['jefe', VGO], IBZ: ['jefe', IBZ] }],
  ['oficina', 'Carmen Oficina', 'oficina@ejemplo.test', { VGO: ['oficina', VGO] }],
  ['visor', 'Luis Visor', 'visor@ejemplo.test', { VGO: ['visor', ['incidencias']] }],
  ['iago', 'Iago Pena', '', { VGO: ['tecnico', VGO] }],
  ['marta', 'Marta Souto', '', { VGO: ['tecnico', ['incidencias']], IBZ: ['tecnico', ['vegetacion']] }],
  ['neus', 'Neus Ferrer', '', { IBZ: ['tecnico', IBZ] }],
];

export async function borra() {
  const { proyecto } = base().cfg;
  await fetch(`http://${process.env.FIRESTORE_EMULATOR_HOST}/emulator/v1/projects/${proyecto}/databases/(default)/documents`, { method: 'DELETE' });
  await fetch(`http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}/emulator/v1/projects/${proyecto}/accounts`, { method: 'DELETE' });
}
export async function gente() {
  const { db, auth, cfg } = base(), pin = await guardaPin(PIN, cfg.clave), w = db.batch();
  w.set(db.doc(ruta.aeropuerto('VGO')), { id: 'VGO', nombre: 'Vigo', modulos: VGO });
  w.set(db.doc(ruta.aeropuerto('IBZ')), { id: 'IBZ', nombre: 'Ibiza', modulos: IBZ });
  for (const [uid, nombre, correo, donde] of GENTE) {
    await auth.createUser({ uid, displayName: nombre, ...(correo && { email: correo, password: CLAVE }) });
    w.set(db.doc(ruta.persona(uid)), { nombre, correo, acceso: correo ? 'correo' : 'pin', activa: true, aeropuertos: Object.keys(donde).sort(), ...(uid === 'jefe' && { direccion: true, segundo: true }) });
    w.set(db.doc(ruta.secreto(uid)), correo ? { totp: cifra(SECRETO, cfg.clave) } : pin);
    for (const [ap, [perfil, modulos]] of Object.entries(donde))
      w.set(db.doc(ruta.miembro(ap, uid)), { nombre, perfil, activo: true, modulos, permisos: PERFIL[perfil].permisos } satisfies Miembro);
  }
  w.set(db.doc(ruta.dispositivo(DISPOSITIVO.id)), { secreto: huella(DISPOSITIVO.secreto), personas: ['iago', 'marta', 'neus'] });
  w.set(db.doc(ruta.contador('VGO')), { incidencias: 237, preventivos: 111 });
  w.set(db.doc(ruta.contador('IBZ')), { vegetacion: 54, limpieza: 19 });
  await w.commit();
}

const guardaEn = (modulo: Modulo) => async (id: string, b: Uint8Array) => {
  const c = join(base().cfg.archivos, claveArchivo('VGO', id, modulo));
  await mkdir(join(c, '..'), { recursive: true });
  await writeFile(c, b);
};

const H = hoy(), D = (n: number) => sumaDias(H, n);
type Nuevo = Partial<Extract<Operacion, { tipo: 'crear' }>['datos']> & { modulo: Modulo; titulo: string };
const TRABAJOS: [string, string, Nuevo][] = [
  ['VGO', 't-persiana', { modulo: 'incidencias', titulo: 'Sustitución de la persiana del almacén', descripcion: 'La persiana no baja del todo.', lugar: 'Bloque técnico', zona: 'Planta 0', categoria: 'Cerrajería', previsto: D(-6), tecnicos: { marta: '' } }],
  ['VGO', 't-pozos', { modulo: 'preventivos', tipo: 'tp-pozos', titulo: 'Limpieza de pozos', descripcion: 'Retira lodos y comprueba las boyas.', lugar: 'Aparcamiento', zona: 'Exterior', previsto: D(-5) }],
  ['VGO', 't-puerta', { modulo: 'incidencias', titulo: 'Puerta que no cierra', descripcion: 'Roza en el marco por abajo.', lugar: 'Sala de reuniones', zona: 'Terminal, planta 2', categoria: 'Carpintería', previsto: H, tecnicos: { marta: '' } }],
  ['VGO', 't-grifo', { modulo: 'incidencias', titulo: 'Grifo que no cierra', descripcion: 'Pierde agua de forma continua. Corta la llave de paso, debajo del lavabo.', lugar: 'Aseo de la puerta 4', zona: 'Terminal, planta 1', categoria: 'Fontanería', previsto: D(-2), hora: '08:00', tecnicos: { iago: '' } }],
  ['VGO', 't-calor', { modulo: 'preventivos', tipo: 'tp-calor', titulo: 'Temperatura del agua caliente', descripcion: 'Deja correr el agua un minuto antes de medir.', lugar: 'Vestuario del bloque técnico', zona: 'Bloque técnico, planta 0', previsto: H, hora: '09:00', tecnicos: { iago: '' } }],
  ['VGO', 't-luz', { modulo: 'incidencias', titulo: 'Luminaria fundida', descripcion: 'Es la segunda sobre la cinta. Hace falta escalera.', lugar: 'Cinta 2 de equipajes', zona: 'Terminal, planta 0', categoria: 'Electricidad', previsto: H, hora: '10:00', tecnicos: { iago: '' } }],
  ['VGO', 't-aseos', { modulo: 'preventivos', tipo: 'tp-aseos', titulo: 'Ruta de aseos', descripcion: 'Revisa pilas, cisternas y secamanos.', lugar: 'Aseos de llegadas', zona: 'Terminal, planta 0', previsto: H, hora: '11:30', tecnicos: { iago: '' } }],
  ['VGO', 't-grasas', { modulo: 'preventivos', tipo: 'tp-grasas', titulo: 'Separador de grasas', descripcion: 'Mide el nivel de lodo y anota si hay olor.', lugar: 'Salida del aparcamiento', zona: 'Exterior', previsto: H, hora: '12:30', tecnicos: { iago: '' } }],
  ['VGO', 't-presion', { modulo: 'preventivos', tipo: 'tp-presion', titulo: 'Presión del grupo de agua', descripcion: 'Lectura de los tres manómetros.', lugar: 'Sala de bombas', zona: 'Bloque técnico, sótano', previsto: H, hora: '07:40', tecnicos: { iago: '' } }],
  ['VGO', 't-fluxor', { modulo: 'incidencias', titulo: 'Fluxor de urinario', descripcion: 'No corta. Hay que cambiar la membrana.', lugar: 'Aseo de salidas', zona: 'Terminal, planta 1', categoria: 'Fontanería', previsto: D(4), tecnicos: { marta: '' } }],
  ['VGO', 't-techo', { modulo: 'incidencias', titulo: 'Placa de techo suelta', descripcion: 'Sujeta la placa y revisa las de alrededor.', lugar: 'Pasillo de personal', zona: 'Terminal, planta 2', categoria: 'Albañilería', previsto: D(1) }],
  ['IBZ', 't-zona12', { modulo: 'vegetacion', titulo: 'Desbroce de la zona 12', descripcion: 'Avisa a la torre antes de entrar. Repasa el borde del camino.', lugar: 'Campo de vuelo', zona: 'Lado norte', previsto: H, hora: '08:00', tecnicos: { neus: '' } }],
  ['IBZ', 't-vallado', { modulo: 'vegetacion', titulo: 'Corte junto al vallado', descripcion: 'Deja libre un metro a cada lado.', lugar: 'Vallado norte, tramo 6', zona: 'Camino perimetral', previsto: D(-3), hora: '10:00', tecnicos: { neus: '' } }],
  ['IBZ', 't-plataforma', { modulo: 'limpieza', tipo: 'tp-plataforma', titulo: 'Limpieza de plataforma', descripcion: 'Repasa las manchas de aceite del puesto 7.', lugar: 'Plataforma, 39 puestos', zona: 'Lado aire', previsto: H, hora: '12:00', tecnicos: { neus: '' } }],
];
export async function trabajos() {
  await tipos(guardaEn('preventivos'));
  const nadie = { permiso: async () => ({ url: '', campos: {} }), existe: async () => true, enlace: () => '' };
  const yo = { uid: 'jefe', nombre: 'Jefe de proyecto', id: 'semilla' }, momento = new Date().toISOString();
  const haz = (uid: string, ap: string, trabajo: string, n: number, resto: Pick<Operacion, 'tipo' | 'datos'>) =>
    opera(uid === 'jefe' ? yo : { uid, nombre: '', id: 's' }, { id: `op-${trabajo}-${n}`, ap, trabajo, momento, ...resto } as Operacion, nadie);
  for (const [ap, id, d] of TRABAJOS)
    await haz('jefe', ap, id, 0, { tipo: 'crear', datos: { descripcion: '', lugar: '', zona: '', categoria: '', hora: '', tecnicos: {}, previsto: H, ...d } });
  await haz('jefe', 'VGO', 't-grifo', 1, { tipo: 'comentar', datos: { comentario: 'c-1000', texto: 'Hay recambio en el almacén, estante 3.' } });
  await haz('marta', 'VGO', 't-puerta', 1, { tipo: 'estado', datos: { estado: 'curso', antes: 'previsto' } });
  await haz('marta', 'VGO', 't-fluxor', 1, { tipo: 'estado', datos: { estado: 'material', motivo: 'Membrana pedida', antes: 'previsto' } });
  await haz('iago', 'VGO', 't-presion', 1, { tipo: 'sinFoto', datos: { motivo: 'Sin luz en la sala' } });
  for (const [i, b] of ['b-p1', 'b-p2', 'b-p3'].entries()) await haz('iago', 'VGO', 't-presion', 3 + i, { tipo: 'responder', datos: { bloque: b, valor: 4 + i / 10, antes: null } });
  await haz('iago', 'VGO', 't-presion', 6, { tipo: 'responder', datos: { bloque: 'b-ruido', valor: 'no', antes: null } });
  await haz('iago', 'VGO', 't-presion', 2, { tipo: 'completar', datos: {} });
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await borra();
  await gente();
  await trabajos();
  await preventivos();
  await ibiza();
  await economiaDePrueba(guardaEn('incidencias'));
  await volumen();
  console.log(`Datos inventados cargados. Oficina: jefe@ejemplo.test / ${CLAVE}. Técnicos: PIN ${PIN}.`);
  process.exit(0);
}
