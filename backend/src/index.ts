import "dotenv/config";
import Fastify from "fastify";
import cors from "@fastify/cors";
import { tradeRoutes } from "./routes.js";

const PORT = parseInt(process.env.PORT ?? "3000", 10);

async function main(): Promise<void> {
  const fastify = Fastify({
    logger: {
      level: process.env.NODE_ENV === "production" ? "warn" : "info",
      transport:
        process.env.NODE_ENV !== "production"
          ? { target: "pino-pretty" }
          : undefined,
    },
  });

  // CORS — open for all origins (frontend on Vercel will call this)
  await fastify.register(cors, {
    origin: true,
    methods: ["GET", "POST", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  });

  // Health check
  fastify.get("/health", async () => ({
    status: "ok",
    timestamp: new Date().toISOString(),
    service: "mt5-trade-journal-api",
  }));

  // Register trade routes
  await fastify.register(tradeRoutes);

  // 404 handler
  fastify.setNotFoundHandler((_req, reply) => {
    reply.status(404).send({ error: "Route not found" });
  });

  // Error handler
  fastify.setErrorHandler((error, _req, reply) => {
    fastify.log.error(error);
    reply.status(error.statusCode ?? 500).send({
      error: error.message ?? "Internal server error",
    });
  });

  try {
    await fastify.listen({ port: PORT, host: "0.0.0.0" });
    console.log(`✅ MT5 Trade Journal API running on port ${PORT}`);
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
}

main();
