---
name: Lagun
description: Plataforma de adopción de mascotas que centraliza todo el proceso, de la búsqueda a la entrega.
colors:
  warm-paper: "#FEFAF6"
  surface-white: "#FFFFFF"
  surface-oat: "#F9F3EB"
  border-linen: "#EDE4D9"
  border-clay: "#81766A"
  disabled-sand: "#D7CDC1"
  text-ink: "#1D1A16"
  text-bark: "#675F56"
  primary-apricot: "#F1B873"
  primary-apricot-light: "#F8DAB5"
  primary-apricot-edge: "#D8964B"
  primary-apricot-wash: "#FBECDA"
  accent-sky: "#73ACF1"
  accent-sky-edge: "#4D8BD5"
  accent-sky-wash: "#E3EEFC"
  error-wash: "#FDEDEC"
  error-line: "#F6C2C1"
  error-red: "#BE2C27"
  error-deep: "#7E1A16"
  success-wash: "#ECF9F1"
  success-line: "#B8E0C9"
  success-green: "#1E7643"
  success-deep: "#11502B"
  warning-wash: "#FEF6DC"
  warning-line: "#F4D87B"
  warning-amber: "#9D6607"
  warning-deep: "#683D08"
  info-wash: "#EDF3FD"
  info-line: "#C0D5F2"
  info-blue: "#1F5CB2"
  info-deep: "#133D76"
typography:
  display:
    fontFamily: "Fraunces, Georgia, serif"
    fontSize: "40px"
    fontWeight: 600
    lineHeight: 1.1
    letterSpacing: "-0.02em"
  headline:
    fontFamily: "Fraunces, Georgia, serif"
    fontSize: "32px"
    fontWeight: 600
    lineHeight: 1.15
    letterSpacing: "-0.015em"
  title:
    fontFamily: "Fraunces, Georgia, serif"
    fontSize: "24px"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "-0.005em"
  title-sm:
    fontFamily: "Fraunces, Georgia, serif"
    fontSize: "20px"
    fontWeight: 600
    lineHeight: 1.3
  body-lg:
    fontFamily: "Atkinson Hyperlegible Next, system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.5
  body:
    fontFamily: "Atkinson Hyperlegible Next, system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.45
  small:
    fontFamily: "Atkinson Hyperlegible Next, system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.4
  label:
    fontFamily: "Atkinson Hyperlegible Next, system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "12px"
    fontWeight: 500
    lineHeight: 1.4
  overline:
    fontFamily: "Atkinson Hyperlegible Next, system-ui, -apple-system, Segoe UI, Roboto, sans-serif"
    fontSize: "11px"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "0.16em"
rounded:
  sm: "8px"
  md: "12px"
  lg: "14px"
  xl: "20px"
  2xl: "24px"
  full: "999px"
spacing:
  "1": "4px"
  "2": "8px"
  "3": "12px"
  "4": "16px"
  "5": "20px"
  "6": "24px"
  "8": "32px"
  "10": "40px"
  "12": "48px"
  "14": "56px"
