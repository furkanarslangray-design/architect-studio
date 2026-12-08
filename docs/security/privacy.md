# Privacy: the trial device check

The card-less trial can be tied to a device. This page is the complete list of
what that touches; nothing else about a user's machine is collected.

## What the client sends

`POST /api/trial` accepts an optional `deviceId` (max 200 characters). It is an
opaque value the client invents — the server never reads a hardware id, a MAC
address or a serial number itself. Without `deviceId` the request behaves exactly
as before: only the account and email rules apply.

## What the server stores

Only `users.trial_device_hash`, a hex digest:

```text
HMAC-SHA256(key = SHA-256("architect-studio/trial-device/v1:" + API_KEY_PEPPER), data = deviceId)
```

- The salt is derived from `API_KEY_PEPPER`; there is no separate environment
  variable. Rotating the pepper rotates every stored digest.
- The raw `deviceId` is never written to the database, returned in a response or
  logged. The API answers with the trial window only.
- The digest is what the rules are evaluated on: the same digest cannot claim a
  second trial for the same account, a changing id does not reset a running
  window, and at most two trials may be **active** per digest. Once every trial
  on a digest has expired the digest is free again.

## What it is worth

A device id is chosen by the client, so it can be changed, replayed or spoofed.
The check is a deterrent: it makes minting trial accounts from one machine
slightly more work, and it is not an identity, a ban list or a security
boundary. Treat it like a cookie with a longer life.

Deleting an account's rows removes the digest with them; nothing else is kept.
