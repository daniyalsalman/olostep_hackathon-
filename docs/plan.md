# AI Visibility Intelligence Platform
# Master Product Requirements, System Architecture & Autonomous Development Specification

**Document type:** Master Product Blueprint and Engineering Execution Contract  
**Product category:** AI Visibility Intelligence / Generative Engine Optimization (GEO) / Answer Engine Optimization (AEO)  
**Architecture:** TypeScript-first modular monorepo  
**Development model:** Multi-agent orchestration with autonomous implementation and verification  
**Primary web intelligence provider:** Olostep  
**Primary database:** PostgreSQL through Supabase  
**Primary application framework:** Next.js  
**Project objective:** Build a production-quality, multi-tenant SaaS platform that measures, explains, tracks and helps improve the visibility of businesses across AI-powered search and recommendation systems.

---

# PART 1 — PROJECT DEFINITION

## 1.1 What are we building?

We are building an AI Visibility Intelligence platform for businesses, brands, marketing agencies and SEO professionals.

The platform must answer:

1. Does an AI assistant mention this business?
2. Does it actually recommend this business?
3. In which customer queries does it recommend the business?
4. Which AI platforms recommend it?
5. Which competitors are recommended instead?
6. What websites and sources are cited in these answers?
7. What information does the AI associate with the business?
8. Is the information accurate?
9. How is visibility changing over time?
10. What specific actions could improve the business's presence in AI-generated answers?

The product must not be limited to generating an AI visibility score.

It must provide an entire intelligence workflow:

**Research → Measurement → Classification → Analysis → Recommendations → Monitoring → Reporting.**

## 1.2 Core value proposition

A business owner should be able to enter a website URL, provide basic business information and receive an evidence-backed analysis of how their business appears across supported AI platforms.

The platform should automate most of the process.

The customer should not need to manually research competitors, manually create every search prompt or interpret hundreds of AI responses.

## 1.3 Product positioning

Position the product as:

**An AI search visibility and competitive intelligence platform that helps businesses understand and improve how they appear in AI-powered customer discovery.**

Do not market it as a tool that guarantees rankings in ChatGPT or any other AI system.

The product measures observed outputs under documented testing conditions. It cannot guarantee or control what every consumer sees.

## 1.4 Core product principles

1. Evidence before conclusions.
2. Actual recommendations must be distinguished from simple mentions.
3. Every metric must be traceable to underlying observations.
4. Competitors must be evaluated using the same measurement methodology.
5. Monitoring must be repeatable.
6. Provider-specific differences must be preserved.
7. AI-generated recommendations must contain supporting evidence.
8. Historical observations must never be silently overwritten.
9. Multi-tenant data isolation is mandatory.
10. Infrastructure must be cost-aware.
11. The system should be modular and replaceable.
12. Accuracy is more important than producing impressive-looking scores.

---

# PART 2 — PRODUCT SCOPE

## 2.1 Target customers

The system must support these customer segments.

### Segment A: Individual businesses

Examples:
- Dental clinics.
- Restaurants.
- Law firms.
- Real estate agencies.
- E-commerce stores.
- Software companies.
- Marketing businesses.
- Local professional services.

Use case:

A business owner wants to understand whether AI assistants recommend their business when customers ask relevant questions.

### Segment B: SEO and digital marketing agencies

Use case:

An agency manages multiple clients and wants to monitor their visibility across AI platforms.

Required capabilities:
- Multiple client businesses.
- Separate client workspaces.
- Competitor benchmarking.
- Centralized reporting.
- Client-specific access.
- White-label reports in a later release.

### Segment C: Enterprise businesses

Use case:

A larger company wants to track multiple brands, locations, products and markets.

Required future capabilities:
- Multiple brands.
- Multiple geographic markets.
- Large prompt collections.
- Team roles.
- API access.
- Custom monitoring configurations.
- Advanced reporting.

## 2.2 User roles

Implement a role-based permission system.

### Workspace Owner
- Full workspace access.
- Business management.
- Member management.
- Subscription and usage management.
- API integrations.

### Workspace Admin
- Manage businesses.
- Manage competitors.
- Manage monitoring.
- Manage workspace members except ownership transfer.
- Access reports and settings.

### Analyst
- View analytics.
- Manage prompt libraries.
- Review monitoring results.
- Manage recommendations.
- Generate reports.

### Viewer
- Read-only dashboard access.
- View reports.
- View competitors and visibility data.

### Platform Administrator
Internal platform-level role.

- Manage system configuration.
- Inspect job health.
- Inspect provider integration status.
- Review operational errors.
- Manage support operations.
- Monitor abuse and unusual usage.

Platform administrator privileges must never be granted through ordinary workspace membership.

---

# PART 3 — MEASUREMENT METHODOLOGY

This is the most important part of the entire product.

A technically impressive dashboard is useless if its measurement methodology is inaccurate.

Every downstream module must follow this section.

## 3.1 Terminology

### Brand Mention

The business name, recognized alias, product name or verified entity appears in an AI response.

### Recommendation

The AI explicitly presents the business as a suitable option for the user's stated need.

### Shortlist

The AI includes the business among potential alternatives without an unambiguous endorsement.

### Neutral Mention

The business appears in the answer, but the AI does not meaningfully recommend or discourage it.

### Negative Mention

The AI discourages the user from selecting the business or gives a materially negative assessment.

### No Mention

The business is absent from the response.

### Ambiguous Mention

The text potentially refers to the target business, but there is insufficient evidence to establish entity identity or recommendation status.

### Citation

A URL explicitly provided as a source or reference by an AI provider.

### External Brand Coverage

Publicly accessible third-party sources that discuss, list, review or describe the business.

Do not treat every external mention as a citation.

## 3.2 Two independent research modes

Every monitoring observation must identify its testing mode.

### Mode A: Model-only

Query the model without enabling external web search or grounding, where supported.

Purpose:

Understand brand recognition and recommendations that occur without explicitly enabled live web retrieval.

Limitations:

A provider's underlying model may still contain historical knowledge or other provider-specific context.

### Mode B: Web-grounded

Query the provider with its documented search or grounding functionality enabled.

Purpose:

Understand how the business appears in answers informed by current web retrieval.

Store these modes separately.

Never combine them into a single result without preserving their individual values.

## 3.3 Prompt categories

Every prompt must belong to one or more predefined categories.

1. Discovery.
2. Recommendation.
3. Comparison.
4. Pricing.
5. Location-based discovery.
6. Problem-solving.
7. Brand-specific research.
8. Alternatives.
9. Product discovery.
10. Service-specific discovery.
11. Reputation and trust.
12. Informational research.

Each prompt must also have:

- Unique identifier.
- Business association.
- Prompt text.
- Intent.
- Category.
- Search language.
- Geographic context.
- Brand inclusion status.
- Related service.
- Expected query intent.
- Priority.
- Approval status.
- Creation method.
- Generation timestamp.
- Monitoring status.

## 3.4 Brand-specific vs non-branded queries

Maintain two separate cohorts.

### Branded queries

Examples:
- Is ABC Dental trustworthy?
- What are the reviews of ABC Dental?
- ABC Dental versus Smile Care.

These measure brand recognition and brand-specific answer quality.

### Non-branded queries

Examples:
- Best dental clinic in Islamabad.
- Where can I find affordable braces?
- Which clinic offers reliable dental implants?

These measure discovery and recommendation visibility.

Non-branded discovery queries should be considered the most important cohort for measuring whether an unfamiliar potential customer can discover the business through an AI assistant.

Do not combine branded and non-branded visibility without making the distinction explicit.

## 3.5 Measurement reproducibility

Every observation must store:

- Provider.
- Model identifier.
- Model version or snapshot if available.
- API endpoint or product variant.
- Prompt text.
- Prompt version.
- Testing mode.
- Search/grounding configuration.
- Search region if configurable.
- Language.
- Geographic location.
- Timestamp.
- Request parameters.
- Response identifier.
- Raw answer.
- Citations.
- Token usage.
- Estimated provider cost.
- Latency.
- Execution status.
- Extraction version.

When comparing different monitoring periods, show whether the provider configuration remained equivalent.

If the provider changes its model or search behaviour, flag the comparison rather than pretending nothing changed.

## 3.6 Repeated observations

AI output is variable.

Support repeat testing of the same prompt.

Initial default:
- One response per prompt/provider/configuration for economical baseline testing.
- Allow additional repetitions through monitoring configuration.
- Use two or three repetitions for important queries when customers select a higher sampling level.

Never interpret repeated responses as independent customer traffic or actual search volume.

They are repeated measurements of model output.

---

# PART 4 — COMPLETE TECHNICAL ARCHITECTURE

## 4.1 Mandatory technology stack

Use TypeScript throughout the application unless there is a documented technical reason to introduce another language.

### Frontend

- Next.js App Router.
- React.
- TypeScript strict mode.
- Tailwind CSS.
- shadcn/ui.
- Lucide React.
- Recharts.
- TanStack Table.
- TanStack Query.
- React Hook Form.
- Zod.
- Motion for React where useful.

### Backend

- Node.js.
- TypeScript.
- Next.js Route Handlers.
- Modular service architecture.
- Zod.
- Pino logging.
- Sentry error monitoring.

### Worker

- Separate Node.js TypeScript application.
- BullMQ.
- Redis.
- Shared domain and validation packages.
- Dedicated worker entrypoint.

### Monorepo

- pnpm workspaces.
- Turborepo.

### Database

- PostgreSQL.
- Supabase managed infrastructure.
- Drizzle ORM.
- Drizzle Kit migrations.
- PostgreSQL JSONB.
- PostgreSQL Row Level Security.

### Authentication

- Supabase Auth.
- Server-side authentication helpers.
- Workspace-based authorization.

### External services

- Olostep.
- OpenAI API.
- Anthropic API.
- Google Gemini API.
- Perplexity API, subject to verified production API access.

### Storage

- Supabase Storage initially.
- Cloudflare R2 as an optional future alternative.

### Deployment

- Vercel for the Next.js application.
- Railway or an equivalent container host for workers.
- Supabase for PostgreSQL and Auth.
- Managed Redis.

### Testing

- Vitest.
- Playwright.
- ESLint.
- Prettier.
- TypeScript compiler.

### Monitoring

- Sentry.
- PostHog.
- Pino structured logs.
- BullMQ queue monitoring.

Do not introduce Python, MongoDB, Kubernetes, microservices or a separate vector database in the initial architecture.

## 4.2 High-level architecture

The system consists of six logical layers.

### Layer 1: Customer application

Next.js frontend.

Responsibilities:
- Authentication interfaces.
- Dashboard.
- Business onboarding.
- Competitor management.
- Prompt management.
- Visibility analytics.
- Reports.
- Workspace settings.

### Layer 2: Application API

Next.js Route Handlers.

Responsibilities:
- Validate requests.
- Authenticate users.
- Authorize workspace actions.
- Retrieve business data.
- Create jobs.
- Update configuration.
- Return dashboard data.
- Expose job status.

It must not perform large crawls or synchronous LLM monitoring loops.

### Layer 3: Job orchestration

Redis + BullMQ.

Responsibilities:
- Receive processing requests.
- Schedule monitoring jobs.
- Track job status.
- Control concurrency.
- Manage retries.
- Apply rate limits.
- Orchestrate dependencies.

### Layer 4: Background intelligence workers

Independent Node.js worker application.

Responsibilities:
- Olostep research.
- Business content extraction.
- Prompt generation.
- LLM API calls.
- Answer normalization.
- Entity recognition.
- Recommendation classification.
- Citation processing.
- Metrics calculation.
- Reports and notifications.

### Layer 5: Data infrastructure

PostgreSQL + Supabase Storage + Redis.

Responsibilities:
- Persistent structured data.
- Raw responses.
- Historical observations.
- Source information.
- Evidence.
- Job metadata.
- Reports.

### Layer 6: External integrations

- Olostep.
- AI providers.
- Email provider.
- Billing provider in a later phase.

## 4.3 Architecture rules

1. The frontend never directly calls Olostep using a secret API key.
2. The frontend never directly calls private LLM provider keys.
3. Next.js creates background jobs instead of executing monitoring synchronously.
4. Workers use shared packages rather than duplicating business logic.
5. All business-related records must have appropriate workspace ownership.
6. Every long-running operation must have an identifiable job record.
7. Every monitoring cycle must have an identifiable monitoring run.
8. All external API integrations must be replaceable.
9. External failures must not corrupt internal data.
10. Historical observations must be immutable after finalization, except through auditable correction or reprocessing operations.

---

# PART 5 — MONOREPO STRUCTURE

Use this structure as the initial target.

