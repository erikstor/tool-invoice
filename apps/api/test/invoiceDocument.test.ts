import { describe, expect, it } from "vitest";
import { InvoiceDocumentService } from "../src/adapters/documents/InvoiceDocumentService.js";

describe("InvoiceDocumentService", () => {
  it("escapes Azure titles and builds a standalone invoice", async () => {
    const service = new InvoiceDocumentService();
    const html = await service.renderHtml({
      number: 2,
      issueDate: "2026-07-29",
      currency: "USD",
      subtotal: 100,
      taxLabel: "IVA",
      taxAmount: 0,
      total: 100,
      notes: "Line one\nLine two",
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
          azureId: 10,
          title: "<script>alert('xss')</script>",
          type: "User Story",
          state: "Done",
          iterationPath: "Billetera\\Sprint 59",
          iterationName: "Sprint 59",
          tags: [],
          url: "https://dev.azure.com/example"
        }
      ]
    });

    expect(html).toContain("Factura #002");
    expect(html).toContain("&lt;script&gt;");
    expect(html).not.toContain("<script>alert");
    expect(html).toContain("data:font/woff2;base64");
  });

  it("prints the standalone HTML as a real PDF", async () => {
    const service = new InvoiceDocumentService();
    try {
      const pdf = await service.renderPdf("<!doctype html><html><body><h1>Invoice test</h1></body></html>");
      expect(pdf.subarray(0, 4).toString()).toBe("%PDF");
      expect(pdf.length).toBeGreaterThan(1000);
    } finally {
      await service.close();
    }
  }, 20_000);
});
