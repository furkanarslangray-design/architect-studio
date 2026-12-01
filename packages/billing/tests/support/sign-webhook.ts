import { createHmac } from "node:crypto";

/**
 * The signature Polar sends, per the standard-webhooks spec:
 * `v1,` + base64(HMAC-SHA256(key, `${id}.${timestamp}.${body}`)), where the key
 * is the base64 part of the `whsec_…` secret.
 *
 * Signing here and verifying with the SDK's own `validateEvent` is the point:
 * the two have to agree for the test to pass.
 */
export function signPolarWebhook(input: {
  secret: string;
  id: string;
  body: string;
  timestamp?: number;
}): Record<string, string> {
  const timestamp = Math.floor(input.timestamp ?? Date.now() / 1000);
  const key = Buffer.from(input.secret.replace(/^whsec_/, ""), "base64");
  const signature = createHmac("sha256", key).update(`${input.id}.${timestamp}.${input.body}`).digest("base64");
  return {
    "webhook-id": input.id,
    "webhook-timestamp": String(timestamp),
    "webhook-signature": `v1,${signature}`,
  };
}

export const WEBHOOK_SECRET = `whsec_${Buffer.from("architect-webhook-test-secret").toString("base64")}`;
/** A well-formed secret that does not match `WEBHOOK_SECRET`. */
export const OTHER_SECRET = `whsec_${Buffer.from("not-the-same-secret").toString("base64")}`;
