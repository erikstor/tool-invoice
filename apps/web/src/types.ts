export interface IssuerProfile {
  fullName: string;
  role: string;
  idLabel: string;
  idNumber: string;
  phone: string;
  paymentDetails: string;
  signatureDataUrl?: string;
  footerStatus: string;
}

export interface AzureWorkItem {
  azureId: number;
  title: string;
  type: string;
  state: string;
  iterationPath: string;
  iterationName: string;
  tags: string[];
  url: string;
}

export interface AzureIteration {
  id: string;
  name: string;
  path: string;
  startDate: string | null;
  finishDate: string | null;
  timeFrame?: "past" | "current" | "future";
}

export interface AzureResult {
  iterations: AzureIteration[];
  workItemType: string;
  availableWorkItemTypes: string[];
  items: AzureWorkItem[];
}

export interface InvoiceDraft {
  issueDate: string;
  currency: string;
  subtotal: number;
  taxLabel: string;
  taxAmount: number;
  total: number;
  notes: string;
  profile: IssuerProfile;
  items: AzureWorkItem[];
}

export interface InvoiceSummary {
  id: string;
  number: number;
  issueDate: string;
  currency: string;
  total: number;
  itemCount: number;
  htmlPath: string;
  pdfPath: string;
  createdAt: string;
}

export interface BootstrapData {
  profile: IssuerProfile | null;
  invoices: InvoiceSummary[];
  azure: {
    connected: boolean;
    organization: string;
    project: string;
    team: string;
    defaultAssignee: string;
  };
  outputDirectory: string;
  csrfToken: string;
}
