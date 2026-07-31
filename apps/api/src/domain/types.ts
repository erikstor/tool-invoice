export interface AzureIteration {
  readonly id: string;
  readonly name: string;
  readonly path: string;
  readonly startDate: string | null;
  readonly finishDate: string | null;
  readonly timeFrame?: "past" | "current" | "future";
}

export interface AzureWorkItem {
  readonly azureId: number;
  readonly title: string;
  readonly type: string;
  readonly state: string;
  readonly iterationPath: string;
  readonly iterationName: string;
  readonly tags: readonly string[];
  readonly url: string;
}

export interface AzureWorkItemsResult {
  readonly iterations: readonly AzureIteration[];
  readonly workItemType: string;
  readonly availableWorkItemTypes: readonly string[];
  readonly items: readonly AzureWorkItem[];
}

export interface IssuerProfile {
  readonly fullName: string;
  readonly role: string;
  readonly idLabel: string;
  readonly idNumber: string;
  readonly phone: string;
  readonly paymentDetails: string;
  readonly signatureDataUrl?: string;
  readonly footerStatus: string;
}

export interface InvoiceDraft {
  readonly issueDate: string;
  readonly currency: string;
  readonly subtotal: number;
  readonly taxLabel: string;
  readonly taxAmount: number;
  readonly total: number;
  readonly notes: string;
  readonly profile: IssuerProfile;
  readonly items: readonly AzureWorkItem[];
}

export interface IssuedInvoice extends InvoiceDraft {
  readonly id?: string;
  readonly number: number;
  readonly htmlPath: string;
  readonly pdfPath: string;
  readonly createdAt: string;
}

export interface InvoiceSummary {
  readonly id: string;
  readonly number: number;
  readonly issueDate: string;
  readonly currency: string;
  readonly total: number;
  readonly itemCount: number;
  readonly htmlPath: string;
  readonly pdfPath: string;
  readonly createdAt: string;
}