components:
  button-primary:
    backgroundColor: "{colors.primary-apricot}"
    textColor: "{colors.text-ink}"
    rounded: "{rounded.full}"
    padding: "0 24px"
    height: "42px"
  button-primary-hover:
    backgroundColor: "{colors.primary-apricot-light}"
  button-secondary:
    backgroundColor: "{colors.surface-white}"
    textColor: "{colors.text-ink}"
    rounded: "{rounded.full}"
    padding: "0 24px"
    height: "42px"
  button-secondary-hover:
    backgroundColor: "{colors.surface-oat}"
  button-danger:
    backgroundColor: "{colors.error-red}"
    textColor: "{colors.surface-white}"
    rounded: "{rounded.full}"
    height: "42px"
  button-small:
    rounded: "{rounded.full}"
    padding: "0 16px"
    height: "34px"
  button-disabled:
    backgroundColor: "{colors.surface-oat}"
    textColor: "{colors.text-bark}"
  input-text:
    backgroundColor: "{colors.surface-white}"
    textColor: "{colors.text-ink}"
    rounded: "{rounded.md}"
    padding: "0 16px"
    height: "44px"
  chip:
    backgroundColor: "{colors.surface-white}"
    textColor: "{colors.text-ink}"
    rounded: "{rounded.full}"
    padding: "8px 16px"
  chip-selected:
    backgroundColor: "{colors.accent-sky-wash}"
    textColor: "{colors.text-ink}"
  badge:
    backgroundColor: "{colors.surface-white}"
    textColor: "{colors.text-ink}"
    typography: "{typography.label}"
    rounded: "{rounded.full}"
    padding: "4px 8px"
  card:
    backgroundColor: "{colors.surface-white}"
    rounded: "{rounded.lg}"
  sidebar:
    backgroundColor: "{colors.surface-oat}"
    width: "260px"
  sidebar-link-active:
    backgroundColor: "{colors.primary-apricot}"
    textColor: "{colors.text-ink}"
    rounded: "{rounded.full}"
  tabbar:
    backgroundColor: "{colors.surface-oat}"
    height: "68px"
  tabbar-icon-active:
    backgroundColor: "{colors.primary-apricot}"
    textColor: "{colors.text-ink}"
    rounded: "{rounded.full}"
    size: "56px"
  swipe-card:
    backgroundColor: "{colors.surface-white}"
    rounded: "{rounded.2xl}"
    width: "340px"
---

# Design System: Lagun

> Fuente de verdad: `docs/ux-ui/design-system.md` (tokens, contrastes WCAG calculados, componentes y reglas de uso), implementada en `src/client/styles/tokens.css` y `base.css`. Este archivo lo resume para las herramientas de diseño. Si los dos discrepan, manda `docs/ux-ui/design-system.md`.

## Overview

**Creative North Star: "La mesa de entrevistas"**

Lagun es el sitio donde una protectora y un adoptante se sientan a conocerse antes de que una mascota cambie de casa. Esa entrevista no ocurre en un despacho, sino en la mesa de una cocina: hay orden y cada paso está claro, pero también luz cálida y alguien que te hace sentir bienvenido. Las dos partes tienen que confiar en lo que ven: cada paso del proceso (visita, solicitud, entrega) se muestra con claridad, y el estado de cada cosa se lee de un vistazo. La calidez no está solo en los detalles (neutros tintados de naranja, sombras marrones, esquinas suaves): las fotos de las mascotas son protagonistas, los textos acompañan en tuteo y los momentos sin contenido (estados vacíos, esperas, confirmaciones) se tratan con cariño, sin caer en lo infantil.

La densidad es de aplicación de escritorio: barra lateral fija, contenido amplio y tipografía Atkinson Hyperlegible Next a 14 px. En el móvil la misma interfaz se recoge sin cambiar de carácter: barra superior, pestañas abajo y el contenido a todo el ancho. El color de marca se usa con contención: un solo botón naranja por pantalla, el azul para lo seleccionado o disponible, y los colores semánticos solo para mensajes y estados. El tacto es amable: botones en píldora, tarjetas redondeadas y campos con bordes claros.

Rechazos confirmados: el **look genérico de SaaS** (degradados morados, rejillas de tarjetas idénticas, frases de marketing vacías) y los **emojis como iconos**.

**Key Characteristics:**
- Fondo de papel cálido (`warm-paper`), nunca blanco frío ni gris neutro.
- Texto siempre negro sobre naranja o azul.
- El color nunca va solo: cada estado lleva texto y cada mensaje, icono.
- Formas suaves: píldoras para acciones, 12–24 px para superficies.
- Sombras tintadas de marrón, escasas y funcionales.
- Las fotos de las mascotas, protagonistas, y textos que acompañan en tuteo.
- Estados vacíos, esperas y confirmaciones con un gesto amable, nunca un hueco en blanco.

