import { createRequire } from "node:module";
import { readFile } from "node:fs/promises";
import Handlebars from "handlebars";
import { chromium, type Browser } from "playwright";
import type { InvoiceDocumentPort } from "../../application/ports.js";
import type { InvoiceDraft } from "../../domain/types.js";
import { DocumentGenerationException } from "../../domain/errors.js";

const require = createRequire(import.meta.url);
const HTML_LANGUAGE = "es";

interface FontDefinition {
  readonly family: string;
  readonly weight: number;
  readonly packagePath: string;
}

const FONT_DEFINITIONS: readonly FontDefinition[] = [
  {
    family: "DM Sans",
    weight: 400,
    packagePath: "@fontsource/dm-sans/files/dm-sans-latin-400-normal.woff2"
  },
  {
    family: "DM Sans",
    weight: 600,
    packagePath: "@fontsource/dm-sans/files/dm-sans-latin-600-normal.woff2"
  },
  {
    family: "DM Mono",
    weight: 500,
    packagePath: "@fontsource/dm-mono/files/dm-mono-latin-500-normal.woff2"
  },
  {
    family: "DM Serif Display",
    weight: 400,
    packagePath: "@fontsource/dm-serif-display/files/dm-serif-display-latin-400-normal.woff2"
  }
];

const TEMPLATE = Handlebars.compile(`<!doctype html>
<html lang="${HTML_LANGUAGE}">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Factura #{{invoiceNumber number}} - {{profile.fullName}}</title>
  <style>
    {{{fontFaces}}}
    *,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
    :root{--ink:#0f1923;--soft:#4a5568;--muted:#718096;--gold:#c8a45a;--gold-dark:#8d6f32;--rule:#dce2e8;--paper:#fff;--tag:#f0ede6}
    html{background:#f4f2ec}
    body{font-family:"DM Sans",Segoe UI,sans-serif;font-size:13px;color:var(--ink);background:#f4f2ec;padding:32px 18px;min-height:100vh}
    .invoice{width:min(820px,100%);margin:auto;background:var(--paper);box-shadow:0 18px 50px rgba(15,25,35,.14)}
    .inv-header{background:var(--ink);padding:40px 48px 36px;display:grid;grid-template-columns:1fr auto;align-items:end;gap:24px}
    .inv-name{font-family:"DM Serif Display",Georgia,serif;font-size:27px;color:#fff;line-height:1.15}
    .inv-role{font-size:10px;color:#b8c1ca;letter-spacing:.12em;text-transform:uppercase;margin-top:7px}
    .inv-label{text-align:right}.inv-word{font-family:"DM Serif Display",Georgia,serif;font-size:39px;color:var(--gold);line-height:1}
    .inv-number{font-family:"DM Mono",Consolas,monospace;font-size:12px;color:#9aa4ae;margin-top:6px;letter-spacing:.1em}
    .stripe{height:4px;background:var(--gold)}
    .inv-meta{display:grid;grid-template-columns:repeat(4,1fr);border-bottom:1px solid var(--rule);background:var(--tag)}
    .meta-cell{padding:16px 20px;border-right:1px solid var(--rule)}.meta-cell:last-child{border-right:0}
    .meta-label,.section-label,.notes-label{font-family:"DM Mono",Consolas,monospace;font-size:8px;letter-spacing:.14em;text-transform:uppercase;color:var(--muted);margin-bottom:6px}
    .meta-value{font-size:12px;font-weight:600;line-height:1.35;overflow-wrap:anywhere}
    .inv-body{padding:38px 48px 40px}.section-label{margin-bottom:12px}
    table{width:100%;border-collapse:collapse}thead{display:table-header-group}thead tr{background:var(--ink)}
    th{font-family:"DM Mono",Consolas,monospace;font-size:8px;letter-spacing:.13em;text-transform:uppercase;color:#c1c8cf;padding:10px 13px;text-align:left;font-weight:500}
    tbody tr{border-bottom:1px solid var(--rule);break-inside:avoid}td{padding:13px;vertical-align:top;line-height:1.45}
    .td-ref{font-family:"DM Mono",Consolas,monospace;font-size:10px;color:var(--gold-dark);white-space:nowrap;width:92px}
    .td-desc{font-size:12.5px}.td-tag{display:inline-block;background:var(--tag);color:var(--soft);font-size:9px;font-weight:600;padding:3px 7px;border-radius:3px;margin:0 7px 3px 0}
    .td-meta{display:block;color:var(--muted);font-size:9.5px;margin-top:4px}
    .empty{padding:30px 14px;text-align:center;color:var(--muted)}
    .totals{display:flex;justify-content:flex-end;margin-top:30px}.totals-box{width:310px;border:1px solid var(--rule)}
    .totals-row{display:flex;justify-content:space-between;gap:24px;padding:10px 17px;border-bottom:1px solid var(--rule);font-size:11px}
    .totals-row:last-child{border:0}.totals-value{font-family:"DM Mono",Consolas,monospace;font-weight:500;white-space:nowrap}
    .total-final{background:var(--ink);padding:14px 17px}.total-final span:first-child{color:#c1c8cf;letter-spacing:.08em}.total-final .totals-value{font-family:"DM Serif Display",Georgia,serif;font-size:20px;color:var(--gold)}
    .inv-notes{padding:27px 48px 34px;border-top:1px solid var(--rule);display:grid;grid-template-columns:1fr 1fr;gap:34px}
    .notes-text{font-size:11.5px;color:var(--soft);line-height:1.65;overflow-wrap:anywhere}.signature{display:block;width:140px;height:82px;object-fit:contain;object-position:left center}
    .signature-line{width:150px;border-bottom:1px solid var(--rule);height:60px}
    .inv-footer{background:var(--tag);border-top:1px solid var(--rule);padding:15px 48px;display:flex;justify-content:space-between;align-items:center;gap:20px}
    .footer-id{font-family:"DM Mono",Consolas,monospace;font-size:8.5px;color:var(--muted)}
    .footer-status{font-family:"DM Mono",Consolas,monospace;font-size:8.5px;letter-spacing:.09em;text-transform:uppercase;color:var(--gold-dark);border:1px solid #d9c69d;padding:4px 9px;border-radius:3px;white-space:nowrap}
    @page{size:A4;margin:0}
    @media print{html,body{background:#fff}body{padding:0}.invoice{width:100%;max-width:none;box-shadow:none}}
    @media(max-width:640px){body:not(.preview-proof){padding:0}body:not(.preview-proof) .invoice{box-shadow:none}body:not(.preview-proof) .inv-header,body:not(.preview-proof) .inv-body,body:not(.preview-proof) .inv-notes,body:not(.preview-proof) .inv-footer{padding-left:24px;padding-right:24px}body:not(.preview-proof) .inv-header{grid-template-columns:1fr}body:not(.preview-proof) .inv-label{text-align:left}body:not(.preview-proof) .inv-meta{grid-template-columns:1fr 1fr}body:not(.preview-proof) .meta-cell:nth-child(2){border-right:0}body:not(.preview-proof) .inv-notes{grid-template-columns:1fr}body:not(.preview-proof) .inv-footer{align-items:flex-start;flex-direction:column}}
  </style>
</head>
<body class="{{#if isPreview}}preview-proof{{/if}}">
  <main class="invoice">
    <header class="inv-header">
      <div><div class="inv-name">{{profile.fullName}}</div><div class="inv-role">{{profile.role}}</div></div>
      <div class="inv-label"><div class="inv-word">Factura</div><div class="inv-number">#{{invoiceNumber number}}</div></div>
    </header>
    <div class="stripe"></div>
    <section class="inv-meta" aria-label="Datos de factura">
      <div class="meta-cell"><div class="meta-label">Fecha</div><div class="meta-value">{{formatDate issueDate}}</div></div>
      <div class="meta-cell"><div class="meta-label">Factura N.</div><div class="meta-value">{{invoiceNumber number}}</div></div>
      <div class="meta-cell"><div class="meta-label">{{profile.idLabel}}</div><div class="meta-value">{{profile.idNumber}}</div></div>
      <div class="meta-cell"><div class="meta-label">Telefono</div><div class="meta-value">{{profile.phone}}</div></div>
    </section>
    <section class="inv-body">
      <div class="section-label">Conceptos facturados</div>
      <table>
        <thead><tr><th>Ref.</th><th>Descripcion / Concepto</th></tr></thead>
        <tbody>
          {{#each items}}
          <tr><td class="td-ref">HU {{azureId}}</td><td class="td-desc"><span class="td-tag">{{iterationName}}</span>{{title}}<span class="td-meta">{{state}}{{#if tags.length}} · {{join tags}}{{/if}}</span></td></tr>
          {{else}}<tr><td colspan="2" class="empty">Selecciona al menos una HU para emitir.</td></tr>{{/each}}
        </tbody>
      </table>
      <div class="totals"><div class="totals-box">
        <div class="totals-row"><span>Subtotal</span><span class="totals-value">{{money subtotal currency}}</span></div>
        {{#if taxAmount}}<div class="totals-row"><span>{{taxLabel}}</span><span class="totals-value">{{money taxAmount currency}}</span></div>{{/if}}
        <div class="totals-row total-final"><span>TOTAL</span><span class="totals-value">{{money total currency}}</span></div>
      </div></div>
    </section>
    <section class="inv-notes">
      <div><div class="notes-label">Firma</div>{{#if profile.signatureDataUrl}}<img class="signature" src="{{profile.signatureDataUrl}}" alt="Firma del emisor">{{else}}<div class="signature-line"></div>{{/if}}{{#if notes}}<div class="notes-text">{{lines notes}}</div>{{/if}}</div>
      <div><div class="notes-label">Datos de pago</div><div class="notes-text">{{lines profile.paymentDetails}}</div></div>
    </section>
    <footer class="inv-footer"><span class="footer-id">{{profile.fullName}} · {{profile.idNumber}} · {{profile.phone}}</span><span class="footer-status">{{profile.footerStatus}}</span></footer>
  </main>
</body>
</html>`);

