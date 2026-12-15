import { isIP } from "node:net";
import type { RequestHandler } from "express";
import { ipKeyGenerator, rateLimit } from "express-rate-limit";
import type { ErrorResponse } from "../../shared/api.js";
import { getConfig } from "../config.js";

/**
 * RN-179: at most N login attempts per IP in each window (both configurable). Built per
 * app, so every app instance (and every test) has its own counter.
 */
export function loginRateLimit(): RequestHandler {
  const config = getConfig();
  const { loginMaxAttempts, loginAttemptsWindowMinutes } = config.rules;
  const { clientIpHeader } = config;
  const body: ErrorResponse = {
    error: "Has hecho demasiados intentos de inicio de sesión. Vuelve a intentarlo dentro de unos minutos.",
  };
  return rateLimit({
    windowMs: loginAttemptsWindowMinutes * 60_000,
    limit: loginMaxAttempts,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    // Behind Cloudflare the X-Forwarded-For chain varies per request, so the configured header is used
    // when it holds a single valid IP (a list or any other value falls back to req.ip). Without the
    // setting the header is ignored. IPv6 is grouped by subnet, like the default key generator.
    keyGenerator: (req) => {
      const raw = clientIpHeader === undefined ? undefined : req.headers[clientIpHeader];
      const fromHeader = typeof raw === "string" ? raw.trim() : "";
      return ipKeyGenerator(isIP(fromHeader) !== 0 ? fromHeader : (req.ip ?? ""));
    },
    handler: (_req, res) => {
      res.status(429).json(body);
    },
  });
}
