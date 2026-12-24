# Anexo de la auditoría · Incidencias

Completa a [01-auditoria.md](../01-auditoria.md). Recuentos de la última copia que había en el repositorio.

## C. Esquema de datos

Tamaño: incidencias 890 KB (79 % historial), avisos 201 KB, certificación 7 KB, albaranes 4 KB. Sin huecos, sin números repetidos y sin asociaciones rotas en albaranes. No existen los nodos `certif/fijo` ni `certif/penalizaciones`.

### `inc` (235; números 1 a 252)
«Con valor» = % de registros con contenido.

| Campo | Tipo | Con valor | Significado | Problemas |
|---|---|---|---|---|
| id | número | 100 % | Número interno | |
| incidencia | texto | 100 % | Descripción corta | |
| numRef | texto | 97 % | Nº de aviso (8 cifras) | 4 valores repetidos |
| ubicacion | texto | 99 % | Libre | Sin catálogo de zonas |
| descripcion / detalle | texto | 52 % / 5 % | Ampliación / antiguo | `detalle` no se ve ni se edita: migrar a descripción |
| categoria | texto | 94 % | 10 valores fijos | 13 vacías |
| estado | texto | 100 % | 8 valores | «ESPERA DE APROBACIÓN» sin casos |
| tecnico | texto | 63 % | Nombre completo | Por nombre, no por persona |
| fechaIncidencia | AAAA-MM-DD | 100 % | Apertura | |
| fechaResuelto | AAAA-MM-DD | 80 % | Resolución | Un año 0026; 5 sin completar con fecha |
| horaInicio / horaFin | HH:MM | 77 % | Horas | 4 con fin anterior al inicio (18, 49, 149, 188): la 49 parece trabajo nocturno; las otras, por revisar |
| material | texto | 31 % | Material usado o necesario | Texto libre; decide el dinero en pantalla |
| observaciones / comentarioTecnico | texto | 17 % / 8 % | Notas | Solapados |
| fotos | lista de enlaces | 37 % | 225 fotos, máx. 5 | Sin autor ni hora |
| comentarios | lista {texto, autor, fecha} | 8 % | | Autor: correo o nombre |
| historial | lista {fecha, tecnico, cambios} | 100 % | 1.002 entradas, máx. 31 | Ruido (I-A27) |
| createdAt / updatedAt / estadoCambiadoAt | fecha ISO | 66 / 100 / 74 % | | Reloj del dispositivo |
| esMaximo | sí/no | 0 % | Incluir en MAXIMO | Nunca activo |
| esObraMenor | sí/no | 9 % (22) | Capítulo 3 | |
| algVezMaterial / estadoMaterial | sí/no; texto | 7 % | Espera de material; solicitado, listo | Quitar la etiqueta saca la ficha del PDF |
| pdfs / pdfsSaidres / pedidos | lista {url, nombre, fecha} | 7 / 6 / 0,4 % | 33 documentos (PDF, ODS) | Fecha D/M/AAAA |
| importePresup | texto | 7 % | % de margen | Nombre engañoso, texto libre |
| estadoPresupManual | texto | 5 registros (y 3 vacíos) | Estado a mano | I-A11 |
| aprobadoPM(+Fecha) | sí/no | 14 activos | Aprobación interna | Sin autor |
| aprobadoAENA(+Fecha) | sí/no | 4 activos | Aprobación AENA | Sin autor ni documento |
| rechazadoPM(+Fecha, Motivo) | | 0 activos | Rechazo | |
| enviado / ejecutado | sí/no | 11 / 4 | | Sin fecha |
| esSubcontrata | sí/no | 1 activo | Habilita pedido | |
| certifFacturada | sí/no | 75 activos | Incluida en certificación | |
| certifMesFac | texto | 75 | Mes | Mezcla AAAA-MM y AAAA-MM-DD |
| certifImporte | texto | 11 | Importe | Texto, sin moneda ni IVA |

### Resto
- **`tecs`**: lista de 5 nombres.
- **`albaranes`** (16): `id` (hora de creación), `titulo`, `fecha` (D/M/AAAA), `fotos` [{url, at, name, type}], `incidencias` (6 de 16).
- **`certif`**: `fechaDesde`, `fechaHasta` (01/07 a **30/07**: falta el 31), `mesPrevGlobal`, `matPrevPorMes` {mes: [{cantidad, nombre, precioUnit}]} (junio 16 líneas, julio 26; cantidad a veces texto y a veces número), `catalogoMateriales` {nombre: precio} (38; la clave es el nombre, uno codificado), `doc` {nomCertif, numCertif}, `proveedor` (7 campos), `cliente` (empresa, nif), `materialesPreventivos` (**sin uso en el código**, resto antiguo).
- **`users`** (7): correo (6), `creadoEn`, `notifPrefs` (4, con claves antiguas `comentario`, `estado`, `material`). **Ninguno con `role` ni `secciones`**.
- **`notifications`**: 808 (548 nueva incidencia, 255 presupuestos, 5 menciones). **`techNotifs`**: 2.
- Fuera de la copia: `techPin`, `techPinIntentos`, `incSeq`, `backupsHistorial`.

## D. Estados, transiciones y reglas

**Incidencia**: PENDIENTE (18), EN PROGRESO (4), ESPERA DE APROBACIÓN (0), ESPERA DE CONDICIÓN (4), ESPERA DE MATERIAL (5), PRESUPUESTO (16), N/A (4), COMPLETADO (184).
- Se pasa de cualquiera a cualquiera, con cualquier rol, sin requisitos: no exige foto, técnico ni horas.
- COMPLETADO pone la fecha de hoy si estaba vacía. ESPERA DE MATERIAL activa la marca de material (al leer o desde la ficha). PRESUPUESTO avisa a todos, solo si se cambia desde la tarjeta.
- La marca NUEVO aparece el día de creación o de cambio de estado.