export class InvoiceDocumentService implements InvoiceDocumentPort {
  private browserPromise: Promise<Browser> | null = null;
  private fontFacesPromise: Promise<string> | null = null;

  public constructor() {
    Handlebars.registerHelper("invoiceNumber", (number: number) =>
      number > 0 ? String(number).padStart(3, "0") : "BORRADOR"
    );
    Handlebars.registerHelper("formatDate", (value: string) =>
      new Intl.DateTimeFormat("es-CO", {
        day: "numeric",
        month: "long",
        year: "numeric",
        timeZone: "UTC"
      }).format(new Date(`${value}T00:00:00Z`))
    );
    Handlebars.registerHelper("money", (value: number, currency: string) =>
      new Intl.NumberFormat("es-CO", {
        style: "currency",
        currency,
        minimumFractionDigits: 2
      }).format(value)
    );
    Handlebars.registerHelper("join", (values: readonly string[]) => values.join(" · "));
    Handlebars.registerHelper("lines", (value: string) =>
      new Handlebars.SafeString(Handlebars.escapeExpression(value).replaceAll("\n", "<br>"))
    );
  }

  /** Renders a portable HTML document with embedded fonts and escaped content. */
  public async renderHtml(
    invoice: InvoiceDraft & { number: number },
    options: { readonly isPreview?: boolean } = {}
  ): Promise<string> {
    return TEMPLATE({ ...invoice, ...options, fontFaces: await this.getFontFaces() });
  }

