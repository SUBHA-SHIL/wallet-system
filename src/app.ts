import Fastify from "fastify";

import { pool } from "./lib/db.js";
import { walletRoutes } from "./modules/wallets/wallert.routes.js";
import { AppError } from "./common/errors/app-errors.js";

export function buildApp() {
  const app = Fastify({
    logger: true,
  });

  app.get("/health", async () => {
    return {
      status: "ok",
    };
  });

  app.get("/health/db", async (_request, reply) => {
    await pool.query("SELECT 1");

    return reply.send({
      status: "ok",
      database: "connected",
    });
  });

  app.register(walletRoutes, {
    prefix: "/api/v1/wallets",
  });

  app.setErrorHandler((error, request, reply) => {
    request.log.error({ err: error }, "Request failed");

    const isAppError = error instanceof AppError;
    const isValidationError = typeof error === "object" && error !== null && "validation" in error;

    const statusCode = isAppError
      ? error.statusCode
      : isValidationError
        ? 400
        : 500;

    const message = isAppError
      ? error.message
      : isValidationError
        ? "Request validation failed"
        : "Internal server error";

    return reply.code(statusCode).send({
      success: false,
      error: {
        message,
      },
    });
  });

  app.addHook("onClose", async () => {
    await pool.end();
  });

  return app;
}
