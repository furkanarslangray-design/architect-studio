/**
 * Drizzle schema, Postgres tenant store and api key hashing.
 *
 * Scaffolded by `pnpm nx g @architect-studio/workspace-plugin:package db`.
 *
 * The public entry point stays free of Postgres imports: `postgres`,
 * `drizzle-orm` and the schema are only loaded by `createPostgresStore`, so the
 * local sqlite/memory path and every offline test import this package for free.
 * The schema itself lives behind the `@architect-studio/db/schema` subpath.
 */

export {
  API_KEY_BYTES,
  API_KEY_LAST_USED_TTL_MS,
  API_KEY_PATTERN,
  API_KEY_PREFIX,
  API_KEY_PREFIX_LENGTH,
  apiKeyPrefix,
  createLastUsedTracker,
  hashApiKey,
  isApiKeyFormat,
  issueApiKey,
  redactApiKey,
  verifyApiKey,
} from "./keys";
export type { IssuedApiKey, LastUsedTracker } from "./keys";
export { createPostgresStore, POSTGRES_SCHEMA_VERSION } from "./store";
export type { PostgresStoreOptions } from "./store";
export { createPostgresAuthStore } from "./auth-store";
export type {
  AccountRecord,
  AuthApiKeyRecord,
  AuthClientRecord,
  AuthStore,
  AuthTokenRecord,
  CreateAccountResult,
  PostgresAuthStoreOptions,
  SessionRecord,
  UpdateAccountResult,
} from "./auth-store";
export {
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  hashPassword,
  isAcceptablePassword,
  verifyPassword,
} from "./password";
export { PLANS, UnknownPlanError, isPlan, parsePlan } from "./types";
export type {
  Project,
  ProjectPackage,
  Revision,
  RevisionSummary,
  TenantedStore,
  TenantProjectStore,
  Plan,
  RateLimitDecision,
  UserBillingState,
} from "./types";
export { createPostgresBillingStore } from "./billing-store";
export { CREDIT_OPERATIONS, CREDIT_REASONS, assertCreditAmount, assertCreditOperation } from "./credit-store";
export type {
  CreditEntry,
  CreditGrantInput,
  CreditOperation,
  CreditReason,
  CreditRefundInput,
  CreditSpendInput,
  CreditSpendResult,
  CreditStore,
} from "./credit-store";
export type {
  BillingStore,
  PostgresBillingStoreOptions,
  StartTrialInput,
  StartTrialResult,
  TrialState,
  UsageStore,
  WebhookApplyInput,
  WebhookApplyResult,
} from "./billing-store";

export const PACKAGE_NAME = "db" as const;

export interface DbPackageInfo {
  name: typeof PACKAGE_NAME;
  root: string;
}

export const dbPackage: DbPackageInfo = {
  name: PACKAGE_NAME,
  root: `packages/${PACKAGE_NAME}`,
};
export {
  createJobQueue,
  createPostgresJobQueue,
  sanitizeJobPayload,
} from "./job-queue";
export type {
  EnqueueInput,
  JobQueue,
  JobQueueState,
  PostgresJobQueueOptions,
  QueryExecutor,
  ReverseJobRow,
  ReverseJobSummaryRow,
} from "./job-queue";
