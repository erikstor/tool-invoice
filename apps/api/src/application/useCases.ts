import type {
  AzureDevOpsPort,
  InvoiceDocumentPort,
  InvoiceFilePort,
  InvoiceRepositoryPort,
  ProfileRepositoryPort
} from "./ports.js";
import type {
  AzureWorkItemsResult,
  InvoiceDraft,
  InvoiceSummary,
  IssuerProfile
} from "../domain/types.js";

const DEFAULT_SPRINT_COUNT = 5;

export class AzureUseCases {
  public constructor(private readonly azureDevOps: AzureDevOpsPort) {}

  /** Validates a PAT without persisting it. */
  public connect(pat: string): Promise<{ iterationCount: number; workItemTypes: readonly string[] }> {
    return this.azureDevOps.validateConnection(pat);
  }

  /** Gets assigned stories from the current and previous sprints. */
  public listAssignedWorkItems(input: {
    pat: string;
    assignee: string;
    sprintCount?: number;
    workItemType?: string;
  }): Promise<AzureWorkItemsResult> {
    return this.azureDevOps.getAssignedWorkItems({
      ...input,
      sprintCount: input.sprintCount ?? DEFAULT_SPRINT_COUNT
    });
  }
}

export class ProfileUseCases {
  public constructor(private readonly repository: ProfileRepositoryPort) {}

  /** Gets the single local issuer profile. */
  public get(): Promise<IssuerProfile | null> {
    return this.repository.get();
  }

  /** Stores the editable issuer profile. */
  public save(profile: IssuerProfile): Promise<IssuerProfile> {
    return this.repository.save(profile);
  }
}

export class InvoiceUseCases {
  public constructor(
    private readonly repository: InvoiceRepositoryPort,
    private readonly documentRenderer: InvoiceDocumentPort,
    private readonly fileStorage: InvoiceFilePort
  ) {}

  /** Renders the same standalone HTML used for final emission. */
  public preview(draft: InvoiceDraft): Promise<string> {
    return this.documentRenderer.renderHtml({ ...draft, number: 0 }, { isPreview: true });
  }

  /** Atomically reserves a number, writes both documents and records their snapshot. */
  public async issue(draft: InvoiceDraft): Promise<InvoiceSummary> {
    const highestOnDisk = await this.fileStorage.findHighestNumber();
    await this.repository.ensureSequenceAtLeast(highestOnDisk);
    const number = await this.repository.reserveNumber();
    const html = await this.documentRenderer.renderHtml({ ...draft, number });
    const pdf = await this.documentRenderer.renderPdf(html);
    const paths = await this.fileStorage.write(number, html, pdf);

    try {
      return await this.repository.save({
        ...draft,
        number,
        ...paths,
        createdAt: new Date().toISOString()
      });
    } catch (error) {
      await this.fileStorage.remove(paths).catch(() => undefined);
      throw error;
    }
  }

  /** Lists emitted invoices newest first. */
  public list(): Promise<readonly InvoiceSummary[]> {
    return this.repository.list();
  }
}
