/** La configuración web de Firebase, pegada como la enseña su consola (con o sin comillas, con o sin `const firebaseConfig =`). */
export function leeConfigWeb(texto: string | undefined): Record<string, string> {
  const r: Record<string, string> = {};
  for (const [, k, v] of (texto ?? '').matchAll(/["']?\b([A-Za-z]+)["']?\s*:\s*["']([^"']*)["']/g)) r[k!] = v!;
  return r;
}
type Variables = Record<string, string | undefined>;
/** Lo que falta o no casa antes de publicar. Vacío si está todo. */
export function repasaPublicacion(e: Variables): string[] {
  const mal: string[] = [], entorno = e.ENTORNO, web = leeConfigWeb(e.VITE_FIREBASE), pide = (k: string, bien: boolean, que: string) => { if (!bien) mal.push(`${k}: ${que}`); };
  pide('ENTORNO', entorno === 'test' || entorno === 'produccion', 'tiene que ser test o produccion');
  pide('VITE_ENTORNO', !!entorno && e.VITE_ENTORNO === entorno, 'tiene que ser igual que ENTORNO');
  pide('PROYECTO', !!e.PROYECTO && (entorno !== 'test' || e.PROYECTO.includes('test')), `el identificador del proyecto de Firebase${entorno === 'test' ? ', que en test lleva «test»' : ''}`);
  for (const k of ['apiKey', 'authDomain', 'projectId', 'appId']) pide('VITE_FIREBASE', !!web[k], `falta ${k}`);
  pide('VITE_FIREBASE', !web.projectId || web.projectId === e.PROYECTO, 'es de otro proyecto, distinto de PROYECTO');
  let c: { project_id?: string; client_email?: string; private_key?: string } = {};
  try { c = JSON.parse(e.CREDENCIAL_FIREBASE ?? ''); } catch { /* se dice abajo */ }
  pide('CREDENCIAL_FIREBASE', !!c.client_email && !!c.private_key, 'pega el archivo de la cuenta de servicio entero, desde la primera llave hasta la última');
  pide('CREDENCIAL_FIREBASE', !c.project_id || c.project_id === e.PROYECTO, 'es de otro proyecto, distinto de PROYECTO');
  pide('CLAVE_SERVIDOR', (e.CLAVE_SERVIDOR ?? '').length >= 32, 'al menos 32 caracteres');
  for (const k of ['FOTOS_NUBE', 'FOTOS_CLAVE', 'FOTOS_SECRETO']) pide(k, !!e[k], 'falta');
  if (e.CLAVE_CARGA) {
    pide('CLAVE_CARGA', e.CLAVE_CARGA.length >= 32, 'al menos 32 caracteres');
    pide('CLAVE_CARGA', e.CLAVE_CARGA !== e.CLAVE_SERVIDOR, 'tiene que ser distinta de CLAVE_SERVIDOR');
  }
  return mal;
}