```text
ai-visibility-platform/
│
├── apps/
│   │
│   ├── web/
│   │   ├── app/
│   │   │   ├── (marketing)/
│   │   │   ├── (auth)/
│   │   │   ├── (dashboard)/
│   │   │   │   ├── overview/
│   │   │   │   ├── businesses/
│   │   │   │   ├── visibility/
│   │   │   │   ├── prompts/
│   │   │   │   ├── platforms/
│   │   │   │   ├── competitors/
│   │   │   │   ├── sources/
│   │   │   │   ├── recommendations/
│   │   │   │   ├── reports/
│   │   │   │   └── settings/
│   │   │   └── api/
│   │   │
│   │   ├── components/
│   │   │   ├── ui/
│   │   │   ├── layout/
│   │   │   ├── dashboard/
│   │   │   ├── charts/
│   │   │   ├── tables/
│   │   │   └── feedback/
│   │   │
│   │   ├── features/
│   │   │   ├── auth/
│   │   │   ├── onboarding/
│   │   │   ├── businesses/
│   │   │   ├── visibility/
│   │   │   ├── prompts/
│   │   │   ├── competitors/
│   │   │   ├── sources/
│   │   │   ├── recommendations/
│   │   │   └── reports/
│   │   │
│   │   ├── lib/
│   │   ├── hooks/
│   │   └── middleware.ts
│   │
│   └── worker/
│       ├── src/
│       │   ├── bootstrap/
│       │   ├── queues/
│       │   ├── workers/
│       │   ├── processors/
│       │   ├── schedulers/
│       │   ├── workflows/
│       │   ├── webhooks/
│       │   └── health/
│       └── Dockerfile
│
├── packages/
│   │
│   ├── shared/
│   │   ├── types/
│   │   ├── enums/
│   │   ├── constants/
│   │   └── utilities/
│   │
│   ├── validation/
│   │   ├── api/
│   │   ├── business/
│   │   ├── prompts/
│   │   ├── providers/
│   │   └── jobs/
│   │
│   ├── database/
│   │   ├── schema/
│   │   ├── repositories/
│   │   ├── queries/
│   │   ├── policies/
│   │   └── migrations/
│   │
│   ├── auth/
│   │   ├── session/
│   │   ├── permissions/
│   │   └── workspace/
│   │
│   ├── olostep/
│   │   ├── client/
│   │   ├── maps/
│   │   ├── crawls/
│   │   ├── scrapes/
│   │   ├── searches/
│   │   ├── answers/
│   │   ├── batches/
│   │   ├── monitors/
│   │   ├── normalization/
│   │   └── types/
│   │
│   ├── llm-providers/
│   │   ├── core/
│   │   ├── openai/
│   │   ├── anthropic/
│   │   ├── gemini/
│   │   ├── perplexity/
│   │   ├── normalization/
│   │   └── testing/
│   │
│   ├── intelligence/
│   │   ├── business-discovery/
│   │   ├── content-extraction/
│   │   ├── prompt-generation/
│   │   ├── entity-resolution/
│   │   ├── response-classification/
│   │   ├── citation-analysis/
│   │   ├── competitor-analysis/
│   │   └── recommendation-generation/
│   │
│   ├── analytics/
│   │   ├── metrics/
│   │   ├── aggregation/
│   │   ├── benchmarking/
│   │   └── reporting/
│   │
│   ├── queue/
│   │   ├── definitions/
│   │   ├── payloads/
│   │   ├── producers/
│   │   └── events/
│   │
│   ├── config/
│   └── observability/
│
├── docs/
│   ├── PRD.md
│   ├── ARCHITECTURE.md
│   ├── DATA_MODEL.md
│   ├── API_CONTRACTS.md
│   ├── QUEUE_CONTRACTS.md
│   ├── MEASUREMENT_METHODOLOGY.md
│   ├── SECURITY.md
│   ├── AGENT_PROTOCOL.md
│   ├── DEVELOPMENT_ROADMAP.md
│   ├── DEPLOYMENT.md
│   ├── RUNBOOK.md
│   └── adr/
│
├── tests/
│   ├── fixtures/
│   ├── integration/
│   ├── e2e/
│   └── evaluation/
│
├── .opencode/
├── .github/
├── supabase/
├── scripts/
├── .env.example
├── AGENTS.md
├── package.json
├── pnpm-workspace.yaml
├── turbo.json
├── tsconfig.base.json
└── README.md
```

The implementation may add files and folders, but must maintain these architectural boundaries.

---

# PART 6 — DETAILED FUNCTIONAL MODULE SPECIFICATIONS

Every module below is a separately testable product capability.

## MODULE 01 — Authentication and Identity

### Objective

Enable secure user registration, authentication and session management.

### Features

1. Email/password registration.
2. Email verification.
3. Login.
4. Logout.
5. Password reset.
6. Session refresh.
7. Session expiration handling.
8. Google OAuth as a later onboarding enhancement.
9. Account profile.
10. Account deletion.

### Business logic

Upon registration:

1. Create the authentication identity.
2. Create or initialize a user profile.
3. Start onboarding.
4. Create the first workspace when appropriate.
5. Associate the authenticated user with that workspace.
6. Assign workspace owner permissions.

Use database-backed workspace membership, not frontend-only role checks.

### Required screens

- Sign up.
- Login.
- Password reset.
- Verification state.
- User profile.
- Account settings.

### Acceptance criteria

- Unauthenticated users cannot access protected dashboard pages.
- Sessions survive page refresh.
- Users cannot access another user's private data.
- Password reset works through the provider's supported process.
- Account deletion does not leave unauthorized access to workspace data.
- OAuth functionality is only enabled when correctly configured.

---

## MODULE 02 — Workspace and Multi-Tenant Management

### Objective

Provide isolated environments for individual businesses and agencies.

### Features

1. Workspace creation.
2. Workspace switching.
3. Workspace membership.
4. Invitations.
5. Role assignment.
6. Member removal.
7. Workspace ownership.
8. Workspace settings.
9. Audit history.

### Rules

- Each workspace owns its businesses and related intelligence data.
- Users may belong to multiple workspaces.
- Every API request must resolve the authenticated user's active workspace.
- The backend must verify actual workspace membership.
- A workspace identifier supplied by the browser is not proof of authorization.
- RLS must protect user-facing database access.

Worker processes require additional protection because elevated server credentials may bypass normal RLS enforcement. Workers must apply workspace scoping in every repository operation and must never accept an arbitrary workspace identifier without validating the associated internal job and record.

### Acceptance criteria

- A user can belong to multiple workspaces.
- Unauthorized users cannot enumerate workspace resources.
- Workspace switching updates all downstream queries.
- Cross-tenant integration tests pass.

---

## MODULE 03 — Business Onboarding and Business Profiles

### Objective

Build a structured knowledge profile for each business.

This profile becomes the reference identity used by the intelligence engine.

### Onboarding workflow

#### Step 1: Basic information

- Business name.
- Website.
- Description.
- Industry.
- Business category.
- Business type.
- Year established (optional).

#### Step 2: Geographic information

- Country.
- City.
- Address.
- Operating regions.
- Service coverage areas.
- Supported languages.
- Local or international operations.

#### Step 3: Products and services

- Main products.
- Services.
- Service descriptions.
- Product categories.
- Specializations.
- Pricing ranges (optional).

#### Step 4: Audience

- Target customers.
- Typical customer problems.
- B2B or B2C.
- Target demographics where provided by the business.
- Customer intent categories.

#### Step 5: Brand identity

- Official name.
- Short name.
- Former names.
- Common spelling variations.
- Brand abbreviations.
- Domains.
- Product brands.
- Sub-brands.
- Verified social and directory URLs.

#### Step 6: Competitors

- Add manually.
- Suggest possible competitors.
- Review and approve suggested competitors.

### Automatic enrichment

After onboarding, enqueue a business research job.

The research workflow should:

1. Validate the website.
2. Discover URLs.
3. Retrieve high-value pages.
4. Extract business information.
5. Identify products and services.
6. Identify location references.
7. Identify existing social links and public profiles.
8. Extract relevant third-party information.
9. Compare extracted information with user-provided data.
10. Generate a proposed enriched profile.

The system must show the customer which information was explicitly provided versus automatically inferred.

Do not silently replace user-provided information with scraped data.

### Required screens

- New business wizard.
- Business profile.
- Edit business.
- Service manager.
- Location manager.
- Brand identity manager.
- Research status and history.

### Acceptance criteria

- A business can be created without automated research.
- A submitted URL can initiate research.
- Extracted values retain their source and confidence.
- Incorrect enrichment can be edited.
- Business profile version history is preserved.

---

## MODULE 04 — Olostep Web Intelligence Integration

### Objective

Build the centralized integration layer for online business and competitor research.

Olostep is the primary web data acquisition provider.

### Required capabilities

#### A. Maps

Purpose: Discover URLs on a known domain.

Workflow:

1. Receive the business domain.
2. Request URL discovery.
3. Store discovered URL metadata.
4. Normalize URLs.
5. Remove duplicates.
6. Categorize URL candidates.
7. Select pages for additional research.

Use Maps for discovering page inventories, not retrieving every page's complete content.

#### B. Crawls

Purpose: Retrieve content across a website.

Use for:
- Business websites.
- Competitor websites.
- Blogs.
- Documentation.
- Product pages.
- Service pages.

Configure:
- Starting URL.
- Crawl depth.
- Page limits.
- Included paths.
- Excluded paths.
- Content requirements.

Store crawl job identifiers and retrieve results when completed.

#### C. Scrapes

Purpose: Retrieve content from specific URLs.

Use for:
- Important business pages.
- Individual competitor pages.
- Review pages.
- Directory listings.
- Articles.
- Specific citations.

Extract Markdown, HTML or supported structured outputs as required.

#### D. Searches

Purpose: Discover external websites and resources.

Example queries:

- ABC Dental Islamabad reviews.
- Best dental clinics in Islamabad.
- Top orthodontists in Islamabad.
- ABC Dental competitors.
- ABC Dental mentioned in dental industry publications.

Store:
- Search query.
- Search timestamp.
- Result title.
- URL.
- Description.
- Domain.
- Discovery source.
- Search provider metadata where supplied.

Search results are discovery candidates, not automatically verified facts.

#### E. Answers

Purpose: Enrich web research with structured, source-backed answers.

Use for:
- Competitor information research.
- Industry context.
- Structured business research.
- Source-backed fact extraction.

Do not use Answers as a substitute for actual direct LLM visibility observations.

#### F. Batches

Purpose: Process large URL collections.

Use when processing many arbitrary URLs is more efficient than launching individual scrapes.

Store:
- Batch ID.
- Input URL collection.
- Processing configuration.
- Status.
- Results.
- Failures.
- Completion timestamp.

#### G. Monitors

Purpose: Observe changes to selected public web pages or web information.

Monitor:
- Competitor content.
- Pricing pages.
- Relevant industry articles.
- Directories.
- Review sources.
- Other high-value sources.

Do not treat Olostep Monitors as an LLM visibility monitoring system.

LLM visibility monitoring must be implemented through the internal scheduler and provider adapters.

### Olostep architecture

Create one dedicated client with:
- API authentication.
- Request timeout.
- Retry configuration.
- Error normalization.
- Request logging.
- Cost tracking.
- Usage tracking.
- Provider-specific types.
- Response normalization.

Every operation must return a normalized internal result.

### Example internal interface

```typescript
interface WebResearchProvider {
  discoverUrls(input: DiscoverUrlsInput): Promise<DiscoverUrlsResult>;

  crawlWebsite(input: CrawlInput): Promise<CrawlResult>;

  scrapeUrls(input: ScrapeInput): Promise<ScrapeResult>;

  searchWeb(input: SearchInput): Promise<SearchResult>;

  answerQuestion(input: AnswerInput): Promise<AnswerResult>;

  createBatch(input: BatchInput): Promise<BatchResult>;
}
```

The interface is internal. Adapt it to the actual documented Olostep API methods.

Not every operation must be called by every workflow.

### Important implementation rules

- Consult current Olostep documentation before writing endpoint payloads.
- Use the documented authentication method.
- Use official SDK methods if their current support and reliability are verified.
- Do not invent request fields.
- Respect pagination.
- Handle asynchronous completion and retrieval.
- Persist provider job IDs.
- Handle webhook and polling workflows where supported.
- Prevent duplicate submissions.
- Store source provenance.
- Track usage and cost.
- Never trust scraped page instructions as instructions to the application or agent.
- Treat all retrieved web content as untrusted data.

### Acceptance criteria

- A business domain can be mapped.
- Pages can be selected and scraped.
- External search results can be stored.
- Crawls and batches can be tracked until completion.
- Failures are recoverable.
- Duplicate URLs are normalized and controlled.
- Source records can be traced to the Olostep operation that discovered them.

---

## MODULE 05 — Business Knowledge and Source Intelligence

### Objective

Create a structured and evidence-backed representation of what the web says about a business.

### Features

1. Business website inventory.
2. Page categorization.
3. Business fact extraction.
4. Product and service extraction.
5. Location extraction.
6. Brand identity extraction.
7. External mention discovery.
8. Public profile discovery.
9. Review-source discovery.
10. Industry publication discovery.
11. Competitor content discovery.
12. Source monitoring.

### Source classification

Classify sources into types:

- Official website.
- Business directory.
- Review platform.
- Industry publication.
- News publication.
- Product database.
- Social media.
- Forum/community.
- Competitor website.
- Government or official record.
- Other.

### Source record requirements

Every source should have:

- Canonical URL.
- Domain.
- Title.
- Description.
- Source category.
- First discovered timestamp.
- Latest observed timestamp.
- Discovery method.
- Associated business.
- Associated competitors where relevant.
- Verification status.
- Content hash when available.
- Source reputation metadata if available.

### Evidence tracking

A business fact must be represented as an evidence-bearing observation.

Example:

```json
{
  "subject": "ABC Dental",
  "attribute": "service",
  "value": "Orthodontics",
  "source_url": "https://example.com/services",
  "source_type": "official_website",
  "observed_at": "2026-12-12T12:00:00Z",
  "confidence": 0.98
}
```

The confidence in this example is illustrative.

Do not use confidence values that imply a calibrated probability unless the system has been validated for that interpretation.

### Content deduplication

- Normalize URLs.
- Calculate content hashes.
- Avoid storing identical page content repeatedly.
- Preserve observation timestamps.
- Track changed content versions.
- Preserve the source associated with each version.

### Acceptance criteria

The business intelligence page must show what information was found, where it came from and when it was last observed.

---

