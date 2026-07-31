import { randomBytes } from "node:crypto";
import type { RequestHandler } from "express";
import type { Response } from "express";
import { AzureNotConnectedException, ValidationException } from "../domain/errors.js";

const SESSION_COOKIE = "invoice_session";
const SESSION_TTL_MS = 60 * 60 * 1000;
const TOKEN_BYTES = 32;

export interface LocalSession {
  readonly id: string;
  readonly csrfToken: string;
  expiresAt: number;
  pat?: string;
  expiryTimer: ReturnType<typeof setTimeout>;
}

export class LocalSessionStore {
  private readonly sessions = new Map<string, LocalSession>();

  /** Creates or refreshes an ephemeral server-side session. */
  public getOrCreate(sessionId: string | undefined): LocalSession {
    const existing = sessionId ? this.sessions.get(sessionId) : undefined;
    if (existing && existing.expiresAt > Date.now()) {
      existing.expiresAt = Date.now() + SESSION_TTL_MS;
      this.scheduleExpiry(existing);
      return existing;
    }
    if (sessionId) this.sessions.delete(sessionId);
    const session = {
      id: this.token(),
      csrfToken: this.token(),
      expiresAt: Date.now() + SESSION_TTL_MS,
      expiryTimer: setTimeout(() => undefined, SESSION_TTL_MS)
    } as LocalSession;
    this.sessions.set(session.id, session);
    this.scheduleExpiry(session);
    return session;
  }

  /** Removes credentials while preserving CSRF state for reconnect. */
  public disconnect(sessionId: string): void {
    const session = this.sessions.get(sessionId);
    if (session) session.pat = undefined;
  }

  private token(): string {
    return randomBytes(TOKEN_BYTES).toString("base64url");
  }

  private scheduleExpiry(session: LocalSession): void {
    clearTimeout(session.expiryTimer);
    session.expiryTimer = setTimeout(() => {
      session.pat = undefined;
      this.sessions.delete(session.id);
    }, SESSION_TTL_MS);
    session.expiryTimer.unref();
  }
}

export function createSessionMiddleware(
  store: LocalSessionStore,
  isProduction: boolean
): RequestHandler {
  return (request, response, next) => {
    const session = store.getOrCreate(request.cookies?.[SESSION_COOKIE] as string | undefined);
    response.locals.session = session;
    response.cookie(SESSION_COOKIE, session.id, {
      httpOnly: true,
      sameSite: "strict",
      secure: isProduction,
      maxAge: SESSION_TTL_MS,
      path: "/"
    });
    next();
  };
}

export const requireCsrf: RequestHandler = (request, response, next) => {
  const session = getSession(response);
  if (request.header("x-csrf-token") !== session.csrfToken) {
    next(new ValidationException({ csrf: ["La sesion de seguridad expiro. Recarga la pagina."] }));
    return;
  }
  next();
};

export const requirePat: RequestHandler = (_request, response, next) => {
  if (!getSession(response).pat) {
    next(new AzureNotConnectedException());
    return;
  }
  next();
};

/** Gets the typed local session attached by middleware. */
export function getSession(response: Response): LocalSession {
  return response.locals.session as LocalSession;
}
