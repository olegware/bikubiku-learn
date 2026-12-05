// Cloudflare Pages Function: every request to /api/* lands here and is
// handled by the Hono app in server/app.ts. (public/_routes.json limits
// Functions to /api/*, so static files never start a Function.)
import { handle } from 'hono/cloudflare-pages';
import app from '../../server/app';

export const onRequest = handle(app);