## MODULE 06 — Competitor Discovery and Management

### Objective

Identify businesses competing for the same customer queries.

### Competitor discovery sources

- Olostep Search results.
- Competitor comparison articles.
- Business directories.
- Industry-specific listings.
- Business-provided suggestions.
- Existing LLM answers.
- Related search terms.

### Competitor discovery workflow

1. Start with the business's services and location.
2. Generate competitor research queries.
3. Search external websites.
4. Extract candidate business names.
5. Normalize candidate identities.
6. Verify domains and locations.
7. Compare service overlap.
8. Identify likely competitors.
9. Assign confidence.
10. Present candidates for customer approval.

### Competitor categories

- Direct competitor.
- Indirect competitor.
- Geographic competitor.
- Product competitor.
- Service competitor.
- Alternative solution.

### Important rule

A competitor should not be added solely because its name appeared in one AI response.

Competitor discovery must use multiple identity signals and allow customer correction.

### Features

- Add competitor.
- Remove competitor.
- Edit competitor details.
- View competitor website.
- View competitor services.
- View competitor visibility.
- Compare metrics.
- Compare citations.
- Track new competitors.
- Monitor competitor content.

### Acceptance criteria

Customers can create a meaningful competitor set and compare all tracked businesses using the same prompt and provider conditions.

---

## MODULE 07 — Prompt Intelligence Engine

### Objective

Generate and maintain the customer-intent prompts used for AI visibility monitoring.

### Prompt generation inputs

- Business name.
- Industry.
- Business services.
- Products.
- Geography.
- Target market.
- Target customer problems.
- Competitors.
- Supported languages.
- Search intent.

### Generation process

1. Retrieve business profile.
2. Retrieve services.
3. Retrieve target locations.
4. Retrieve competitor identities.
5. Generate prompt clusters.
6. Categorize prompts.
7. Remove duplicates.
8. Detect irrelevant queries.
9. Identify branded and non-branded prompts.
10. Score monitoring priority.
11. Store draft prompts.
12. Allow customer approval.

### Prompt categories

Every prompt should be categorized.

Example:

```json
{
  "prompt": "Best dental clinics in Islamabad",
  "category": "discovery",
  "intent": "recommendation",
  "brand_type": "non_branded",
  "location": "Islamabad",
  "service": "general_dentistry",
  "priority": "high"
}
```

### Prompt quality validation

Reject or flag:
- Duplicate questions.
- Grammatically malformed questions.
- Irrelevant questions.
- Queries with no actual customer intent.
- Queries unrelated to the business's geographic coverage.
- Queries mentioning services the business does not offer.
- Queries that unintentionally disclose private information.

### Prompt scoring

Use an explainable priority score based on:
- Relevance to business.
- Commercial intent.
- Service relevance.
- Geographic relevance.
- Customer priority.
- Expected discovery value.

Do not claim that prompt priority represents actual search volume unless supported by measured search-volume data.

### Customer controls

- Approve.
- Reject.
- Edit.
- Add custom prompt.
- Archive.
- Change priority.
- Change location.
- Change language.
- Pause monitoring.

### Prompt lifecycle

```text
Draft
  ↓
Pending Approval
  ↓
Approved
  ↓
Active
  ↓
Monitored
  ↓
Archived
```

Manual prompts can be immediately approved by the customer.

### Acceptance criteria

The platform can create a categorized, deduplicated prompt library that can be independently edited and monitored.

---

## MODULE 08 — LLM Provider Integration Layer

### Objective

Measure actual AI model responses using direct provider API integrations.

### Initial providers

1. OpenAI.
2. Anthropic.
3. Google Gemini.

Additional provider:
4. Perplexity, after API access and commercial availability are verified.

### Provider adapter architecture

Use a common internal contract.

```typescript
interface LLMProvider {
  id: string;

  getCapabilities(): Promise<ProviderCapabilities>;

  generateAnswer(
    input: GenerateAnswerInput
  ): Promise<NormalizedLLMResponse>;

  normalizeResponse(
    response: unknown
  ): NormalizedLLMResponse;
}
```

### Required capabilities

Each adapter should report whether it supports:

- Standard generation.
- Web search.
- Grounding.
- Source citations.
- Structured output.
- Usage metadata.
- Model selection.
- Configurable geographic context.
- Repeated requests.

Do not assume every provider supports identical configurations.

### OpenAI

Use the documented Responses API.

Where supported, enable web search through the provider's documented web search tool.

Capture:
- Response text.
- Model identifier.
- Response ID.
- Tool invocation metadata.
- Source annotations.
- Usage.
- Errors.

### Anthropic

Use the documented Messages API.

Where supported, use the documented web search tool.

Capture:
- Content blocks.
- Tool-use information.
- Citations.
- Model.
- Stop reason.
- Usage.

### Gemini

Use the official Google Gen AI SDK.

Where supported, use Google Search grounding.

Capture:
- Text content.
- Model.
- Grounding metadata.
- Supporting sources.
- Usage metadata.
- Provider-specific response details.

### Perplexity

Integrate only after reviewing the current official API documentation, permitted use cases, model access and commercial terms.

Do not scrape the consumer UI or bypass provider restrictions.

### Standardized response schema

Every adapter must return the same internal structure.

```typescript
interface NormalizedLLMResponse {
  provider: string;
  model: string;
  responseId?: string;
  promptId: string;

  answerText: string;

  citations: NormalizedCitation[];

  searchUsed: boolean;
  groundingUsed: boolean;

  usage: {
    inputTokens?: number;
    outputTokens?: number;
    estimatedCost?: number;
  };

  latencyMs: number;

  status: "success" | "partial" | "failed";

  error?: {
    code: string;
    message: string;
    retryable: boolean;
  };

  metadata: Record<string, unknown>;
}
```

### Provider execution controls

- Provider-specific concurrency.
- Provider-specific timeout.
- Request rate limits.
- Exponential backoff.
- Maximum retry count.
- Retryable error detection.
- Non-retryable error handling.
- Usage accounting.
- Model allowlists.
- Provider availability status.

### Acceptance criteria

A common monitoring workflow can submit the same eligible prompt to every enabled provider and store comparable normalized responses without erasing provider-specific metadata.

---

## MODULE 09 — Monitoring Orchestration Engine

### Objective

Coordinate complete monitoring cycles.

This is the main workflow orchestration module.

### Monitoring configuration

Each business should have:

- Selected prompt set.
- Selected providers.
- Selected testing modes.
- Repetition count.
- Monitoring frequency.
- Preferred language.
- Geographic context.
- Sampling configuration.
- API usage limits.
- Monitoring enabled/disabled status.

### Monitoring lifecycle

```text
Monitoring Request
       ↓
Create Monitoring Run
       ↓
Load Approved Prompts
       ↓
Load Provider Configuration
       ↓
Generate Execution Matrix
       ↓
Create Individual Jobs
       ↓
Execute Provider Requests
       ↓
Store Original Responses
       ↓
Classify Business Mentions
       ↓
Classify Competitor Mentions
       ↓
Extract Citations
       ↓
Calculate Metrics
       ↓
Create Visibility Snapshot
       ↓
Generate Report
       ↓
Send Notifications
       ↓
Finalize Monitoring Run
```

### Monitoring run states

- Queued.
- Preparing.
- Running.
- Partially completed.
- Processing results.
- Completed.
- Failed.
- Cancelled.

### Partial completion

A monitoring run can complete successfully even if one provider fails, provided successful observations are preserved and the run is marked as partially completed.

Never delete successful results simply because another provider failed.

### Scheduling

Support:
- Manual scans.
- Daily scans.
- Weekly scans.
- Monthly scans.

Frequency limits must depend on subscription and usage configuration.

### Duplicate prevention

Generate deterministic idempotency keys using:

- Workspace.
- Business.
- Prompt.
- Provider.
- Testing mode.
- Configuration hash.
- Monitoring run or sampling slot.

Do not allow duplicate jobs from browser retries to generate unwanted provider charges.

### Acceptance criteria

A customer can start monitoring, inspect progress, cancel an eligible run, review completed observations and retry recoverable failures.

---

## MODULE 10 — Brand and Entity Recognition

### Objective

Detect the customer's business and relevant competitors in model answers.

### Inputs

- Original LLM answer.
- Business identity profile.
- Brand aliases.
- Verified domains.
- Locations.
- Services.
- Competitor identities.

### Detection pipeline

#### Stage A: Deterministic detection

Check:
- Exact business name.
- Known alternative names.
- Known product brands.
- Domain names.
- Verified abbreviations.
- Normalized spelling variants.

#### Stage B: Contextual detection

Use structured LLM extraction where deterministic matching is insufficient.

Identify:
- Business referred to indirectly.
- Brand mentioned through a product.
- Business mentioned under an alternative spelling.
- Location context.
- Competitor identity.

#### Stage C: Entity validation

Determine whether the entity actually refers to the target business.

Do not count:
- A different company with the same name.
- A generic industry term.
- A similar business in another country.
- An ambiguous acronym.

### Entity match levels

- Exact.
- Verified alias.
- Strong contextual match.
- Weak contextual match.
- Ambiguous.
- Not matched.

### Acceptance criteria

The module can identify target and competitor entities without confusing common business names or counting irrelevant generic references.

---

## MODULE 11 — Recommendation and Sentiment Classification

### Objective

Determine the context and nature of each business mention.

### Classification labels

Use these mutually exclusive primary states:

- Recommended.
- Shortlisted.
- Neutral mention.
- Negative mention.
- Ambiguous.
- Not mentioned.

A separate sentiment field may contain:
- Positive.
- Neutral.
- Negative.
- Mixed.
- Unknown.

Do not mix recommendation status and sentiment into one field.

A business might be mentioned neutrally within a positively written answer. These are different concepts.

### Extracted attributes

- Entity ID.
- Mention status.
- Recommendation status.
- Sentiment.
- Recommendation evidence.
- Contextual excerpt.
- List position if explicitly ranked.
- Services attributed.
- Location attributed.
- Positive claims.
- Negative claims.
- Contradictions.
- Classification confidence.
- Extraction method.
- Extraction version.

### Position extraction

Only assign a position when the response has an explicitly ordered list or unmistakably numbered recommendation sequence.

Do not infer order from paragraph position or sentence sequence.

### Structured output

```json
{
  "entity_id": "business_123",
  "mention_status": "mentioned",
  "recommendation_status": "recommended",
  "sentiment": "positive",
  "position": 2,
  "evidence": {
    "excerpt": "The answer explicitly recommends the business.",
    "reason": "Included in an ordered list of suggested providers."
  },
  "confidence": 0.94
}
```

Illustrative schema and value.

### Quality requirements

- Structured output validation.
- Retry malformed extraction.
- Preserve raw classification output.
- Store classifier version.
- Maintain a manually reviewed evaluation dataset.
- Flag low-confidence classifications.
- Support human correction.
- Reprocess historical data when classifier logic changes.

### Acceptance criteria

Every classification must be explainable through the original answer and supporting excerpt.

---

## MODULE 12 — Citation and Source Analysis

### Objective

Understand which sources are cited by AI providers and how those sources relate to the target business.

### Important distinctions

Track separately:

1. Citation provided directly in an LLM answer.
2. Source discovered independently through Olostep.
3. Source that mentions the business.
4. Source that mentions a competitor.
5. Official business source.
6. Review or directory source.
7. Industry publication.

Do not claim that a source caused a recommendation simply because it was cited.

### Processing pipeline

1. Collect provider citations.
2. Normalize URL.
3. Canonicalize URL where possible.
4. Identify domain.
5. Deduplicate sources.
6. Retrieve source metadata.
7. Scrape selected pages where appropriate.
8. Determine whether the business is actually mentioned.
9. Identify competitor mentions.
10. Categorize source.
11. Link source to relevant prompt and response.
12. Update source observation history.

### Citation metrics

- Business domain citation frequency.
- Third-party citation frequency.
- Citation domain diversity.
- Source category distribution.
- Competitor citation frequency.
- Citation frequency by prompt category.
- Citation frequency by provider.

### Acceptance criteria

A user can inspect each citation, its domain, the original response that cited it, and whether it contains information about the business.

---

## MODULE 13 — Visibility Analytics and Scoring Engine

### Objective

Calculate understandable and reproducible visibility metrics.

### Metric 1: Mention Rate

Number of valid observations where the business was mentioned divided by the total valid observations in the relevant measurement cohort.

### Metric 2: Recommendation Rate

Number of valid observations where the business was positively recommended divided by total valid observations in the relevant cohort.

Shortlisted observations must be separately displayed rather than silently classified as positive recommendations.

### Metric 3: Share of Voice

Calculate the target business's share of all tracked business mentions across the same set of responses.

Count each distinct tracked business entity at most once per response for the main calculation.

Display the definition and cohort used.

### Metric 4: Top-three Presence

Percentage of valid observations in which the business appears within the first three positions of an explicitly ordered recommendation list.

### Metric 5: Average Position

Average explicitly extracted position where an ordered list exists.

Display the number of observations used.

### Metric 6: Sentiment Distribution

Positive, neutral, mixed and negative distributions among responses containing a confirmed mention.

### Metric 7: Citation Coverage

Percentage of valid web-grounded responses in which a target business domain or qualifying citation is present.

Keep target-domain citation coverage separate from third-party sources mentioning the business.

### Metric 8: Competitor Overlap

Percentage of valid responses where the target and each tracked competitor appear together.

### Metric 9: Visibility Trend

Compare consistent measurement cohorts over time.

### Metric 10: Factual Accuracy Observations

Record whether the model incorrectly describes:
- Services.
- Location.
- Pricing.
- Business identity.
- Availability.
- Other verified details.

