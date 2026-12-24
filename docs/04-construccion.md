# Fase 3 · Construcción

Estado de cada paso. Todo funciona con datos inventados en un ordenador de pruebas: no se ha tocado ninguna base de datos, cuenta ni app existente.

## Paso 1 · Base

| Qué | Cómo queda |
|---|---|
| Entrar | Técnico con su nombre y un PIN de 6 cifras, solo en un móvil autorizado por invitación. Oficina con correo y contraseña |
| Permisos | Por persona y aeropuerto: qué ve y qué puede hacer. Los comprueba el servidor, no solo la pantalla. Quitar el acceso echa a la persona al momento |
| Operaciones delicadas | Piden el código de una app de claves, que vale para 12 horas |
| Campo | Hoy, Semana, Buscar, Avisar y Más. Foto y trabajo completado en 3 toques |
| Sin cobertura | La app se abre, deja trabajar y guarda fotos. Lo pendiente se conserva aunque se cierre y sale solo al volver la red |
| Dos personas a la vez | Nadie pisa a nadie: se enseñan los dos valores y se elige |
| Oficina | Trabajos con contadores, detalle, alta y edición; personas, permisos e invitaciones |
| Historial | Cada cambio queda con autor, fecha, valor anterior y nuevo. No se puede borrar |

### Probado

- 44 pruebas de cálculos, fechas, permisos y cola de envíos, y 25 contra el servidor local.
- 5 recorridos completos en navegador: foto, trabajo sin cobertura con la app cerrada a medias, medida fuera de límite, alta y baja de una persona, y dos cambios a la vez.
- 91 vistas medidas en claro y oscuro, de 360 a 1440 px: contraste, tamaño de letra, zona táctil, filas iguales y nada fuera de la pantalla.

### Sin probar

- Móviles reales, sol directo, guantes y lectores de pantalla.
- Guardar fotos en un servicio de internet: ahora se guardan en el ordenador de pruebas. Se conecta en la fase 4.

### A tener en cuenta

- A 360 px de ancho, los días de la semana miden 44 px de ancho en vez de 48, porque no caben siete.

## Paso 2 · Incidencias de Vigo

| Qué | Cómo queda |
|---|---|
| Incidencia | Material usado, horas, nota para el informe y conversación con @ para avisar a alguien. Todo funciona sin cobertura |
| Avisos | Campana con contador. Cada persona elige cuáles recibe. Abrir el trabajo quita el aviso |
| Presupuestos | Pasos en orden: oferta, coste y venta, documento propio, aprobación interna, envío y aprobación de AENA. No se puede saltar ninguno. Rechazar y retirar piden motivo |
| Albaranes | Proveedor, número, importe, varios archivos, incidencias asociadas e informe PDF. Una baja se puede deshacer |
| Certificación | Se monta sola con el fijo, el material y las obras del mes. No deja emitir si falta un precio, un importe o una aprobación |
| Lo emitido | Queda fijado: líneas, precios y PDF. Para cambiarlo hay que reabrir con motivo, y se conserva lo que se emitió |
| Precios y contrato | Cada precio y cada importe fijo valen desde una fecha. Cambiarlos no altera los meses emitidos |
| Histórico | Por fechas, categoría, MÁXIMO, obra menor y material. Un número de incidencia o de aviso se busca en todo el histórico. Informe de evidencias en PDF |
| Estadísticas | Seis meses, por técnico, por estado y por categoría |
| Documentos | PDF, Excel y fotos se ven dentro de la app. Word y PowerPoint se descargan: así no pasan por un tercero |

Los importes están en fichas aparte. A quien no tiene ese permiso no le llegan, ni siquiera ocultos.

### Probado

- 60 pruebas de cálculo, fechas, permisos y cola, y 40 contra el servidor local, con accesos denegados por perfil.
- 4 recorridos completos en navegador: un presupuesto hasta la aprobación de AENA, una certificación emitida, descargada y reabierta, un albarán con archivos, y un técnico que apunta sin cobertura.
- El total de la certificación de prueba, 6.134,20 €, coincide con la cuenta hecha a mano, en pantalla y en el PDF.
- 92 vistas de oficina medidas en claro y oscuro, a 390, 768, 1280 y 1440 px.

### Sin probar

- La comparación con una certificación real ya emitida. Se hace en la fase 4, con una copia de los datos de prueba.
- Archivos de Excel complicados: se ven los valores, no los colores ni los gráficos.

### A tener en cuenta

- El correo de avisos no está hecho. Los avisos salen en la app.
- «Material solicitado» y «Material listo» no son marcas aparte: se escribe qué falta al pasar a «Sin material», y al llegar se vuelve a «Pendiente».
- El número de aviso sustituye a la referencia escrita a mano. Si no hay aviso, sale el número de la incidencia.
- Corregir el día en que se resolvió una incidencia cambia el mes en que se cobra. Solo lo hace la oficina y queda en el historial.
