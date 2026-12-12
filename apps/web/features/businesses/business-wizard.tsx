"use client";

import { ALIAS_TYPES, createBusinessSchema, IDENTIFIER_TYPES } from "@avp/validation";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useFieldArray, useForm, type FieldPath } from "react-hook-form";
import type { z } from "zod";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { ApiClientError } from "@/lib/api/client";
import { cn } from "@/lib/utils";
import { useSaveBusiness } from "./hooks";
import type { BusinessProfileDto } from "./types";

type FormInput = z.input<typeof createBusinessSchema>;
type FormOutput = z.output<typeof createBusinessSchema>;

const STEPS = [
  {
    title: "Basics",
    fields: [
      "name",
      "website",
      "description",
      "industry",
      "category",
      "businessType",
      "legalName",
      "yearEstablished",
    ],
  },
  {
    title: "Location",
    fields: ["country", "operatingScope", "serviceAreas", "languages", "locations"],
  },
  { title: "Offerings", fields: ["services", "products"] },
  { title: "Audience", fields: ["businessModel", "audience"] },
  { title: "Brand identity", fields: ["aliases", "identifiers"] },
] as const;

const selectClass = "h-9 w-full rounded-md border border-border bg-background px-2 text-sm";
const textareaClass =
  "min-h-20 w-full rounded-md border border-border bg-background px-3 py-2 text-sm placeholder:text-muted-foreground";

/** Comma- or newline-separated text <-> string[] for simple list fields. */
const toList = (v: unknown) =>
  Array.isArray(v)
    ? v
    : String(v ?? "")
        .split(/[\n,]/)
        .map((s) => s.trim())
        .filter(Boolean);

function defaultsFrom(profile?: BusinessProfileDto): FormInput {
  if (!profile) {
    return { name: "", locations: [], services: [], products: [], aliases: [], identifiers: [] };
  }
  const userOnly = <T extends { source: string }>(items: T[]) =>
    items.filter((i) => i.source === "user");
  return {
    name: profile.name,
    legalName: profile.legalName,
    website: profile.website,
    description: profile.description,
    industry: profile.industry,
    category: profile.category,
    businessType: profile.businessType,
    businessModel: profile.businessModel,
    operatingScope: profile.operatingScope,
    yearEstablished: profile.yearEstablished,
    country: profile.country,
    defaultLanguage: profile.defaultLanguage,
    languages: profile.languages,
    serviceAreas: profile.serviceAreas,
    audience: {
      targetCustomers: profile.audience.targetCustomers ?? [],
      customerProblems: profile.audience.customerProblems ?? [],
      demographics: profile.audience.demographics ?? [],
      intentCategories: profile.audience.intentCategories ?? [],
    },
    locations: userOnly(profile.locations).map(
      ({ label, address, city, region, postalCode, country, isPrimary }) => ({
        label,
        address,
        city,
        region,
        postalCode,
        country,
        isPrimary,
      }),
    ),
    services: userOnly(profile.services).map(({ name, description, category, priceRange }) => ({
      name,
      description,
      category,
      priceRange,
    })),
    products: userOnly(profile.products).map(({ name, description, category, priceRange }) => ({
      name,
      description,
      category,
      priceRange,
    })),
    aliases: userOnly(profile.aliases).map(({ alias, aliasType }) => ({
      alias,
      aliasType: aliasType as (typeof ALIAS_TYPES)[number],
    })),
    identifiers: userOnly(profile.identifiers).map(({ identifierType, identifierValue }) => ({
      identifierType: identifierType as (typeof IDENTIFIER_TYPES)[number],
      identifierValue,
    })),
  };
}

