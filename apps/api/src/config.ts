import 'dotenv/config';
import { z } from 'zod';
const schema = z.object({
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  PORT: z.coerce.number().default(4000),
  DATABASE_URL: z.string().url(),
  DIRECT_URL: z.string().url(),
  ADMIN_JWT_SECRET: z.string().min(32),
  CRON_SECRET: z.string().min(32),
  REVALIDATE_SECRET: z.string().min(32),
  WEB_URL: z.string().url().default('http://localhost:3000'),
  CORS_ORIGINS: z.string().optional(),
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(5).default(0),
  SUPABASE_URL: z
    .string()
    .url()
    .transform((value) => new URL(value).origin)
    .optional(),
  SUPABASE_SERVICE_KEY: z.string().optional(),
  SUPABASE_STORAGE_BUCKET: z.string().default('scholarship-banners'),
  LLM_PROVIDER: z.enum(['gemini', 'groq']).default('gemini'),
  GEMINI_MODEL: z
    .string()
    .regex(/^[a-zA-Z0-9.-]+$/)
    .default('gemini-3.5-flash-lite'),
  GROQ_MODEL: z.string().min(1).max(100).default('openai/gpt-oss-20b'),
  AI_MIN_CONFIDENCE: z.coerce.number().min(0).max(1).default(0.85),
  INGESTION_MAX_ITEMS: z.coerce.number().int().min(1).max(20).default(3),
  CRAWLER_USER_AGENT: z.string().min(10).max(200).default('ScholaraBot/1.0'),
  GEMINI_API_KEY: z.string().optional(),
  GROQ_API_KEY: z.string().optional(),
  RESEND_API_KEY: z.string().optional(),
});
const parsed = schema.safeParse(process.env);
if (!parsed.success)
  throw new Error(
    'Invalid environment variables: ' +
      parsed.error.issues.map((i) => i.path.join('.')).join(', '),
  );
export const config = parsed.data;
export const allowedOrigins = (config.CORS_ORIGINS ?? config.WEB_URL)
  .split(',')
  .map((v) => new URL(v.trim()).origin);

if (
  config.NODE_ENV === 'production' &&
  [config.ADMIN_JWT_SECRET, config.CRON_SECRET, config.REVALIDATE_SECRET].some(
    (v) => v.startsWith('replace-'),
  )
)
  throw new Error('Replace example secrets before production deployment');
