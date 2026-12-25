// Informes: Histórico, Documentos y, en Ibiza, Partes. Cada pestaña es una dirección.
import { Pestanas } from '../marco/Oficina.tsx';
import { Documentos } from './Documentos.tsx';
import { Historico } from './Historico.tsx';
import { Partes } from './Partes.tsx';

export const Informes = ({ k }: { k: string }) => <Pestanas zona="informes" k={k}>{k === 'documentos' ? <Documentos /> : k === 'partes' ? <Partes /> : <Historico />}</Pestanas>;
