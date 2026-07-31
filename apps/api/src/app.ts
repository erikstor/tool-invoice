import "reflect-metadata";
import cookieParser from "cookie-parser";
import cors from "cors";
import express, { type ErrorRequestHandler } from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import pino from "pino";
import { pinoHttp } from "pino-http";
import type { AppConfig } from "./config/env.js";
import { BaseException, ERROR_CODES } from "./domain/errors.js";
import { createApiRouter } from "./http/routes.js";
import { createSessionMiddleware, LocalSessionStore } from "./http/session.js";
import type {
  AzureUseCases,
  InvoiceUseCases,
  ProfileUseCases
} from "./application/useCases.js";

interface AppDependencies {
  readonly config: AppConfig;
  readonly sessions: LocalSessionStore;
  readonly azure: AzureUseCases;
  readonly profiles: ProfileUseCases;
  readonly invoices: InvoiceUseCases;
}

/** Creates the Express application and its security boundary. */
export function createApp(dependencies: AppDependencies): express.Express {
  const app = express();
  const logger = pino({
    level: dependencies.config.logLevel,
    redact: {
      paths: ["req.headers.cookie", "req.headers.authorization", "req.body.pat", "pat"],
      censor: "[REDACTED]"
    }
  });

  app.disable("x-powered-by");
  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginResourcePolicy: { policy: "same-site" }
    })
  );
  app.use(
    cors({
      origin: dependencies.config.webOrigin,
      credentials: true,
      methods: ["GET", "POST", "PUT", "DELETE"]
    })
  );
  app.use(express.json({ limit: "3mb", strict: true }));
  app.use(cookieParser());
  app.use(pinoHttp({ logger }));
  app.use(
    "/api",
    rateLimit({
      windowMs: 60_000,
      limit: 120,
      standardHeaders: "draft-8",
      legacyHeaders: false
    })
  );
  app.use(createSessionMiddleware(dependencies.sessions, dependencies.config.isProduction));
  app.use("/api", createApiRouter(dependencies));

  const errorHandler: ErrorRequestHandler = (error: unknown, request, response, _next) => {
    void _next;
    if (error instanceof BaseException) {
      const publicDetail =
        error.code === ERROR_CODES.validation || error.code === ERROR_CODES.noWorkItemType
          ? error.detail
          : {};
      response.status(error.statusCode).json({
        title: "No se pudo completar la operacion",
        code: error.code,
        message: error.message,
        error: { detail: publicDetail }
      });
      return;
    }
    request.log.error({ err: error }, "Unhandled request error");
    response.status(500).json({
      title: "Error interno",
      code: ERROR_CODES.internal,
      message: "Ocurrio un error inesperado. Intenta nuevamente.",
      error: { detail: {} }
    });
  };
  app.use(errorHandler);
  return app;
}

export { LocalSessionStore };