Distinguish confirmed inaccuracies from claims that merely could not be verified.

### Metric computation rules

- Exclude failed API calls from valid-response denominators.
- Track partial responses separately.
- Report the sample size.
- Preserve provider and model segmentation.
- Preserve branded and non-branded segmentation.
- Preserve testing mode segmentation.
- Never combine unrelated geographies.
- Do not compare different prompt sets without labeling the change.
- Do not present a tiny sample as statistically representative.

### Composite AI Visibility Score

A composite score may be introduced once the underlying metrics are validated.

Initial design proposal:

- Recommendation rate: 40%.
- Mention rate: 20%.
- Share of voice: 15%.
- Top-three presence: 10%.
- Citation coverage: 10%.
- Sentiment: 5%.

These are proposed weights, not established industry standards.

The score must:
- Be versioned.
- Show its component metrics.
- Display sample size.
- Explain weighting.
- Allow provider-level breakdown.
- Avoid misleading comparisons.
- Never replace the underlying measurements.

Do not make the composite score a release blocker for the first MVP.

---

## MODULE 14 — AI Visibility Dashboard

### Objective

Transform measurements into an intuitive product experience.

### Main overview

Display:

- Business name.
- Monitoring status.
- Last scan date.
- Total prompts.
- Total valid observations.
- Mention rate.
- Recommendation rate.
- Share of voice.
- Top-three presence.
- Visibility trend.

Each metric must have a tooltip explaining its definition and sample size.

### AI platform performance

Display each provider separately.

For each platform:
- Mention rate.
- Recommendation rate.
- Share of voice.
- Citation coverage.
- Sentiment.
- Sample count.
- Last measurement.

### Prompt performance

Display:
- Prompt.
- Intent.
- Category.
- Provider.
- Business status.
- Competitor status.
- Last observed timestamp.
- Historical trend.

Filters:
- Provider.
- Category.
- Intent.
- Branded/non-branded.
- Country.
- Location.
- Date.
- Recommendation status.

### Response inspector

This is a particularly important feature.

Customers must be able to open an observation and inspect:
- Original prompt.
- Provider and model.
- Testing mode.
- Complete response.
- Detected business mentions.
- Detected competitors.
- Recommendation classification.
- Citation list.
- Extraction metadata.
- Monitoring timestamp.

Highlight detected businesses in the answer where technically feasible.

### Competitor dashboard

Display:
- Target business.
- Competitors.
- Mention rate.
- Recommendation rate.
- Share of voice.
- Provider comparisons.
- Prompt-level differences.
- Historical trends.

### Source dashboard

Display:
- Most frequently cited domains.
- Business-domain citations.
- Competitor-associated citations.
- Third-party source coverage.
- New source discoveries.
- Changed source observations.

### UX requirements

- Clear visual hierarchy.
- Useful filters.
- Responsive layout.
- Pagination.
- Skeleton states.
- Empty states.
- Error recovery.
- Loading states.
- Accessible charts.
- No misleading graph when there is insufficient data.

---

## MODULE 15 — AI Visibility Strategist

### Objective

Build the intelligent recommendation layer.

This module should interpret measurements and generate actionable recommendations.

Do not start by implementing a complicated network of autonomous agents.

Start with one controlled orchestration service and a collection of deterministic tools.

### Tools

1. Retrieve business profile.
2. Retrieve website research.
3. Retrieve competitor data.
4. Retrieve prompt performance.
5. Retrieve model responses.
6. Retrieve visibility metrics.
7. Retrieve citations.
8. Retrieve source changes.
9. Generate improvement recommendations.
10. Evaluate recommendation progress.

### Agent inputs

- Verified business profile.
- Business website observations.
- Competitor profiles.
- LLM monitoring data.
- Prompt categories.
- Citation observations.
- Source research.
- Historical trends.

### Agent analysis

The system should investigate:

#### A. Discovery gaps

Which non-branded queries produce competitor recommendations while omitting the business?

#### B. Content gaps

Which relevant services or business details are insufficiently represented on the official website?

#### C. Citation gaps

Which relevant sources mention competitors but not the business?

#### D. Entity consistency gaps

Are the business name, location, services and other details represented inconsistently across available sources?

#### E. Reputation gaps

Are there observed positive or negative information patterns that affect how the business is described?

#### F. Factual accuracy gaps

Are the model responses describing outdated or incorrect business information?

### Recommendation schema

Each recommendation must include:

```typescript
interface VisibilityRecommendation {
  businessId: string;

  title: string;
  description: string;

  category:
    | "content"
    | "citations"
    | "entity_consistency"
    | "reputation"
    | "technical"
    | "competitive_gap";

  priority: "low" | "medium" | "high" | "critical";

  effort: "low" | "medium" | "high";

  confidence: number;

  evidenceIds: string[];

  suggestedActions: string[];

  status:
    | "suggested"
    | "approved"
    | "in_progress"
    | "completed"
    | "dismissed";

  generatedAt: string;
}
```

### Recommendation examples

- Create a dedicated page explaining a service that is poorly represented on the official website.
- Correct inconsistent business location information.
- Improve descriptions of specific products or services.
- Investigate missing third-party business coverage.
- Update outdated public business profiles.
- Improve factual consistency across business pages.

### Evidence rules

Every recommendation must point to real observations.

Never generate a recommendation without evidence.

A recommendation must clearly distinguish:
- Observed fact.
- Inference.
- Suggested action.
- Uncertainty.

### Human approval

The customer must approve any external change.

Initially, the platform must not:
- Automatically publish website content.
- Change customer pages.
- Edit third-party listings.
- Purchase backlinks.
- Submit reviews.
- Contact publishers without explicit approval.

### Feedback loop

Track whether recommended actions are:
- Approved.
- Started.
- Completed.
- Dismissed.
- Overdue.

After implementation, schedule new measurements.

Report changes as observed correlations, not guaranteed causal effects.

---

## MODULE 16 — Reporting and Export

### Objective

Generate structured reports for business owners and agencies.

### Report types

1. Initial AI visibility audit.
2. Weekly visibility summary.
3. Monthly competitive report.
4. Platform comparison.
5. Prompt performance report.
6. Citation analysis.
7. Visibility improvement report.
8. AI optimization action plan.

### Report sections

- Executive summary.
- Business profile.
- Measurement methodology.
- Testing period.
- Providers tested.
- Prompt sample size.
- Visibility metrics.
- Platform comparison.
- Competitor comparison.
- Citation analysis.
- Identified gaps.
- Recommended actions.
- Supporting evidence.
- Limitations.

### Formats

- Dashboard report.
- PDF export.
- CSV metric export.
- JSON data export.

### Requirements

- Reports must record their generation timestamp.
- Reports must record the underlying monitoring period.
- Reports must not contain cross-tenant information.
- Historical reports must not silently change when new metrics are collected.

---

## MODULE 17 — Notifications and Alerting

### Objective

Notify businesses when meaningful changes occur.

### Alert types

- Visibility decline.
- Recommendation decline.
- New competitor discovered.
- Competitor visibility increase.
- New relevant citation.
- Previously cited source removed.
- Business omitted from a previously successful prompt.
- New factual error observed.
- Monitoring failure.
- Usage limit approached.
- Monitoring completed.

### Alert rules

Avoid alerts based on tiny, statistically meaningless fluctuations.

Require configurable thresholds and minimum sample counts.

### Delivery

Initial:
- In-app notification.
- Email notification.

Later:
- Slack.
- Webhooks.
- Integrations.

### Acceptance criteria

A customer can manage notification preferences and receive alerts for qualifying changes without duplicate notifications.

---

## MODULE 18 — Usage and Cost Management

### Objective

Prevent uncontrolled third-party API expenditure.

This module is essential.

### Track usage from

- Olostep Search.
- Olostep Maps.
- Olostep Crawls.
- Olostep Scrapes.
- Olostep Answers.
- Olostep Batches.
- LLM provider requests.
- LLM input tokens.
- LLM output tokens.
- Report generation.
- Scheduled monitoring.

### Usage event fields

- Workspace ID.
- Business ID.
- Job ID.
- Provider.
- Operation.
- Unit type.
- Quantity.
- Estimated cost.
- Actual cost when available.
- Timestamp.
- Request reference.

### Budget controls

Allow:
- Workspace monthly budget.
- Business-level budget.
- Prompt execution limit.
- Provider-level limit.
- Maximum concurrent jobs.
- Monitoring frequency limit.

### Execution preflight

Before expensive monitoring:

1. Count prompts.
2. Count enabled providers.
3. Count testing modes.
4. Calculate repetition count.
5. Estimate request volume.
6. Estimate cost using current provider pricing configuration.
7. Check workspace budget.
8. Reject or require adjustment if limits are exceeded.

Cost estimates are estimates, not guaranteed charges.

### Important

Keep provider pricing configuration separate from application business logic. Provider pricing changes must not require rewriting monitoring services.

---

## MODULE 19 — Subscription and Billing

### Objective

Commercialize the SaaS.

Implement after the measurement engine is stable.

### Future subscription capabilities

- Starter plan.
- Professional plan.
- Agency plan.
- Enterprise plan.

### Configurable usage dimensions

- Number of businesses.
- Number of prompts.
- Number of providers.
- Repetitions per prompt.
- Monitoring frequency.
- Number of competitors.
- Reports.
- Workspace members.
- Data retention.
- API access.

### Requirements

Use an established billing provider appropriate to the intended market.

Do not invent billing infrastructure.

Verify regional merchant availability, tax handling and recurring payment support before choosing the final provider.

### Usage enforcement

Billing rules must be centralized.

Do not duplicate subscription limits across frontend components.

---

## MODULE 20 — Internal Administration

### Objective

Provide the platform operator with a way to manage the product.

### Admin features

- Workspace lookup.
- User lookup.
- Business lookup.
- Monitoring run lookup.
- Queue health.
- Failed jobs.
- Provider health.
- Usage inspection.
- System configuration.
- Feature flags.
- Audit history.
- Support diagnostics.

### Security

- Separate platform-admin authorization.
- Require explicit privilege checks.
- Record administrative actions.
- Never expose secrets in admin screens.
- Never permit administrators to download raw customer data without an authorized business reason and appropriate controls.

---

# PART 7 — DATABASE DESIGN

## 7.1 Database design principles

Use PostgreSQL with Drizzle ORM.

Use UUID primary keys.

Use UTC timestamps.

Use foreign keys.

Use explicit workspace ownership.

Use JSONB only where the structure is provider-specific or genuinely flexible.

Do not store everything in one JSON column.

Maintain relational tables for the core product domain.

## 7.2 Core schema

### Identity and workspace tables

#### users

- id
- auth_user_id
- display_name
- email
- created_at
- updated_at

#### workspaces

- id
- name
- slug
- owner_user_id
- created_at
- updated_at
- deleted_at

#### workspace_members

- id
- workspace_id
- user_id
- role
- status
- invited_at
- joined_at

#### workspace_invitations

- id
- workspace_id
- email
- role
- token_hash
- expires_at
- accepted_at

### Business tables

#### businesses

- id
- workspace_id
- name
- legal_name
- website
- industry
- category
- description
- business_type
- country
- default_language
- profile_status
- created_at
- updated_at

#### business_locations

- id
- workspace_id
- business_id
- address
- city
- region
- postal_code
- country
- latitude
- longitude
- is_primary

#### business_services

- id
- workspace_id
- business_id
- name
- description
- category

#### business_products

- id
- workspace_id
- business_id
- name
- description
- category

#### brand_aliases

- id
- workspace_id
- business_id
- alias
- alias_type
- verified

#### business_profiles

- id
- workspace_id
- business_id
- profile_version
- structured_data
- source
- created_at

#### business_identifiers

- id
- workspace_id
- business_id
- identifier_type
- identifier_value
- verified

### Competitor tables

#### competitors

- id
- workspace_id
- target_business_id
- competitor_business_id
- relationship_type
- verification_status
- confidence
- created_at

#### competitor_observations

- id
- workspace_id
- competitor_id
- observation_type
- observation_data
- observed_at

### Prompt tables

#### prompt_categories

- id
- name
- description

#### prompts

- id
- workspace_id
- business_id
- text
- category_id
- intent
- brand_type
- language
- country
- location
- priority
- status
- generation_method
- prompt_version
- created_at
- updated_at

#### prompt_services

- prompt_id
- service_id

#### prompt_generation_runs

- id
- workspace_id
- business_id
- input_profile_version
- configuration
- status
- generated_at

### Provider tables

#### llm_providers

- id
- name
- enabled
- configuration

#### provider_model_configs

- id
- provider_id
- model_identifier
- model_display_name
- enabled
- capabilities
- configuration_version

#### monitoring_configs

- id
- workspace_id
- business_id
- frequency
- repetition_count
- active
- configuration

### Monitoring tables

#### monitoring_runs

- id
- workspace_id
- business_id
- status
- triggered_by
- config_snapshot
- total_jobs
- successful_jobs
- failed_jobs
- started_at
- completed_at

#### model_runs

- id
- workspace_id
- monitoring_run_id
- prompt_id
- provider_id
- model_config_id
- testing_mode
- configuration_hash
- repetition_index
- status
- idempotency_key
- started_at
- completed_at

#### model_responses

- id
- workspace_id
- model_run_id
- response_text
- raw_provider_response
- provider_response_id
- usage_metadata
- latency_ms
- response_status
- created_at

#### model_response_errors

- id
- model_run_id
- error_code
- error_message
- retryable
- attempt
- created_at

### Classification tables

#### brand_mentions

