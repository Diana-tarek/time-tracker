import cors from '@fastify/cors';
import Fastify, { type FastifyError } from 'fastify';
import { STATUS_CODES } from 'node:http';
import { ZodError } from 'zod';
import env from './config.ts';
import authRoutes from './routes/auth.ts';
import entryRoutes from './routes/entries.ts';
import reportRoutes from './routes/reports.ts';
import shiftRoutes from './routes/shifts.ts';

export async function buildApp() {
  const app = Fastify({ logger: true });
  await app.register(cors, {
    origin: [env.DASHBOARD_URL],
    methods: ['GET', 'POST', 'PATCH'],
    exposedHeaders: ['content-disposition'],
  });

  // one error shape everywhere: { statusCode, error, message }
  const fail = (statusCode: number, message: string) => ({ statusCode, error: STATUS_CODES[statusCode]!, message });

  app.setErrorHandler((err: FastifyError, req, reply) => {
    if (err instanceof ZodError) {
      const message = err.issues.map((i) => (i.path.length ? `${i.path.join('.')}: ${i.message}` : i.message)).join('; ');
      return reply.code(400).send(fail(400, message));
    }
    const status = err.statusCode ?? 500;
    if (status >= 500) req.log.error(err);
    return reply.code(status).send(fail(status, status >= 500 ? 'Something went wrong' : err.message));
  });
  app.setNotFoundHandler((req, reply) => reply.code(404).send(fail(404, `Route ${req.method} ${req.url} not found`)));

  for (const routes of [authRoutes, shiftRoutes, entryRoutes, reportRoutes]) await app.register(routes);
  return app;
}
