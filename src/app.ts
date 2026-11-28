import Fastify from "fastify";
import { pool } from "./lib/db.js";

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

  app.addHook("onClose", async () => {
    await pool.end();
  });

  return app;
}
