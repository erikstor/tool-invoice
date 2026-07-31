# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Profesionales de Wally que facturan trabajo realizado y necesitan convertir sus historias de usuario de Azure DevOps en conceptos de una factura comercial. El usuario principal trabaja localmente, revisa sus HUs recientes, completa el importe y emite documentos para archivo y cobro.

## Product Purpose

Conectar de forma temporal y segura con Azure DevOps, recuperar las HUs asignadas al usuario durante el sprint actual y los cuatro anteriores, permitir seleccionar conceptos y emitir una factura comercial reproducible en HTML y PDF.

## Positioning

La factura nace directamente de un snapshot verificable del trabajo asignado en Azure DevOps, pero sigue siendo editable y se emite como un documento local autocontenido.

## Operating Context

- Organizacion Azure DevOps: `WallyTech`.
- Proyecto: `Billetera`.
- Equipo: `Billetera PO`.
- Usuario inicial: `estor@wally.tech`.
- La aplicacion se ejecuta localmente en Windows y exporta al escritorio.
- MongoDB corre localmente mediante Docker.

## Capabilities and Constraints

- Stack MongoDB, Express, React y Node.js con TypeScript.
- El acceso inicial a Azure usa un PAT de solo lectura introducido en la interfaz.
- El PAT solo vive en memoria durante la sesion y nunca se persiste.
- La factura es comercial; no integra autoridad tributaria ni emision fiscal electronica.
- El total y los impuestos se completan manualmente.
- Cada emision genera HTML y PDF con numeracion no sobrescribible.
- El perfil del emisor, los datos de pago y la firma son editables.

## Brand Commitments

La factura de referencia en `C:\Users\Usuario\Desktop\facturas daniel bayona\factura_001.html` es la autoridad visual: tinta azul-negra, dorado calido, estructura editorial y mezcla de serif, sans y mono. La aplicacion debe extender ese lenguaje sin alterar la legibilidad del documento.

## Evidence on Hand

- Plantilla HTML completa con estilos de pantalla e impresion.
- Factura PDF existente en la carpeta de salida.
- URL real del tablero de sprint de Azure DevOps.
- No hay claims comerciales, precios predeterminados ni datos fiscales que deban inventarse.

## Product Principles

- Credenciales efimeras, datos de facturacion persistentes.
- El usuario revisa y selecciona antes de emitir.
- La vista previa y el archivo final comparten el mismo renderer.
- Una emision nunca sobrescribe otra.
- Los fallos explican como recuperar el flujo sin perder el borrador.

## Accessibility & Inclusion

Interfaz operable con teclado, foco visible, contraste WCAG AA, estados no dependientes solo del color y composicion responsive para escritorio y movil.