## Colors

Una paleta cálida de un solo tono (33°) con un naranja albaricoque de marca, un azul cielo de acento y cuatro familias semánticas aparte.

### Primary
- **Albaricoque** (`primary-apricot`): la acción principal (una por pantalla), el enlace activo de la barra lateral y las insignias Reservada y Adoptada. Los chips seleccionados **no** van en naranja: van en Velo cielo. Siempre con borde **Albaricoque tostado** (`primary-apricot-edge`), porque sin él apenas se distingue del fondo (≈ 1,7:1).
- **Albaricoque claro** (`primary-apricot-light`): el hover del botón principal.
- **Velo albaricoque** (`primary-apricot-wash`): el hover de los enlaces de navegación y los fondos suaves de marca.

### Secondary
- **Cielo** (`accent-sky`): lo disponible y lo confirmado (insignias Disponible, Confirmada, Aprobada). Con borde **Cielo profundo** (`accent-sky-edge`), que es también el color del anillo de foco.
- **Velo cielo** (`accent-sky-wash`): fondos suaves de acento.

### Neutral
- **Papel cálido** (`warm-paper`): el fondo de la página.
- **Blanco** (`surface-white`): tarjetas, campos y botones secundarios.
- **Avena** (`surface-oat`): la barra lateral, las superficies alternativas y el hover de los botones secundarios.
- **Lino** (`border-linen`): separadores y bordes de tarjeta.
- **Arcilla** (`border-clay`): los bordes que el usuario tiene que ver, como campos, botones secundarios y chips (≥ 3:1).
- **Arena** (`disabled-sand`): el borde de los elementos deshabilitados y cancelados.
- **Tinta** (`text-ink`): todo el texto principal.
- **Corteza** (`text-bark`): texto secundario, etiquetas de campo y metadatos. Es el tono más claro permitido para texto.

### Semánticos
Cuatro familias con la misma estructura: fondo `-wash`, borde `-line`, icono o franja en el tono medio y título en `-deep`. Son **Error** (rojo), **Éxito** (verde), **Advertencia** (ámbar) e **Información** (azul). Información es un azul distinto del Cielo de marca.

### Named Rules
**The One Apricot Rule.** Un solo botón principal naranja por pantalla. Si todo es naranja, nada destaca.

**The Black Ink Rule.** El texto sobre naranja o azul siempre es Tinta (`text-ink`). El blanco no llega a 2,5:1.

**The Edge Rule.** Todo elemento naranja o azul lleva su borde `-edge`. Sin él, se pierde contra el papel.

**The Roles Not Primitives Rule.** El código usa los roles (`var(--color-primary)`), nunca los primitivos (`var(--primary-300)`). La excepción son los colores semánticos, que no tienen rol.

## Typography

**Display Font:** Fraunces (con Georgia, serif), peso 600 y eje SOFT alto
**Body Font:** Atkinson Hyperlegible Next (con system-ui, -apple-system, Segoe UI, Roboto)

**Character:** la calidez va en los títulos y la legibilidad en todo lo demás. Fraunces es una serif suave, de terminaciones redondeadas, con aire de libro de casa; solo aparece de 20 px hacia arriba. Atkinson Hyperlegible Next, del Braille Institute, distingue cada letra (I, l y 1; rn y m; 0 y O) y tiene formas abiertas, así que el texto de interfaz se lee sin esfuerzo a 12–14 px. Pesos 400, 500 y 600. Ambas de Google Fonts, servidas desde la propia app (`src/client/fonts/`). Decidido el 27/11/2026 y aplicado el 29/11/2026 (T-47, fase 1); si no convence, se vuelve a Inter.

