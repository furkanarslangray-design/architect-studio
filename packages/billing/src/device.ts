/**
 * Device fingerprints for the card-less trial.
 *
 * The client sends an opaque `deviceId` it invents. The server keeps only
 * `HMAC-SHA256(salt, deviceId)`: the raw value is never stored, returned or
 * logged. The salt is derived from `API_KEY_PEPPER`, so rotating the pepper
 * also rotates every stored fingerprint; without the pepper a fixed label is
 * used and the fingerprints are stable per installation.
 *
 * A fingerprint raises the cost of minting trials from one machine. It is not
 * a security boundary: the id is client-chosen and can be spoofed.
 */

import { createHash, createHmac } from "node:crypto";

const SALT_LABEL = "architect-studio/trial-device/v1";

/** Longest accepted id; anything longer is rejected by the HTTP route. */
export const MAX_DEVICE_ID_LENGTH = 200;

/** Salt material derived from the pepper, never the pepper itself. */
export function deviceSalt(pepper?: string | null): string {
  const material = pepper?.trim() ?? "";
  return createHash("sha256").update(`${SALT_LABEL}:${material}`).digest("hex");
}

/** Deterministic, salted digest of one device id. */
export function hashDeviceId(deviceId: string, pepper?: string | null): string {
  return createHmac("sha256", deviceSalt(pepper)).update(deviceId.trim(), "utf8").digest("hex");
}
