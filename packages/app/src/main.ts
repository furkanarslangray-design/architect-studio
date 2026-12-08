/**
 * Release entry point.
 *
 * `server.ts` starts itself only when it is CommonJS `main`; the production
 * bundle is ESM, so that guard is false there and this module starts the same
 * server with the same defaults.
 */

import { startServer } from "./server";

startServer();
