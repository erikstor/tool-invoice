import type {
  AzureWorkItemsResult,
  InvoiceDraft,
  InvoiceSummary,
  IssuedInvoice,
  IssuerProfile
} from "../domain/types.js";

export interface AzureDevOpsPort {
  validateConnection(pat: string): Promise<{ iterationCount: number; workItemTypes: readonly string[] }>;
  getAssignedWorkItems(input: {
    pat: string;
    assignee: string;
    sprintCount: number;
    workItemType?: string;
  }): Promise<AzureWorkItemsResult>;
}

export interface ProfileRepositoryPort {
  get(): Promise<IssuerProfile | null>;
  save(profile: IssuerProfile): Promise<IssuerProfile>;
}

export interface InvoiceRepositoryPort {
  ensureSequenceAtLeast(value: number): Promise<void>;
  reserveNumber(): Promise<number>;
  save(invoice: IssuedInvoice): Promise<InvoiceSummary>;
  list(): Promise<readonly InvoiceSummary[]>;
}

export interface InvoiceDocumentPort {
  renderHtml(
    invoice: InvoiceDraft & { number: number },
    options?: { readonly isPreview?: boolean }
  ): Promise<string>;
  renderPdf(html: string): Promise<Buffer>;
}

export interface InvoiceFilePort {
  findHighestNumber(): Promise<number>;
  write(number: number, html: string, pdf: Buffer): Promise<{ htmlPath: string; pdfPath: string }>;
  remove(paths: { readonly htmlPath: string; readonly pdfPath: string }): Promise<void>;
}
