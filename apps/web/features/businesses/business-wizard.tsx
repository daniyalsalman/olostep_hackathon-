"use client";

import { ALIAS_TYPES, createBusinessSchema, IDENTIFIER_TYPES } from "@avp/validation";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Controller, useFieldArray, useForm, type FieldPath } from "react-hook-form";
import type { z } from "zod";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { CheckboxField } from "@/components/ui/checkbox";
import { FormField } from "@/components/ui/form-field";
import { Input, Select, Textarea } from "@/components/ui/input";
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
      <Textarea
        id={name}
        className="min-h-20"
        aria-invalid={!!err(name)}
        {...register(name, { setValueAs: toList })}
      />
    </FormField>
  );

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-6" noValidate>
      {save.isError && (
        <Alert>
          {save.error instanceof ApiClientError
            ? [save.error.message, ...save.error.issues.map((i) => `${i.path}: ${i.message}`)].join(
                " ",
              )
            : "Could not save the business."}
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-[14rem_minmax(0,1fr)] lg:items-start xl:gap-8">
        <aside className="min-w-0 lg:sticky lg:top-20 lg:self-start">
          <div className="rounded-lg border border-line bg-white p-2 shadow-soft lg:p-3">
            <ol
              aria-label="Steps"
              className="flex items-center gap-2 lg:flex-col lg:items-stretch lg:gap-1"
            >
              {STEPS.map((s, i) => {
                const done = i < step;
                const active = i === step;
                return (
                  <li key={s.title} className="flex min-w-0 flex-1 lg:flex-none">
                    <Button
                      type="button"
                      variant="ghost"
                      aria-current={active ? "step" : undefined}
                      aria-label={`${i + 1}. ${s.title}`}
                      onClick={() => {
                        if (done) setStep(i);
                      }}
                      className={cn(
                        "h-auto w-full min-w-0 shrink justify-center gap-3 rounded-md px-1 py-1.5 text-left whitespace-normal lg:justify-start lg:px-2 lg:py-2",
                        active && "bg-brand-wash/70 hover:bg-brand-wash/70",
                        done && "hover:bg-brand-wash/50",
                      )}
                    >
                      <span
                        aria-hidden
                        className={cn(
                          "grid size-8 shrink-0 place-items-center rounded-full border text-caption font-bold tabular-nums transition-colors",
                          active && "border-brand bg-brand text-on-brand shadow-brand",
                          done && "border-brand/25 bg-brand-wash text-brand",
                          !active && !done && "border-line bg-white text-ink-muted",
                        )}
                      >
                        {i + 1}
                      </span>
                      <span className="hidden min-w-0 flex-col lg:flex">
                        <span
                          className={cn(
                            "truncate text-ui",
                            active && "font-semibold text-ink",
                            done && "font-medium text-ink-variant",
                            !active && !done && "text-ink-muted",
                          )}
                        >
                          {s.title}
                        </span>
                        <span className="text-micro font-bold tracking-[0.08em] text-ink-muted uppercase">
                          {done ? "Completed" : active ? "Current" : "Upcoming"}
                        </span>
                      </span>
                    </Button>
                  </li>
                );
              })}
            </ol>
          </div>
        </aside>

        <Card className="min-w-0">
          <CardHeader className="flex-col items-start gap-1">
            <CardTitle>{STEPS[step]!.title}</CardTitle>
            <CardDescription>
              Step {step + 1} of {STEPS.length}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-5">
            {step === 0 && (
              <>
                {textField("name", "Business name")}
                {textField("website", "Website", {
                  placeholder: "example.com",
                  hint: "Used later to research your public presence.",
                })}
                <FormField id="description" label="Description" error={err("description")}>
                  <Textarea
                    id="description"
                    aria-invalid={!!err("description")}
                    {...register("description")}
                  />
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
                    <Select
                      id="operatingScope"
                      {...register("operatingScope", { setValueAs: (v: string) => v || null })}
                    >
                      <option value="">Not specified</option>
                      <option value="local">Local</option>
                      <option value="regional">Regional</option>
                      <option value="national">National</option>
                      <option value="international">International</option>
                    </Select>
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
                  onAdd={() =>
                    locations.append({ city: "", isPrimary: locations.fields.length === 0 })
                  }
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
                        className="w-full sm:w-20 sm:shrink-0"
                        {...register(`locations.${i}.country`, {
                          setValueAs: (v: string) => v || null,
                        })}
                      />
                      <Controller
                        control={control}
                        name={`locations.${i}.isPrimary`}
                        render={({ field }) => (
                          <CheckboxField
                            id={`locations.${i}.isPrimary`}
                            label="Primary"
                            checked={field.value ?? false}
                            onCheckedChange={(checked) => field.onChange(checked === true)}
                            onBlur={field.onBlur}
                            ref={field.ref}
                            className="shrink-0"
                          />
                        )}
                      />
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
                  <Select
                    id="businessModel"
                    {...register("businessModel", { setValueAs: (v: string) => v || null })}
                  >
                    <option value="">Not specified</option>
                    <option value="b2c">Consumers (B2C)</option>
                    <option value="b2b">Businesses (B2B)</option>
                    <option value="both">Both</option>
                  </Select>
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
                      <div className="w-full sm:w-40 sm:shrink-0">
                        <Select
                          aria-label="Alias type"
                          {...register(`aliases.${i}.aliasType`)}
                        >
                          {ALIAS_TYPES.map((t) => (
                            <option key={t} value={t}>
                              {t.replace("_", " ")}
                            </option>
                          ))}
                        </Select>
                      </div>
                    </Row>
                  ))}
                </Collection>
                <Collection
                  title="Domains, social and directory profiles"
                  onAdd={() =>
                    identifiers.append({ identifierType: "social", identifierValue: "" })
                  }
                  empty="No profiles added."
                  error={err("identifiers")}
                >
                  {identifiers.fields.map((f, i) => (
                    <Row key={f.id} onRemove={() => identifiers.remove(i)}>
                      <div className="w-full sm:w-40 sm:shrink-0">
                        <Select
                          aria-label="Type"
                          {...register(`identifiers.${i}.identifierType`)}
                        >
                          {IDENTIFIER_TYPES.map((t) => (
                            <option key={t} value={t}>
                              {t.replace("_", " ")}
                            </option>
                          ))}
                        </Select>
                      </div>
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
          </CardContent>
        </Card>
      </div>

      <div className="sticky bottom-0 z-20 -mx-4 -mb-6 flex flex-wrap items-center justify-between gap-3 border-t border-line bg-canvas/90 px-4 py-3 backdrop-blur-md sm:-mx-6 sm:px-6 lg:-mx-8 lg:-mb-8 lg:px-8">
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
  children: ReactNode[] | ReactNode;
}) {
  const hasItems = Array.isArray(children) ? children.length > 0 : Boolean(children);
  return (
    <fieldset aria-label={title} className="flex min-w-0 flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-ui font-semibold text-ink">{title}</p>
        <Button type="button" size="sm" variant="secondary" onClick={onAdd}>
          <Plus aria-hidden /> Add
        </Button>
      </div>
      {hasItems ? (
        <div className="flex flex-col gap-2">{children}</div>
      ) : (
        <p className="rounded-md border border-dashed border-line-strong px-3 py-2.5 text-caption text-ink-muted">
          {empty}
        </p>
      )}
      {error && <p className="text-caption font-medium text-critical-ink">{error}</p>}
    </fieldset>
  );
}

function Row({ children, onRemove }: { children: ReactNode; onRemove: () => void }) {
  return (
    <div className="flex min-w-0 flex-col gap-2 rounded-md border border-line bg-canvas/60 p-2.5 sm:flex-row sm:items-center">
      <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:items-center">{children}</div>
      <Button
        type="button"
        size="icon-sm"
        variant="ghost"
        aria-label="Remove"
        onClick={onRemove}
        className="shrink-0 self-end text-ink-muted hover:text-critical-ink sm:self-auto"
      >
        <Trash2 aria-hidden />
      </Button>
    </div>
  );
}
