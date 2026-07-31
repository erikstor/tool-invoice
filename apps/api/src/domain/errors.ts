export const ERROR_CODES = {
  validation: "VALIDATION_ERROR",
  unauthorized: "AZURE_NOT_CONNECTED",
  azureAuthentication: "AZURE_AUTHENTICATION_FAILED",
  azureRequest: "AZURE_REQUEST_FAILED",
  noWorkItemType: "AZURE_HU_TYPE_NOT_FOUND",
  outputConflict: "OUTPUT_FILE_CONFLICT",
  documentGeneration: "DOCUMENT_GENERATION_FAILED",
  notFound: "NOT_FOUND",
  internal: "INTERNAL_ERROR"
} as const;

export class BaseException extends Error {
  public constructor(
    message: string,
    public readonly code: string,
    public readonly statusCode: number,
    public readonly detail: unknown = {}
  ) {
    super(message);
    this.name = this.constructor.name;
  }
}

export class ValidationException extends BaseException {
  public constructor(detail: unknown) {
    super("Revisa los datos enviados.", ERROR_CODES.validation, 400, detail);
  }
}

export class AzureNotConnectedException extends BaseException {
  public constructor() {
    super("Conecta Azure DevOps para continuar.", ERROR_CODES.unauthorized, 401);
  }
}

export class AzureAuthenticationException extends BaseException {
  public constructor() {
    super(
      "Azure DevOps rechazo el PAT. Comprueba que siga vigente y tenga permiso Work Items: Read.",
      ERROR_CODES.azureAuthentication,
      401
    );
  }
}

export class AzureRequestException extends BaseException {
  public constructor(statusCode: number, detail: unknown) {
    super(
      "Azure DevOps no pudo completar la consulta.",
      ERROR_CODES.azureRequest,
      statusCode === 429 ? 429 : 502,
      detail
    );
  }
}

export class WorkItemTypeNotFoundException extends BaseException {
  public constructor(availableTypes: readonly string[]) {
    super(
      "No se encontro un tipo de historia de usuario compatible.",
      ERROR_CODES.noWorkItemType,
      422,
      { availableTypes }
    );
  }
}

export class OutputConflictException extends BaseException {
  public constructor(filePath: string) {
    super(
      "Ya existe un archivo con el numero reservado. No se sobrescribio.",
      ERROR_CODES.outputConflict,
      409,
      { filePath }
    );
  }
}

export class DocumentGenerationException extends BaseException {
  public constructor(detail: unknown) {
    super(
      "No fue posible generar los documentos de la factura.",
      ERROR_CODES.documentGeneration,
      500,
      detail
    );
  }
}