### Hierarchy
- **Display** (600, 40px, 1.1, -0.02em): el título principal de una vista.
- **Headline** (600, 32px, 1.15): el nombre de la mascota o de la protectora en su ficha.
- **Title** (600, 24px, 1.2): los títulos de sección.
- **Title small** (600, 20px, 1.3): los títulos de tarjeta o de modal.
- **Body large** (400, 16px, 1.5): descripciones largas y texto destacado.
- **Body** (400, 14px, 1.45): el texto por defecto de la interfaz.
- **Small** (400, 13px, 1.4): metadatos y ayudas.
- **Label** (500, 12px, 1.4): fechas, contadores, etiquetas de campo e insignias.
- **Overline** (600, 11px, 0.16em, MAYÚSCULAS): etiquetas sobre las secciones, en Corteza.

### Named Rules
**The Legibility Wins Rule.** Si la calidez compite con la legibilidad, gana la legibilidad. Fraunces nunca baja de 20 px ni se usa en botones, campos, insignias o tablas.

**The Bark Floor Rule.** Ningún texto más claro que Corteza (`text-bark`). Los neutros 400 y 500 no sirven para texto.

## Layout

Aplicación de escritorio (RN-185) con una rejilla de dos columnas: barra lateral fija de 260 px y contenido con márgenes amplios (40 px arriba, 48 px a los lados). Las pantallas de acceso usan un diseño propio centrado, con márgenes laterales de 56 px.

Todo el espaciado es múltiplo de 4 (de 4 a 56 px). Las rejillas de tarjetas usan `auto-fill`: mascotas con un mínimo de 220 px y protectoras en el panel del admin con un mínimo de 340 px, siempre con 16 px de separación. Los puntos de corte son tres: 900 px (sin barra lateral), 640 px (móvil) y 400 px (móviles muy estrechos).

**Responsive (RN-213, tarea T-56, cerrada el 08/12/2026):** el escritorio es el diseño principal, pero la interfaz se adapta a tablet y móvil desde 375 px (se comprobó también a 320 px), con las mismas funciones y sin desplazamiento horizontal de la página. Se verifica a 320, 375, 768 y 1280 px.
- **Por debajo de 900 px** desaparece la barra lateral. Arriba queda una barra superior fija de 64 px (marca, campana y botón de cuenta) y abajo una barra de pestañas de 68 px (ver Navigation). El margen lateral baja a 24 px y, con 640 px o menos, a 16 px; el contenido deja sitio a la barra inferior y al área segura del dispositivo.
- **De 641 a 900 px (tablet)** las rejillas de dos columnas se mantienen cuando caben: el perfil de mascota sigue en dos columnas, los cuatro contadores de la bandeja forman un 2 × 2 y la barra de búsqueda se ordena en dos filas.
- **Con 640 px o menos (móvil)** todo va en una columna. Los títulos grandes bajan de 40 a 34 px, la barra de búsqueda se apila con sus filtros plegados bajo «Más filtros», y las filas de listas se reordenan en bloques (foto, nombre y estado arriba; acción abajo) en lugar de columnas.
- **Pestañas de sección (`.tabs`)**: 15 px en móvil y, si no caben, se desplazan dentro de su fila, nunca la página. Las tablas (la auditoría del administrador) mantienen un ancho mínimo y se desplazan dentro de su caja.
- **Objetivos táctiles**: 44 px como mínimo en los botones de la navegación móvil.

**The One Screen Chat Rule.** En el móvil, una conversación abierta ocupa toda la pantalla bajo la barra superior: sin tarjeta, con la cabecera (volver, avatar y nombre) y la barra de escribir fijas, y solo se desplazan los mensajes. La barra de pestañas se aparta mientras tanto.
**The Multiple of Four Rule.** Ningún margen ni separación fuera de la escala de 4 px.

## Elevation & Depth

Es un sistema híbrido: la mayoría de las superficies se separan por tono (papel, avena, blanco) y por bordes Lino. Las sombras se reservan para lo que flota o responde. Van tintadas de marrón (`rgba(80,50,10,…)`) para no ensuciar el fondo cálido.