**Presupuesto real**: Pendiente Project Mgr (falta oferta o margen) → Pendiente Admin (falta PDF propio) → Pendiente de aprobación → Aprobado interno → [Enviado] → Aprobado AENA → [Ejecutado]. Rechazar vuelve al inicio. Aprobar no cambia el estado de la incidencia. Recuento actual: 5, 0, 0, 10, 4; total 19.

**Material**: sin estado → solicitado → listo.

**Certificación**: sin facturar ↔ facturada (se puede marcar sin estar completada, aunque hoy no hay casos).
- Cap. 1: fijo mensual, el importe fijo del contrato por defecto. Cap. 2: materiales del mes + incidencias con material. Cap. 3: obras menores.
- Total = fijo − penalizaciones + cap. 2 + cap. 3. **No hay** IVA, gastos generales, beneficio, límites, horas ni desplazamientos.

**Valores fijos**: 10 categorías (`js/00-config.js:34`); 5 fotos por incidencia; PIN de 4 a 8 cifras; 5 intentos y 5 minutos; contraseña mínima de 6; 10 correos por minuto; 20 copias; aviso de copia a las 24 h; buscador de menciones con 6 resultados; 4 últimos cambios visibles. No hay plazos de respuesta, prioridades ni frecuencias.

## E. Cálculos recalculados

Los importes reales no figuran aquí: están en un anexo aparte que no debe subirse a git.

| Caso | ¿Cuadra con el cálculo a mano? |
|---|---|
| Mayo, junio y julio completos, pantalla y PDF | Sí |
| Abril completo, pantalla | Sí |
| Abril completo, PDF | **No:** falta la incidencia 150 |
| Periodos que tocan dos o más meses | **No** |
| Fijo puesto a 0 € | **No:** se cobra el importe fijo del contrato |
| Penalización mirando otro mes | **No:** resta en todos |
| Completadas por mes y por técnico, informe de evidencias de julio (68) | Sí |
| Contadores de presupuestos (19) | Sí |

## F. Documentos

### F1. Certificación (`js/06-certificacion.js:576-761`)
- **Quién**: administración y solo lectura. Pestaña nueva, se imprime o guarda como PDF desde el navegador. A4 vertical, márgenes 20 mm y 15 mm, Arial. **Sin logo, sin código de formato AENA, sin numeración de página, sin fecha de emisión, sin texto legal ni mención al IVA**.
- **Orden**:
  1. Título «CERTIFICACIÓN — » + expediente (por defecto «AEROPUERTO DE VIGO»).
  2. Izquierda «Mes: Julio 2026» (el mes con más días); derecha «Nº certificación: …».
  3. Dos recuadros: **Contratista** (empresa, NIF/CIF, dirección, C.P./ciudad, teléfono, correo) y **Cliente** (empresa, NIF/CIF; dirección, C.P. y ciudad están previstos, pero no hay dónde escribirlos). Los vacíos no salen.
  4. «Capítulo 1 — Importe fijo contrato»: una línea, «Importe fijo mensual contrato».
  5. «Capítulo 2 — Material»: tabla Cant., Material, €/ud, Importe; «TOTAL materiales preventivos». Subtítulo «Incidencias con material»: Ref, Descripción, Importe; total.
  6. «Capítulo 3 — Obras menores»: Ref, Descripción, Importe; «TOTAL Cap. 3».
  7. «Resumen ejecutivo»: cap. 1; penalizaciones en rojo una a una; neto si las hay; cap. 2 (rotulado «Incidencias con material» aunque incluye los preventivos); cap. 3.
  8. Banda negra «TOTAL A COBRAR».
  9. Dos firmas en blanco: «Firma y sello Contratista» y «Firma y sello Cliente», con el nombre de la empresa.
- Referencia: «REF-…» o «#012». Textos de vacío: «Sin materiales / incidencias con material / obras menores en este período». Importes `1.234,56 €`.

### F2. Informe de evidencias (`js/09-exportar-pdf.js`)
- **Quién**: administración y solo lectura, desde Estadísticas; exige al menos una fecha. Horizontal, márgenes 10 mm.
- **Orden**: título «Informe — Incidencias completadas»; «desde – hasta · fecha de emisión larga»; recuento; tabla: Ref., Incidencia, Ubicación, F. Apertura, F. Resolución, Material (una línea, se corta), Observaciones, Fotos (hasta 5 de 68 px).
- Solo COMPLETADO, por fecha de resolución (o apertura si falta). Sin orden definido: el de la base. Sin importes, técnico, horas, comentario técnico, logo, firmas ni número de página.

### F3. Informe de albaranes (`js/08-informe-albaranes.js:1-88`)
- **Quién**: administración y solo lectura; exige al menos una fecha. Horizontal, márgenes 10 mm, **una página por albarán**, ordenado por fecha de alta.
- **Orden**: título y «Fecha»; código ALB-xxxx; dos columnas: archivos adjuntos (imágenes en rejilla de 2, recortadas a 180 px de alto; los demás, icono y nombre) e incidencias asociadas (referencia, estado, descripción, ubicación). Sin importes, logo ni firmas. Al recortar, puede no leerse el albarán.

### F4. Copia de seguridad
JSON con `inc, tecs, certif, albaranes, users, solicitudes, notifications, techNotifs`. Nombre `backup-AAAA-MM-DDTHH-MM-SS.json` en UTC.

### F5. Correos
Asunto «[VGO] » + 💬 Mención, 📋 Nueva incidencia o 💰 Cambio de presupuesto + « — » + incidencia. Datos: destinatario, tipo, mensaje, incidencia y ubicación. Sin enlace a la app. El diseño está en EmailJS, no en el repositorio.

