import { deletionConfirmed } from "./deletion-confirmed";
import { keyCreated } from "./key-created";
import { keyRevoked } from "./key-revoked";
import { passwordReset } from "./password-reset";
import { planChange } from "./plan-change";
import { receipt } from "./receipt";
import { welcome } from "./welcome";

/**
 * The seven messages, one file each. The key is the id in the file, so the
 * registry cannot drift from the template it points at.
 *
 * Four of them are not wired yet, on purpose:
 * - `receipt` and `plan_change` run from the Polar webhook in P0.4.
 * - `password_reset` runs from `POST /api/auth/password/reset`, which does not
 *   exist yet (G2 shipped sign-in only).
 * - `deletion_confirmed` runs from the account deletion endpoint in P2.2.
 */
export const TEMPLATES = {
  welcome,
  receipt,
  plan_change: planChange,
  key_created: keyCreated,
  key_revoked: keyRevoked,
  password_reset: passwordReset,
  deletion_confirmed: deletionConfirmed,
} as const;

export type MailTemplateId = keyof typeof TEMPLATES;

export const TEMPLATE_IDS = Object.keys(TEMPLATES) as MailTemplateId[];

export {
  deletionConfirmed,
  keyCreated,
  keyRevoked,
  passwordReset,
  planChange,
  receipt,
  welcome,
};
export type { MailLocale, TemplateBody } from "./define";
export { MAIL_LOCALES, placeholdersOf } from "./define";