### Shadow Vocabulary
- **Reposo** (`box-shadow: 0 1px 2px rgba(80,50,10,.08)`): elementos en reposo que necesitan separarse un poco, como las tarjetas de protectora.
- **Elevada** (`box-shadow: 0 10px 24px rgba(80,50,10,.10)`): el hover de las tarjetas y el selector flotante.
- **Flotante** (`box-shadow: 0 20px 44px rgba(80,50,10,.18)`): menús desplegables, modales y la tarjeta del modo descubrir.

### Named Rules
**The Warm Shadow Rule.** Nunca sombras negras ni grises: siempre el marrón tintado de la escala.

## Shapes

Las formas son suaves y amables. Lo que se pulsa es una píldora: botones, chips, insignias, enlaces de la barra lateral y avatares (`full`). Lo que contiene información se redondea más cuanto más grande es: miniaturas a 8 px, campos a 12 px, avisos, tarjetas y paneles a 14 px, modales a 20 px y la tarjeta del modo descubrir a 24 px. Los bordes son de 1 px.

## Components

### Buttons
Son píldoras amables, con el peso puesto en el color y no en la sombra.
- **Shape:** píldora (999px). Altura de 42 px, y 34 px en la versión pequeña.
- **Primary:** fondo Albaricoque, borde Albaricoque tostado, texto Tinta en seminegrita y 24 px de relleno lateral. Solo uno por pantalla.
- **Hover / Focus:** el principal se aclara a Albaricoque claro y el secundario pasa a Avena. El foco es un anillo de 3 px en Cielo profundo, separado 2 px.
- **Secondary:** fondo blanco con borde Arcilla.
- **Danger:** fondo y borde Rojo error con texto blanco. Solo para acciones destructivas, como eliminar la cuenta.
- **Disabled:** fondo Avena, borde Arena y texto Corteza. Se explica el motivo al lado.

### Chips
- **Style:** píldoras blancas con borde Arcilla y relleno de 8 × 16 px. Se usan en los filtros y en el cuestionario de preferencias.
- **State:** al seleccionarse pasan a Velo cielo (`accent-sky-wash`) con borde Cielo profundo (`accent-sky-edge`), seminegrita y un `✓` delante, para no depender solo del color (`design-system.md` §2 y §3, confirmado por el responsable el 28/11/2026). El naranja queda reservado para la acción principal.
- **Focus:** el anillo global de 3 px en Cielo profundo.

### Badges (insignias de estado)
Son píldoras con texto en Label y relleno de 4 × 8 px. Todas siguen el mismo patrón (1/12/2026): fondo pálido `-50` de su familia, borde `-200` y texto `-800` de la misma familia, que pasa AA. Las familias: Disponible, Confirmada y Aprobada en Cielo; Reservada y Adoptada en Albaricoque; Realizada y Completada en Éxito; Caducada en Advertencia; Rechazada y No asistida en Error; Pendiente en neutro cálido (fondo `neutral-100`, para que nunca parezca un botón secundario); Cancelada, Anulada y No seleccionada apagadas, con texto Corteza sobre papel. Como el fondo es un velo pálido y no el Albaricoque o el Cielo de marca, aquí no se aplican la regla de la tinta negra ni la del borde `-edge`.

### Cards / Containers
- **Corner Style:** 14px en tarjetas y paneles, 20px en modales.
- **Background:** blanco sobre el papel.
- **Shadow Strategy:** Reposo, o ninguna. Elevada en el hover de las tarjetas que se pueden pulsar.
- **Border:** 1 px Lino.
- **Internal Padding:** 16–20 px.
- **Pet card:** foto 4:3 sin márgenes arriba, y debajo el nombre a 18 px y la ubicación en Small Corteza.

### Inputs / Fields
- **Style:** fondo blanco, borde Arcilla, radio de 12 px, 44 px de alto y texto a 15 px. La etiqueta va encima en Label Corteza, con una ayuda opcional debajo.
- **Focus:** el anillo global de 3 px en Cielo profundo.
- **Error:** borde Rojo error y un mensaje debajo en `error-deep` con el icono `✕`.

