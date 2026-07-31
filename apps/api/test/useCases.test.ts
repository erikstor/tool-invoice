import { describe, expect, it } from "vitest";
import { InvoiceUseCases } from "../src/application/useCases.js";
import type {
  InvoiceDocumentPort,
  InvoiceFilePort,
  InvoiceRepositoryPort
} from "../src/application/ports.js";
import type { InvoiceDraft, InvoiceSummary, IssuedInvoice } from "../src/domain/types.js";

const draft: InvoiceDraft = {
  issueDate: "2026-07-29",
  currency: "USD",
  subtotal: 4000,
  taxLabel: "Impuestos",
  taxAmount: 0,
  total: 4000,
  notes: "",
  profile: {
    fullName: "Test User",
    role: "Backend",
    idLabel: "Documento",
    idNumber: "123",
    phone: "555",
    paymentDetails: "Bank",
    footerStatus: "Emitida"
  },
  items: [
    {
      azureId: 15001,
      title: "Create endpoint",
      type: "User Story",
      state: "Done",
      iterationPath: "Billetera\\Sprint 59",
      iterationName: "Sprint 59",
      tags: ["Backend"],
      url: "https://dev.azure.com/WallyTech/Billetera/_workitems/edit/15001"
    }
  ]
};

describe("InvoiceUseCases", () => {
  it("reconciles disk numbering and stores the emitted snapshot", async () => {
    let minimum = 0;
    let stored: IssuedInvoice | null = null;
    const repository: InvoiceRepositoryPort = {
      ensureSequenceAtLeast: async (value) => {
        minimum = value;
      },
      reserveNumber: async () => 2,
      save: async (invoice) => {
        stored = invoice;
        return summary(invoice);
      },
      list: async () => []
    };
    const documents: InvoiceDocumentPort = {
      renderHtml: async (invoice) => `<html>${invoice.number}</html>`,
      renderPdf: async () => Buffer.from("pdf")
    };
    const files: InvoiceFilePort = {
      findHighestNumber: async () => 1,
      write: async (number) => ({
        htmlPath: `C:/invoices/factura_${number}.html`,
        pdfPath: `C:/invoices/factura_${number}.pdf`
      }),
      remove: async () => undefined
    };

    const result = await new InvoiceUseCases(repository, documents, files).issue(draft);

    expect(minimum).toBe(1);
    expect(result.number).toBe(2);
    expect(stored).toMatchObject({ number: 2, total: 4000 });
  });

  it("removes emitted files when Mongo persistence fails", async () => {
    let removed = false;
    const repository: InvoiceRepositoryPort = {
      ensureSequenceAtLeast: async () => undefined,
      reserveNumber: async () => 2,
      save: async () => {
        throw new Error("mongo unavailable");
      },
      list: async () => []
    };
    const documents: InvoiceDocumentPort = {
      renderHtml: async () => "<html></html>",
      renderPdf: async () => Buffer.from("pdf")
    };
    const files: InvoiceFilePort = {
      findHighestNumber: async () => 1,
      write: async () => ({ htmlPath: "invoice.html", pdfPath: "invoice.pdf" }),
      remove: async () => {
        removed = true;
      }
    };

    await expect(new InvoiceUseCases(repository, documents, files).issue(draft)).rejects.toThrow(
      "mongo unavailable"
    );
    expect(removed).toBe(true);
  });
});

function summary(invoice: IssuedInvoice): InvoiceSummary {
  return {
    id: "invoice-id",
    number: invoice.number,
    issueDate: invoice.issueDate,
    currency: invoice.currency,
    total: invoice.total,
    itemCount: invoice.items.length,
    htmlPath: invoice.htmlPath,
    pdfPath: invoice.pdfPath,
    createdAt: invoice.createdAt
  };
}
