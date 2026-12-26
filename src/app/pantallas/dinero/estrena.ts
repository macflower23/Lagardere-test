// «Crear presupuesto» deja la obra creada y su presupuesto abierto, en «Preparar». La obra va por la cola de envíos; el presupuesto lo abre el servidor cuando ya la tiene, aunque se haya creado sin conexión o se cierre la app entre medias.
import { FalloApi, pide } from '../../api.ts';
import { conRed, di, guarda, haSalido, lee, oye } from '../../nucleo.ts';

interface Falta { id: string; ap: string }
/** Los presupuestos por abrir de quien ha entrado. */
let mios: { uid: string; l: Falta[] } = { uid: '', l: [] }, va = false;
/** Ya abiertos: hasta que lleguen a la pantalla no se ofrece abrirlos otra vez. */
const abiertos = new Set<string>();
function faltan(): Falta[] {
  const uid = lee().yo?.uid ?? '';
  if (uid !== mios.uid) { let l: Falta[] = []; try { l = JSON.parse(guarda.lee(`por-abrir-${uid}`) || '[]') as Falta[]; } catch { /* Ilegible: se abren a mano */ } mios = { uid, l }; }
  return mios.l;
}
const pon = (l: Falta[]) => { mios = { ...mios, l }; guarda.pon(`por-abrir-${mios.uid}`, JSON.stringify(l)); };
/** ¿Se va a abrir solo? */
export const seAbre = (id: string) => abiertos.has(id) || faltan().some((x) => x.id === id);

async function mira() {
  const s = lee(), x = s.fase === 'dentro' && conRed(s) && !va && faltan().find((y) => !s.envios.some((e) => e.op.trabajo === y.id && e.op.tipo === 'crear'));
  if (!x) return;
  va = true;
  const sigue = () => { va = false; void mira(); };
  try {
    await pide('importe/cambiar', { ap: x.ap, trabajo: x.id, version: 0, accion: { que: 'abrir' } });
    abiertos.add(x.id);
    pon(faltan().filter((y) => y.id !== x.id));
    di('Presupuesto creado');
    sigue();
  } catch (e) {
    const m = e instanceof FalloApi ? e.motivo : 'red';
    if (['red', 'servicio', 'sesion', 'espera'].includes(m)) setTimeout(sigue, 5000);
    else {
      pon(faltan().filter((y) => y.id !== x.id));
      // Sin la obra (se descartó) no hay nada que abrir; si alguien ya lo ha abierto, tampoco.
      if (m !== 'noexiste' && m !== 'conflicto') di(`Falta abrir el presupuesto. ${(e as Error).message}`, 'alerta');
      sigue();
    }
  }
}
oye(() => void mira());

/** Tras mandar a crear la obra (`op`): la apunta y dice cómo ha quedado. Si llega, lo dice al abrirse. */
export async function estrena(id: string, ap: string, op: string) {
  pon([...faltan(), { id, ap }]);
  void mira();
  const sale = conRed() ? await haSalido(op) : 'no';
  if (sale === 'mal') di('No se ha aceptado. Míralo en Envíos', 'alerta');
  else if (sale === 'no') di('Guardado en este aparato. El presupuesto se creará solo al enviarse', 'nube');
}
