import { z } from "zod";

const text = (max: number) => z.string().trim().min(1).max(max);
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .nullable()
    .transform((v) => (v ? v : null));
const list = (max: number, itemMax = 200) => z.array(text(itemMax)).max(max);

/** Normalizes a website to an https origin-like URL ("acme.com" -> "https://acme.com"). */
export const websiteSchema = z
  .string()
  .trim()
  .max(2048)
  .transform((v) => (/^https?:\/\//i.test(v) ? v : `https://${v}`))
  .pipe(z.url({ protocol: /^https?$/, hostname: z.regexes.domain }));

export const ALIAS_TYPES = [
  "official",
  "short",
  "former",
  "spelling_variant",
  "abbreviation",
  "product_brand",
  "sub_brand",
] as const;
export const IDENTIFIER_TYPES = [
  "domain",
  "social",
  "directory",
  "google_business",
  "other",
] as const;

export const locationInputSchema = z.object({
  label: optionalText(100),
  address: optionalText(300),
  city: optionalText(100),
  region: optionalText(100),
  postalCode: optionalText(20),
  country: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{2}$/, "Use a 2-letter country code.")
    .optional()
    .nullable(),
  latitude: z.number().min(-90).max(90).optional().nullable(),
  longitude: z.number().min(-180).max(180).optional().nullable(),
  isPrimary: z.boolean().default(false),
});

export const offeringInputSchema = z.object({
  name: text(200),
  description: optionalText(2000),
  category: optionalText(100),
  priceRange: optionalText(100),
});

export const aliasInputSchema = z.object({
  alias: text(200),
  aliasType: z.enum(ALIAS_TYPES),
});

export const identifierInputSchema = z.object({
  identifierType: z.enum(IDENTIFIER_TYPES),
  identifierValue: text(500),
});

export const audienceSchema = z.object({
  targetCustomers: list(20).default([]),
  customerProblems: list(20).default([]),
  demographics: list(20).default([]),
  intentCategories: list(20).default([]),
});

const businessCore = {
  name: text(200),
  legalName: optionalText(200),
  website: websiteSchema.optional().nullable(),
  description: optionalText(5000),
  industry: optionalText(100),
  category: optionalText(100),
  businessType: optionalText(100),
  businessModel: z.enum(["b2b", "b2c", "both"]).optional().nullable(),
  operatingScope: z.enum(["local", "regional", "national", "international"]).optional().nullable(),
  yearEstablished: z.number().int().min(1000).max(2100).optional().nullable(),
  country: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{2}$/, "Use a 2-letter country code.")
    .optional()
    .nullable(),
  defaultLanguage: z.string().trim().min(2).max(10),
  languages: list(20, 10),
  serviceAreas: list(50),
  audience: audienceSchema,
};

/** Defaults apply on create only; on update an absent field means "unchanged". */
const createDefaults = {
  defaultLanguage: businessCore.defaultLanguage.default("en"),
  languages: businessCore.languages.default([]),
  serviceAreas: businessCore.serviceAreas.default([]),
  audience: audienceSchema.default({
    targetCustomers: [],
    customerProblems: [],
    demographics: [],
    intentCategories: [],
  }),
};

const collections = {
  locations: z.array(locationInputSchema).max(50),
  services: z.array(offeringInputSchema).max(100),
  products: z.array(offeringInputSchema).max(100),
  aliases: z.array(aliasInputSchema).max(50),
  identifiers: z.array(identifierInputSchema).max(50),
};

function atMostOnePrimary(v: { locations?: { isPrimary: boolean }[] }) {
  return (v.locations ?? []).filter((l) => l.isPrimary).length <= 1;
}

export const createBusinessSchema = z
  .object({
    ...businessCore,
    ...createDefaults,
    locations: collections.locations.default([]),
    services: collections.services.default([]),
    products: collections.products.default([]),
    aliases: collections.aliases.default([]),
    identifiers: collections.identifiers.default([]),
  })
  .refine(atMostOnePrimary, { message: "Only one location can be primary.", path: ["locations"] });
export type CreateBusinessInput = z.infer<typeof createBusinessSchema>;

/** PATCH: top-level fields are merged; any collection provided replaces the user-sourced items. */
export const updateBusinessSchema = z
  .object({
    ...Object.fromEntries(
      Object.entries(businessCore).map(([k, v]) => [k, (v as z.ZodType).optional()]),
    ),
    locations: collections.locations.optional(),
    services: collections.services.optional(),
    products: collections.products.optional(),
    aliases: collections.aliases.optional(),
    identifiers: collections.identifiers.optional(),
    profileStatus: z.enum(["draft", "active", "archived"]).optional(),
  })
  .refine((v) => Object.values(v).some((x) => x !== undefined), "Provide at least one field.")
  .refine(atMostOnePrimary, { message: "Only one location can be primary.", path: ["locations"] });
export type UpdateBusinessInput = Partial<
  Omit<CreateBusinessInput, "locations" | "services" | "products" | "aliases" | "identifiers">
> &
  Partial<
    Pick<CreateBusinessInput, "locations" | "services" | "products" | "aliases" | "identifiers">
  > & {
    profileStatus?: "draft" | "active" | "archived";
  };
