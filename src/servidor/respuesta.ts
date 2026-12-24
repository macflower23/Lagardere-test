import type { Conflicto } from '../comun/operaciones.ts';

export type Motivo = 'sesion' | 'segundo' | 'permiso' | 'datos' | 'estado' | 'conflicto' | 'noexiste' | 'espera' | 'servicio';
const HTTP: Record<Motivo, number> = { sesion: 401, segundo: 403, permiso: 403, datos: 400, estado: 409, conflicto: 409, noexiste: 404, espera: 429, servicio: 503 };

export class Fallo extends Error {
  readonly motivo: Motivo;
  readonly mas: { conflictos?: Conflicto[]; segundos?: number };
  constructor(motivo: Motivo, mensaje: string, mas: { conflictos?: Conflicto[]; segundos?: number } = {}) {
    super(mensaje);
    this.motivo = motivo;
    this.mas = mas;
  }
  respuesta() { return json({ error: this.motivo, mensaje: this.message, ...this.mas }, HTTP[this.motivo]); }
}
export const json = (cuerpo: unknown, estado = 200) =>
  new Response(JSON.stringify(cuerpo), { status: estado, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