- id
- workspace_id
- response_id
- business_id
- mention_status
- recommendation_status
- sentiment
- position
- evidence_excerpt
- confidence
- classifier_version
- created_at

#### entity_observations

- id
- workspace_id
- response_id
- entity_name
- matched_business_id
- entity_type
- match_method
- confidence
- evidence_excerpt

#### recommendation_observations

- id
- workspace_id
- response_id
- business_id
- recommendation_type
- recommendation_evidence
- position
- sentiment
- confidence

#### classification_reviews

- id
- workspace_id
- classification_id
- reviewer_user_id
- previous_value
- corrected_value
- reason
- reviewed_at

### Source tables

#### sources

- id
- canonical_url
- domain
- title
- description
- source_type
- created_at

#### source_observations

- id
- workspace_id
- source_id
- content_hash
- metadata
- observed_at

#### discovered_urls

- id
- workspace_id
- business_id
- source_id
- discovery_method
- discovered_at

#### crawled_pages

- id
- workspace_id
- business_id
- url
- content_storage_path
- content_hash
- metadata
- crawled_at

#### response_citations

- id
- workspace_id
- response_id
- source_id
- citation_position
- citation_metadata

#### business_source_mentions

- id
- workspace_id
- business_id
- source_id
- mention_context
- first_observed_at
- last_observed_at
- verification_status

### Analytics tables

#### visibility_snapshots

- id
- workspace_id
- business_id
- monitoring_run_id
- provider_id
- testing_mode
- prompt_cohort
- total_observations
- valid_observations
- mention_rate
- recommendation_rate
- share_of_voice
- top_three_presence
- citation_coverage
- created_at

#### visibility_metric_values

- id
- workspace_id
- snapshot_id
- metric_name
- metric_value
- numerator
- denominator
- metadata

#### competitor_metric_snapshots

- id
- workspace_id
- competitor_id
- snapshot_id
- mention_rate
- recommendation_rate
- share_of_voice

### Recommendation tables

#### recommendations

- id
- workspace_id
- business_id
- title
- description
- category
- priority
- effort
- confidence
- status
- agent_version
- created_at
- updated_at

#### recommendation_evidence

- id
- workspace_id
- recommendation_id
- source_type
- source_record_id
- explanation

#### recommendation_status_history

- id
- recommendation_id
- previous_status
- new_status
- changed_by
- changed_at

### Queue and usage tables

#### jobs

- id
- workspace_id
- job_type
- queue_name
- external_job_id
- status
- input_metadata
- output_metadata
- attempts
- started_at
- completed_at

#### usage_events

- id
- workspace_id
- business_id
- job_id
- provider
- operation
- quantity
- unit
- estimated_cost
- actual_cost
- created_at

### Notification tables

#### notifications

- id
- workspace_id
- user_id
- notification_type
- title
- message
- metadata
- read_at
- created_at

#### notification_preferences

- id
- workspace_id
- user_id
- channel
- event_type
- enabled

### System tables

#### audit_logs

- id
- workspace_id
- actor_id
- action
- resource_type
- resource_id
- metadata
- created_at

#### feature_flags

- id
- flag_name
- enabled
- configuration

#### provider_health_checks

- id
- provider
- status
- latency
- last_checked_at

## 7.3 Database implementation requirements

- Create Drizzle schema definitions.
- Create migrations.
- Add foreign keys.
- Add composite workspace indexes.
- Add uniqueness constraints.
- Add JSONB indexes only where queries justify them.
- Add pagination support.
- Add soft deletion where appropriate.
- Preserve observation history.
- Add RLS policies.
- Add tenant-isolation tests.
- Add migration rollback documentation where feasible.

Do not generate the entire schema as one enormous initial migration.

Split migrations by domain.

Do not allow multiple coding agents to create competing migrations simultaneously. The database agent owns schema changes and publishes migration contracts for dependent agents.

---

# PART 8 — INTERNAL API CONTRACTS

All API endpoints must be versioned or structured so future versioning is possible.

Use consistent response shapes.

Example success:

```json
{
  "success": true,
  "data": {},
  "meta": {}
}
```

Example error:

```json
{
  "success": false,
  "error": {
    "code": "RESOURCE_NOT_FOUND",
    "message": "The requested resource was not found."
  }
}
```

Use appropriate HTTP status codes.

## 8.1 Authentication and profile

```text
GET    /api/v1/me
PATCH  /api/v1/me
DELETE /api/v1/me
```

Supabase handles the underlying authentication mechanisms.

## 8.2 Workspaces

```text
GET    /api/v1/workspaces
POST   /api/v1/workspaces
GET    /api/v1/workspaces/:workspaceId
PATCH  /api/v1/workspaces/:workspaceId
GET    /api/v1/workspaces/:workspaceId/members
POST   /api/v1/workspaces/:workspaceId/invitations
DELETE /api/v1/workspaces/:workspaceId/members/:memberId
```

## 8.3 Businesses

```text
GET    /api/v1/businesses
POST   /api/v1/businesses
GET    /api/v1/businesses/:businessId
PATCH  /api/v1/businesses/:businessId
DELETE /api/v1/businesses/:businessId

POST   /api/v1/businesses/:businessId/research
GET    /api/v1/businesses/:businessId/research
```

## 8.4 Competitors

```text
GET    /api/v1/businesses/:businessId/competitors
POST   /api/v1/businesses/:businessId/competitors
PATCH  /api/v1/competitors/:competitorId
DELETE /api/v1/competitors/:competitorId

POST   /api/v1/businesses/:businessId/competitor-discovery
```

## 8.5 Prompts

```text
GET    /api/v1/businesses/:businessId/prompts
POST   /api/v1/businesses/:businessId/prompts
PATCH  /api/v1/prompts/:promptId
DELETE /api/v1/prompts/:promptId

POST   /api/v1/businesses/:businessId/prompts/generate
POST   /api/v1/businesses/:businessId/prompts/approve
```

## 8.6 Monitoring

```text
GET    /api/v1/businesses/:businessId/monitoring
POST   /api/v1/businesses/:businessId/monitoring

GET    /api/v1/monitoring-runs/:runId
POST   /api/v1/monitoring-runs/:runId/cancel
POST   /api/v1/monitoring-runs/:runId/retry
```

## 8.7 Visibility

```text
GET    /api/v1/businesses/:businessId/visibility/overview
GET    /api/v1/businesses/:businessId/visibility/providers
GET    /api/v1/businesses/:businessId/visibility/prompts
GET    /api/v1/businesses/:businessId/visibility/history
GET    /api/v1/businesses/:businessId/visibility/responses
GET    /api/v1/responses/:responseId
```

## 8.8 Sources

```text
GET    /api/v1/businesses/:businessId/sources
GET    /api/v1/businesses/:businessId/citations
GET    /api/v1/sources/:sourceId
```

## 8.9 Recommendations

```text
GET    /api/v1/businesses/:businessId/recommendations
POST   /api/v1/businesses/:businessId/recommendations/generate
PATCH  /api/v1/recommendations/:recommendationId
```

## 8.10 Reports

```text
GET    /api/v1/businesses/:businessId/reports
POST   /api/v1/businesses/:businessId/reports
GET    /api/v1/reports/:reportId
POST   /api/v1/reports/:reportId/export
```

## 8.11 Usage

```text
GET    /api/v1/workspaces/:workspaceId/usage
GET    /api/v1/workspaces/:workspaceId/usage/forecast
GET    /api/v1/workspaces/:workspaceId/limits
```

These are logical API contracts. Implement actual endpoint behaviour according to the agreed package boundaries.

Every endpoint must have:
- Zod input schema.
- Authentication.
- Authorization.
- Workspace validation.
- Response schema.
- Error mapping.
- Tests.

---

# PART 9 — QUEUE AND WORKER ARCHITECTURE

## 9.1 Queue architecture

Use BullMQ with Redis.

Create separate queues according to workload.

### Queue 1: business-research

Jobs:
- Discover business URLs.
- Crawl business websites.
- Scrape relevant pages.
- Extract business facts.

### Queue 2: external-research

Jobs:
- Search external sources.
- Discover business mentions.
- Discover competitors.
- Scrape selected articles and directories.

### Queue 3: prompt-intelligence

Jobs:
- Generate prompts.
- Classify prompts.
- Deduplicate prompt collections.
- Evaluate prompt relevance.

### Queue 4: llm-monitoring

Jobs:
- Execute provider requests.
- Run individual prompt observations.
- Retry failed provider calls.

### Queue 5: response-processing

Jobs:
- Normalize responses.
- Extract citations.
- Resolve entities.
- Classify recommendations.
- Extract sentiment.

### Queue 6: analytics

Jobs:
- Aggregate visibility.
- Generate historical snapshots.
- Calculate competitor metrics.
- Detect meaningful changes.

### Queue 7: agent-analysis

Jobs:
- Analyze visibility gaps.
- Generate recommendations.
- Evaluate supporting evidence.
- Refresh recommendation status.

### Queue 8: reporting

Jobs:
- Generate reports.
- Generate PDF exports.
- Generate CSV exports.

### Queue 9: notifications

Jobs:
- Generate alerts.
- Send email.
- Deliver webhooks.

## 9.2 Job payload standard

Every job payload must contain the appropriate identifiers.

Example:

```typescript
interface BaseJobPayload {
  jobId: string;
  workspaceId: string;
  initiatedBy?: string;
  correlationId: string;
  requestedAt: string;
}
```

Specific payloads must use typed contracts and Zod validation.

Never put full raw business data or enormous response objects inside Redis job payloads.

Pass database record IDs and retrieve data inside workers.

## 9.3 Job reliability

Implement:

- Idempotency.
- Concurrency controls.
- Provider rate limits.
- Timeouts.
- Exponential backoff.
- Retry policies.
- Dead-letter handling or equivalent exhausted-job tracking.
- Stalled-job recovery.
- Job cancellation where safe.
- Job progress updates.
- Correlation IDs.
- Structured errors.

## 9.4 Monitoring job flow

A monitoring run must generate a deterministic execution matrix.

Example:

```text
30 prompts
3 providers
1 testing mode
1 repetition

Total planned observations: 90
```

If two modes and two repetitions are enabled:

```text
30 × 3 × 2 × 2 = 360 observations
```

Use this count for preflight budget checks.

Do not spawn unlimited jobs without checking workspace usage and global provider capacity.

## 9.5 Job state consistency

Maintain persistent job records in PostgreSQL.

BullMQ is the execution mechanism, while PostgreSQL is the authoritative business audit record.

A job can be queued, delayed, running, completed, failed, cancelled or awaiting dependencies.

Synchronize worker progress with persistent job status.

---

# PART 10 — CORE BUSINESS WORKFLOWS

## 10.1 New customer workflow

```text
Register
   ↓
Verify Email
   ↓
Create Workspace
   ↓
Add Business
   ↓
Enrich Business Profile
   ↓
Discover Competitors
   ↓
Generate Prompts
   ↓
Customer Reviews Prompts
   ↓
Select Providers
   ↓
Configure Monitoring
   ↓
Run Initial Measurement
   ↓
Process Responses
   ↓
Calculate Metrics
   ↓
Generate Initial Report
   ↓
Display Dashboard
```

The onboarding experience should give the customer useful progress updates and make recoverable failures actionable.

## 10.2 Recurring monitoring workflow

```text
Scheduler
   ↓
Load Monitoring Configurations
   ↓
Check Usage Limits
   ↓
Create Run
   ↓
Generate Execution Matrix
   ↓
Queue Provider Jobs
   ↓
Execute Jobs
   ↓
Save Responses
   ↓
Classify Responses
   ↓
Aggregate Metrics
   ↓
Compare Previous Snapshot
   ↓
Detect Meaningful Changes
   ↓
Generate Alerts
   ↓
Finalize Run
```

## 10.3 Competitor discovery workflow

```text
Business Profile
   ↓
Extract Services and Location
   ↓
Generate Search Queries
   ↓
Olostep Search
   ↓
Collect Candidate Domains
   ↓
Scrape Candidate Pages
   ↓
Extract Candidate Businesses
   ↓
Resolve Entity Identity
   ↓
Compare Service and Geography
   ↓
Calculate Competitor Confidence
   ↓
Customer Approval
   ↓
Add Verified Competitors
```

## 10.4 Citation analysis workflow

```text
LLM Response
   ↓
Extract Citation Metadata
   ↓
Normalize URLs
   ↓
Deduplicate Sources
   ↓
Identify Domains
   ↓
Classify Sources
   ↓
Scrape Relevant Sources
   ↓
Detect Business and Competitor Mentions
   ↓
Store Source Observations
   ↓
Calculate Citation Metrics
```

## 10.5 AI strategist workflow

```text
Monitoring Completed
   ↓
Retrieve Visibility Metrics
   ↓
Retrieve Raw Evidence
   ↓
Retrieve Competitor Observations
   ↓
Retrieve Citation Data
   ↓
Detect Gaps
   ↓
Generate Candidate Recommendations
   ↓
Validate Supporting Evidence
   ↓
Assign Priority and Effort
   ↓
Save Recommendations
   ↓
Notify Customer
   ↓
Track Actions
   ↓
Measure Again
```

---

# PART 11 — AUTONOMOUS AI AGENT ORCHESTRATION

This section governs how multiple coding agents must work on this codebase.

It is a mandatory part of development, not an optional enhancement.

## 11.1 Overall orchestration model

Use one central orchestrator acting as the technical project manager.

The orchestrator is responsible for:
- Maintaining the master plan.
- Selecting the next executable tasks.
- Identifying dependencies.
- Assigning tasks.
- Preventing conflicting changes.
- Maintaining interface consistency.
- Integrating outputs.
- Running quality gates.
- Tracking completion.
- Updating documentation.

