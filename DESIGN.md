# Design System

## Thesis

La aplicacion funciona como una mesa de emision: el trabajo de Azure entra por un lado, se compone en el centro y sale como una pieza A4 verificable. Rechaza el dashboard generico de metricas y tarjetas intercambiables.

## Visual World

- Fondo de trabajo marfil frio `#f4f2ec` y papel blanco.
- Tinta principal `#0f1923`, tinta secundaria `#4a5568` y reglas `#d9dee5`.
- Dorado `#c8a45a` solo para conexion, seleccion y acciones de emision.
- Superficies rectas o con radios pequenos; la factura conserva bordes de papel.
- Serif expresiva para el documento, sans funcional para operacion y mono solo para IDs, importes y estados medibles.

## Composition

En escritorio, una columna de trabajo contiene conexion, filtros y HUs; una segunda columna dominante mantiene la vista A4 visible. En movil, el flujo se vuelve secuencial y la emision permanece accesible sin ocultar errores.

## Components

- Boton primario oscuro con acento dorado al confirmar.
- Controles compactos con etiquetas persistentes, nunca placeholders como unica etiqueta.
- Filas de HU con checkbox, ID mono, titulo y metadatos de sprint/estado.
- Estado de conexion textual y con icono, no solo color.
- Vista previa sobre una superficie de mesa con sombra direccional discreta.

## Motion

Una unica transicion material acompana la emision: la vista previa se fija, el estado cambia y aparece la ruta del archivo. El contenido siempre es visible por defecto y se respeta `prefers-reduced-motion`.

## Responsive

- Escritorio: compositor y vista previa simultaneos.
- Tablet: columnas proporcion 5/7 y controles condensados.
- Movil: bloques apilados, lista antes de factura y preview a ancho completo.

## Accessibility

Contraste AA, foco de 2 px visible, objetivos tactiles de al menos 44 px, labels asociados y anuncios `aria-live` para conexion y emision.
