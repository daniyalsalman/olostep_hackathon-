import { Writable } from "node:stream";
import { describe, expect, it } from "vitest";
import { createLogger } from "./logger";

function capture() {
  const lines: string[] = [];
  const stream = new Writable({
    write(chunk: Buffer, _enc, cb) {
      lines.push(chunk.toString());
      cb();
    },
  });
  return { lines, stream };
}

describe("createLogger", () => {
  it("redacts credentials and auth headers", () => {
    const { lines, stream } = capture();
    const log = createLogger({ service: "test", destination: stream });
    log.info(
      {
        apiKey: "sk-live-123",
        provider: { apiKey: "sk-nested" },
        headers: { authorization: "Bearer abc" },
      },
      "call",
    );
    const out = lines.join("");
    expect(out).not.toContain("sk-live-123");
    expect(out).not.toContain("sk-nested");
    expect(out).not.toContain("Bearer abc");
    expect(out).toContain("[REDACTED]");
  });

  it("emits structured JSON with service and level labels", () => {
    const { lines, stream } = capture();
    createLogger({ service: "worker", destination: stream }).warn("hello");
    const entry = JSON.parse(lines[0] ?? "{}") as Record<string, unknown>;
    expect(entry).toMatchObject({ service: "worker", level: "warn", msg: "hello" });
  });
});