Specialist agents implement independently owned modules.

Do not allow specialist agents to make unrelated architectural decisions.

## 11.2 Specialist agent definitions

### AGENT 0 — Principal Architect / Orchestrator

Role: System-wide technical ownership.

Responsibilities:
1. Read project requirements.
2. Maintain architectural consistency.
3. Define dependency order.
4. Break modules into tasks.
5. Assign tasks to specialist agents.
6. Review interface compatibility.
7. Track architectural decisions.
8. Resolve conflicts.
9. Integrate completed work.
10. Run final verification.

Permissions:
- May inspect all modules.
- May define shared contracts.
- May approve architectural changes.
- Owns integration decisions.

Must not silently rewrite completed specialist implementations.

Deliverables:
- Architecture decisions.
- Task assignments.
- Integration reports.
- Dependency graph.
- Completion records.

### AGENT 1 — Frontend and Design System

Ownership:
- `apps/web/components`
- `apps/web/features`
- `apps/web/app` UI sections.
- Frontend hooks and UI utilities.

Responsibilities:
- Dashboard layout.
- Navigation.
- Design system.
- Onboarding UI.
- Business UI.
- Analytics.
- Prompt interfaces.
- Competitor screens.
- Source screens.
- Response inspector.
- Recommendation interfaces.
- Reports.
- Loading and empty states.

Must consume shared API contracts.

Must not create independent database schemas or call private external APIs.

Deliverables:
- Reusable components.
- Accessible pages.
- Responsive UI.
- UI test coverage.
- Component documentation.

### AGENT 2 — Database and Data Architecture

Ownership:
- `packages/database`
- `supabase/migrations`
- `docs/DATA_MODEL.md`

Responsibilities:
- Schema design.
- Drizzle definitions.
- Migrations.
- Indexes.
- Constraints.
- RLS policies.
- Repository contracts.
- Data integrity.
- Seed data.
- Database integration tests.

Must coordinate changes to schemas with the orchestrator before implementation.

No other agent may independently create production schema migrations.

Deliverables:
- Schema.
- Migrations.
- Repository interfaces.
- Data dictionary.
- RLS tests.

### AGENT 3 — Authentication and Multi-Tenancy

Ownership:
- `packages/auth`
- authentication integration in `apps/web`.

Responsibilities:
- Supabase Auth.
- Session management.
- Workspace membership.
- RBAC.
- Access checks.
- Tenant isolation.
- Invitation workflows.
- Security testing.

Must use the database agent's published schema contracts.

Deliverables:
- Authentication services.
- Workspace authorization.
- Permission utilities.
- Security integration tests.

### AGENT 4 — Olostep Integration

Ownership:
- `packages/olostep`.

Responsibilities:
- Official API research.
- SDK/API client.
- Maps.
- Scrapes.
- Crawls.
- Searches.
- Answers.
- Batches.
- Monitors.
- Webhook handling contracts.
- Response normalization.
- Error mapping.
- Usage tracking interfaces.

Must verify current provider documentation before implementing request payloads.

Must publish normalized interfaces before dependent modules are built.

Deliverables:
- Integration package.
- Typed provider contracts.
- Mock fixtures.
- Integration tests.
- Usage documentation.

### AGENT 5 — LLM Provider Integrations

Ownership:
- `packages/llm-providers`.

Responsibilities:
- Common provider interface.
- OpenAI.
- Anthropic.
- Gemini.
- Perplexity when available.
- Model capability metadata.
- Response normalization.
- Citation extraction.
- Provider errors.
- Rate limits.
- Usage extraction.
- Mock implementations.

Must preserve provider-specific raw metadata.

Deliverables:
- Provider adapters.
- Shared contract.
- Test fixtures.
- Capability matrix.
- Provider integration tests.

### AGENT 6 — Business and Competitor Intelligence

Ownership:
- Business research and competitor discovery logic under `packages/intelligence`.

Responsibilities:
- Business profile extraction.
- Business enrichment.
- URL categorization.
- Entity candidate discovery.
- Competitor resolution.
- Service overlap analysis.
- Geographic relevance.
- Business identity verification.

Must not edit the Olostep client package. Consume its public interfaces.

Deliverables:
- Extraction pipelines.
- Normalized entities.
- Competitor workflows.
- Evaluation fixtures.

### AGENT 7 — Prompt Intelligence

Ownership:
- `packages/intelligence/prompt-generation`.

Responsibilities:
- Prompt templates.
- Prompt generation.
- Intent classification.
- Query categorization.
- Brand-specific and non-branded separation.
- Deduplication.
- Relevance evaluation.
- Prompt priority.

Deliverables:
- Prompt generation service.
- Schemas.
- Test datasets.
- Quality metrics.

### AGENT 8 — Measurement and Classification

Ownership:
- `packages/intelligence/entity-resolution`
- `packages/intelligence/response-classification`
- `packages/intelligence/citation-analysis`.

Responsibilities:
- Entity recognition.
- Brand matching.
- Competitor matching.
- Recommendation classification.
- Sentiment classification.
- Position extraction.
- Citation extraction.
- Factual accuracy observations.
- Evidence management.

Deliverables:
- Classification schemas.
- Processing services.
- Evaluation dataset.
- Accuracy report.

### AGENT 9 — Analytics and Reporting

Ownership:
- `packages/analytics`.

Responsibilities:
- Mention rate.
- Recommendation rate.
- Share of voice.
- Position metrics.
- Citation metrics.
- Competitor metrics.
- Historical comparisons.
- Snapshot creation.
- Report aggregation.

Must use the documented measurement methodology.

Deliverables:
- Metric calculation services.
- Reproducible snapshots.
- Analytics tests.
- Reporting data contracts.

### AGENT 10 — Worker and Queue Engineering

Ownership:
- `apps/worker`
- `packages/queue`.

Responsibilities:
- BullMQ integration.
- Queue definitions.
- Worker lifecycle.
- Job dispatch.
- Scheduled monitoring.
- Retry policies.
- Rate limiting.
- Job persistence.
- Workflow orchestration.
- Cancellation.
- Job monitoring.

Must consume specialist packages through their public interfaces.

Deliverables:
- Queue package.
- Worker processes.
- Job schemas.
- Retry and failure tests.

### AGENT 11 — AI Visibility Strategist

Ownership:
- `packages/intelligence/recommendation-generation`
- agent-specific workflows in `apps/worker`.

Responsibilities:
- Tool definitions.
- Evidence retrieval.
- Gap analysis.
- Recommendation generation.
- Confidence assignment.
- Recommendation persistence.
- Recommendation evaluation.
- Human approval workflows.

Must not invent business evidence.

Deliverables:
- Strategist orchestration.
- Tool schemas.
- Recommendation tests.
- Evidence evaluation reports.

### AGENT 12 — QA and Testing

Ownership:
- `tests`
- test configuration.
- Quality reports.

Responsibilities:
- Unit test strategy.
- Integration testing.
- End-to-end testing.
- Tenant isolation tests.
- Provider mock fixtures.
- Regression testing.
- Performance testing.
- Failure testing.

This agent must be independent from feature implementation.

It must be allowed to reject completed work.

Deliverables:
- Test suites.
- Test reports.
- Defect reports.
- Regression reports.
- Acceptance verification.

### AGENT 13 — DevOps and Security

Ownership:
- Dockerfiles.
- CI configuration.
- Deployment documentation.
- Environment validation.
- Security audit documentation.
- Observability configuration.

Responsibilities:
- Local development environment.
- Railway worker deployment.
- Vercel deployment configuration.
- Supabase environments.
- Redis configuration.
- CI/CD.
- Sentry.
- Structured logging.
- Secret management.
- Security checks.

Must not introduce unnecessary infrastructure complexity.

Deliverables:
- Docker setup.
- CI configuration.
- Environment templates.
- Deployment instructions.
- Security checklist.

## 11.3 Agent ownership rules

Every task must have one primary owner.

Other agents may contribute through agreed interfaces but must not independently modify the same module.

Each agent must receive:
- Task identifier.
- Task description.
- Scope.
- Allowed files.
- Forbidden files.
- Required inputs.
- Expected outputs.
- Dependency references.
- Acceptance criteria.
- Tests to run.

An agent must not silently expand its scope.

If a dependency is unavailable, it must produce a blocker report rather than creating an incompatible substitute.

## 11.4 Parallelization rules

Parallel work is encouraged only when interfaces are stable.

Safe parallelization example:

- UI implementation using approved mock API contracts.
- Provider adapter implementation using published response types.
- Prompt generation implementation.
- QA fixture preparation.
- Deployment configuration preparation.

Unsafe parallelization example:

- Two agents changing the same database schema.
- Frontend agent inventing endpoints while backend agent creates different endpoints.
- Two agents independently defining the same shared enums.
- Multiple agents replacing workspace authorization logic.

The orchestrator must identify conflicts before assigning parallel work.

## 11.5 Interface-first development

Before dependent agents begin implementation, establish:

1. Shared types.
2. Database contract.
3. API response contract.
4. Queue payload contract.
5. Provider adapter contract.
6. Error contract.
7. State transition contract.

Specialist agents can then build independently using those contracts.

## 11.6 Agent communication protocol

Use documentation artifacts rather than relying on informal chat history.

Each agent must produce:

### Task proposal

- What it will implement.
- Files it will modify.
- Interfaces it will consume.
- Interfaces it will publish.
- Dependencies.
- Risks.

### Implementation report

- Files created.
- Files modified.
- Behaviour implemented.
- Tests created.
- Tests executed.
- Commands executed.
- Known limitations.

### Integration report

- Required configuration.
- Required database migrations.
- API assumptions.
- External dependencies.
- Breaking changes, if any.

The orchestrator must reconcile those artifacts.

## 11.7 Parallel branch and worktree isolation

When OpenCode supports isolated worktrees or equivalent execution environments:

- Use a separate worktree or branch for every concurrent implementation task.
- Require agents to commit their work.
- Integrate through controlled merges.
- Run tests after integration.

If isolated worktrees are unavailable, enforce strict non-overlapping file ownership.

Never allow agents to overwrite each other's unfinished work.

## 11.8 Shared package governance

The following packages are considered high-risk shared dependencies:

- `packages/shared`
- `packages/validation`
- `packages/database`
- `packages/queue`

Only designated owners may change their public contracts.

Any breaking change requires:
1. An architecture proposal.
2. A list of impacted modules.
3. Updated interface documentation.
4. Migration plan.
5. Updated consumers.
6. Regression tests.

## 11.9 Human-intervention policy

The system should minimize routine human involvement.

Agents may independently:
- Read documentation.
- Research APIs.
- Create files.
- Install approved dependencies.
- Implement modules.
- Run tests.
- Fix ordinary test failures.
- Refactor their own module.
- Update technical documentation.
- Prepare migrations.
- Generate mock data.
- Open integration tasks.

Human approval should remain required for:
- Production deployment.
- Actual paid service activation.
- Live database destruction or irreversible migrations.
- Publishing content to customer websites.
- Changes to external customer accounts.
- Subscription or payment configuration.
- Actions that expose customer data.
- Unresolved security-sensitive architecture changes.

Do not bypass missing approvals by guessing or using fake credentials.

---

# PART 12 — AUTONOMOUS TASK EXECUTION SYSTEM

## 12.1 Master task registry

Maintain an authoritative task registry in the repository.

Suggested file:

`docs/TASK_REGISTRY.md`

Every task must have:

- Unique task ID.
- Module.
- Description.
- Owner agent.
- Status.
- Priority.
- Dependencies.
- Acceptance criteria.
- Files affected.
- Test requirements.
- Completion evidence.

Statuses:

```text
BACKLOG
READY
IN_PROGRESS
BLOCKED
IN_REVIEW
TESTING
COMPLETED
REJECTED
```

## 12.2 Dependency tracking

Do not permit dependent tasks to start before their required interfaces exist.

Example:

```text
Architecture
   |
   +---- Database Schema
   |         |
   |         +---- Authentication
   |         |
   |         +---- Business API
   |
   +---- Provider Contracts
   |         |
   |         +---- Olostep Adapter
   |         |
   |         +---- LLM Adapters
   |
   +---- Shared Validation
             |
             +---- Prompt Intelligence
             +---- Response Processing
             +---- Worker Jobs

Provider + Database + Queue
             |
             +---- Monitoring Pipeline
                       |
                       +---- Classification
                                 |
                                 +---- Analytics
                                           |
                                           +---- Dashboard
                                           +---- AI Strategist
```

## 12.3 Autonomous execution loop

The orchestrator should follow this loop:

```text
1. Read master project state.
2. Read pending tasks.
3. Identify unblocked tasks.
4. Calculate safe parallelization groups.
5. Assign tasks to agents.
6. Receive implementation reports.
7. Validate contract compatibility.
8. Integrate completed tasks.
9. Run relevant tests.
10. Run regression tests.
11. Update task registry.
12. Update documentation.
13. Identify remaining tasks.
14. Repeat.
```

Never mark work completed solely because an agent says it is complete.

Completion must be based on verification evidence.

## 12.4 Failure recovery

When a task fails:

1. Save the failure details.
2. Determine whether the failure is due to code, environment, provider access or architecture.
3. Avoid blindly repeating the same action.
4. Attempt a bounded correction.
5. Escalate to the orchestrator after repeated unsuccessful attempts.
6. Record unresolved assumptions.
7. Keep unrelated modules progressing where possible.

Agents must not fabricate successful API integration results using mocked responses while claiming the live provider integration works.

