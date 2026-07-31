import mongoose from "mongoose";
import { createApp, LocalSessionStore } from "./app.js";
import { loadConfig } from "./config/env.js";
import { AzureDevOpsClient } from "./adapters/azure/AzureDevOpsClient.js";
import {
  MongoInvoiceRepository,
  MongoProfileRepository
} from "./adapters/mongo/repositories.js";
import { InvoiceDocumentService } from "./adapters/documents/InvoiceDocumentService.js";
import { LocalInvoiceFileStorage } from "./adapters/filesystem/LocalInvoiceFileStorage.js";
import { AzureUseCases, InvoiceUseCases, ProfileUseCases } from "./application/useCases.js";

const config = loadConfig();
await mongoose.connect(config.mongoUri);

const documentService = new InvoiceDocumentService();
const app = createApp({
  config,
  sessions: new LocalSessionStore(),
  azure: new AzureUseCases(
    new AzureDevOpsClient(config.azureOrganization, config.azureProject, config.azureTeam)
  ),
  profiles: new ProfileUseCases(new MongoProfileRepository()),
  invoices: new InvoiceUseCases(
    new MongoInvoiceRepository(),
    documentService,
    new LocalInvoiceFileStorage(config.invoiceOutputDir)
  )
});

const server = app.listen(config.port, "127.0.0.1", () => {
  process.stdout.write(`Invoice API listening on http://127.0.0.1:${config.port}\n`);
});

async function shutdown(): Promise<void> {
  server.close();
  await Promise.all([documentService.close(), mongoose.disconnect()]);
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
