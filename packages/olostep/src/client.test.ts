import { describe, expect, it, vi } from "vitest";
import { OlostepClient } from "./client";
import { OlostepError } from "./errors";
import { assertPublicHttpUrl } from "./url-safety";
import { parseWebhookEvent, verifyWebhookToken } from "./webhooks";

const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", ...headers },
  });

function client(
  responses: Response[],
  extra: Partial<ConstructorParameters<typeof OlostepClient>[0]> = {},
) {
  const fetchMock = vi.fn(async () => {
    const next = responses.shift();
    if (!next) throw new Error("no more responses");
    return next;
  });
  const c = new OlostepClient({
    apiKey: "test-key",
    fetch: fetchMock as unknown as typeof fetch,
    sleep: async () => {},
    ...extra,
  });
  return { c, fetchMock };
}

describe("OlostepClient", () => {
  it("scrapes with bearer auth and normalizes the result", async () => {
    const onUsage = vi.fn();
    const { c, fetchMock } = client(
      [
        json(200, {
          id: "scrape_1",
          object: "scrape",
          result: {
            markdown_content: "# Hi",
            page_metadata: { title: "Home", status_code: 200 },
            links_on_page: ["https://a.com/x"],
          },
          credits_consumed: 1,
          cost_usd: 0.001,
        }),
      ],
      { onUsage },
    );
    const r = await c.scrape({ url: "https://acme.com" });
    expect(r).toMatchObject({
      id: "scrape_1",
      markdown: "# Hi",
      title: "Home",
      statusCode: 200,
      links: ["https://a.com/x"],
      usage: { credits: 1, costUsd: 0.001 },
    });
    const [url, init] = fetchMock.mock.calls[0] as unknown as [URL, RequestInit];
    expect(String(url)).toBe("https://api.olostep.com/v1/scrapes");
    expect((init.headers as Record<string, string>).authorization).toBe("Bearer test-key");
    expect(JSON.parse(String(init.body))).toEqual({
      url_to_scrape: "https://acme.com/",
      formats: ["markdown"],
    });
    expect(onUsage).toHaveBeenCalledWith({
      operation: "scrape",
      usage: { credits: 1, costUsd: 0.001 },
      resourceId: "scrape_1",
    });
  });

  it("falls back to the HTML title or first Markdown heading when metadata title is blank", async () => {
    const htmlClient = client([
      json(200, {
        id: "scrape_html_title",
        result: {
          html_content: "<html><head><title>Bright &amp; Clear</title></head></html>",
          page_metadata: { title: "   " },
        },
      }),
    ]).c;
    await expect(
      htmlClient.scrape({ url: "https://acme.com", formats: ["html"] }),
    ).resolves.toMatchObject({
      title: "Bright & Clear",
    });

    const markdownClient = client([
      json(200, {
        id: "scrape_markdown_title",
        result: { markdown_content: "# Acme Dental\n\nWelcome to our clinic." },
      }),
    ]).c;
    await expect(markdownClient.scrape({ url: "https://acme.com" })).resolves.toMatchObject({
      title: "Acme Dental",
    });
  });

  it("retries retryable errors then succeeds", async () => {
    const { c, fetchMock } = client([
      json(504, { error: { code: "scrape_poll_timeout", message: "timeout" } }),
      json(429, { message: "slow down" }, { "retry-after": "1" }),
      json(200, { id: "scrape_2", result: {} }),
    ]);
    await expect(c.scrape({ url: "https://acme.com" })).resolves.toMatchObject({ id: "scrape_2" });
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("does not retry client errors and maps both error shapes", async () => {
    const { c, fetchMock } = client([
      json(400, { error: { type: "x", code: "invalid_url", message: "Bad URL" } }),
    ]);
    await expect(c.scrape({ url: "https://acme.com" })).rejects.toMatchObject({
      code: "invalid_url",
      retryable: false,
      status: 400,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const { c: c2 } = client([
      json(402, {
        object: "error",
        code: "credits_exhausted",
        title: "No credits",
        detail: "Top up",
      }),
    ]);
    await expect(c2.getBatch("batch_1")).rejects.toMatchObject({
      code: "credits_exhausted",
      message: "Top up",
    });
  });

  it("gives up after maxRetries on persistent server errors", async () => {
    const { c, fetchMock } = client(
      Array.from({ length: 5 }, () => json(500, {})),
      { maxRetries: 2 },
    );
    await expect(c.getCrawl("crawl_1")).rejects.toBeInstanceOf(OlostepError);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("rejects responses that do not match the documented shape", async () => {
    const { c } = client([json(200, { unexpected: true })]);
    await expect(c.scrape({ url: "https://acme.com" })).rejects.toMatchObject({
      code: "invalid_response",
    });
  });

  it("follows map cursors, dedupes and respects the limit", async () => {
    const { c } = client([
      json(200, {
        id: "map_1",
        urls: ["https://a.com/1", "https://a.com/2"],
        cursor: "c1",
        credits_consumed: 1,
      }),
      json(200, {
        id: "map_1",
        urls: ["https://a.com/2", "https://a.com/3"],
        cursor: null,
        credits_consumed: 1,
      }),
    ]);
    expect(await c.map({ url: "https://a.com", limit: 10 })).toEqual({
      urls: ["https://a.com/1", "https://a.com/2", "https://a.com/3"],
      usage: { credits: 2, costUsd: 0 },
    });
  });

  it("iterates crawl pages until the cursor ends and detects cursor loops", async () => {
    const { c } = client([
      json(200, { pages: [{ retrieve_id: "r1", url: "https://a.com/" }], cursor: 1 }),
      json(200, { pages: [{ retrieve_id: "r2", url: "https://a.com/about" }], cursor: null }),
    ]);
    const pages = [];
    for await (const p of c.crawlPages("crawl_1")) pages.push(p.retrieveId);
    expect(pages).toEqual(["r1", "r2"]);

    const { c: looping } = client([json(200, { pages: [], cursor: 0 })]);
    await expect(async () => {
      for await (const _ of looping.crawlPages("crawl_2")) void _;
    }).rejects.toMatchObject({ code: "cursor_loop" });
  });

  it("refuses internal URLs before calling the API", async () => {
    const { c, fetchMock } = client([]);
    await expect(c.scrape({ url: "http://169.254.169.254/latest" })).rejects.toThrow(/Private/);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("assertPublicHttpUrl", () => {
  it.each(["https://acme.com", "http://shop.acme.co.uk/path?q=1"])("allows %s", (u) => {
    expect(() => assertPublicHttpUrl(u)).not.toThrow();
  });
  it.each([
    "ftp://acme.com",
    "javascript:alert(1)",
    "http://localhost:3000",
    "http://127.0.0.1",
    "http://10.0.0.5",
    "http://192.168.1.1",
    "http://[::1]/",
    "http://intranet",
    "https://user:pass@acme.com",
    "http://metadata.google.internal",
  ])("rejects %s", (u) => {
    expect(() => assertPublicHttpUrl(u)).toThrow();
  });
});

describe("webhooks", () => {
  it("verifies tokens in constant time and parses the envelope", () => {
    expect(verifyWebhookToken("abc", "abc")).toBe(true);
    expect(verifyWebhookToken("abd", "abc")).toBe(false);
    expect(verifyWebhookToken(null, "abc")).toBe(false);
    expect(
      parseWebhookEvent({
        id: "evt_1",
        object: "event.crawl.completed",
        data: { id: "crawl_1", status: "completed" },
      }),
    ).toEqual({
      eventId: "evt_1",
      type: "event.crawl.completed",
      resourceId: "crawl_1",
      status: "completed",
    });
    expect(parseWebhookEvent({ nope: true })).toBeNull();
  });
});
