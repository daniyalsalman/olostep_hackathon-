import { z } from "zod";

/**
 * Environment validation. Each runtime parses only the variables it needs, so the web app never
 * requires worker-only secrets and vice versa. Error messages name variables, never their values.
 */

const nodeEnv = z.enum(["development", "test", "production"]).default("development");
const logLevel = z.enum(["fatal", "error", "warn", "info", "debug", "trace"]).default("info");
const optionalSecret = z.string().min(1).optional();

/** Variables that are safe to expose to the browser (NEXT_PUBLIC_*). */
export const publicEnvSchema = z.object({
  NEXT_PUBLIC_APP_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
  NEXT_PUBLIC_POSTHOG_KEY: z.string().min(1).optional(),
  NEXT_PUBLIC_POSTHOG_HOST: z.url().optional(),
});

/** Server-only variables for the Next.js application. */
export const webServerEnvSchema = publicEnvSchema.extend({
  NODE_ENV: nodeEnv,
  LOG_LEVEL: logLevel,
  DATABASE_URL: z.url(),
  // Optional until the features that need them ship (admin auth operations, job enqueueing).
  SUPABASE_SECRET_KEY: optionalSecret,
  REDIS_URL: z.url().optional(),
  SENTRY_DSN: z.url().optional(),
  // Transactional email (Resend). Without a key, invitations fall back to copyable links.
  RESEND_API_KEY: optionalSecret,
  EMAIL_FROM: z.string().min(3).optional(),
});

/** Variables for the background worker. Provider keys are optional until each adapter ships. */
export const workerEnvSchema = z
  .object({
    NODE_ENV: nodeEnv,
    LOG_LEVEL: logLevel,
    DATABASE_URL: z.url(),
    REDIS_URL: z.url(),
    WORKER_HEALTH_PORT: z.coerce.number().int().min(1).max(65535).default(8081),
    SENTRY_DSN: z.url().optional(),
    OLOSTEP_API_KEY: optionalSecret,
    OPENAI_API_KEY: optionalSecret,
    OPENAI_MODEL: optionalSecret,
    ANTHROPIC_API_KEY: optionalSecret,
    ANTHROPIC_MODEL: optionalSecret,
    GEMINI_API_KEY: optionalSecret,
    GEMINI_MODEL: optionalSecret,
    /** Routes any vendor without a direct key through OpenRouter (one key for all three). */
    OPENROUTER_API_KEY: optionalSecret,
    OPENROUTER_OPENAI_MODEL: optionalSecret,
    OPENROUTER_ANTHROPIC_MODEL: optionalSecret,
    OPENROUTER_GEMINI_MODEL: optionalSecret,
    PERPLEXITY_API_KEY: optionalSecret,
    PROMPT_GENERATION_PROVIDER: z.enum(["openai", "anthropic", "gemini"]).optional(),
    /** Alert emails (Module 17). Without both, alerts stay in-app and emails are marked skipped. */
    RESEND_API_KEY: optionalSecret,
    EMAIL_FROM: z.string().min(3).optional(),
    /** Base URL used for links in alert emails. */
    APP_URL: z.url().default("http://localhost:3000"),
  })
  .superRefine((env, ctx) => {
    const selected = env.PROMPT_GENERATION_PROVIDER;
    if (!selected) return;
    const configured = {
      openai: Boolean((env.OPENAI_API_KEY && env.OPENAI_MODEL) || env.OPENROUTER_API_KEY),
      anthropic: Boolean((env.ANTHROPIC_API_KEY && env.ANTHROPIC_MODEL) || env.OPENROUTER_API_KEY),
      gemini: Boolean((env.GEMINI_API_KEY && env.GEMINI_MODEL) || env.OPENROUTER_API_KEY),
    }[selected];
    if (!configured) {
      ctx.addIssue({
        code: "custom",
        path: ["PROMPT_GENERATION_PROVIDER"],
        message: `Configure the matching API key and model before selecting ${selected}.`,
      });
    }
  });

export type PublicEnv = z.infer<typeof publicEnvSchema>;
export type WebServerEnv = z.infer<typeof webServerEnvSchema>;
export type WorkerEnv = z.infer<typeof workerEnvSchema>;

export class EnvValidationError extends Error {
  constructor(public readonly issues: string[]) {
    super(`Invalid environment configuration:\n  - ${issues.join("\n  - ")}`);
    this.name = "EnvValidationError";
  }
}

type RawEnv = Record<string, string | undefined>;

/** Treat empty strings as unset so `.env` placeholders like `FOO=` behave as missing. */
function normalize(source: RawEnv): RawEnv {
  return Object.fromEntries(Object.entries(source).filter(([, v]) => v !== undefined && v !== ""));
}

export function parseEnv<S extends z.ZodType>(schema: S, source: RawEnv): z.infer<S> {
  const result = schema.safeParse(normalize(source));
  if (!result.success) {
    throw new EnvValidationError(
      result.error.issues.map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`),
    );
  }
  return result.data;
}
