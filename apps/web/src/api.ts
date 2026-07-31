import type {
  AzureResult,
  BootstrapData,
  InvoiceDraft,
  InvoiceSummary,
  IssuerProfile
} from "./types";

interface SuccessResponse<T> {
  success: true;
  data: T;
}

interface ErrorResponse {
  code?: string;
  message?: string;
}

export class ApiError extends Error {
  public constructor(
    message: string,
    public readonly code: string,
    public readonly status: number
  ) {
    super(message);
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`/api${path}`, {
    ...init,
    credentials: "include",
    headers: {
      ...init.headers,
      ...(init.body ? { "Content-Type": "application/json" } : {})
    }
  });
  if (!response.ok) {
    const error = (await response.json().catch(() => ({}))) as ErrorResponse;
    throw new ApiError(
      error.message ?? "No se pudo completar la operacion.",
      error.code ?? "REQUEST_FAILED",
      response.status
    );
  }
  return ((await response.json()) as SuccessResponse<T>).data;
}

export const api = {
  bootstrap: (): Promise<BootstrapData> => request("/bootstrap"),

  connect: (
    pat: string,
    csrfToken: string
  ): Promise<{ iterationCount: number; workItemTypes: string[] }> =>
    request("/azure/connect", {
      method: "POST",
      headers: { "x-csrf-token": csrfToken },
      body: JSON.stringify({ pat })
    }),

  disconnect: (csrfToken: string): Promise<{ connected: false }> =>
    request("/azure/connect", {
      method: "DELETE",
      headers: { "x-csrf-token": csrfToken }
    }),

  workItems: (assignee: string, workItemType?: string): Promise<AzureResult> => {
    const params = new URLSearchParams({ assignee });
    if (workItemType) params.set("workItemType", workItemType);
    return request(`/azure/work-items?${params.toString()}`);
  },

  saveProfile: (profile: IssuerProfile, csrfToken: string): Promise<IssuerProfile> =>
    request("/profile", {
      method: "PUT",
      headers: { "x-csrf-token": csrfToken },
      body: JSON.stringify(profile)
    }),

  preview: async (
    draft: InvoiceDraft,
    csrfToken: string,
    signal?: AbortSignal
  ): Promise<string> => {
    const response = await fetch("/api/invoices/preview", {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        "x-csrf-token": csrfToken
      },
      signal,
      body: JSON.stringify(draft)
    });
    if (!response.ok) {
      const error = (await response.json().catch(() => ({}))) as ErrorResponse;
      throw new ApiError(
        error.message ?? "No se pudo actualizar la vista previa.",
        error.code ?? "PREVIEW_FAILED",
        response.status
      );
    }
    return response.text();
  },

  issue: (draft: InvoiceDraft, csrfToken: string): Promise<InvoiceSummary> =>
    request("/invoices/issue", {
      method: "POST",
      headers: { "x-csrf-token": csrfToken },
      body: JSON.stringify(draft)
    })
};
