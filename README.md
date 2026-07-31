# Mesa de facturacion Wally

Aplicacion local MER para obtener historias de usuario de Azure DevOps y emitir una factura comercial autocontenida en HTML y PDF.

## Requisitos

- Node.js 22 o superior.
- pnpm 11.
- Docker Desktop.
- PAT temporal de Azure DevOps con permiso `Work Items: Read`.

## Inicio

```bash
docker compose up -d mongo
pnpm install
pnpm --filter @invoice/api exec playwright install chromium
pnpm dev
```

Abre `http://127.0.0.1:5173`. La API escucha solo en `127.0.0.1:4000`.

## Flujo

1. Introduce el PAT desde `Conectar con Azure`.
2. La aplicacion consulta `WallyTech / Billetera / Billetera PO`.
3. Sincroniza las HUs asignadas a `estor@wally.tech` en el sprint actual y los cuatro anteriores.
4. Selecciona conceptos y completa perfil, datos de pago, firma e importes.
5. Revisa la misma plantilla que se usara para el PDF.
6. Emite los documentos.

La salida predeterminada es `%USERPROFILE%\Desktop\facturas daniel bayona`. Como ya existe la factura 001, la primera emision nueva reserva el numero 002.

## Seguridad

- El PAT se mantiene en memoria durante una hora y se elimina al desconectar o reiniciar la API.
- El PAT no se guarda en MongoDB, archivos, navegador ni logs.
- La API usa cookie `HttpOnly`, token CSRF, rate limiting, validacion de DTOs y CORS restringido.
- Los titulos de Azure se escapan antes de generar HTML.
- Para uso compartido o despliegue remoto debe reemplazarse el PAT por Microsoft Entra OAuth y agregarse autenticacion de la aplicacion.

## Verificacion

```bash
pnpm verify
```

Las pruebas automatizadas no llaman a Azure ni a infraestructura real. La prueba corporativa se realiza manualmente desde la interfaz para que el PAT no forme parte del entorno de pruebas.

## Configuracion

Copia `apps/api/.env.example` a `apps/api/.env` solo si necesitas sobrescribir los valores predeterminados. `INVOICE_OUTPUT_DIR` vacio usa la carpeta del escritorio mencionada arriba.

## Documentacion

- [Arquitectura](docs/architecture.md)
- [Superficie de producto](docs/surfaces/invoice-studio.md)
- [Contrato OpenAPI](docs/openapi.yaml)
