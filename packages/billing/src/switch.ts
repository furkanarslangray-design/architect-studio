/**
 * The one switch for the payment path.
 *
 * `BILLING_ENABLED` is off unless it says otherwise: an unset or blank variable
 * means no provider, no checkout and no webhook. Plans, quotas and the `402`
 * answer are local and keep working, so the app is fully usable without a
 * payment provider.
 *
 * The switch is deliberately provider-neutral. Moving to another provider means
 * replacing the checkout URL and the webhook verification, not this flag: every
 * provider-specific name lives in the env, and every closed route answers the
 * same body.
 */

/** Values that turn the payment path on. Anything else — including unset — is off. */
const ENABLED_VALUES: ReadonlySet<string> = new Set(["1", "true", "yes", "on"]);

/**
 * True only for an explicit opt-in. A typo such as `BILLING_ENABLED=ture` keeps
 * the payment path closed, which is the safe direction for money.
 */
export function billingEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  return ENABLED_VALUES.has(env.BILLING_ENABLED?.trim().toLowerCase() ?? "");
}

/**
 * Every closed payment route answers this body. It is a stable code, not prose:
 * a client can branch on `error`, and a 200 never means "the call was ignored".
 */
export const BILLING_DISABLED_BODY = {
  message: "billing_disabled",
  code: "billing_disabled",
} as const;
