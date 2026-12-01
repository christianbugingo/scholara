import { createApp } from './app';
import { config } from './config';
import { prisma } from './db';
import { logger } from './logger';
const server = createApp().listen(config.PORT, '0.0.0.0', () =>
  logger.info({ port: config.PORT }, 'Scholara API listening'),
);
for (const signal of ['SIGINT', 'SIGTERM'])
  process.on(signal, () =>
    server.close(() => {
      void prisma.$disconnect().finally(() => process.exit(0));
    }),
  );
