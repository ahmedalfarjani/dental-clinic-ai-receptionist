import type { FastifyError, FastifyInstance } from "fastify";

export async function errorHandlerPlugin(app: FastifyInstance): Promise<void> {
  app.setErrorHandler((error: FastifyError, request, reply) => {
    const statusCode = error.statusCode ?? 500;
    const isClientError = statusCode >= 400 && statusCode < 500;

    if (statusCode >= 500) {
      request.log.error({ err: error }, `request failed: ${request.method} ${request.url}`);
    }

    void reply.status(statusCode).send({
      error: {
        statusCode,
        message: isClientError ? error.message : "Internal Server Error",
        ...(isClientError && error.cause ? { detail: String(error.cause) } : {}),
      },
    });
  });
}