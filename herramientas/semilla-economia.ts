// Presupuestos, albaranes y certificaciones inventados. Pasan por el mismo servidor que la app.
import { hoy, primerDia, sumaDias } from '../src/comun/fechas.ts';
import { mesMas } from '../src/comun/certificacion.ts';
import type { Accion, Clase } from '../src/comun/importes.ts';
import type { Operacion } from '../src/comun/operaciones.ts';
import * as albaranes from '../src/servidor/albaranes.ts';
import { base, ruta } from '../src/servidor/base.ts';
import * as economia from '../src/servidor/economia.ts';
import { opera } from '../src/servidor/trabajos.ts';

const H = hoy(), MES = H.slice(0, 7), ANT = mesMas(MES, -1), YO = { uid: 'jefe', nombre: 'Jefe de proyecto', id: 'semilla' };
const nadie = { permiso: async () => ({ url: '', campos: {} }), existe: async () => true, enlace: () => '' };
export const MATERIALES: [string, string, number][] = [['m-fluxor', 'Fluxor temporizado', 3850], ['m-led', 'Luminaria LED empotrada', 2475], ['m-pila', 'Pila alcalina para grifo', 115], ['m-membrana', 'Membrana de fluxor', 640], ['m-latiguillo', 'Latiguillo flexible', 385], ['m-placa', 'Placa de techo registrable', 912]];

