# Anexo de la auditoría · Vegetación

Completa a [01-auditoria.md](../01-auditoria.md). Recuentos de la última copia que había en el repositorio.

## C. Esquema de datos

Copia del 23/12/2026. "Uso" = porcentaje de registros que tienen el campo. La app no se usa de verdad desde agosto: último parte el 07/08/2026, últimos toques el 27/08/2026.

### `zonas` (57; ids del 1 al 63, faltan 6, 11, 40, 45, 49 y 53)
| Campo | Tipo | Uso | Significado | Problemas |
|---|---|---|---|---|
| id | entero | 100 % | Identificador | Por contador, no se reutiliza |
| nombre | texto | 100 % | Nombre del tramo | 16 repetidos, 6 corruptos |
| descripcion | texto | 100 % | Libre | |
| color | texto | 100 % | **Es la categoría** (ver D) | Cambiar el color cambia el límite de altura |
| poligono | lista de [lat, lng] | 100 % | Contorno | Solapes entre zonas (E1) |
| etiquetaPos | [lat, lng] | 68 % | Sitio del nombre | |
| opacidad, textura | número, texto | 100 % | Aspecto | 55 con 0,15 y 2 con 0,25; textura siempre "solido" |
| fecha | milisegundos | 100 % | Alta | |
| alturaHistorial | lista {fecha, valor, fotos} | 70 % | 87 medidas en cm, sin fotos | Duplicadas (V-A22) |
| desbroceHistorial | lista {fecha, pct, areaHecha, areaTotal, fotos} | 57 % | 52 registros, 24 con fotos | Sin autor; duplicados (V-A6) |
| desbroceCeldas | {"fila_col": fecha} | 57 % | Última fecha de cada cuadro de 20 m | Solo la última pasada; cuadros huérfanos |
| desbroces, alturaVegetacion, alturaFecha | restos | 1 zona cada uno | Formato antiguo | No migrar sin mirar |

### `vallados` (15; ids 1-15, TRAMO 1-4 y 6-16)
| Campo | Tipo | Uso | Significado | Problemas |
|---|---|---|---|---|
| id, nombre, descripcion, color, fecha | varios | 100 % | Como en zonas | |
| linea | lista de [lat, lng] | 100 % | Trazado | |
| cortado | sí/no | 93 % | Estado actual | Se borra solo a los 60 días |
| cortadoFecha | milisegundos | 0 % | Fecha del corte vigente | Vacío: todos caducados |
| cortadoHistorial | lista {fecha, cortado, fotos} | 93 % | 22 cortes, 5 con fotos | Sin autor |

### `avisos` (17; ids 1-17)
| Campo | Tipo | Uso | Significado | Problemas |
|---|---|---|---|---|
| id, categoria, descripcion, estado | varios | 100 % | FOVS o LIMPIEZA; todos completados | |
| fecha | milisegundos | 100 % | Creación | 11 creados el 28/07 con resolución anterior |
| fechaCompletado | AAAA-MM-DD | 100 % | Resolución | Otro formato que `fecha` |
| fotos | lista | 100 % | Enlaces | |
| historial | lista {fecha, autor, texto} | 100 % | Cambios | |
| incluirPlanificacion | sí/no | 100 % | Sale en el día | |
| titulo, tecnico | texto | 100 %, siempre vacíos | Sin uso real | |
| updatedAt | milisegundos | 52 % | Último cambio | |
| lat, lng | número | 0 % | Posición | Nunca usado |

### `planificacionDiaria/{AAAA-MM-DD}` (32 días, del 01/07 al 27/08/2026)
| Campo | Uso | Contenido | Problemas |
|---|---|---|---|
| checklist | 87 % | papeleras: {hecho, fecha, quien, fotos} | Un día con claves antiguas |
| parteLimpieza | 87 % | estacionamientos (39: limpieza, baches, objetos, observaciones), canaletas, realizadoPor | 151 de 1.092 filas sin letra de limpieza |
| zonasAsignadas | 68 % | {id: true} | 3 zonas que ya no existen |
| valladosAsignados | 31 % | {id: true} | Unas veces lista y otras objeto |
| actuaciones | 40 % | 16: {id, titulo, ubicacion, descripcion, hecho, fecha, fotos} | Dos sistemas de id: hora y contador |
| controlVegetacion | 9 % | RGS02: zonas {altura, estado}, realizadoPor | Altura como texto |
| parteTrabajosFotos | 81 % | Fotos sueltas | |
| banner | 18 % | Actuación extraordinaria | |
| rgs03 | 1 día | Resto antiguo (17/08) | Decidir si se migra |

