# Fase 2 · Diseño de Saidres de Trasdeza

> **Pendiente de aprobar.** Tercera ronda. La primera se descartó por sosa y la segunda por excesiva. Esta sigue el estilo de la app de referencia que indicó el jefe de proyecto, con todo medido sobre una misma cuadrícula.

El prototipo se abre en cualquier navegador, sin instalar nada: `prototipo/index.html`. Todos los datos son inventados y nada se guarda ni se envía.

## 1. La propuesta

De la app de referencia se toman la forma de las tarjetas, las pestañas, las etiquetas de estado, las fichas que suben desde abajo, las letras (Sora e Inter) y el movimiento corto. No se copian ni su nombre, ni su marca, ni sus datos.

**Colores:** los del logo de Saidres, ya decididos.

### Técnico

![Hoy, ficha de trabajo por arriba y por abajo, y ficha en oscuro](img/dis-movil.jpg)

- Todas las tarjetas miden lo mismo y llevan la cámara en el mismo sitio. La lista se divide en «Por hacer», con lo atrasado primero, y «Hechos».
- Los cuatro contadores son filtros.
- Completar con foto: **3 toques** (hacer foto, disparar, completar). Después se puede deshacer.
- La ficha sube desde abajo y se cierra con el botón o bajándola con el dedo.
- Cada apartado de la ficha lleva título con icono, línea de marca y un recuadro propio. Dentro, en blanco solo lo que se puede tocar.

| Apartado de la ficha | Cuándo aparece |
|---|---|
| Estado: pendiente, en curso o sin material | Mientras no esté completado |
| Datos: previsto, lugar, zona y técnico | Siempre |
| Qué hacer | Siempre |
| Comprobaciones, con bien o mal | Preventivos con lista |
| Medida, límite y motivo | Trabajos con medida |
| Fotos, o «Sin foto» | Siempre |
| Material usado | Incidencias |
| Conversación con la oficina | Siempre |

Los apartados propios de vegetación (superficie, altura, corte de vallado) se diseñan con estas mismas piezas al construir Ibiza.

### Oficina

![Panel de oficina](img/dis-oficina.jpg)

- Los siete contadores son filtros, cada uno con el color de su estado. Los seis últimos suman el primero.
- Cada trabajo es una tarjeta, no una fila de tabla. Todas miden lo mismo y llevan lo mismo en el mismo sitio:

| Parte de la tarjeta | Qué enseña |
|---|---|
| Borde izquierdo | Color del estado |
| Primera línea | Número, trabajo y estado |
| Segunda línea | Técnico y lugar; «Sin técnico» sale en gris y solo en incidencias |
| A la derecha | Fotos, adjuntos, mensajes y fecha completa |

- La lista y el detalle empiezan y acaban a la misma altura, sin tarjetas cortadas por abajo. Los botones para decidir están siempre en el mismo sitio.
- El lugar está en el detalle. En pantallas de 1600 px o más tiene además su columna.

### Certificación

![Certificación de noviembre](img/dis-cert.jpg)

- Tres bloques, fijo, material y obras, cada uno con su total. Comparten columnas, con los importes alineados. El total cambia al momento.
- No deja emitir mientras falte un precio o una aprobación, y dice qué falta.

## 2. Qué probar

La barra superior cambia de pantalla, tema y situación.

1. **Técnico:** en «Hoy», pulsa la cámara y completa el trabajo. Prueba «Deshacer».
2. **Medida:** abre «Temperatura del agua caliente», haz la foto y escribe `46,7`. Pide el motivo antes de completar.
3. **Comprobaciones:** abre «Ruta de aseos», haz la foto y marca las tres antes de completar.
4. **Oficina:** aprueba el presupuesto 0238 y cambia de Vigo a Ibiza.
5. **Certificación:** intenta emitir. Pon `31,45` en el precio que falta, pasa la obra 0238 a diciembre y emite: total 6.137,00 €.
6. **Situaciones:** «Sin conexión», «Error», «Textos largos» y las demás.

La cámara es simulada y varios botones secundarios solo indican que se harán en la fase 3.

## 3. Reglas de diseño

### Color y estado

**Rojo significa que alguien tiene que actuar.** Cada estado lleva siempre su nombre escrito, de modo que se entiende sin distinguir colores.

