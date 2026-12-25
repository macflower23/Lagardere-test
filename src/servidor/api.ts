import { almacenLocal, type Almacen } from './archivos.ts';
import * as albaranes from './albaranes.ts';
import * as avisos from './avisos.ts';
import { base } from './base.ts';
import * as copias from './copias.ts';
import * as uso from './uso.ts';
import { carga, permitida } from './carga.ts';
import * as economia from './economia.ts';
import { almacenNube, cuentaFotos } from './nube.ts';
import * as personas from './personas.ts';
import * as preventivos from './preventivos.ts';
import { Fallo, json } from './respuesta.ts';
import * as sesion from './sesion.ts';
import * as solicitudes from './solicitudes.ts';
import * as trabajos from './trabajos.ts';
import * as vegetacion from './vegetacion.ts';

type Cuerpo = Record<string, never>;
let local: ReturnType<typeof almacenLocal> | undefined;
function almacen(): Almacen {
  const { cfg } = base();
  if (cfg.entorno !== 'local') return almacenNube(cuentaFotos());
  return (local ??= almacenLocal(cfg.archivos, cfg.clave));
}
const ABIERTAS: Record<string, (d: Cuerpo, ip: string) => Promise<unknown>> = {
  entrar: sesion.entrar,
  'invitacion/ver': sesion.veInvitacion,
  'invitacion/aceptar': sesion.aceptaInvitacion,
  solicitud: solicitudes.solicita,
  'solicitud/estado': solicitudes.estado,
};
const CON_SESION: Record<string, (s: sesion.Sesion, d: Cuerpo) => Promise<unknown>> = {
  operacion: (s, d) => trabajos.opera(s, (d as { op: never }).op, almacen()),
  'archivo/permiso': (s, d) => trabajos.permisoArchivo(s, d, almacen()),
  'archivo/enlaces': (s, d) => trabajos.enlaces(s, d, almacen()),
  'segundo/preparar': (s) => sesion.preparaSegundo(s),
  'segundo/confirmar': sesion.confirmaSegundo,
  'persona/lista': personas.lista,
  'persona/guardar': personas.guarda,
  'persona/movil': personas.autorizaMovil,
  'persona/baja': personas.baja,
  'aeropuerto/guardar': personas.guardaAeropuerto,
  'copias/lista': copias.lista,
  'copias/ahora': copias.ahora,
  'copias/descargar': copias.descarga,
  'uso/ahora': uso.ahora,
  'solicitud/descartar': personas.descartaSolicitud,
  'importe/cambiar': (s, d) => economia.cambia(s, d, almacen()),
  'certificacion/guardar': economia.guardaCert,
  'certificacion/emitir': economia.emite,
  'certificacion/reabrir': economia.reabre,
  'contrato/guardar': economia.guardaContrato,
  'material/guardar': economia.guardaMaterial,
  'albaran/guardar': albaranes.guarda,
  'albaran/adjunto': (s, d) => albaranes.adjunta(s, d, almacen()),
  'albaran/baja': albaranes.baja,
  'tipo/guardar': (s, d) => preventivos.guardaTipo(s, d, almacen()),
  'tipo/baja': preventivos.bajaTipo,
  'serie/guardar': preventivos.guardaSerie,
  'serie/quitar': preventivos.quitaSerie,
  'festivos/guardar': preventivos.guardaFestivos,
  'zona/guardar': vegetacion.guardaZona,
  'zona/baja': vegetacion.bajaZona,
  'reglas/guardar': vegetacion.guardaReglas,
  'partes/datos': (s, d) => vegetacion.guardaDatos(s, d, almacen()),
  'partes/informe': vegetacion.guardaInforme,
  'partes/entregar': (s, d) => vegetacion.entrega(s, d, almacen()),
  'partes/quitar': vegetacion.quitaEntrega,
  'avisos/limpiar': avisos.limpia,
  'avisos/preferencias': avisos.preferencias,
};
async function cuerpo(r: Request, tope = 200_000): Promise<Cuerpo> {
  const t = await r.text();
  if (t.length > tope) throw new Fallo('datos', 'Demasiados datos');
  try {
    const d = JSON.parse(t || '{}');
    if (d && typeof d === 'object' && !Array.isArray(d)) return d;
  } catch { /* se responde abajo */ }
  throw new Fallo('datos', 'No se entiende la petición');
}

/** `c.ip`: la conexión según el servicio que aloja la app. Lo que diga una cabecera lo puede escribir quien llama. */
export default async function api(r: Request, c?: { ip?: string }): Promise<Response> {
  try {
    const u = new URL(r.url), que = u.pathname.replace(/^\/api\//, '');
    if (que === 'archivo/local' && base().cfg.entorno === 'local') {
      almacen();
      if (r.method === 'GET') return await local!.entrega(u);
      if (r.method === 'POST') { await local!.recibe(r); return json({ hecho: true }); }
    }
    if (r.method !== 'POST') return json({ error: 'datos', mensaje: 'Método no admitido' }, 405);
    if (que === 'carga' && permitida(r)) return json(await carga((await cuerpo(r, 5_000_000)) as never));
    if (Object.hasOwn(ABIERTAS, que)) return json(await ABIERTAS[que]!(await cuerpo(r), c?.ip ?? r.headers.get('x-nf-client-connection-ip') ?? ''));
    if (!Object.hasOwn(CON_SESION, que)) throw new Fallo('noexiste', 'Esa función no existe');
    const s = await sesion.identifica(r);
    return json(await CON_SESION[que]!(s, await cuerpo(r)));
  } catch (e) {
    if (e instanceof Fallo) return e.respuesta();
    // Sin datos personales en el registro: solo el tipo de fallo.
    console.error('fallo', (e as { code?: unknown }).code ?? '', (e as Error).stack ?? e);
    return new Fallo('servicio', 'El servicio no responde. Se volverá a intentar').respuesta();
  }
}