### Otras
| Colección | Contenido | Problemas |
|---|---|---|
| controlVegVinculos | 22 tramos del RGS02 → zonas | 17 como lista y 5 como número; uno apunta a la zona 40, que no existe |
| tecs | Lista de nombres (1) | Se identifica por nombre |
| ubicacionesTecnicos | 1: nombre, posición, hora, 5 anteriores | V-A17 |
| users | 1 registro, solo con preferencias | Falta su correo y rol: no permite reconstruir los accesos |
| backupsHistorial | 139 fechas desde el 31/07/2026 | |
| señales, RGS03 mensual, solicitudes, notificaciones | Vacías en la copia | |
| techPin y contadores | Excluidos de la copia a propósito | Al migrar, los contadores se recalculan |

## D. Estados, transiciones y reglas

**Aviso y peligro.** Pendiente, En progreso y Completado, con paso libre entre cualquiera. Completado exige foto y fecha de resolución. Categorías de aviso: FOVS y LIMPIEZA. Categorías de peligro: CAÑAS, AVISPAS, RATONES, HORMIGAS, CUCARACHAS, CABLEADO y OTRO; no entran en la planificación. CABLEADO sale en el apartado 6 del informe mensual.

**Desbroce de una zona.** Malla de 20 × 20 m, con tope de 2.000 cuadros por zona. Cuadro sin hacer → hecho con fecha → caducado a los 60 días. No se deja repintar lo hecho hace 2 días o menos.

**Vallado.** No cortado → Cortado con fecha → No cortado (a mano o solo a los 60 días). No hay una "revisión" como tal: lo que hay es el aviso de caducidad.

**Límites de altura.** Pista 20 cm; el resto 30 cm. Se incumple si se supera, no si se iguala.

**Revisiones, por orden de urgencia.** 1) altura por encima del límite; 2) menos del 50 % desbrozado; 3) límite de altura previsto en 15 días o menos (con dos medidas); 4) caducidad en 15 días o menos.

**Categorías (hoy, el color).** Tango, Edificios, Área crítica, Pista, Vallado, Campo de vuelo, Expropiadas y Exterior aeropuerto; lo demás, "Otros". Orden en Revisiones: Pista, Área crítica, Tango, Campo de vuelo, Vallado, Edificios, Expropiadas, Exterior, Otros.

**Actuación puntual.** Pendiente o completada.

**Limpieza.** Una fila cuenta como revisada con baches y objetos rellenos; la letra de limpieza no se exige. Parte diario.

**Periodicidad.** RGS01 semanal; RGS02 segundo y último miércoles; RGS03 mensual; informe mensual.

**Numeración.** Avisos, zonas, vallados, señales y actuaciones usan un contador con transacción: no se repiten aunque creen dos a la vez. Los números borrados no se reutilizan. Las actuaciones antiguas llevan la hora como número. Los documentos no tienen número propio, solo código y mes.

**Accesos.** Superadministrador fijado en el código por correo. PIN de 4 a 8 cifras; contraseña de 6 o más. Cuenta sin rol = administrador (V-A13).

## E. Cálculos recalculados

