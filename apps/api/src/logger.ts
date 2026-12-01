import pino from 'pino';
export const logger = pino({
  redact: {
    paths: [
      'req.headers.cookie',
      'req.headers.authorization',
      'req.headers["x-cron-secret"]',
      'req.headers["x-revalidate-secret"]',
      'password',
      'passwordHash',
      '*.password',
      '*.passwordHash',
    ],
    censor: '[REDACTED]',
  },
});
