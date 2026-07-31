import "dotenv/config";
import { homedir } from "node:os";
import { join } from "node:path";

const DEFAULT_PORT = 4000;

export interface AppConfig {
  readonly port: number;
  readonly mongoUri: string;
  readonly webOrigin: string;
  readonly azureOrganization: string;
  readonly azureProject: string;
  readonly azureTeam: string;
  readonly defaultAssignee: string;
  readonly invoiceOutputDir: string;
  readonly logLevel: string;
  readonly isProduction: boolean;
}

/** Loads and normalizes application configuration. */
export function loadConfig(): AppConfig {
  return {
    port: Number(process.env.PORT ?? DEFAULT_PORT),
    mongoUri: process.env.MONGODB_URI ?? "mongodb://127.0.0.1:27017/invoice_studio",
    webOrigin: process.env.WEB_ORIGIN ?? "http://localhost:5173",
    azureOrganization: process.env.AZURE_ORGANIZATION ?? "WallyTech",
    azureProject: process.env.AZURE_PROJECT ?? "Billetera",
    azureTeam: process.env.AZURE_TEAM ?? "Billetera PO",
    defaultAssignee: process.env.DEFAULT_ASSIGNEE ?? "estor@wally.tech",
    invoiceOutputDir:
      process.env.INVOICE_OUTPUT_DIR ||
      join(homedir(), "Desktop", "facturas daniel bayona"),
    logLevel: process.env.LOG_LEVEL ?? "info",
    isProduction: process.env.NODE_ENV === "production"
  };
}