| Caso | App | A mano | ¿Cuadra? |
|---|---|---|---|
| E1. Superficie de las 57 zonas (EXPROPIADAS; 06-G1) | 112.543; 33.243 m² | 112.634; 33.270 m² | Sí: −0,08 % en todas |
| Zona 31 con malla | 39.145 m² | 44.303 m² de contorno | Explicado: descuenta las zonas 10, 20 y 21, que están dentro |
| Solapes entre zonas | No los descuenta del todo | 37/24: 343 m²; 36/23: 262; 32/31: 255 | Sobran unos 860 m² en los totales |
| E2. Longitud de 15 vallados (TRAMO 2) | 691,1 m | 692,1 m | Sí: 0,2 % o menos. Total 7.673 m |
| E3. Julio, Tango | 197.460 de 197.460 m² | Igual | Sí |
| Julio, Campo de vuelo | 257.338 de 259.612 m² | Igual | Sí |
| Julio, Vallado | 7.149 de 7.673 m | Igual | Sí |
| Julio, Edificios | 16.708 de 20.817 m² | Igual | Sí |
| Julio, Expropiadas | 53.025 de 112.540 m² | Igual | Cuadra la suma, pero hay 2.400 m² posiblemente duplicados |
| Julio, Exterior | 3.195 de 153.527 m² | 8.903 m² sin recortar | La app recorta la zona 52, registrada tres veces |
| Julio, Pista y Área crítica | 0 de 319.437; 0 de 71.871 m² | Igual | Sí |
| Agosto | Vallado 457 m; Edificios 2.046; Expropiadas 5.667; Exterior 56.044 m² | Igual | Sí |
| E4. Media zona y repaso a los 3 días | 30.842 m² | 19.253 m² | **No** (V-A6) |
| E5. "Corregir" sin cambios con dos registros el mismo día | 23.178 m² | 15.452 m² | **No** (V-A6) |
| E6. Ampliar zona terminada | 20.015 m² | 19.253 m² | **No** (V-A6) |
| E7. Dos técnicos en la misma zona | 7.726 m² | 15.452 m² | **No** (V-A7) |
| E8. Progreso de 32 días | 28 al 100 %, 4 al 0 % (9, 17, 25 y 27 de agosto) | Igual | Sí |
| E9. Días hasta el límite, zona 51 | 7,9 días | 7,9 días | Cuadra la cuenta, no el sentido: dos medidas en 19 horas |
| E10. Semana del año (01/01/26, 27/07/26, 28/12/26, 01/01/27) | 1, 31, 53, 53 | Igual | Sí |
| E11. Miércoles de RGS02 de 2026 | 12 meses | Igual | Sí con la regla; no recoge otros días (V-A4) |
| E12. Filas del RGS01, julio | 23 días con trabajo | 17 | **No** (V-A1) |
| E13. Estados del RGS02, julio | 48 "Correcto" | 12 tramos pendientes el día 29 | **No** (V-A2) |

## F. Documentos

Todos salen en una ventana nueva y se imprimen con el navegador, en A4 vertical con márgenes de 8 mm. Los puede sacar cualquier rol que vea la pantalla.

### F1. RGS01 · Registro de actuaciones (código IBZ-OPE-65 RGS01)
**Desde:** Planificación, Semana (una semana), y Estadísticas (una hoja por cada semana cuyo lunes cae en el mes).

**Contenido en orden:** logo · código · semana · título "REGISTRO DE ACTUACIONES DE CONTROL DE VEGETACIÓN EN ZONAS NO PAVIMENTADAS DEL ÁREA DE MOVIMIENTOS" · tabla FECHA, ZONA, P/C, ACTUACIÓN REALIZADA · plano · Realizado por, Responsable de la empresa adjudicataria y Director del expediente, con firma · nota: P preventiva, C correctiva.

| | Original | App |
|---|---|---|
| Papel | A4 **apaisado** | A4 vertical |
| Cabecera | Código a la izquierda, SEMANA a la derecha | Código a la derecha, "Semana del X" |
| Filas | 7 | 5 (6 desde la vista Semana) más 2 "N/A" |
| P/C | Se elige | Siempre P |
| Actuación | Texto libre | Siempre el mismo |
| Plano | Se señalan las zonas | Sin señalar nada |
| Firmas | A mano | Tres nombres fijos y dos firmas en imagen; el hueco del Director no lleva la palabra FIRMA |

### F2. RGS02 · Control de vegetación en zonas no pavimentadas (código IBZ-OPE-65 RGS02)
**Desde:** Planificación, día (control de ese día), y Estadísticas (2º y último miércoles).

**Contenido en orden:** logo · código · fecha · título · tabla ZONA, ALTURA VEGETACIÓN¹, ESTADO² · plano · Realizado por (RSO adjudicatario) y Director del expediente, con firma · notas 1, 2 y 3.

| | Original | App |
|---|---|---|
| Papel | A4 vertical | Igual |
| Filas | 20 | 24: añade CAMPO 24, CAMPO 06, CABECERA 06 y CABECERA 24 |
| "SEÑALES Y LETREROS" | Con llamada ³ | Sin la llamada |
| Estado | Se escribe | Siempre "Correcto" (V-A2) |
| Realizado por | El de ese día | Nombre y firma fijos |