  /** Prints standalone invoice HTML to an A4 PDF. */
  public async renderPdf(html: string): Promise<Buffer> {
    try {
      this.browserPromise ??= chromium.launch({ headless: true });
      const browser = await this.browserPromise;
      const page = await browser.newPage();
      try {
        await page.setContent(html, { waitUntil: "load" });
        return await page.pdf({
          format: "A4",
          printBackground: true,
          preferCSSPageSize: true,
          margin: { top: "0", right: "0", bottom: "0", left: "0" }
        });
      } finally {
        await page.close();
      }
    } catch (error) {
      this.browserPromise = null;
      throw new DocumentGenerationException({ reason: error instanceof Error ? error.message : "unknown" });
    }
  }

  /** Closes the shared browser during graceful shutdown. */
  public async close(): Promise<void> {
    if (!this.browserPromise) return;
    const browser = await this.browserPromise.catch(() => null);
    await browser?.close();
    this.browserPromise = null;
  }

  private async getFontFaces(): Promise<string> {
    this.fontFacesPromise ??= Promise.all(
      FONT_DEFINITIONS.map(async (font) => {
        try {
          const filePath = require.resolve(font.packagePath);
          const data = await readFile(filePath);
          return `@font-face{font-family:"${font.family}";font-style:normal;font-weight:${font.weight};font-display:swap;src:url(data:font/woff2;base64,${data.toString("base64")}) format("woff2")}`;
        } catch {
          return "";
        }
      })
    ).then((rules) => rules.join("\n"));
    return this.fontFacesPromise;
  }
}
