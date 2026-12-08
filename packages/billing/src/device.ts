/**
 * Device fingerprints for the card-less trial.
 *
 * The client sends an opaque `deviceId` it invents. The server keeps only
 * `HMAC-SHA256(salt, deviceId)`: the raw value is never stored, returned or
 * logged. The salt is derived from `API_KEY_PEPPER` with HKDF, so rotating the
 * pepper also rotates every stored fingerprint; without the pepper a fixed
 * label is used and the fingerprints are stable per installation.
 *
 * A fingerprint raises the cost of minting trials from one machine. It is not
 * a security boundary: the id is client-chosen and can be spoofed.
 */

import { createHmac, hkdfSync } from "node:crypto";

const SALT_LABEL = "architect-studio/trial-device/v1";

/** Longest accepted id; anything longer is rejected by the HTTP route. */
export const MAX_DEVICE_ID_LENGTH = 200;

/**
 * Salt material derived from the pepper with HKDF, never the pepper itself.
 * Deriving with a KDF rather than a bare digest keeps secret key material out
 * of a fast-hash shape.
 */
export function deviceSalt(pepper?: string | null): string {
  const material = pepper?.trim() ?? "";
  const salt = hkdfSync("sha256", material, Buffer.from(SALT_LABEL), Buffer.alloc(0), 32);
  return Buffer.from(salt).toString("hex");
}

/** Deterministic, salted digest of one device id. */
export function hashDeviceId(deviceId: string, pepper?: string | null): string {
  return createHmac("sha256", deviceSalt(pepper)).update(deviceId.trim(), "utf8").digest("hex");
}
