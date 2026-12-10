const path = require('path');
const dotenv = require('dotenv');
const { z } = require('zod');

// backend/.env wins over the shared root .env.
dotenv.config({
  path: [path.resolve(__dirname, '../../.env'), path.resolve(__dirname, '../../../.env')],
  quiet: true,
});

const bool = (def) =>
  z
    .enum(['true', 'false'])
    .default(def)
    .transform((v) => v === 'true');

const optionalUrl = z
  .string()
  .optional()
  .transform((v) => (v && v.trim() ? v.trim() : undefined))
  .pipe(z.string().url().optional());

const schema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  HOST: z.string().default('127.0.0.1'),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),

  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  JWT_EXPIRES_IN_MINUTES: z.coerce.number().int().positive().default(60),
  COOKIE_SECURE: z.enum(['true', 'false']).optional(),

  // 32-byte key (64 hex chars) for AES-256-GCM encryption of mobile numbers.
  DATA_ENCRYPTION_KEY: z
    .string()
    .regex(/^[0-9a-fA-F]{64}$/, 'DATA_ENCRYPTION_KEY must be 64 hex characters'),
  // Secret pepper for HMAC hashing (mobile lookup hashes, OTP hashes).
  HASH_PEPPER: z.string().min(16, 'HASH_PEPPER must be at least 16 characters'),

  FRONTEND_ORIGIN: z.string().default('http://localhost:3000'),
  TRUST_PROXY: z.coerce.number().int().min(0).default(1),

  SEARCH_SERVICE_URL: z.string().url().default('http://127.0.0.1:8000'),
  SEARCH_SERVICE_API_KEY: z.string().min(16, 'SEARCH_SERVICE_API_KEY must be at least 16 characters'),
  SEARCH_SERVICE_TIMEOUT_MS: z.coerce.number().int().positive().default(4000),

  OTP_TTL_SECONDS: z.coerce.number().int().positive().default(300),
  OTP_MAX_ATTEMPTS: z.coerce.number().int().positive().default(5),
  OTP_MAX_PER_WINDOW: z.coerce.number().int().positive().default(3),
  OTP_WINDOW_MINUTES: z.coerce.number().int().positive().default(15),
  OTP_DELIVERY: z.enum(['console', 'webhook']).default('console'),
  SMS_WEBHOOK_URL: optionalUrl,
  SMS_WEBHOOK_TOKEN: z.string().optional(),
  TRACKING_SESSION_MINUTES: z.coerce.number().int().positive().default(15),

  ADMIN_NOTIFY_WEBHOOK_URL: optionalUrl,
  ADMIN_NOTIFY_WEBHOOK_TOKEN: z.string().optional(),

  ENABLE_ATTACHMENTS: bool('true'),
  UPLOAD_DIR: z.string().default('uploads'),
  MAX_UPLOAD_MB: z.coerce.number().positive().max(20).default(5),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  console.error('Invalid environment configuration:');
  for (const issue of parsed.error.issues) {
    console.error(`  - ${issue.path.join('.')}: ${issue.message}`);
  }
  process.exit(1);
}

const env = parsed.data;
env.isProduction = env.NODE_ENV === 'production';
env.cookieSecure = env.COOKIE_SECURE ? env.COOKIE_SECURE === 'true' : env.isProduction;
env.uploadDirAbsolute = path.resolve(__dirname, '../..', env.UPLOAD_DIR);

if (env.OTP_DELIVERY === 'webhook' && !env.SMS_WEBHOOK_URL) {
  console.error('OTP_DELIVERY=webhook requires SMS_WEBHOOK_URL');
  process.exit(1);
}
if (env.isProduction && env.OTP_DELIVERY === 'console') {
  console.warn('[warn] OTP_DELIVERY=console in production — OTPs will only be written to server logs.');
}

module.exports = env;
