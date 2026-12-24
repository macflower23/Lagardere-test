import logo from './logo.jpg';

let leido: Promise<Uint8Array> | undefined;
/** El logo, para los documentos. */
export const logoBytes = () => (leido ??= fetch(logo).then((r) => r.arrayBuffer()).then((b) => new Uint8Array(b)));
