import type { IncomingMessage, ServerResponse } from "node:http";

import type { Logger } from "pino";

import type { ObjectStore } from "@architect-studio/cloud";
import type { AuthStore, JobQueue, TenantProjectStore } from "@architect-studio/db";

import type { AccountService } from "../accounts";
import type { ApiKeyRegistry } from "../api-keys";
import type { AuthContext, Authenticator } from "../auth";
import type { BillingSetup, ToolName } from "../billing";
import type { GuestService } from "../guest";
import type { JobStore, ReverseJob } from "../jobs";
import type { Locale } from "@architect-studio/core";
import type { MailMessage, MailSender, MailTemplateId } from "../mail";
import type { ErrorReporter } from "../observability";
import type { OAuthServer } from "../oauth";
import type { ReverseQueue } from "../reverse-queue";
import type { SessionService } from "../sessions";
import type { StoreFromEnv } from "../store";
import type { CachedReverseResult } from "@architect-studio/reverse";

/** Per-request helpers and state shared by every route module. */
export interface RouteScope {
  request: IncomingMessage;
  response: ServerResponse;
  pathname: string;
  requestId: string;
  route: string;
  requestLog: Logger;
  locale: Locale;
  context?: AuthContext;
  runtime: AppRuntime;
  redirectTo(location: string): void;
  authRequired(): Error;
  sendMail(message: Omit<MailMessage, "locale"> & { template: MailTemplateId }): void;
  sendAccount(
    status: number,
    result: {
      account: { id: string; email: string; plan: string };
      session: { cookie: string; csrfToken: string; expiresAt: string };
    },
  ): void;
  projectOwned(projects: TenantProjectStore, projectId: string): Promise<boolean>;
  tenant(): Promise<TenantProjectStore>;
  allowTool(tool: ToolName): Promise<boolean>;
  noteUsage(tool: ToolName, meta?: Record<string, unknown>): void;
  missingShape(id: string | undefined): boolean;
}

/** Long-lived services and configuration built once by `createServer`. */
export interface AppRuntime {
  rateLimit: number;
  expensiveRateLimit: number;
  guestRateLimit: number;
  authRateLimit: number;
  enforceRate(key: string, limit?: number): Promise<void>;
  projectStore: StoreFromEnv;
  ensuredTenants: Set<string>;
  objectStore: ObjectStore | undefined;
  presignSeconds: number;
  billing: BillingSetup;
  jobQueue?: JobQueue;
  jobs: JobStore;
  reverseQueue: ReverseQueue;
  reverseRoots: string[];
  reverseCacheDir?: string;
  listenHost: string;
  reverseDisabled: boolean;
  issuerUrl: string;
  welcomeOrigin: () => string;
  authStore: AuthStore;
  apiKeys: ApiKeyRegistry;
  oauth?: OAuthServer;
  sessions: SessionService;
  guests: GuestService;
  accounts: AccountService;
  mail: MailSender;
  reportError: ErrorReporter;
  authenticator: Authenticator;
  startReverseJob(
    job: ReverseJob,
    target: string,
    body: Record<string, unknown>,
    onDone?: () => void,
    onFailed?: () => void,
    requestId?: string,
  ): void;
  reverseTargetOrThrow(body: Record<string, unknown>): { pathValue: string; target: string };
  runReverseScan(
    target: string,
    pathValue: string,
    body: Record<string, unknown>,
    noteUsage: (tool: ToolName, meta?: Record<string, unknown>) => void,
    onModelPaths?: (paths: string[]) => void,
  ): Promise<CachedReverseResult>;
}

export type RouteHandler = (scope: RouteScope) => Promise<boolean>;