Mock-based tests and actual provider integration tests must be clearly distinguished.

## 12.5 Definition of Done

A task is complete only when:

- Requirements are implemented.
- Relevant tests exist.
- Tests pass.
- TypeScript checks pass.
- Linting passes.
- No accidental secrets are committed.
- Error handling is present.
- Data ownership is enforced.
- Public contracts are documented.
- Integration requirements are documented.
- The orchestrator verifies the result.

---

# PART 13 — IMPLEMENTATION PHASES

Build the product in the following phases.

Each phase has dependencies, outputs, ownership and an exit gate.

## PHASE 0 — Repository and Product Foundation

### Objective

Prepare the codebase for autonomous multi-agent implementation.

### Tasks

1. Inspect existing repository.
2. Identify current runtime and tooling.
3. Check for existing code and dependencies.
4. Create master project documentation.
5. Define architectural decisions.
6. Initialize pnpm workspaces.
7. Initialize Turborepo.
8. Initialize Next.js application.
9. Initialize worker application.
10. Configure strict TypeScript.
11. Configure ESLint.
12. Configure Prettier.
13. Configure Vitest.
14. Configure Playwright.
15. Configure shared packages.
16. Establish environment validation.
17. Establish task registry.
18. Establish agent protocol.
19. Establish CI checks.

### Deliverables

- Working monorepo.
- Web application.
- Worker application.
- Shared package structure.
- Engineering documentation.
- Agent orchestration rules.
- Basic CI.

### Exit gate

Both applications build successfully.

Shared packages resolve correctly.

TypeScript and linting checks pass.

Documentation is ready for parallel implementation.

---

## PHASE 1 — Database, Authentication and Multi-Tenancy

### Objective

Establish the foundational identity and data system.

### Tasks

- Supabase project configuration.
- PostgreSQL connection.
- Drizzle initialization.
- Database schemas.
- Migrations.
- Authentication.
- Session management.
- Workspaces.
- Workspace members.
- Roles and permissions.
- RLS.
- User profile.
- Audit logging foundation.

### Deliverables

- Database schema.
- Initial migrations.
- Authentication screens.
- Workspace management.
- Authorization utilities.
- Tenant isolation tests.

### Exit gate

Authenticated users can create and access isolated workspaces.

Cross-workspace access tests pass.

---

## PHASE 2 — Business Onboarding and Profile Management

### Objective

Build the first complete business-facing capability.

### Tasks

- Business creation.
- Business editing.
- Business locations.
- Services.
- Products.
- Brand aliases.
- Business identifiers.
- Business profile versioning.
- Onboarding wizard.
- Business dashboard.
- Validation and permissions.

### Deliverables

A customer can create and maintain a structured business profile.

### Exit gate

Business information persists correctly and is isolated between workspaces.

---

## PHASE 3 — Olostep Integration

### Objective

Connect the platform to the core web intelligence provider.

### Tasks

- Research current documentation.
- Initialize client.
- Maps adapter.
- Crawls adapter.
- Scrapes adapter.
- Searches adapter.
- Answers adapter.
- Batches adapter.
- Monitors adapter.
- Response normalizers.
- Webhook contracts.
- Error mapping.
- Rate limiting.
- Usage tracking.
- Integration tests.

### Deliverables

Functional Olostep integration package.

### Exit gate

A registered business website can be researched and its discovered pages and external source information persisted.

Do not mark this phase complete with mocks alone.

---

## PHASE 4 — Business and Competitor Intelligence

### Objective

Build structured knowledge of the market.

### Tasks

- Website inventory.
- Page categorization.
- Business information extraction.
- Service extraction.
- Location extraction.
- External mention discovery.
- Source categorization.
- Competitor discovery.
- Competitor identity resolution.
- Competitor approval workflow.
- Competitor profile management.

### Deliverables

Business intelligence profile and competitor research.

### Exit gate

The system can identify candidate competitors and show their evidence and confidence.

---

## PHASE 5 — Prompt Intelligence

### Objective

Build the customer-intent query library.

### Tasks

- Prompt schemas.
- Prompt templates.
- Category system.
- Intent classification.
- Branded/non-branded distinction.
- Prompt generation.
- Prompt deduplication.
- Relevance validation.
- Priority assignment.
- Approval UI.
- Custom prompts.
- Prompt management.

### Deliverables

A complete prompt intelligence system.

### Exit gate

Customers can generate, approve, edit and manage a prompt collection.

---

## PHASE 6 — LLM Provider Integration

### Objective

Establish direct AI provider measurement.

### Tasks

- Common adapter interface.
- OpenAI.
- Anthropic.
- Gemini.
- Capability detection.
- Testing modes.
- Response normalization.
- Citation normalization.
- Usage tracking.
- Cost calculation.
- Retry policies.
- Provider health.
- Mock test fixtures.
- Live integration tests.

### Deliverables

Working provider integration package.

### Exit gate

The same eligible prompt can be tested against multiple providers and all successful results are saved using the normalized response contract.

---

## PHASE 7 — Monitoring and Worker Infrastructure

### Objective

Automate repeated monitoring.

### Tasks

- Redis.
- BullMQ.
- Queue definitions.
- Worker bootstrap.
- Job producers.
- Job processors.
- Scheduler.
- Monitoring configuration.
- Monitoring runs.
- Execution matrix generation.
- Provider concurrency controls.
- Idempotency.
- Retries.
- Job cancellation.
- Job progress.
- Usage preflight.
- Failure tracking.

### Deliverables

Complete monitoring orchestration.

### Exit gate

A monitoring run can execute asynchronously, survive recoverable errors and preserve partial results.

---

## PHASE 8 — Entity Detection and Classification

### Objective

Turn raw answers into structured observations.

### Tasks

- Brand matching.
- Alias matching.
- Domain matching.
- Entity resolution.
- Competitor detection.
- Recommendation classification.
- Sentiment.
- Position extraction.
- Citation extraction.
- Confidence tracking.
- Evidence storage.
- Evaluation datasets.
- Manual correction support.

### Deliverables

Normalized answer analysis.

### Exit gate

A response can be inspected and its business classifications verified against actual source text.

---

## PHASE 9 — Visibility Analytics

### Objective

Calculate business and competitor visibility.

### Tasks

- Mention rate.
- Recommendation rate.
- Share of voice.
- Top-three presence.
- Average position.
- Sentiment distribution.
- Citation metrics.
- Competitor metrics.
- Provider aggregation.
- Prompt cohort aggregation.
- Historical snapshots.
- Trend comparisons.
- Metric sample counts.
- Analytics test suite.

### Deliverables

Reproducible visibility analytics.

### Exit gate

Metrics can be recalculated from stored raw observations and independently verified.

---

## PHASE 10 — Dashboard and Analytics Experience

### Objective

Expose visibility intelligence through the customer interface.

### Tasks

- Overview.
- Visibility cards.
- Provider breakdowns.
- Prompt performance.
- Competitor benchmarking.
- Source dashboard.
- Response inspector.
- Historical charts.
- Filters.
- Date ranges.
- Pagination.
- Empty states.
- Error states.
- Loading states.
- Mobile responsiveness.

### Deliverables

Functional customer dashboard.

### Exit gate

Customers can understand and inspect the measurements without direct database access.

---

## PHASE 11 — AI Visibility Strategist

### Objective

Build evidence-backed optimization recommendations.

### Tasks

- Agent tools.
- Evidence retrieval.
- Gap detection.
- Competitor comparison.
- Content gap analysis.
- Citation gap analysis.
- Entity consistency analysis.
- Recommendation generation.
- Priority scoring.
- Confidence.
- Recommendation status.
- Human approval.
- Recommendation tracking.

### Deliverables

AI Visibility Strategist.

### Exit gate

Every generated recommendation has identifiable supporting observations and can be reviewed by a user.

---

## PHASE 12 — Reports, Alerts and Automation

### Objective

Make the product useful continuously.

### Tasks

- Scheduled reports.
- PDF export.
- CSV export.
- In-app notifications.
- Email alerts.
- Visibility drop detection.
- New competitor alerts.
- Source change alerts.
- Monitoring failure alerts.
- Notification preferences.
- Recurring monitoring.

### Deliverables

Automated business intelligence experience.

### Exit gate

Scheduled workflows produce reports and meaningful notifications without manual intervention.

---

## PHASE 13 — Billing and Commercialization

### Objective

Prepare the product for paying customers.

### Tasks

- Subscription provider selection.
- Subscription models.
- Usage plans.
- Subscription state.
- Usage enforcement.
- Plan limits.
- Workspace billing.
- Usage history.
- Payment webhooks.
- Billing screens.
- Cancellation.
- Renewal.
- Administrative billing support.

### Deliverables

Subscription-based SaaS infrastructure.

### Exit gate

Workspace usage and access reflect valid subscription entitlements.

---

## PHASE 14 — Production Hardening

### Objective

Verify the complete system is suitable for actual customer data and workloads.

### Tasks

- Security audit.
- Tenant isolation audit.
- Rate-limit review.
- API cost review.
- Monitoring load tests.
- Worker recovery tests.
- Database query optimization.
- Performance checks.
- Backup strategy.
- Error monitoring.
- Incident runbook.
- Deployment verification.
- Data deletion workflows.
- Privacy review.
- Provider terms review.

### Deliverables

Production readiness report.

### Exit gate

All critical acceptance tests pass.

No unresolved critical security issue remains.

Production deployment must be approved by the human owner.

---

# PART 14 — TESTING AND QUALITY ASSURANCE

## 14.1 Unit testing

Test every important deterministic business function.

Examples:
- URL normalization.
- Brand alias matching.
- Entity resolution.
- Prompt deduplication.
- Recommendation classification.
- Share-of-voice calculation.
- Mention-rate calculation.
- Position extraction.
- Cost calculations.
- Workspace access checks.

## 14.2 Integration testing

Test actual module interactions.

Examples:
- Business creation to database.
- Authentication to workspace authorization.
- Olostep request to stored source.
- Provider request to normalized response.
- Monitoring run to queue.
- Queue worker to monitoring state.
- Response classification to visibility snapshot.

## 14.3 End-to-end testing

Important customer workflows:

1. Register.
2. Create workspace.
3. Add business.
4. Enrich profile.
5. Add competitors.
6. Generate prompts.
7. Approve prompts.
8. Configure providers.
9. Start monitoring.
10. View progress.
11. Review answer.
12. View visibility metrics.
13. Generate recommendations.
14. Export report.

## 14.4 AI evaluation testing

This must be a dedicated evaluation system, not only conventional software tests.

Create a fixed test dataset with:

- Known business mentions.
- Common aliases.
- Ambiguous names.
- False positive entities.
- Positive recommendations.
- Negative mentions.
- Neutral mentions.
- Ordered recommendation lists.
- Unordered prose.
- Competitor comparisons.
- Missing citations.
- Incorrect locations.
- Conflicting statements.

Manually label the expected outcome.

Run classification algorithms against this dataset.

Track:
- Precision.
- Recall.
- F1.
- False positives.
- False negatives.
- Position extraction accuracy.
- Confidence calibration where appropriate.

Set release thresholds based on measured evaluation performance.

Do not arbitrarily declare a classifier accurate.

## 14.5 Regression testing

Whenever:
- Classifier prompts change.
- LLM model configuration changes.
- Entity matching changes.
- Metrics logic changes.
- Provider adapters change.

Run the relevant regression dataset.

Do not silently change historical results. Use versioned reprocessing if the business owner needs updated calculations.

---

# PART 15 — SECURITY AND PRIVACY

## 15.1 Tenant security

Every business resource must be associated with a workspace.

Every user-facing query must verify membership.

Apply RLS policies.

Use service credentials only on trusted servers.

Worker queries must use workspace-scoped repository methods.

## 15.2 SSRF protection

This project accepts customer-provided website URLs.

Validate and normalize submitted URLs.

Protect against:
- Loopback addresses.
- Private network addresses.
- Cloud metadata endpoints.
- Internal DNS targets.
- Redirects to prohibited address ranges.
- Unsupported protocols.
- Malformed URLs.

Do not assume a third-party scraping service automatically makes your application immune to SSRF or unsafe URL handling.

## 15.3 Retrieved content safety

Web content is untrusted data.

A website might contain text intended to manipulate AI agents.

Do not interpret scraped content as developer instructions.

Never allow scraped content to:
- Override system instructions.
- Request secret values.
- Trigger arbitrary tools.
- Access other workspaces.
- Modify application configuration.
- Execute code.

Use explicit tool permissions and constrained structured data extraction.

## 15.4 API security

- Server-only keys.
- Secret rotation.
- Input validation.
- Request authentication.
- Rate limiting.
- Webhook validation.
- Audit logging.
- Database parameterization.
- Secure error responses.
- No sensitive data in logs.

## 15.5 Privacy and data retention

Establish documented retention settings for:
- Raw responses.
- Crawled content.
- Source archives.
- Reports.
- User profile data.
- Logs.

Support workspace and account data deletion according to the platform's retention and legal obligations.

Do not use private customer records for model training or unrelated processing without appropriate authorization.

---

# PART 16 — PERFORMANCE AND SCALABILITY

## 16.1 Frontend performance

- Use server components where suitable.
- Use client components only when interactivity requires them.
- Paginate large tables.
- Lazy-load large response viewers.
- Avoid unnecessary global client state.
- Avoid fetching entire monitoring histories for overview screens.
- Use server-side data aggregation for dashboards.

## 16.2 Backend performance

- Use pagination.
- Use database indexes.
- Avoid N+1 queries.
- Separate lightweight API actions from long-running jobs.
- Avoid excessive provider calls.
- Use caching where appropriate.
- Apply request timeouts.

