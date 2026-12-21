/** Types for `scripts/predeploy.mjs`, which the test suite imports directly. */

export interface PredeployClient {
  (strings: TemplateStringsArray, ...values: unknown[]): Promise<unknown[]>;
  unsafe(sql: string): Promise<unknown>;
}

export declare const GRANT_STATEMENTS: readonly string[];

export declare function applyRoleAndGrants(
  client: PredeployClient,
  appPassword: string,
  log?: (message: string) => void,
): Promise<void>;
