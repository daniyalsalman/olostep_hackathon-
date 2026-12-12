import { describe, expect, it } from "vitest";
import { EnvValidationError, parseEnv, publicEnvSchema, workerEnvSchema } from "./env";

const validWorker = {
  DATABASE_URL: "postgresql://user:pass@localhost:5432/db",
  REDIS_URL: "redis://localhost:6379",
};

describe("parseEnv", () => {
  it("applies defaults for the worker", () => {
    const env = parseEnv(workerEnvSchema, validWorker);
    expect(env.NODE_ENV).toBe("development");
    expect(env.LOG_LEVEL).toBe("info");
    expect(env.WORKER_HEALTH_PORT).toBe(8081);
  });

  it("treats empty strings as missing", () => {
    expect(() => parseEnv(workerEnvSchema, { ...validWorker, REDIS_URL: "" })).toThrow(
      EnvValidationError,
    );
    const env = parseEnv(workerEnvSchema, { ...validWorker, OPENAI_API_KEY: "" });
    expect(env.OPENAI_API_KEY).toBeUndefined();
  });

  it("requires a key and model when LLM prompt generation is explicitly enabled", () => {
    expect(() =>
      parseEnv(workerEnvSchema, {
        ...validWorker,
        PROMPT_GENERATION_PROVIDER: "openai",
      }),
    ).toThrow(/PROMPT_GENERATION_PROVIDER/);
    const configured = parseEnv(workerEnvSchema, {
      ...validWorker,
      PROMPT_GENERATION_PROVIDER: "openai",
      OPENAI_API_KEY: "server-secret",
      OPENAI_MODEL: "gpt-configured-model",
    });
    expect(configured.PROMPT_GENERATION_PROVIDER).toBe("openai");
  });

  it("names invalid variables without echoing secret values", () => {
    const secret = "postgres-not-a-url-super-secret";
    try {
      parseEnv(workerEnvSchema, { ...validWorker, DATABASE_URL: secret });
      expect.unreachable();
    } catch (err) {
      expect(err).toBeInstanceOf(EnvValidationError);
      const message = (err as Error).message;
      expect(message).toContain("DATABASE_URL");
      expect(message).not.toContain(secret);
    }
  });

  it("public schema contains only NEXT_PUBLIC_ variables", () => {
    for (const key of Object.keys(publicEnvSchema.shape)) {
      expect(key.startsWith("NEXT_PUBLIC_")).toBe(true);
    }
  });
});
