// Volumen y textos largos parecidos a los de un día de verdad, todo inventado: 76 incidencias abiertas y 45 preventivos atrasados.
import { hoy, lunesDe, sumaDias, type Dia } from '../src/comun/fechas.ts';
import type { Tipo } from '../src/comun/fichas.ts';
import type { Trabajo } from '../src/comun/tipos.ts';
import { base, ruta } from '../src/servidor/base.ts';
import { relleno } from '../src/servidor/planificar.ts';
import { guardaZona } from '../src/servidor/vegetacion.ts';
import { opera } from '../src/servidor/trabajos.ts';
import type { Operacion } from '../src/comun/operaciones.ts';
import { sitio } from './semilla-ibiza.ts';

const ABIERTAS = 76, ATRASADOS = 45, H = hoy(), D = (n: number) => sumaDias(H, n);
const yo = { uid: 'jefe', nombre: 'Jefe de proyecto', id: 'semilla' }, nadie = { permiso: async () => ({ url: '', campos: {} }), existe: async () => true, enlace: () => '' };
const QUE: [string, string, string][] = [
  ['Sustitución de la electroválvula y del latiguillo del tercer lavabo empezando por la derecha', 'Fontanería', 'Gotea de forma continua y ha manchado el mueble inferior.'], ['Farola apagada', 'Electricidad', 'No enciende con el resto de la línea.'],
  ['Puerta automática de acceso a la zona de embarque que se queda a medio recorrido cuando hace viento', 'Carpintería', 'Pasa sobre todo a primera hora. Revisar guía, motor y fotocélula.'], ['Baldosa suelta', 'Albañilería', 'Hay riesgo de tropiezo.'],
  ['Repasar la pintura del rodapié y de las esquinas golpeadas por los carros de equipaje', 'Pintura', ''], ['Cerradura dura', 'Cerrajería', 'Cuesta girar la llave.'], ['Secamanos que no se apaga', 'Electricidad', 'Sigue soplando sin nadie delante.'],
  ['Cisterna que pierde agua', 'Fontanería', ''], ['Rejilla de ventilación con ruido y vibración en el despacho del fondo del pasillo', 'Climatización', 'El ruido aumenta por la tarde.'], ['Señal de evacuación caída', 'Electricidad', 'La pieza está guardada en el almacén.'],
];
const DONDE: [string, string][] = [['Aseo de llegadas', 'Terminal, planta 0'], ['Bloque técnico', 'Planta 1'], ['Pasillo de personal entre la sala de descanso y el control de accesos', 'Terminal, planta 2'], ['Aparcamiento', 'Exterior'], ['Embarque, puerta 7', 'Terminal, planta 1'], ['Nave de mantenimiento', 'Exterior'], ['Cafetería', 'Terminal, planta 1']];
const GENTE: Record<string, string>[] = [{ marta: 'Marta Souto' }, {}, { marta: 'Marta Souto' }, {}, { iago: 'Iago Pena', marta: 'Marta Souto' }, {}];

