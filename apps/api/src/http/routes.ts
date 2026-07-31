import { Router, type RequestHandler } from "express";
import type { AppConfig } from "../config/env.js";
import type {
  AzureUseCases,
  InvoiceUseCases,
  ProfileUseCases
} from "../application/useCases.js";
import { ConnectDto, InvoiceDraftDto, ProfileDto, validateDto } from "./dtos.js";
import { AzureNotConnectedException } from "../domain/errors.js";
import {
  getSession,
  type LocalSessionStore,
  requireCsrf,
  requirePat
} from "./session.js";

interface RouteDependencies {
  readonly config: AppConfig;
  readonly sessions: LocalSessionStore;
  readonly azure: AzureUseCases;
  readonly profiles: ProfileUseCases;
  readonly invoices: InvoiceUseCases;
}

function asyncRoute(handler: RequestHandler): RequestHandler {
  return (request, response, next) => {
    Promise.resolve(handler(request, response, next)).catch(next);
  };
}

export function createApiRouter(dependencies: RouteDependencies): Router {
  const router = Router();

  router.get("/health", (_request, response) => {
    response.json({ success: true, data: { status: "ok" } });
  });

  router.get(
    "/bootstrap",
    asyncRoute(async (_request, response) => {
      const [profile, invoices] = await Promise.all([
        dependencies.profiles.get(),
        dependencies.invoices.list()
      ]);
      const session = getSession(response);
      response.json({
        success: true,
        data: {
          profile,
          invoices,
          azure: {
            connected: Boolean(session.pat),
            organization: dependencies.config.azureOrganization,
            project: dependencies.config.azureProject,
            team: dependencies.config.azureTeam,
            defaultAssignee: dependencies.config.defaultAssignee
          },
          outputDirectory: dependencies.config.invoiceOutputDir,
          csrfToken: session.csrfToken
        }
      });
    })
  );

  router.post(
    "/azure/connect",
    requireCsrf,
    asyncRoute(async (request, response) => {
      const input = await validateDto(ConnectDto, request.body);
      const result = await dependencies.azure.connect(input.pat);
      getSession(response).pat = input.pat;
      response.json({ success: true, data: result });
    })
  );

  router.delete("/azure/connect", requireCsrf, (_request, response) => {
    const session = getSession(response);
    dependencies.sessions.disconnect(session.id);
    response.json({ success: true, data: { connected: false } });
  });

  router.get(
    "/azure/work-items",
    requirePat,
    asyncRoute(async (request, response) => {
      const assignee = String(request.query.assignee ?? dependencies.config.defaultAssignee).trim();
      const workItemType = request.query.workItemType
        ? String(request.query.workItemType).trim()
        : undefined;
      const pat = getSession(response).pat;
      if (!pat) throw new AzureNotConnectedException();
      const result = await dependencies.azure.listAssignedWorkItems({
        pat,
        assignee,
        sprintCount: 5,
        workItemType
      });
      response.json({ success: true, data: result });
    })
  );

  router.put(
    "/profile",
    requireCsrf,
    asyncRoute(async (request, response) => {
      const profile = await validateDto(ProfileDto, request.body);
      response.json({ success: true, data: await dependencies.profiles.save(profile) });
    })
  );

  router.post(
    "/invoices/preview",
    requireCsrf,
    asyncRoute(async (request, response) => {
      const draft = await validateDto(InvoiceDraftDto, request.body);
      response.type("html").send(await dependencies.invoices.preview(draft));
    })
  );

  router.post(
    "/invoices/issue",
    requireCsrf,
    asyncRoute(async (request, response) => {
      const draft = await validateDto(InvoiceDraftDto, request.body);
      const invoice = await dependencies.invoices.issue(draft);
      response.status(201).json({ success: true, data: invoice });
    })
  );

  router.get(
    "/invoices",
    asyncRoute(async (_request, response) => {
      response.json({ success: true, data: await dependencies.invoices.list() });
    })
  );

  return router;
}
