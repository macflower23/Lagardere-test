// Facturas: Certificación, Albaranes y Precios. Cada pestaña es una dirección.
import { Pestanas } from '../marco/Oficina.tsx';
import { Albaranes } from './Albaranes.tsx';
import { Certificaciones } from './Certificacion.tsx';
import { Precios } from './Precios.tsx';

export const Facturas = ({ k }: { k: string }) => <Pestanas zona="facturas" k={k}>{k === 'albaranes' ? <Albaranes /> : k === 'precios' ? <Precios /> : <Certificaciones />}</Pestanas>;