const vacio = { zona: '', aviso: '', maximo: false, menor: false, pedido: '', motivo: '', sinFoto: '', horaInicio: '', horaFin: '', informe: '', porCobrar: false, fotos: {}, comentarios: {}, materiales: {}, respuestas: {}, bloques: [], importante: '', herramienta: '', hora: '' } as const;
async function escribe(ap: string, l: Trabajo[]) {
  const { db } = base();
  for (let i = 0; i < l.length; i += 200) { const w = db.batch(); for (const t of l.slice(i, i + 200)) w.set(db.doc(ruta.trabajo(ap, t.id)), t); await w.commit(); }
}
async function vigo() {
  const { db } = base(), T = (m: string) => db.collection(`aeropuertos/VGO/trabajos`).where('modulo', '==', m).get().then((x) => x.docs.map((y) => y.data() as Trabajo).filter((t) => !t.baja));
  const inc = (await T('incidencias')).filter((t) => t.abierto).length, prev = (await T('preventivos')).filter((t) => t.abierto && t.previsto < H).length, l: Trabajo[] = [];
  for (let i = 0; i < ABIERTAS - inc; i++) {
    const [titulo, categoria, descripcion] = QUE[i % QUE.length]!, [lugar, zona] = DONDE[(i * 3) % DONDE.length]!, dia = D(-20 - i * 3), en = `${dia}T08:${String(i % 60).padStart(2, '0')}:00.000Z`, a = { por: 'jefe', nombre: 'Jefe de proyecto', en }, estado = i % 9 === 4 ? 'curso' : i % 13 === 6 ? 'material' : 'previsto';
    l.push({ ...vacio, id: `vol-i-${i}`, modulo: 'incidencias', numero: String(100 + i).padStart(4, '0'), titulo, categoria, descripcion, lugar, zona, previsto: dia, sinFecha: true, tecnicos: GENTE[i % GENTE.length]!, estado, motivo: estado === 'material' ? 'Pedido al proveedor, sin fecha de entrega' : '', abierto: true, maximo: i % 17 === 3, aviso: i % 4 ? '' : `45${String(10_000 + i * 37)}`,
      comentarios: i % 5 ? {} : { 'c-vol-1': { ...a, por: 'marta', nombre: 'Marta Souto', texto: 'He pasado a verlo. Hace falta venir dos personas y cortar el paso un rato.' } }, creado: a, cambiado: a, version: 1 } as unknown as Trabajo);
  }
  const TP = ['tp-calor', 'tp-aseos', 'tp-hierba', 'tp-grasas', 'tp-presion', 'tp-juegos'], tipos = Object.fromEntries(await Promise.all(TP.map(async (id) => [id, (await db.doc(ruta.tipo('VGO', id)).get()).data() as Tipo] as const)));
  for (let i = 0; i < ATRASADOS - prev; i++) {
    const tp = TP[i % 7 === 6 ? 5 : i % 3 ? i % 5 : 0]!, dia = D(-1 - Math.floor(i * 0.8)), a = { por: 'jefe', nombre: 'Jefe de proyecto', en: `${D(-60)}T06:00:00.000Z` };
    l.push({ ...vacio, ...relleno(tipos[tp]!, dia, { titulo: '', lugar: '', hora: '', tecnicos: i % 4 === 3 ? {} : { iago: 'Iago Pena' } }), id: `vol-p-${i}`, modulo: 'preventivos', numero: `P-${900 + i}`, tipo: tp, serie: `viejo-${tp}`, base: dia, plan: dia, previsto: dia, estado: 'previsto', abierto: true, creado: a, cambiado: a, version: 1 } as unknown as Trabajo);
  }
  await escribe('VGO', l);
  await db.doc(ruta.contador('VGO')).set({ preventivos: 1000 }, { merge: true });
}
/** Más zonas, al norte y lejos de las que usan las pruebas, y una semana con reparto. */
async function ibiza() {
  const lados = ['norte', 'sur', 'este', 'oeste'], Z: string[] = [];
  for (let i = 0; i < 24; i++) {
    const u = -1400 + (i % 8) * 260, v = 800 + Math.floor(i / 8) * 150, p = ([[u, v], [u + 200, v], [u + 200, v + 100], [u, v + 100]] as [number, number][]).flatMap(([x, y]) => { const s = sitio(x, y); return [s.lat, s.lng]; }), id = `z-vol-${i}`;
    await guardaZona(yo, { ap: 'IBZ', id, version: 0, zona: { clase: 'area', nombre: i % 6 === 2 ? `Parcelas expropiadas del camino viejo, lado ${lados[i % 4]}` : `Parcela ${lados[i % 4]} ${i + 1}`, descripcion: '', categoria: i % 6 === 2 ? 'expropiadas' : i % 5 ? 'campo' : 'exterior', puntos: p, etiqueta: '', trama: 'liso', fuerza: 25, tramos: [] } });
    Z.push(id);
  }
  let n = 0;
  const crea = (id: string, dia: Dia, mas: Record<string, unknown>) => opera(yo, { id: `op-vol-${++n}`, ap: 'IBZ', trabajo: id, tipo: 'crear', momento: `${H}T06:00:00.000Z`, datos: { modulo: 'vegetacion', titulo: '-', descripcion: '', lugar: '', zona: '', categoria: '', hora: '', tecnicos: {}, previsto: dia, ...mas } } as unknown as Operacion, nadie);
  const lunes = lunesDe(H);
  for (let i = 0; i < 18; i++) { const d = sumaDias(lunes, i % 9); if (d > H) await crea(`vol-d-${i}`, d, { labor: 'desbroce', zonaId: Z[i], tecnicos: i % 3 === 2 ? {} : { [i % 3 ? 'marta' : 'neus']: '' } }); }
  const AV: [string, string, string, string][] = [['aviso', 'Bolsas y plásticos enganchados en la valla, visibles desde la rodadura', 'FOVS', 'Tramo del camino'], ['peligro', 'Cañas que tapan la visibilidad del cruce', 'Cañas', 'Camino exterior'], ['aviso', 'Contenedor lleno', 'Limpieza', 'Acceso de servicio'], ['peligro', 'Nido de ratones en el cuadro de riego', 'Ratones', 'Bloque técnico']];
  for (const [i, [labor, titulo, categoria, lugar]] of AV.entries()) await crea(`vol-a-${i}`, D(-i * 2), { labor, titulo, categoria, lugar });
  await crea('vol-u-0', D(1), { labor: 'actuacion', titulo: 'Recoger las piedras apiladas junto al camino y llevarlas al punto de acopio', lugar: 'Camino exterior', tecnicos: { neus: '' } });
}
export async function volumen() { await vigo(); await ibiza(); }
