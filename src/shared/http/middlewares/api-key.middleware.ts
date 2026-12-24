import type { Request, Response, NextFunction } from 'express';
import { env } from '@config/env';
import { safeCompare } from '@shared/security/safe-compare';
import { Unauthorized } from '@shared/errors/app-error';

export function apiKeyMiddleware(req: Request, _res: Response, next: NextFunction) {
  const provided = req.header('x-api-key');

  if (!provided) {
    throw new Unauthorized('Missing x-api-key header');
  }

  // Prevent timing attacks when comparing secret values. A wrong key is a 401 like a missing one: the caller
  // did not authenticate. A 403 is kept for an authenticated caller that is not allowed to do something.
  if (!safeCompare(provided, env.apiKey)) {
    throw new Unauthorized('Invalid API key');
  }

  return next();
}
