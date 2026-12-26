// Cola propia de envíos, en el almacén del navegador (IndexedDB).
// Regla única: nada sale de aquí hasta que el servidor confirma que lo tiene.
import type { Conflicto, Operacion } from '../comun/operaciones.ts';
import type { Modulo } from '../comun/permisos.ts';

export interface Envio {
  orden: number;
  uid: string;
  op: Operacion;
  /** Foto que hay que subir antes de la operación */
  archivo?: string;
  modulo?: Modulo;
  /** De qué trabajo es, para nombrarlo aunque no esté cargado: el de otro aeropuerto */
  titulo?: string;
  numero?: string;
  estado: 'espera' | 'rechazado';
  mensaje?: string;
  conflictos?: Conflicto[];
  intentos: number;
  creado: number;
}
export interface Archivo { id: string; tipo: string; bytes: ArrayBuffer }
export interface Confirmacion { version: number; numero?: string }

/** El envío no llegó o el servidor no puede ahora: se vuelve a intentar solo. */
export class Temporal extends Error {}
/** El servidor lo ha mirado y dice que no: se enseña a la persona. */
export class Rechazo extends Error {
  readonly conflictos: Conflicto[] | undefined;
  constructor(mensaje: string, conflictos?: Conflicto[]) { super(mensaje); this.conflictos = conflictos; }
}
export type Enviar = (e: Envio, a: Archivo | undefined) => Promise<Confirmacion>;

const pide = <T>(r: IDBRequest<T>) => new Promise<T>((si, no) => { r.onsuccess = () => si(r.result); r.onerror = () => no(r.error); });
const fin = (t: IDBTransaction) => new Promise<void>((si, no) => { t.oncomplete = () => si(); t.onerror = t.onabort = () => no(t.error ?? new Error('No se ha podido guardar en el móvil')); });

export class Cola {
  private bd: Promise<IDBDatabase>;
  private enCurso: Promise<void> | null = null;
  private otraVez = false;
  private volando = new Set<number>();
  private retirados = new Set<number>();
  private reloj: ReturnType<typeof setTimeout> | undefined;
  private fallos = 0;
  private uid: string;
  private enviar: Enviar;
  private avisa: () => unknown;
  private confirma: (e: Envio, c: Confirmacion) => void;

  constructor(uid: string, enviar: Enviar, avisa: () => unknown = () => {}, confirma: (e: Envio, c: Confirmacion) => void = () => {}, nombre = 'saidres-cola') {
    this.uid = uid;
    this.enviar = enviar;
    this.avisa = avisa;
    this.confirma = confirma;
    this.bd = new Promise((si, no) => {
      const r = indexedDB.open(nombre, 1);
      r.onupgradeneeded = () => {
        r.result.createObjectStore('envios', { keyPath: 'orden', autoIncrement: true }).createIndex('uid', 'uid');
        r.result.createObjectStore('archivos', { keyPath: 'id' });
      };
      r.onsuccess = () => si(r.result);
      r.onerror = () => no(r.error);
      r.onblocked = () => no(new Error('Cierra las otras ventanas de la app'));
    });
    this.bd.catch(() => {});
  }
  private async en(modo: IDBTransactionMode) {
    const t = (await this.bd).transaction(['envios', 'archivos'], modo, { durability: 'strict' });
    return { t, envios: t.objectStore('envios'), archivos: t.objectStore('archivos') };
  }

