// Configuración › Aspecto.
import { ponTema, useEstado, type Tema } from '../../nucleo.ts';
import { Nota, Seg } from '../../piezas.tsx';

export const Tema3 = () => <Seg<Tema> nombre="Tema" v={useEstado().tema} pon={ponTema} ops={[['auto', 'Automático'], ['claro', 'Claro'], ['oscuro', 'Oscuro']]} />;
export const Aspecto = () => <><Tema3 /><Nota i="info">En automático sigue lo que tenga puesto este aparato.</Nota></>;