### Notices (avisos)
Icono SVG en `-deep` sobre una baldosa `-line` de 32 px (radio 8 px), título en seminegrita (`-deep`) y texto en Tinta, sobre fondo `-wash` sin borde. Radio de 14 px. Elegido por el responsable el 29/11/2026 (G5) entre tres variantes, en lugar de la franja izquierda de 4 px.

### Navigation
- **Sidebar (más de 900 px):** columna de 260 px sobre Avena, con un borde derecho Lino. Arriba la marca, en el centro los enlaces en píldora (peso 500) y abajo la cuenta.
- **Barra superior (900 px o menos):** fija, de 64 px sobre Avena, con la marca a la izquierda, la campana y el botón de cuenta (avatar redondo de 44 px con Velo albaricoque y borde tostado). El botón abre un menú flotante con la ficha de la cuenta y «Cerrar sesión».
- **Barra de pestañas (900 px o menos):** fija abajo, de 68 px, sobre Avena con borde superior Lino. Cada pestaña lleva el icono dentro de una píldora de 56 × 32 px y debajo la etiqueta de 12 px en seminegrita. La activa (`aria-current`) pinta la píldora en Albaricoque con borde tostado. Máximo cinco pestañas: si hay más, cuatro y una quinta «Más» (tres puntos) que abre una hoja inferior con el resto. Se aparta mientras se escribe en un campo, para no quedar sobre el teclado.
- **States:** en hover, Velo albaricoque. El enlace activo (`aria-current="page"`) va en Albaricoque con borde tostado.
- **Tabs:** texto en Corteza sobre una línea inferior Lino. La pestaña activa pasa a Tinta en seminegrita, con un subrayado de 2 px en Albaricoque tostado.

### Swipe card (modo descubrir)
Es el componente distintivo de la app. Una tarjeta de 340 px con foto 3:4, radio de 24 px y sombra Flotante. Encima de la foto, abajo, lleva un panel de información en blanco al 92 % con radio de 20 px. A los lados, los botones redondos de 64 px (`✕` y `♥`) con borde discontinuo Arcilla, que se vuelven sólidos y Albaricoque en hover y foco. La tarjeta se arrastra (`transform 0.15s ease-out`).

## Do's and Don'ts

### Do:
- **Do** usar el papel cálido (`warm-paper`) como fondo y el blanco solo para superficies encima.
- **Do** acompañar cada estado de texto y cada aviso de icono (`✕`, `✓`, `!`, `i`, dibujados en SVG).
- **Do** poner el borde `-edge` a todo elemento Albaricoque o Cielo.
- **Do** usar iconos SVG propios, en los colores del sistema, para la navegación y las acciones.
- **Do** mantener todo el espaciado en la escala de 4 px y los radios en la escala definida.

### Don't:
- **Don't** usar texto blanco sobre Albaricoque o Cielo.
- **Don't** poner más de un botón principal naranja en la misma pantalla.
- **Don't** usar el Cielo de marca para avisos del sistema; para eso está Información.
- **Don't** usar emojis como iconos.
- **Don't** caer en el look genérico de SaaS: degradados morados, rejillas de tarjetas idénticas sin jerarquía y frases de marketing vacías.
- **Don't** usar sombras negras o grises, ni texto más claro que Corteza.

## Desviaciones observadas en el código (revisadas el 08/12/2026)

No forman parte del sistema. El pulido T-47 resolvió la mayoría de las anotadas el 27/11: tarjetas con radio de 14 px y sombra de reposo propia (`shadow-card`), `.tabs` definida una sola vez, foco de los chips con el anillo de 3 px, chips seleccionados en Velo cielo y la foto vacía sin emoji. Queda una:
- `.button:disabled` usa el primitivo `var(--neutral-300)` en lugar de un rol.