let n = 0;
/** Un PDF mínimo pero válido, con una línea de texto. */
export function pdf(t: string): Uint8Array {
  const o = ['<</Type/Catalog/Pages 2 0 R>>', '<</Type/Pages/Kids[3 0 R]/Count 1>>', '<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>', '', '<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>'];
  const c = `BT /F1 20 Tf 60 760 Td (${t}) Tj ET`;
  o[3] = `<</Length ${c.length}>>\nstream\n${c}\nendstream`;
  let s = '%PDF-1.4\n';
  const p = o.map((x, i) => { const d = s.length; s += `${i + 1} 0 obj\n${x}\nendobj\n`; return d; }), x = s.length;
  s += `xref\n0 6\n0000000000 65535 f \n${p.map((d) => `${String(d).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<</Size 6/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`;
  return new TextEncoder().encode(s);
}
export async function economiaDePrueba(guardaArchivo?: (id: string, b: Uint8Array) => Promise<void>) {
  const { db } = base(), momento = new Date().toISOString();
  await db.doc(ruta.sesion('semilla')).set({ uid: 'jefe', hasta: Date.now() + 3_600_000 });
  const op = (trabajo: string, tipo: string, datos: unknown) => opera(YO, { id: `op-eco-${++n}`, ap: 'VGO', trabajo, tipo, datos, momento } as Operacion, nadie);
  const importe = async (trabajo: string, ...l: Accion[]) => { for (const accion of l) await economia.cambia(YO, { ap: 'VGO', trabajo, version: (await db.doc(ruta.importe('VGO', trabajo)).get()).data()?.version ?? 0, accion }, nadie); };
  const doc = async (trabajo: string, clase: Clase, nombre: string): Promise<Accion> => {
    const id = `doc-${++n}`;
    await db.doc(ruta.archivo('VGO', id)).set({ trabajo, modulo: 'incidencias', tipo: 'application/pdf', bytes: 1, por: 'jefe', en: momento });
    await guardaArchivo?.(id, pdf(nombre));
    return { que: 'documento', id, clase, archivo: id, nombre: `${nombre}.pdf`, tipo: 'application/pdf' };
  };
  for (const [id, nombre, precio] of MATERIALES) await economia.guardaMaterial(YO, { ap: 'VGO', id, nombre, precio: { desde: `${ANT.slice(0, 4)}-01-01`, importe: precio } });
  const emp = { nombre: 'Saidres de Trasdeza', nif: 'B00000000', direccion: 'Calle de ejemplo, 1', cp: '36000', ciudad: 'Vigo', telefono: '600 000 000', correo: 'obra@ejemplo.test' };
  await economia.guardaContrato(YO, { ap: 'VGO', version: 0, expediente: 'EXP 000/26', empresa: emp, cliente: { ...emp, nombre: 'Cliente de ejemplo', nif: 'A00000000', direccion: 'Avenida de ejemplo, 2', telefono: '', correo: '' }, fijo: { desde: mesMas(MES, -6), importe: 500000 } });

  /** Una incidencia terminada un día concreto: el servidor pone la fecha de hoy y aquí se cambia. */
  const hecha = async (id: string, titulo: string, dia: string, resto: Record<string, unknown>, gastos: [string, number, string?][]) => {
    await op(id, 'crear', { modulo: 'incidencias', titulo, descripcion: '', lugar: 'Terminal', zona: '', categoria: 'Fontanería', previsto: dia, hora: '', tecnicos: { iago: '' }, ...resto });
    for (const [nombre, cantidad, material] of gastos) await op(id, 'gastar', { gasto: `g-${++n}xx`, nombre, cantidad, ...(material && { material }) });
    await op(id, 'parte', { cambios: { horaInicio: '08:15', horaFin: '09:40' }, antes: {} });
    await op(id, 'sinFoto', { motivo: 'Dato de prueba' });
    await op(id, 'completar', {});
    await db.doc(ruta.trabajo('VGO', id)).update({ 'completado.dia': dia, 'completado.en': `${dia}T10:00:00.000Z`, 'creado.en': `${sumaDias(dia, -2)}T08:00:00.000Z`, cerrado: dia });
  };
  const eco = (d: number, m = ANT) => sumaDias(primerDia(m), d);
  await hecha('t-a1', 'Cambio de fluxores en aseos', eco(4), { lugar: 'Aseos de salidas', aviso: '4501187' }, [['Fluxor temporizado', 4, 'm-fluxor']]);
  await hecha('t-a2', 'Luminarias de la sala de embarque', eco(11), { categoria: 'Electricidad', lugar: 'Embarque, puerta 6', maximo: true }, [['Luminaria LED empotrada', 6, 'm-led']]);
  await hecha('t-a3', 'Pintura del pasillo de llegadas', eco(19), { categoria: 'Pintura', lugar: 'Llegadas', menor: true }, []);
  await importe('t-a3', { que: 'cifras', coste: 41000, venta: 54890 }, { que: 'excepcion', motivo: 'Aprobado por correo antes de usar la app' });
  await economia.guardaCert(YO, { ap: 'VGO', mes: ANT, version: 0, cambio: { que: 'numero', valor: '11' } });
  await economia.emite(YO, { ap: 'VGO', mes: ANT, version: 1, total: 500000 + 4 * 3850 + 6 * 2475 + 54890 });

  // Lo de este mes: un precio que falta y una obra sin aprobar, para que haya algo que resolver.
  const m = (d: number) => { const x = sumaDias(primerDia(MES), d); return x > H ? H : x; };
  await hecha('t-b1', 'Fluxores de los aseos de personal', m(1), { lugar: 'Bloque técnico' }, [['Fluxor temporizado', 4, 'm-fluxor']]);
  await hecha('t-b2', 'Luminarias de recogida de equipajes', m(3), { categoria: 'Electricidad', lugar: 'Cinta 1 de equipajes', aviso: '4501322' }, [['Luminaria LED empotrada', 6, 'm-led']]);
  await hecha('t-b3', 'Urinario que no corta', m(5), { lugar: 'Aseo de llegadas' }, [['Electroválvula de urinario', 2]]);
  await hecha('t-b4', 'Sustitución de puerta cortafuegos', m(8), { categoria: 'Carpintería', lugar: 'Bloque técnico, planta 1', menor: true }, []);
  await hecha('t-b5', 'Sustitución de la barandilla exterior', m(9), { categoria: 'Cerrajería', lugar: 'Acceso a salidas', menor: true }, []);
  const hasta = async (id: string, coste: number, venta: number, paso: 'propio' | 'aprobar' | 'interno' | 'aena') => {
    await importe(id, { que: 'abrir' }, await doc(id, 'oferta', 'Oferta de subcontrata'), { que: 'cifras', coste, venta });
    if (paso === 'propio') return;
    await importe(id, await doc(id, 'propio', 'Presupuesto propio'));
    if (paso !== 'aprobar') await importe(id, { que: 'aprobar' });
    if (paso === 'aena') await importe(id, { que: 'hito', hito: 'enviado', dia: sumaDias(H, -3) }, { que: 'hito', hito: 'aena', dia: sumaDias(H, -1) });
  };
  await hasta('t-b4', 69100, 86400, 'aena');
  await hasta('t-b5', 30900, 38720, 'aprobar');
  await op('t-persiana', 'editar', { cambios: { menor: true, pedido: 'solicitado', aviso: '4501290' }, antes: { menor: false, pedido: '', aviso: '' } });
  await hasta('t-persiana', 24000, 31200, 'aprobar');
  await importe('t-techo', { que: 'abrir' });
  await hasta('t-puerta', 11800, 15340, 'propio');
  await economia.guardaCert(YO, { ap: 'VGO', mes: MES, version: 0, cambio: { que: 'linea', id: 'l-pilas', valor: { nombre: 'Pila alcalina para grifo', cantidad: 24, precio: null, material: 'm-pila' } } });
  await economia.guardaCert(YO, { ap: 'VGO', mes: MES, version: 1, cambio: { que: 'ajuste', id: 'a-parte', valor: { tipo: 'penalizacion', concepto: 'Retraso en parte semanal', importe: 12000 } } });

  const alb = async (id: string, titulo: string, proveedor: string, numero: string, dia: string, trabajos: string[], valor: number) => {
    await albaranes.guarda(YO, { ap: 'VGO', id, version: 0, titulo, fecha: dia, proveedor, numero, trabajos, importe: valor });
    const a = `alb-ar-${++n}`;
    await db.doc(ruta.archivo('VGO', a)).set({ trabajo: id, modulo: 'incidencias', tipo: 'application/pdf', bytes: 1, por: 'jefe', en: momento });
    await guardaArchivo?.(a, pdf(titulo));
    await albaranes.adjunta(YO, { ap: 'VGO', id, adjunto: a, archivo: a, nombre: `Albaran ${numero}.pdf`, tipo: 'application/pdf' }, nadie);
  };
  await alb('alb-1000', 'Fluxores y membranas', 'Suministros Ría', 'A-2231', m(1), ['t-b1', 't-fluxor'], 21480);
  await alb('alb-1001', 'Luminarias LED', 'Electro Galaica', '88/1204', m(3), ['t-b2'], 11830);
  await alb('alb-1002', 'Material de fontanería', 'Suministros Ría', 'A-2264', m(6), [], 6415);
}