  /** Guarda la operación y su foto a la vez: o quedan las dos o ninguna. */
  async mete(op: Operacion, archivo?: Archivo, modulo?: Modulo, de: Pick<Envio, 'titulo' | 'numero'> = {}): Promise<void> {
    const { t, envios, archivos } = await this.en('readwrite'), listo = fin(t);
    if (archivo) archivos.put(archivo);
    envios.add({ uid: this.uid, op, ...de, ...(archivo && { archivo: archivo.id }), ...(modulo && { modulo }), estado: 'espera', intentos: 0, creado: Date.now() } satisfies Omit<Envio, 'orden'>);
    await listo;
    // Quien encadena dos cosas (crear y añadir la foto) tiene que ver ya la primera.
    await this.avisa();
    void this.procesa();
  }
  async lista(): Promise<Envio[]> {
    const { envios } = await this.en('readonly');
    return pide(envios.index('uid').getAll(this.uid) as IDBRequest<Envio[]>);
  }
  async archivo(id: string): Promise<Archivo | undefined> {
    const { archivos } = await this.en('readonly');
    return pide(archivos.get(id) as IDBRequest<Archivo | undefined>);
  }
  /** Quita algo que aún no ha salido. Devuelve false si ya está de camino. */
  async retira(idOp: string): Promise<boolean> {
    const e = (await this.lista()).find((x) => x.op.id === idOp);
    if (!e || this.volando.has(e.orden)) return false;
    this.retirados.add(e.orden); // desde este instante ya no puede salir
    await this.borra(e);
    this.avisa();
    return true;
  }
  private async borra(e: Envio) {
    const { t, envios, archivos } = await this.en('readwrite'), listo = fin(t);
    envios.delete(e.orden);
    if (e.archivo) archivos.delete(e.archivo);
    await listo;
  }
  private async anota(orden: number, cambio: Partial<Envio>) {
    const { t, envios } = await this.en('readwrite'), listo = fin(t);
    const e = (await pide(envios.get(orden))) as Envio | undefined;
    if (e) envios.put({ ...e, ...cambio });
    await listo;
  }
  /** Vuelve a poner en marcha lo rechazado: de un trabajo, o todo. */
  async reintenta(trabajo?: string, cambia?: (op: Operacion) => Operacion): Promise<void> {
    for (const e of await this.lista())
      if (e.estado === 'rechazado' && (!trabajo || e.op.trabajo === trabajo)) await this.anota(e.orden, { estado: 'espera', mensaje: '', conflictos: [], ...(cambia && { op: cambia(e.op) }) });
    this.fallos = 0;
    this.avisa();
    void this.procesa();
  }

  /** Envía por orden. Un solo hilo, también entre pestañas. `deCero`: ha vuelto la red o alguien mira la pantalla; lo que falló antes ya no hace esperar. */
  procesa(deCero = false): Promise<void> {
    if (deCero) this.fallos = 0;
    if (this.enCurso) { this.otraVez = true; return this.enCurso; }
    clearTimeout(this.reloj);
    const vuelta = async () => {
      const seguir = globalThis.navigator?.locks
        ? await navigator.locks.request(`cola-${this.uid}`, { ifAvailable: true }, (l) => (l ? this.vacia() : null))
        : await this.vacia();
      if (seguir === true) this.fallos = 0;
      else this.programa(seguir === null ? 3000 : undefined);
    };
    this.enCurso = vuelta().catch(() => this.programa()).finally(() => {
      this.enCurso = null;
      this.avisa();
      if (this.otraVez) { this.otraVez = false; void this.procesa(); }
    });
    return this.enCurso;
  }
  private programa(ms = Math.min(300_000, 2000 * 2 ** this.fallos++)) {
    clearTimeout(this.reloj);
    this.reloj = setTimeout(() => void this.procesa(), ms * (0.8 + Math.random() * 0.4));
  }
  /** true si no queda nada que enviar; false si hay que volver más tarde. */
  private async vacia(): Promise<boolean> {
    const vistos = new Set<number>();
    for (;;) {
      const todos = await this.lista();
      // Si no se pudo crear un trabajo, lo demás de ese trabajo espera a que se resuelva.
      const parados = new Set(todos.filter((e) => e.estado === 'rechazado' && e.op.tipo === 'crear').map((e) => e.op.trabajo));
      const e = todos.find((x) => x.estado === 'espera' && !vistos.has(x.orden) && !this.retirados.has(x.orden) && !parados.has(x.op.trabajo));
      if (!e) return true;
      vistos.add(e.orden);
      this.volando.add(e.orden);
      try {
        const c = await this.enviar(e, e.archivo ? await this.archivo(e.archivo) : undefined);
        this.confirma(e, c);
        await this.borra(e);
        this.avisa();
      } catch (x) {
        if (x instanceof Rechazo) {
          await this.anota(e.orden, { estado: 'rechazado', mensaje: x.message, ...(x.conflictos && { conflictos: x.conflictos }) });
          this.avisa();
        } else {
          // Sin red no ha llegado a intentarse: al volver no se dice que el servidor no puede.
          if (globalThis.navigator?.onLine !== false) await this.anota(e.orden, { intentos: e.intentos + 1 });
          return false;
        }
      } finally { this.volando.delete(e.orden); }
    }
  }
  async cierra() { clearTimeout(this.reloj); await this.enCurso; (await this.bd).close(); }
}
