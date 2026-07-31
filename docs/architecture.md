# Arquitectura

## Componentes

```mermaid
flowchart LR
  Browser[React / Vite] -->|cookie HttpOnly + CSRF| HTTP[Express adapter]
  HTTP --> UC[Application use cases]
  UC --> AzurePort[Azure DevOps port]
  UC --> InvoicePort[Invoice repository port]
  UC --> DocumentPort[Document renderer port]
  UC --> FilePort[File storage port]
  AzurePort --> Azure[Azure DevOps REST 7.1]
  InvoicePort --> Mongo[(MongoDB)]
  DocumentPort --> Chromium[Playwright Chromium]
  FilePort --> Disk[Local HTML + PDF]
```

## Consulta Azure

```mermaid
sequenceDiagram
  participant U as Usuario
  participant W as React
  participant A as Express
  participant D as Azure DevOps
  U->>W: Introduce PAT
  W->>A: POST /azure/connect
  A->>D: Iteraciones + tipos de work item
  D-->>A: Acceso validado
  A-->>W: Sesion conectada
  W->>A: GET /azure/work-items
  A->>D: Iteraciones del equipo
  A->>D: WIQL por usuario, tipo y cinco paths
  A->>D: Work items por lotes
  D-->>A: IDs, titulos, estados y tags
  A-->>W: HUs agrupadas por sprint
```

## Emision

```mermaid
sequenceDiagram
  participant W as React
  participant U as Invoice use case
  participant M as MongoDB
  participant P as Playwright
  participant F as Filesystem
  W->>U: Emitir snapshot validado
  U->>F: Mayor numero existente
  U->>M: Reconciliar y reservar numero atomico
  U->>P: Render HTML y PDF A4
  U->>F: Escribir temporales y renombrar
  U->>M: Guardar snapshot y rutas
  U-->>W: Factura emitida
```

La numeracion se reconcilia con archivos heredados. Una colision nunca sobrescribe un documento y puede dejar un hueco de numeracion, priorizando unicidad y trazabilidad.
