// Configuración › Aspecto.
import { Ic, type Icono } from '../../iconos.tsx';
import { ponTema, useEstado, type Tema } from '../../nucleo.ts';
import { Nota, Seg } from '../../piezas.tsx';

const TEMAS: [Tema, string, Icono][] = [['auto', 'Automático', 'movil'], ['claro', 'Claro', 'sol'], ['oscuro', 'Oscuro', 'luna']];
export const Tema3 = () => <Seg<Tema> nombre="Tema" c="temas" v={useEstado().tema} pon={ponTema} ops={TEMAS.map(([k, t, i]) => [k, <><Ic n={i} />{t}</>] as const)} />;
export const Aspecto = () => <><Nota i="info">Solo cambia en <b>este aparato</b>. En automático sigue lo que tenga puesto.</Nota><Tema3 /></>;
