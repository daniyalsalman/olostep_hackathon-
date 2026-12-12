import { createServer, type Server } from "node:http";

export interface HealthCheck {
  name: string;
  check: () => Promise<boolean>;
}

export interface HealthReport {
  status: "ok" | "degraded";
  checks: Record<string, "ok" | "fail">;
  uptimeSeconds: number;
}

/** Default per-check budget. Checks must not hang: e.g. BullMQ connections retry commands forever. */
export const HEALTH_CHECK_TIMEOUT_MS = 2_000;

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`health check timed out after ${ms}ms`)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

export async function runHealthChecks(
  checks: HealthCheck[],
  timeoutMs: number = HEALTH_CHECK_TIMEOUT_MS,
): Promise<HealthReport> {
  const results = await Promise.all(
    checks.map(async ({ name, check }) => {
      try {
        return [name, (await withTimeout(check(), timeoutMs)) ? "ok" : "fail"] as const;
      } catch {
        return [name, "fail"] as const;
      }
    }),
  );
  const entries = Object.fromEntries(results);
  return {
    status: results.every(([, r]) => r === "ok") ? "ok" : "degraded",
    checks: entries,
    uptimeSeconds: Math.round(process.uptime()),
  };
}

/** `/health/live` = process is up; `/health/ready` = dependencies reachable (503 otherwise). */
export function startHealthServer(port: number, checks: HealthCheck[]): Server {
  const server = createServer((req, res) => {
    const send = (code: number, body: unknown) => {
      res.writeHead(code, { "content-type": "application/json" });
      res.end(JSON.stringify(body));
    };
    if (req.method !== "GET") return send(405, { error: "method_not_allowed" });
    if (req.url === "/health/live") return send(200, { status: "ok" });
    if (req.url === "/health/ready") {
      runHealthChecks(checks).then(
        (report) => send(report.status === "ok" ? 200 : 503, report),
        () => send(503, { status: "degraded" }),
      );
      return;
    }
    send(404, { error: "not_found" });
  });
  server.listen(port);
  return server;
}
