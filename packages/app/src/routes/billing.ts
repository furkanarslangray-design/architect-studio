import { HttpError, clientKey, readRawBody, sendJson } from "../http";
import { BILLING_DISABLED_BODY } from "../billing";
import type { RouteScope } from "./types";

/**
 * Provider callbacks and hosted checkout. These stay before tenant resolution:
 * Polar signs the raw body instead of presenting a bearer token.
 */
export async function handleBillingRoutes(scope: RouteScope): Promise<boolean> {
  const { request, response, pathname, requestId, runtime: rt } = scope;
  const { billing, enforceRate } = rt;

  // Public: the provider signs the body instead of presenting a bearer token.
  if (pathname === "/api/webhooks/polar") {
    if (request.method !== "POST") {
      throw new HttpError(405, { message: "Method not allowed", code: "method_not_allowed" });
    }
    // Closed before the signature check: with the payment path off there is
    // nothing to verify and nothing to apply, so no signed body is read.
    if (!billing.enabled) throw new HttpError(503, BILLING_DISABLED_BODY);
    // Money enters here: one address cannot hammer the door, even with
    // garbage signatures. The key names the route so it never shares a
    // window with ordinary API writes.
    await enforceRate(`webhook:${clientKey(request)}`);
    const handle = billing.handle;
    if (!handle) {
      throw new HttpError(503, { message: "Billing is not configured", code: "billing_disabled" });
    }
    // The raw bytes are what the signature covers; never re-serialize them.
    const raw = await readRawBody(request);
    const result = await handle(raw, request.headers);
    // Webhook failures keep the same envelope as every other JSON error.
    sendJson(
      response,
      result.status,
      result.status >= 400 && result.body && typeof result.body === "object"
        ? { ...result.body, requestId }
        : result.body,
    );
    return true;
  }

  /**
   * The provider's hosted checkout page. This is the only route that hands
   * out a payment link, so it is the one place the master switch has to
   * answer for: with billing off it refuses instead of redirecting.
   */
  if (pathname === "/api/billing/checkout") {
    if (request.method !== "POST") {
      throw new HttpError(405, { message: "Method not allowed", code: "method_not_allowed" });
    }
    if (!billing.enabled) throw new HttpError(503, BILLING_DISABLED_BODY);
    const checkoutUrl = billing.checkoutUrl;
    if (!checkoutUrl) {
      throw new HttpError(503, {
        message: "No checkout URL is configured",
        code: "checkout_unavailable",
      });
    }
    sendJson(response, 200, { checkoutUrl });
    return true;
  }

  return false;
}