export function BusinessWizard({
  workspaceId,
  profile,
}: {
  workspaceId: string;
  profile?: BusinessProfileDto;
}) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const save = useSaveBusiness(workspaceId, profile?.id);
  const form = useForm<FormInput, unknown, FormOutput>({
    resolver: zodResolver(createBusinessSchema),
    defaultValues: defaultsFrom(profile),
    mode: "onTouched",
  });
  const {
    register,
    handleSubmit,
    trigger,
    control,
    formState: { errors },
  } = form;
  const locations = useFieldArray({ control, name: "locations" });
  const services = useFieldArray({ control, name: "services" });
  const products = useFieldArray({ control, name: "products" });
  const aliases = useFieldArray({ control, name: "aliases" });
  const identifiers = useFieldArray({ control, name: "identifiers" });

  const last = step === STEPS.length - 1;
  const next = async () => {
    if (await trigger(STEPS[step]!.fields as unknown as FieldPath<FormInput>[]))
      setStep((s) => s + 1);
  };

  const onSubmit = handleSubmit(async (values) => {
    try {
      const saved = await save.mutateAsync(values);
      router.replace(`/workspaces/${workspaceId}/businesses/${saved.id}` as never);
    } catch {
      // Error shown from mutation state below.
    }
  });

  const err = (path: string) => {
    let node: unknown = errors;
    for (const part of path.split("."))
      node = (node as Record<string, unknown> | undefined)?.[part];
    return (node as { message?: string } | undefined)?.message;
  };
  const textField = (
    name: FieldPath<FormInput>,
    label: string,
    opts: { placeholder?: string; hint?: string; type?: string } = {},
  ) => (
    <FormField id={name} label={label} error={err(name)} hint={opts.hint}>
      <Input
        id={name}
        type={opts.type ?? "text"}
        placeholder={opts.placeholder}
        aria-invalid={!!err(name)}
        {...register(
          name,
          opts.type === "number"
            ? { setValueAs: (v: string) => (v === "" || v == null ? null : Number(v)) }
            : {},
        )}
      />
    </FormField>
  );
  const listField = (name: FieldPath<FormInput>, label: string, hint: string) => (
    <FormField id={name} label={label} error={err(name)} hint={hint}>
      <textarea id={name} className={textareaClass} {...register(name, { setValueAs: toList })} />
    </FormField>
  );

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-6" noValidate>
      <ol className="flex flex-wrap gap-2 text-xs" aria-label="Steps">
        {STEPS.map((s, i) => (
          <li key={s.title}>
            <button
              type="button"
              onClick={() => i < step && setStep(i)}
              aria-current={i === step ? "step" : undefined}
              className={cn(
                "rounded-full border px-3 py-1",
                i === step
                  ? "border-foreground font-medium"
                  : "border-border text-muted-foreground",
                i < step && "hover:text-foreground",
              )}
            >
              {i + 1}. {s.title}
            </button>
          </li>
        ))}
      </ol>

      {save.isError && (
        <Alert>
          {save.error instanceof ApiClientError
            ? [save.error.message, ...save.error.issues.map((i) => `${i.path}: ${i.message}`)].join(
                " ",
              )
            : "Could not save the business."}
        </Alert>
      )}

      <div className="flex flex-col gap-4 rounded-lg border border-border p-5">
        {step === 0 && (
          <>
            {textField("name", "Business name")}
            {textField("website", "Website", {
              placeholder: "example.com",
              hint: "Used later to research your public presence.",
            })}
            <FormField id="description" label="Description" error={err("description")}>
              <textarea id="description" className={textareaClass} {...register("description")} />
            </FormField>
            <div className="grid gap-4 sm:grid-cols-3">
              {textField("industry", "Industry", { placeholder: "Dental care" })}
              {textField("category", "Category", { placeholder: "Clinic" })}
              {textField("businessType", "Business type", { placeholder: "Local service" })}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {textField("legalName", "Legal name (optional)")}
              {textField("yearEstablished", "Year established (optional)", { type: "number" })}
            </div>
          </>
        )}

        {step === 1 && (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              {textField("country", "Country code", {
                placeholder: "PK",
                hint: "2-letter ISO code.",
              })}
              <FormField id="operatingScope" label="Operations">
                <select
                  id="operatingScope"
                  className={selectClass}
                  {...register("operatingScope", { setValueAs: (v: string) => v || null })}
                >
                  <option value="">Not specified</option>
                  <option value="local">Local</option>
                  <option value="regional">Regional</option>
                  <option value="national">National</option>
                  <option value="international">International</option>
                </select>
              </FormField>
            </div>
            {listField(
              "serviceAreas",
              "Service areas",
              "Cities or regions you serve, comma separated.",
            )}
            {listField("languages", "Supported languages", "e.g. en, ur")}
            <Collection
              title="Locations"
              onAdd={() => locations.append({ city: "", isPrimary: locations.fields.length === 0 })}
              empty="No physical locations added."
              error={err("locations")}
            >
              {locations.fields.map((f, i) => (
                <Row key={f.id} onRemove={() => locations.remove(i)}>
                  <Input
                    aria-label="Address"
                    placeholder="Address"
                    {...register(`locations.${i}.address`)}
                  />
                  <Input
                    aria-label="City"
                    placeholder="City"
                    {...register(`locations.${i}.city`)}
                  />
                  <Input
                    aria-label="Country code"
                    placeholder="PK"
                    className="w-20"
                    {...register(`locations.${i}.country`, {
                      setValueAs: (v: string) => v || null,
                    })}
                  />
                  <label className="flex items-center gap-1 text-xs whitespace-nowrap">
                    <input type="checkbox" {...register(`locations.${i}.isPrimary`)} /> Primary
                  </label>
                </Row>
              ))}
            </Collection>
          </>
        )}

        {step === 2 && (
          <>
            {(["services", "products"] as const).map((kind) => {
              const arr = kind === "services" ? services : products;
              return (
                <Collection
                  key={kind}
                  title={kind === "services" ? "Services" : "Products"}
                  onAdd={() => arr.append({ name: "" })}
                  empty={`No ${kind} added.`}
                  error={err(kind)}
                >
                  {arr.fields.map((f, i) => (
                    <Row key={f.id} onRemove={() => arr.remove(i)}>
                      <Input
                        aria-label="Name"
                        placeholder="Name"
                        aria-invalid={!!err(`${kind}.${i}.name`)}
                        {...register(`${kind}.${i}.name`)}
                      />
                      <Input
                        aria-label="Category"
                        placeholder="Category"
                        {...register(`${kind}.${i}.category`)}
                      />
                      <Input
                        aria-label="Price range"
                        placeholder="Price range"
                        {...register(`${kind}.${i}.priceRange`)}
                      />
                    </Row>
                  ))}
                </Collection>
              );
            })}
          </>
        )}

        {step === 3 && (
          <>
            <FormField id="businessModel" label="Customers">
              <select
                id="businessModel"
                className={selectClass}
                {...register("businessModel", { setValueAs: (v: string) => v || null })}
              >
                <option value="">Not specified</option>
                <option value="b2c">Consumers (B2C)</option>
                <option value="b2b">Businesses (B2B)</option>
                <option value="both">Both</option>
              </select>
            </FormField>
            {listField(
              "audience.targetCustomers",
              "Target customers",
              "Who you serve, comma separated.",
            )}
            {listField(
              "audience.customerProblems",
              "Typical customer problems",
              "What customers come to you for.",
            )}
            {listField(
              "audience.demographics",
              "Demographics (optional)",
              "Only what you choose to share.",
            )}
          </>
        )}

        {step === 4 && (
          <>
            <Collection
              title="Brand names and aliases"
              onAdd={() => aliases.append({ alias: "", aliasType: "short" })}
              empty="Add short names, former names or common misspellings AI assistants might use."
              error={err("aliases")}
            >
              {aliases.fields.map((f, i) => (
                <Row key={f.id} onRemove={() => aliases.remove(i)}>
                  <Input
                    aria-label="Alias"
                    placeholder="Alias"
                    {...register(`aliases.${i}.alias`)}
                  />
                  <select
                    aria-label="Alias type"
                    className={selectClass}
                    {...register(`aliases.${i}.aliasType`)}
                  >
                    {ALIAS_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t.replace("_", " ")}
                      </option>
                    ))}
                  </select>
                </Row>
              ))}
            </Collection>
            <Collection
              title="Domains, social and directory profiles"
              onAdd={() => identifiers.append({ identifierType: "social", identifierValue: "" })}
              empty="No profiles added."
              error={err("identifiers")}
            >
              {identifiers.fields.map((f, i) => (
                <Row key={f.id} onRemove={() => identifiers.remove(i)}>
                  <select
                    aria-label="Type"
                    className={cn(selectClass, "w-40")}
                    {...register(`identifiers.${i}.identifierType`)}
                  >
                    {IDENTIFIER_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t.replace("_", " ")}
                      </option>
                    ))}
                  </select>
                  <Input
                    aria-label="Value"
                    placeholder="https://…"
                    {...register(`identifiers.${i}.identifierValue`)}
                  />
                </Row>
              ))}
            </Collection>
          </>
        )}
      </div>

      <div className="flex justify-between">
        <Button
          type="button"
          variant="ghost"
          disabled={step === 0}
          onClick={() => setStep((s) => s - 1)}
        >
          Back
        </Button>
        {last ? (
          <Button type="submit" disabled={save.isPending}>
            {save.isPending ? "Saving…" : profile ? "Save changes" : "Create business"}
          </Button>
        ) : (
          <Button type="button" onClick={() => void next()}>
            Continue
          </Button>
        )}
      </div>
    </form>
  );
}

function Collection({
  title,
  onAdd,
  empty,
  error,
  children,
}: {
  title: string;
  onAdd: () => void;
  empty: string;
  error?: string;
  children: React.ReactNode[] | React.ReactNode;
}) {
  const hasItems = Array.isArray(children) ? children.length > 0 : Boolean(children);
  return (
    <fieldset className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <legend className="text-sm font-medium">{title}</legend>
        <Button type="button" size="sm" variant="outline" onClick={onAdd}>
          <Plus aria-hidden /> Add
        </Button>
      </div>
      {hasItems ? children : <p className="text-xs text-muted-foreground">{empty}</p>}
      {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}
    </fieldset>
  );
}

function Row({ children, onRemove }: { children: React.ReactNode; onRemove: () => void }) {
  return (
    <div className="flex items-center gap-2">
      {children}
      <Button type="button" size="icon" variant="ghost" aria-label="Remove" onClick={onRemove}>
        <Trash2 aria-hidden />
      </Button>
    </div>
  );
}
