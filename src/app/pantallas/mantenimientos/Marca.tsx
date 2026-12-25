import type { ColorTipo } from '../../../comun/fichas.ts';
/** El color de un mantenimiento en el calendario. Va siempre al lado de un texto: solo, no dice nada. */
export const Marca = ({ c }: { c: ColorTipo | (string & {}) | undefined }) => <i className={`marca-t m-${c ?? 'gris'}`} aria-hidden="true" />;
