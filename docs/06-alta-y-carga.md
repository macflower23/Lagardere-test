# Alta de la app y carga de los datos

El jefe de proyecto decidió el 25 de diciembre de 2026 montar directamente la app definitiva, sin un entorno de test aparte. Al terminar tendrás una dirección con la app nueva y una copia de los datos. Hasta el estreno, el trabajo de verdad se sigue apuntando en las apps actuales.

No toca las apps actuales ni sus datos. La cuenta de fotos sí es la misma, en una carpeta aparte. Todo es gratuito y sin tarjeta. Calcula unos 40 minutos.

Las claves se escriben directamente en Netlify. No las pegues en el chat ni las guardes en el repositorio.

Para hacerlo desde el ordenador, abre `docs/alta/alta.html` en el navegador. Lleva los mismos pasos con sus enlaces, revisa las claves y las deja listas para copiar. No envía ni guarda nada. Se crea con `node herramientas/alta.ts`.

## 1. Firebase: la base de datos y las cuentas de acceso

1. En la consola de Firebase, abre el proyecto de la app. Tiene que estar vacío y no ser el de ninguna app actual.
2. **Authentication → Comenzar → Correo electrónico y contraseña → Habilitar.** El enlace sin contraseña se deja apagado.
3. **Firestore Database → Crear base de datos.** Ubicación `europe-southwest1 (Madrid)`, modo producción. La ubicación no se puede cambiar después.
4. **Configuración del proyecto → Tus apps → Web.** Registra una app sin Hosting. Copia el trozo `firebaseConfig` tal como sale: va en `VITE_FIREBASE`.
5. **Configuración del proyecto → Cuentas de servicio → Generar nueva clave privada.** Se descarga un archivo: su contenido entero va en `CREDENCIAL_FIREBASE`. Esa clave abre toda la base: cuando esté en Netlify, borra el archivo.
6. En la consola de Google Cloud del mismo proyecto, **IAM → la cuenta `firebase-adminsdk-…` → Editar → Añadir otro rol**, estos dos:
   - **Administrador de índices de Cloud Datastore.** Sin él, la carga se para al crear la planificación. Tarda un minuto en aplicarse, y los índices unos minutos más en estar listos.
   - **Visualizador de Monitoring**, para que la app avise antes de llegar al tope gratuito. Si falta, todo lo demás funciona y en Configuración › Uso gratuito sale «Falta el permiso».

## 2. Cloudinary: las fotos

Se usa la cuenta que ya tenéis, por decisión del jefe de proyecto. La app nueva escribe solo dentro de su propia carpeta, con una por módulo:

```
saidres/incidencias/VGO
saidres/preventivos/VGO
saidres/vegetacion/IBZ
```

Limpieza va con vegetación. No borra ni sustituye nada, ni dentro ni fuera de su carpeta.

1. En **Settings → API Keys**, pulsa **Generate New API Key** y llámala `saidres`. No uses la clave que ya tienen las apps actuales: así se puede anular esta sin tocarlas. Las claves nuevas nacen sin permisos: en **Roles**, asígnale **Master Admin**.
2. Apunta el nombre de la nube, la clave nueva y su secreto.
3. Mira en el panel cuánto lleváis gastado del tramo gratuito. Es compartido con las apps que usáis a diario: si pasa de la mitad, avísame antes de copiar las fotos.
4. En **Settings → Security**, comprueba que **Allow delivery of PDF and ZIP files** está activado. Si los presupuestos en PDF ya se abren en la app actual, lo está. No cambies nada más.

## 3. Netlify: el sitio

1. **Add new project → Import an existing project → GitHub** y elige este repositorio. Autoriza solo este, no todos.
2. Rama que se publica: `claude/clever-shannon-azlrap`. Lo demás ya viene puesto en `netlify.toml`.
3. Antes de publicar, añade estas variables:

| Variable | Qué se pone | Secreta |
|---|---|---|
| `ENTORNO` | `produccion` | No |
| `PROYECTO` | El identificador del proyecto de Firebase | No |
| `VITE_ENTORNO` | `produccion` | No |
| `VITE_FIREBASE` | La configuración web, pegada tal como sale | No |
| `CREDENCIAL_FIREBASE` | El archivo de la cuenta de servicio, entero | Sí |
| `CLAVE_SERVIDOR` | 40 caracteres al azar de tu gestor de contraseñas | Sí |
| `FOTOS_NUBE` | Nombre de la nube de Cloudinary | No |
| `FOTOS_CLAVE` | Clave de Cloudinary | Sí |
| `FOTOS_SECRETO` | Secreto de Cloudinary | Sí |
| `CLAVE_CARGA` | Solo para cargar datos: la huella (SHA-256) de la clave, que da quien hace la carga | No |

Si falta algo o es de otro proyecto, la publicación se para y dice qué variable revisar.

**Guarda `CLAVE_SERVIDOR` en tu gestor de contraseñas.** Sin ella no se puede abrir ninguna copia de seguridad.

4. Publica. Después, en **Build & deploy → Continuous deployment**, elige **Stop builds**. Cada publicación gasta 15 de los 300 créditos del mes y así solo se publica cuando tú quieras.

Si la cuenta de Netlify es la misma que la de las apps actuales, los créditos se comparten. Mira antes cuánto gastas: si se agotan, se paran todos los sitios de la cuenta hasta el mes siguiente. Lo más seguro es una cuenta aparte.

## 4. La carga

Con la dirección del sitio, se lanza `node herramientas/sube.ts https://SITIO --jefe CORREO NOMBRE`. Hace esto:

1. Pone las reglas de acceso y los índices de la base.
2. Vacía lo que hubiera de una carga anterior. Las cuentas de las personas no se borran.
3. Carga la copia migrada, da de alta a las personas y crea la planificación.
4. Vuelve a leer lo que ha quedado y compara los totales con el origen.
5. Da una invitación de un solo uso para el jefe de proyecto. Es la única: los demás piden acceso desde la entrada y se aprueban en Personas.

Con `--fotos` copia además las fotos a su carpeta nueva. Las originales no se cambian ni se borran, así que ese espacio se ocupa dos veces.

La carga se hace al menos dos veces: ahora, con las copias que hay, y el día del estreno, con copias recientes. Cada una sustituye a la anterior.

**Desde que entra alguien más que el jefe de proyecto, la carga se niega a borrar.** Para repetirla hay que escribir a propósito `--borra-lo-apuntado` y el identificador del proyecto.

El día del estreno se cierra con `--cierra`, y ya no se puede abrir desde la app. Después, **borra `CLAVE_CARGA` de Netlify y vuelve a publicar**.

## Lo que no está comprobado

- La medida del uso gratuito se ha probado con respuestas inventadas. En el primer sitio real hay que pulsar «Medir ahora» en Configuración › Uso gratuito y ver que salen porcentajes.
- La subida y la lectura de fotos se han probado contra un servicio de mentira. Las firmas coinciden con las de la biblioteca oficial de Cloudinary, pero no se ha subido nada a una cuenta real.
- Las copias de seguridad en Netlify, igual: probadas con un almacén de mentira.
- Las direcciones de las fotos van firmadas, pero no caducan. En el plan gratuito, quien reciba una y la reenvíe comparte esa foto.