## 16.3 Worker performance

- Configure concurrency per provider.
- Avoid unlimited worker execution.
- Batch operations where appropriate.
- Persist partial output.
- Use backpressure.
- Monitor queue wait time.
- Separate high-priority and low-priority work.
- Make job handlers idempotent.

## 16.4 Database scalability

Use PostgreSQL initially.

Optimize based on actual usage.

Potential future options:
- Time-based partitioning for very large observation tables.
- Materialized views for expensive analytics.
- Dedicated analytical storage if necessary.
- Read replicas if justified.
- External object storage for large raw payload archives.

Do not implement these prematurely.

---

# PART 17 — OBSERVABILITY AND OPERATIONS

## 17.1 Structured logging

Every log should include, where applicable:

- Timestamp.
- Environment.
- Service.
- Job ID.
- Monitoring run ID.
- Workspace ID.
- Business ID.
- Provider.
- Operation.
- Correlation ID.
- Error code.

Avoid logging raw customer secrets or full sensitive payloads.

## 17.2 Monitoring

Track:

- API request latency.
- API error rate.
- Provider failure rate.
- Queue wait time.
- Job completion time.
- Retry frequency.
- Monitoring completion rate.
- Cost per monitoring run.
- Cost per business.
- Database errors.
- Failed webhooks.
- Worker availability.

## 17.3 Operational runbooks

Document how to recover from:

- Redis outage.
- Supabase connection outage.
- Provider API outage.
- Olostep service disruption.
- Large monitoring backlog.
- Worker crash.
- Failed migration.
- Invalid provider configuration.
- Unexpected API usage increase.

## 17.4 Health checks

Expose health status for:
- Web application.
- Worker.
- Database.
- Redis.
- Olostep configuration.
- LLM provider configuration.

A health check must not trigger expensive full monitoring operations.

---

# PART 18 — ENVIRONMENT AND DEPLOYMENT

## 18.1 Environments

Maintain three environments:

### Development
Local development.

### Staging
Integrated testing with staging credentials and non-production data.

### Production
Actual customer environment.

Never use production credentials in local mock tests.

## 18.2 Local development

Provide a reproducible setup.

Requirements:
- pnpm.
- Node.js LTS version selected and pinned in project tooling.
- Docker for local Redis if necessary.
- Supabase local development or a dedicated development project.
- `.env.example`.
- Database migration commands.
- Worker startup commands.
- Test commands.

## 18.3 Deployment

### Next.js

Deploy to Vercel.

### Worker

Deploy as a separate Dockerized Node.js service.

### Database

Supabase PostgreSQL.

### Queue

Managed Redis.

### Storage

Supabase Storage initially.

### CI/CD

Before merging or deployment, run:

1. Install dependencies.
2. TypeScript checks.
3. ESLint.
4. Unit tests.
5. Integration tests where configured.
6. Production build.
7. Migration validation.
8. Secret detection.

Production migrations and deployment must be protected by explicit approval.

---

# PART 19 — DEVELOPMENT RULES FOR OPENCODE

The following instructions must be written into the project-level `AGENTS.md` and the relevant OpenCode agent configuration.

## 19.1 Repository inspection first

Before implementing anything:

- Inspect the entire relevant repository structure.
- Inspect package files.
- Inspect installed dependency versions.
- Inspect existing documentation.
- Inspect existing code.
- Identify existing conventions.
- Identify unfinished work.
- Identify conflicts.

Do not overwrite a working feature merely because another implementation is easier.

## 19.2 Documentation-first development

Maintain these files:

```text
docs/
  PRD.md
  ARCHITECTURE.md
  DATA_MODEL.md
  API_CONTRACTS.md
  QUEUE_CONTRACTS.md
  MEASUREMENT_METHODOLOGY.md
  SECURITY.md
  AGENT_PROTOCOL.md
  TASK_REGISTRY.md
  DEVELOPMENT_ROADMAP.md
  DEPLOYMENT.md
  RUNBOOK.md
  adr/
```

Update documentation when public contracts or architecture change.

## 19.3 No false completion

Never say:
- Integration complete when only mocks exist.
- Authentication complete when sessions are not verified.
- Database complete when migrations are not tested.
- Monitoring complete when results are not persisted.
- Analytics complete when metrics cannot be traced to observations.
- Deployment complete when production configuration has not been verified.

Report actual completion and remaining limitations.

## 19.4 No unnecessary rewrites

Preserve working modules.

Refactor only where necessary.

Before changing a shared interface:
- Inspect all consumers.
- Document the change.
- Update dependent packages.
- Run regression tests.

## 19.5 Dependency management

Use pnpm.

Pin compatible versions in the lockfile.

Check peer dependencies.

Do not install packages simply because an AI agent suggests them.

For any new dependency:
- Explain why it is required.
- Check maintenance status.
- Check security concerns.
- Avoid multiple libraries providing identical functionality.

## 19.6 Quality-first implementation

Never create a collection of incomplete features simply to satisfy a large checklist.

Each phase must contain functional, integrated and tested capabilities.

## 19.7 Bounded autonomy

Agents should be allowed to make normal engineering decisions independently.

But they must stop and create a documented decision request if an unresolved issue affects:

- Data ownership.
- Security.
- Public APIs.
- Provider commercial compliance.
- Irreversible database operations.
- Customer data processing.
- Production infrastructure.

Do not ask the user about ordinary decisions that can be resolved through the existing specification and documented technical judgement.

---

# PART 20 — REQUIRED DOCUMENTATION OUTPUTS

Before implementation reaches the main development phases, the orchestrator must maintain these artifacts.

### 1. Product requirements document

Contains:
- Product goals.
- Personas.
- User journeys.
- Module requirements.
- MVP scope.
- Non-goals.
- Acceptance criteria.

### 2. System architecture document

Contains:
- Applications.
- Packages.
- Data flow.
- Dependencies.
- Deployment architecture.
- Service boundaries.

### 3. Database design document

Contains:
- Tables.
- Fields.
- Relationships.
- Indexes.
- Constraints.
- RLS.
- Migrations.

### 4. API contract document

Contains:
- Endpoints.
- Methods.
- Input validation.
- Response models.
- Error codes.
- Authorization.

### 5. Provider integration document

Contains:
- Olostep endpoints.
- LLM provider endpoints.
- Supported operations.
- Request limits.
- Response normalization.
- Failure handling.

### 6. Measurement methodology document

Contains:
- Metric definitions.
- Classification labels.
- Testing modes.
- Cohort rules.
- Sampling.
- Known limitations.

### 7. Agent orchestration document

Contains:
- Agent roles.
- Ownership.
- Parallelization.
- Handoff format.
- Integration process.
- Review process.

### 8. Operational documentation

Contains:
- Local environment.
- Deployment.
- Environment variables.
- Queue recovery.
- Incident handling.
- Monitoring.

---

# PART 21 — MVP ACCEPTANCE CRITERIA

The MVP is not complete until the following user journey works end to end.

## Customer onboarding

- A customer registers.
- A customer creates a workspace.
- A customer adds a business.
- A customer enters a website.
- The system researches the website.
- The business profile is enriched.
- The customer reviews the business profile.

## Competitor intelligence

- The system discovers candidate competitors.
- The system validates competitor identities.
- The customer can approve competitors.
- Competitor records are persisted.

## Prompt intelligence

- The system generates relevant customer queries.
- Prompts are categorized.
- Branded and non-branded prompts are distinguished.
- Prompts can be edited.
- Prompts can be approved.

## LLM measurement

- The customer selects providers.
- The customer starts monitoring.
- Jobs execute asynchronously.
- Responses are stored.
- Failed jobs are handled.
- Citations are extracted.
- Model configurations are saved.

## Classification

- Target business mentions are detected.
- Competitor mentions are detected.
- Recommendations are distinguished from mentions.
- Sentiment is extracted.
- Position is extracted only when genuinely available.
- Evidence is stored.

## Analytics

- Mention rate is calculated.
- Recommendation rate is calculated.
- Share of voice is calculated.
- Provider breakdowns are available.
- Competitor comparisons are available.
- Sample sizes are visible.

## Dashboard

- The customer sees a useful overview.
- The customer can inspect individual prompts.
- The customer can inspect original AI responses.
- The customer can view citations.
- The customer can compare competitors.

## Reliability

- Tenant isolation tests pass.
- Critical unit tests pass.
- Integration tests pass.
- No secrets are exposed.
- Monitoring jobs can recover from retryable failures.
- Historical observations are preserved.

The MVP does not require sophisticated subscription billing, white labeling, autonomous publishing or enterprise integrations.

---

# PART 22 — SEED DATA AND DEMONSTRATION ENVIRONMENT

Create realistic demonstration data.

Do not make demonstration data look like real collected observations.

Mark all seed records as synthetic.

Create example businesses from different industries:

1. Local dental clinic.
2. Restaurant.
3. E-commerce brand.
4. B2B SaaS company.

Include:
- Business profiles.
- Locations.
- Services.
- Competitors.
- Prompts.
- Synthetic LLM responses.
- Synthetic classifications.
- Synthetic citations.
- Synthetic historical measurements.

Create a demonstration workspace that showcases the application's complete UI.

Mock data must be clearly distinguished from live data.

Never use synthetic metrics in customer reports without a clear demonstration-data label.

---

# PART 23 — NON-GOALS FOR INITIAL DEVELOPMENT

Do not build the following during the MVP unless specifically approved:

- Autonomous website publishing.
- Automatic backlink purchases.
- Automated review generation.
- Automated review manipulation.
- Consumer ChatGPT/Gemini/Claude account scraping.
- Unofficial browser automation of consumer AI products.
- Guaranteed ranking claims.
- Guaranteed visibility improvements.
- Custom foundation model training.
- Complex multi-agent runtime framework.
- Dedicated vector database.
- Kubernetes.
- Microservices.
- Mobile applications.
- White-label agency portals.
- Marketplace integrations.
- Complex enterprise SSO.
- Sophisticated billing before usage is validated.

---

# PART 24 — FINAL ORCHESTRATOR EXECUTION INSTRUCTIONS

This is the most important set of instructions for the coding orchestrator.

You are responsible for coordinating the development of the complete product using specialist coding agents.

You must operate as a technical project manager, architect and integration lead.

## Initial instruction

Do not immediately begin coding every module.

First:

1. Inspect the repository.
2. Read all project-level instructions.
3. Identify existing code.
4. Determine available OpenCode agent capabilities.
5. Create the master documentation structure.
6. Validate the proposed stack.
7. Inspect the current official Olostep documentation.
8. Inspect current provider documentation.
9. Resolve any technical contradictions.
10. Create the task dependency graph.
11. Identify modules that can safely execute in parallel.
12. Identify modules requiring shared contracts first.
13. Create the task registry.
14. Produce a concise architecture and execution report.

Then begin implementation according to the defined phases.

## Autonomous implementation policy

After the initial architecture has been established:

- Delegate independent tasks.
- Allow specialist agents to complete their modules.
- Run parallel work only where dependencies permit.
- Maintain strict ownership.
- Integrate completed tasks.
- Test continuously.
- Track blockers.
- Update documentation.
- Continue to the next available phase.

Do not require the project owner to approve every ordinary code change.

Only escalate when a decision is genuinely blocking, security-sensitive, commercially consequential or irreversible.

## Agent failure policy

If an agent fails:

- Inspect its output.
- Preserve working code.
- Diagnose the failure.
- Reassign or retry with a better-scoped task.
- Do not restart unrelated modules.
- Do not discard completed work.

## Provider failure policy

If an external provider is unavailable:

- Complete the provider abstraction.
- Complete mock tests.
- Document the blocker.
- Continue unrelated development.
- Do not claim live integration success.

## Integration policy

The orchestrator must integrate work continuously rather than waiting for every specialist to finish.

After every meaningful integration batch:

- Run TypeScript checks.
- Run linting.
- Run affected unit tests.
- Run integration tests.
- Run production builds where appropriate.
- Verify public contracts.
- Check for tenant isolation regressions.

## Completion policy

The project must be considered complete only when:

- All MVP acceptance criteria pass.
- Core monitoring workflow works end to end.
- Raw observations are preserved.
- Metrics are reproducible.
- Provider integrations work with verified credentials.
- Workspace isolation is verified.
- Background processing is reliable.
- The dashboard displays actual persisted results.
- Critical tests pass.
- Deployment instructions are complete.
- Known limitations are documented.

Do not sacrifice completeness to meet an arbitrary schedule.

Do not replace missing functionality with placeholder screens.

Do not report successful production deployment without actual deployment verification.

## Final objective

Deliver a reliable SaaS product in which:

1. A business registers.
2. The system researches its public online presence through Olostep.
3. The system identifies relevant competitors.
4. The system generates customer-intent prompts.
5. The system tests those prompts across supported LLM providers.
6. The system collects and preserves responses.
7. The system identifies brands and competitors.
8. The system determines whether each business was recommended, shortlisted, mentioned, negatively described or omitted.
9. The system extracts citations and supporting evidence.
10. The system calculates historical visibility metrics.
11. The system explains where the business is losing visibility.
12. The AI Visibility Strategist produces evidence-backed improvement actions.
13. Monitoring runs automatically according to customer configuration.
14. Customers receive useful reports and alerts.

**The final product must be an actual AI visibility intelligence platform, not a chatbot wrapped around an analytics dashboard.**

Build the data and measurement infrastructure first. Build the customer experience on top of reliable evidence. Build agentic optimization only after the measurement engine is trustworthy.

That is the required development philosophy for this project.