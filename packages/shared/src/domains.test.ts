import { describe, expect, it } from "vitest";
import { domainOf } from "./domains";

describe("domainOf", () => {
  it("normalizes hosts", () => {
    expect(domainOf("https://WWW.Acme.com/about?x=1")).toBe("acme.com");
    expect(domainOf("acme.co.uk/path")).toBe("acme.co.uk");
    expect(domainOf("localhost")).toBeNull();
    expect(domainOf("")).toBeNull();
    expect(domainOf(null)).toBeNull();
  });
});
