import { randomUUID } from "node:crypto";
import { link, mkdir, readdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { InvoiceFilePort } from "../../application/ports.js";
import { OutputConflictException } from "../../domain/errors.js";

const INVOICE_FILE_PATTERN = /^factura_(\d+)(?:_[^.]+)?\.(?:html|pdf)$/i;

export class LocalInvoiceFileStorage implements InvoiceFilePort {
  public constructor(private readonly outputDirectory: string) {}

  /** Scans existing HTML/PDF names to keep legacy numbering intact. */
  public async findHighestNumber(): Promise<number> {
    await mkdir(this.outputDirectory, { recursive: true });
    const entries = await readdir(this.outputDirectory, { withFileTypes: true });
    return entries.reduce((highest, entry) => {
      if (!entry.isFile()) return highest;
      const match = INVOICE_FILE_PATTERN.exec(entry.name);
      return match ? Math.max(highest, Number(match[1])) : highest;
    }, 0);
  }

  /** Writes HTML and PDF through temporary files and never overwrites final files. */
  public async write(
    number: number,
    html: string,
    pdf: Buffer
  ): Promise<{ htmlPath: string; pdfPath: string }> {
    await mkdir(this.outputDirectory, { recursive: true });
    const paddedNumber = String(number).padStart(3, "0");
    const htmlPath = join(this.outputDirectory, `factura_${paddedNumber}.html`);
    const pdfPath = join(this.outputDirectory, `factura_${paddedNumber}.pdf`);
    const token = randomUUID();
    const temporaryHtmlPath = join(this.outputDirectory, `.${token}.html.tmp`);
    const temporaryPdfPath = join(this.outputDirectory, `.${token}.pdf.tmp`);
    let htmlFinalized = false;
    let pdfFinalized = false;

    try {
      await writeFile(temporaryHtmlPath, html, { encoding: "utf8", flag: "wx" });
      await writeFile(temporaryPdfPath, pdf, { flag: "wx" });
      await this.finalizeExclusive(temporaryHtmlPath, htmlPath);
      htmlFinalized = true;
      await this.finalizeExclusive(temporaryPdfPath, pdfPath);
      pdfFinalized = true;
      return { htmlPath, pdfPath };
    } catch (error) {
      await Promise.all([
        rm(temporaryHtmlPath, { force: true }),
        rm(temporaryPdfPath, { force: true }),
        htmlFinalized ? rm(htmlPath, { force: true }) : Promise.resolve(),
        pdfFinalized ? rm(pdfPath, { force: true }) : Promise.resolve()
      ]);
      throw error;
    }
  }

  /** Removes finalized files when persistence fails after generation. */
  public async remove(paths: { readonly htmlPath: string; readonly pdfPath: string }): Promise<void> {
    await Promise.all([
      rm(paths.htmlPath, { force: true }),
      rm(paths.pdfPath, { force: true })
    ]);
  }

  private async finalizeExclusive(temporaryPath: string, finalPath: string): Promise<void> {
    try {
      await link(temporaryPath, finalPath);
      await rm(temporaryPath, { force: true });
    } catch (error) {
      const code = error instanceof Error && "code" in error ? String(error.code) : "";
      if (code === "EEXIST") throw new OutputConflictException(finalPath);
      throw error;
    }
  }
}