| Estado | Icono | Color |
|---|---|---|
| Atrasado, fuera de límite | Triángulo de aviso | Rojo |
| Por aprobar | Euro | Violeta |
| Pendiente | Reloj | Ámbar |
| En curso | Reloj | Azul |
| Por enviar | Nube | Azul |
| Sin material | Pausa | Gris |
| Completado, enviado | Marca | Verde |

El verde del logo se oscurece en los botones (`#347a00`) para que el texto blanco se lea. El naranja aparece en el logo, en la línea de cada apartado y en el gráfico de la certificación.

### Orden

- Los elementos del mismo tipo miden lo mismo: tarjetas, filas, contadores, pestañas, etiquetas y botones.
- Los márgenes son iguales a los dos lados y los bordes de un bloque coinciden con los del siguiente.
- En las listas, un título demasiado largo se corta con puntos suspensivos para no romper la altura. En la ficha se ve entero.
- En oficina se desplaza la lista, no la página.

### Movimiento

Todo dura menos de un segundo y explica algo: la ficha sube, la tarjeta completada baja al final de la lista y el total de la certificación cuenta hasta el nuevo importe. No hay dibujos animados ni celebraciones. Si el móvil tiene activado «reducir movimiento», se quita.

### Medidas

| Regla | Valor |
|---|---|
| Texto principal | Desde 16 px |
| Texto secundario | Desde 13 px |
| Contraste | 4,5:1 o más, en claro y en oscuro |
| Zona táctil | Desde 48 px; acción principal en la ficha, 56 px |
| Zoom | Siempre permitido |

### Aeropuerto y tema

- El aeropuerto activo está siempre a la vista y se cambia en un toque. Quien solo tiene uno no ve selector.
- Tema claro para el sol y oscuro para la noche.

### Situaciones

| Situación | Qué hace la app |
|---|---|
| Cargando | Enseña el hueco con la misma forma que la pantalla |
| Sin trabajos | Confirma que la lista está al día |
| Error | Dice expresamente que no significa que no haya trabajos (C-2) |
| Sin conexión | Avisa y deja seguir; cada trabajo queda «Por enviar» |
| Sin permiso | Explica a quién pedirlo |
| Textos largos | Se cortan en la lista y se ven enteros en la ficha |

### Textos

Frases cortas, de tú, en español de España. Los botones dicen lo que hacen («Aprobar», «Pasar a diciembre»). Un aviso explica qué ha pasado y qué hacer.

## 4. Marca

- **Logo:** se usa el JPG actual, sin redibujarlo. Sobre fondo oscuro necesita un recuadro blanco porque no tiene transparencia. No hay original vectorial, así que se queda así.
- **Dónde aparece:** acceso, cabecera, pestaña, icono y documentos propios. En los modelos oficiales de AENA se respeta su cabecera.
- **Nombre bajo el icono del móvil:** **Saidres**, ya decidido.
- **Icono:** saldrá del símbolo del logo actual, recortado sobre blanco, sin redibujarlo. El archivo mide 600 × 273 px, así que en tamaños grandes puede verse algo borroso. Se enseñará al empezar la fase 3.

## 5. Qué se ha comprobado

Con Chromium, sobre el prototipo:

- 126 combinaciones de pantalla, tema, situación y aeropuerto, a 360, 390, 1024 y 1440 px: sin errores, desbordes, contraste por debajo de 4,5:1, letra menor de 12 px ni zonas táctiles menores de 48 px.
- Regularidad en 69 vistas, de 360 a 1920 px: mismas alturas, anchos, bordes y separación entre apartados, textos centrados y ningún título normal cortado.
- 13 recorridos: completar con foto con y sin conexión, sin foto, estado, comprobaciones y mensajes, deshacer, doble toque, medida fuera de límite, día completo, cierre arrastrando, cambio de aeropuerto, decisiones de oficina, teclado y certificación.
- Fluidez con el procesador frenado a la cuarta parte: el recorrido del técnico se mantiene en 60 imágenes por segundo, salvo algún salto suelto.

**Sin comprobar:** móviles reales, sol directo, guantes, lectores de pantalla y personas del equipo. Lo más útil ahora sería que un técnico lo probase cinco minutos sin explicarle nada.
