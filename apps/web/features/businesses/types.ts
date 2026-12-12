export type Source = "user" | "inferred";

interface Child {
  id: string;
  source: Source;
  confidence: number | null;
}

export interface BusinessSummaryDto {
  id: string;
  name: string;
  website: string | null;
  industry: string | null;
  country: string | null;
  profileStatus: "draft" | "active" | "archived";
  updatedAt: string;
}

export interface BusinessProfileDto extends BusinessSummaryDto {
  legalName: string | null;
  description: string | null;
  category: string | null;
  businessType: string | null;
  businessModel: "b2b" | "b2c" | "both" | null;
  operatingScope: "local" | "regional" | "national" | "international" | null;
  yearEstablished: number | null;
  defaultLanguage: string;
  languages: string[];
  serviceAreas: string[];
  audience: {
    targetCustomers?: string[];
    customerProblems?: string[];
    demographics?: string[];
    intentCategories?: string[];
  };
  locations: (Child & {
    label: string | null;
    address: string | null;
    city: string | null;
    region: string | null;
    postalCode: string | null;
    country: string | null;
    isPrimary: boolean;
  })[];
  services: (Child & {
    name: string;
    description: string | null;
    category: string | null;
    priceRange: string | null;
  })[];
  products: (Child & {
    name: string;
    description: string | null;
    category: string | null;
    priceRange: string | null;
  })[];
  aliases: (Child & { alias: string; aliasType: string; verified: boolean })[];
  identifiers: (Child & { identifierType: string; identifierValue: string; verified: boolean })[];
}

export interface ProfileVersionDto {
  version: number;
  source: Source;
  changedBy: string | null;
  createdAt: string;
}