### F3. Parte de limpieza de plataforma (código 03-F00062)
**Desde:** Planificación, día, y Estadísticas (una hoja por día con parte; 28 en julio y agosto).

**Contenido en orden:** logo · OPERACIONES · código · fecha en casillas · tabla ESTACIONAMIENTO, LIMPIEZA B/R/M, BACHES S/N, OBJETOS S/N, OBSERVACIONES (39 filas) · tabla CANALETAS, LIMPIEZA, REJILLAS B/M, OBSERVACIONES · Hora inicio · Hora fin · Realizado por · Firma · leyenda.

| | Original | App |
|---|---|---|
| Papel | A4 vertical | Igual |
| 39 puestos | Sí | Idénticos |
| Hora inicio y hora fin | Sí | **Faltan** |
| Canaletas | Casillas | Una letra |
| Avisos resueltos con fotos (hasta 6) | No | Añadidos |
| Autor y firma | A mano | Nombre por defecto y firma fija |
| Leyenda | Con errata | Corregida |

### F4. RGS03 · Comprobación de ayudas visuales (código IBZ-OPE-65 RGS03)
**Desde:** Planificación y Estadísticas. Un documento por mes. **No hay original en el repositorio** (el código menciona un Excel), así que no se ha podido comparar.

**Contenido en orden:** logo · código · mes · título "COMPROBACIÓN VEGETACIÓN AYUDAS VISUALES" · subtítulo "Comprobación de la aparición de vegetación que oculten luces y letreros total o parcialmente" · tabla ELEMENTO, DESIGNACIÓN, ESTADO, OBSERVACIONES con 96 filas (88 letreros LT01 a LT88 con sus colores, 4 PAPI y 4 LUCES) · Realizado por y Firma · leyenda OK / X. Revisar LT32, que pone "MAX SPAM" (parece una errata de "SPAN").

### F5. Resumen de planificación diaria (documento interno)
**Desde:** Planificación, día, y Estadísticas (todos los laborables, con o sin datos, más los fines de semana con datos).

**Contenido en orden:** logo · fecha · título "RESUMEN DE PLANIFICACIÓN DIARIA" · actuación extraordinaria · avisos con estado y hasta 4 fotos · checklist diario · áreas de desbroce con imagen de satélite, m² del día y acumulado · tramos de vallado · fotos de desbroces y cortes · actuaciones puntuales · fotos del parte de trabajos. Sin firma ni código.

### F6. Informe mensual IBZ 546/25
**Desde:** Estadísticas. Se ha extraído solo el texto del Word original (junio de 2026, semanas 23 a 26).

**Contenido en orden:**
1. Portada: logo AENA, título, expediente, servicio, mes, tabla Realizado / Firma y fecha.
2. Control de la documentación: expediente, título, UTE, CIF, fecha de inicio 01/05/26, mes y contactos.
3. Contenido (índice).
4. Apartados 1 Objeto; 2 Alcance; 3 Localización con plano; 4 Descripción de los trabajos.
5. Apartado 5, Seguimiento por semanas: zonas y tramos, actuaciones puntuales, fotos, limpieza de plataforma, papeleras, avisos de limpieza.
6. Apartado 6, Consideraciones: puntos de cableado del mes con fotos.

| | Word original | App |
|---|---|---|
| Orden | 1 a 6 | La Localización (3) sale después de la 4 |
| Semanas | Las que empiezan en el mes | Todas las que lo tocan (V-A5) |
| Fotos | Unas 252, elegidas a mano | 82 en julio, automáticas |
| Papeleras | Redactado | Frase fija, aunque no se hayan marcado |
| Pie | Con número de página | Sin número de página |
| Logos de cabecera | En cada página | Solo donde los pone la app |
| Texto | Redacción y zonas perimetrales a mano | No se puede editar |
| m², % y alturas | No lleva | No lleva |
| Contactos | En el Word | Teléfonos y correos escritos en el código (`js/19-rgs01.js:201-207`) |

El nombre del Word cita otro expediente (DEA 273/25) y julio, pero su contenido es el 546/25 de junio.

