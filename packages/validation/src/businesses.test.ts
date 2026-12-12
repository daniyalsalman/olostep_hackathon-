import { describe, expect, it } from "vitest";
import { createBusinessSchema, updateBusinessSchema, websiteSchema } from "./businesses";

describe("business schemas", () => {
  it("normalizes websites and rejects non-http URLs", () => {
    expect(websiteSchema.parse("acme.com")).toBe("https://acme.com");
    expect(websiteSchema.parse("http://acme.com/about")).toBe("http://acme.com/about");
    expect(websiteSchema.safeParse("javascript:alert(1)").success).toBe(false);
    expect(websiteSchema.safeParse("ftp://acme.com").success).toBe(false);
    expect(websiteSchema.safeParse("not a url").success).toBe(false);
  });

  it("creates with defaults and normalized fields", () => {
    const v = createBusinessSchema.parse({
      name: " Smile Care ",
      country: "pk",
      website: "smilecare.pk",
    });
    expect(v).toMatchObject({
      name: "Smile Care",
      country: "PK",
      website: "https://smilecare.pk",
      defaultLanguage: "en",
      locations: [],
      aliases: [],
      audience: { targetCustomers: [] },
    });
  });

  it("allows at most one primary location", () => {
    const r = createBusinessSchema.safeParse({
      name: "A",
      locations: [
        { city: "Lahore", isPrimary: true },
        { city: "Karachi", isPrimary: true },
      ],
    });
    expect(r.success).toBe(false);
  });

  it("requires at least one field on update", () => {
    expect(updateBusinessSchema.safeParse({}).success).toBe(false);
    expect(updateBusinessSchema.parse({ description: "New" })).toMatchObject({
      description: "New",
    });
  });
});
