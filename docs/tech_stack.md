# AI Visibility Intelligence Platform
## Technical Stack & Architecture Requirements

We are building a production-grade, multi-tenant SaaS platform that measures how businesses appear across LLM-powered recommendations and AI search platforms.

The platform will use Olostep as its core web intelligence infrastructure and integrate directly with LLM providers to measure brand visibility, recommendations, competitor mentions and citations.

**IMPORTANT: Follow this technical specification throughout development. Do not introduce alternative frameworks or technologies without a clear technical justification.**

---

# 1. Technology Stack (Required)

Use the following stack as the project's source of truth.

## Frontend

- Framework: Next.js (App Router)
- Language: TypeScript (strict mode enabled)
- Styling: Tailwind CSS
- Component library: shadcn/ui
- Icons: Lucide React
- Charts: Recharts
- Forms: React Hook Form
- Form validation: Zod
- API state management: TanStack Query
- Tables: TanStack Table
- Animations: Framer Motion (Motion for React package, using its current supported API)

UI requirements:
- Build a clean, premium SaaS dashboard.
- Use a Linear-inspired design direction.
- Prioritize information density, usability and clarity.
- Use responsive layouts.
- Implement reusable components.
- Support loading, error, empty and success states.
- Include accessible interactions and keyboard navigation.
- Avoid unnecessary animations and excessive visual decoration.

## Backend

- Runtime: Node.js
- Language: TypeScript
- Framework: Next.js Route Handlers for application APIs.
- Architecture: Modular backend architecture.
- Validation: Zod
- API communication: Native Fetch API or HTTP client where appropriate.
- Logging: Pino
- Error monitoring: Sentry

Important architectural requirement:

Do not use Next.js API routes for long-running background tasks.

Next.js should handle:
- Authentication.
- Business and workspace management.
- Dashboard data.
- CRUD operations.
- Job creation and status queries.
- Lightweight API operations.

A separate Node.js TypeScript worker application must handle:
- Olostep operations.
- Website crawling and scraping.
- LLM API requests.
- Prompt execution.
- Response processing.
- Entity detection.
- Recommendation classification.
- Competitor analysis.
- Scheduled monitoring.
- Analytics aggregation.
- AI agent workflows.

## Background Jobs and Queues

- Queue: BullMQ
- Queue backend: Redis
- Runtime: Node.js + TypeScript
- Job scheduling: BullMQ scheduling capabilities.
- Retry handling: BullMQ retry policies.
- Job monitoring: BullMQ-compatible monitoring solution, such as Bull Board.

Requirements:
- Separate worker process from the Next.js application.
- Implement job prioritization.
- Implement configurable concurrency.
- Implement retry mechanisms with exponential backoff.
- Implement job failure handling.
- Prevent duplicate job execution through idempotency.
- Track job status and execution time.
- Track API usage per workspace.
- Respect provider rate limits.
- Never rely on a browser request remaining open while a job executes.

## Database

- Database: PostgreSQL
- Managed database: Supabase
- ORM: Drizzle ORM
- Schema validation: Zod
- Database migrations: Drizzle Kit
- Authentication: Supabase Auth
- Authorization: PostgreSQL Row Level Security (RLS)
- File storage: Supabase Storage

Use PostgreSQL JSONB for provider-specific raw responses and flexible metadata.

Use relational database structures for businesses, competitors, prompts, monitoring runs, responses, citations and historical observations.

Do not use MongoDB.

## Caching

- Redis for caching and queue infrastructure.
- Cache expensive or frequently requested data where appropriate.
- Implement cache expiration policies.
- Avoid caching live LLM responses in a way that contaminates new monitoring observations.

## AI and LLM Integrations

Use official TypeScript/JavaScript SDKs wherever available.

Required integrations:

1. OpenAI API
2. Anthropic API (Claude)
3. Google Gemini API
4. Perplexity API, subject to API availability, documentation and commercial access verification.

Requirements:
- Build a provider-adapter architecture.
- Each provider must implement a common interface.
- Normalize provider responses into a consistent internal format.
- Capture the provider, model identifier, configuration, timestamps and usage metadata.
- Capture citations and grounding information when available.
- Support configurable web search or grounding where the provider offers it.
- Handle provider errors, timeouts, retries and rate limits.
- Keep provider credentials securely on the backend.
- Make adding future LLM providers straightforward.

Do not make the entire application dependent on one provider.

Do not use Olostep Answers as a substitute for directly measuring OpenAI, Gemini or Claude recommendations.

Do not claim that API-generated responses perfectly reproduce consumer-facing ChatGPT, Gemini or Claude application results.

## Olostep Integration

Olostep is the primary web intelligence infrastructure.

Use its official JavaScript/TypeScript SDK where applicable. Otherwise use its documented REST API.

Integrate the following capabilities:

- Maps API: Discover website URLs and pages.
- Crawls API: Crawl business and competitor websites.
- Scrapes API: Extract information from specific pages.
- Searches API: Discover external sources and online mentions.
- Answers API: Enrich research with source-backed answers where appropriate.
- Batches API: Process larger collections of URLs.
- Monitors API: Track changes to selected websites and sources.

Requirements:
- Implement a dedicated Olostep integration module.
- Keep API credentials server-side.
- Normalize Olostep responses.
- Store discovered URLs and source metadata.
- Track crawl and extraction jobs.
- Implement webhook handling where supported.
- Implement retry and failure handling.
- Track Olostep usage and associated costs.
- Do not hardcode endpoint assumptions without consulting the current official documentation.

Olostep is the web intelligence layer, not the LLM visibility measurement engine.

## Shared Validation and Types

- Zod for runtime validation.
- TypeScript strict mode.
- Shared type definitions across frontend, backend and workers.
- Shared API response contracts.
- Shared provider interfaces.
- Avoid using `any`.
- Avoid duplicating data models between applications.

---

# 2. Monorepo Structure

Use pnpm workspaces and Turborepo.

Recommended structure:

ai-visibility-platform/
│
├── apps/
│   ├── web/
│   │   ├── app/
│   │   ├── components/
│   │   ├── features/
│   │   ├── hooks/
│   │   ├── lib/
│   │   └── api/
│   │
│   └── worker/
│       ├── jobs/
│       ├── processors/
│       ├── schedulers/
│       ├── queues/
│       └── lib/
│
├── packages/
│   ├── database/
│   │   ├── schema/
│   │   ├── migrations/
│   │   └── queries/
│   │
│   ├── shared/
│   │   ├── types/
│   │   ├── constants/
│   │   └── utilities/
│   │
│   ├── validation/
│   │
│   ├── olostep/
│   │
│   ├── llm-providers/
│   │   ├── interfaces/
│   │   ├── openai/
│   │   ├── anthropic/
│   │   ├── gemini/
│   │   └── perplexity/
│   │
│   ├── intelligence/
│   │   ├── prompt-generation/
│   │   ├── entity-detection/
│   │   ├── recommendation-classification/
│   │   ├── sentiment-analysis/
│   │   └── citation-analysis/
│   │
│   └── analytics/
│
├── supabase/
│   ├── migrations/
│   └── config.toml
│
├── .env.example
├── package.json
├── pnpm-workspace.yaml
├── turbo.json
├── tsconfig.base.json
└── README.md

Adjust the structure when actual implementation requirements justify it, but maintain clear separation of responsibilities.

---

# 3. Database Architecture

Use PostgreSQL through Supabase.

The initial database must support multi-tenancy from day one.

Required database entities:

### User and Workspace Management
- users
- workspaces
- workspace_members
- roles and permissions

### Business Management
- businesses
- business_locations
- brand_aliases
- business_services
- business_profiles

### Competitor Intelligence
- competitors
- competitor_businesses
- competitor_observations

### Prompt Intelligence
- prompts
- prompt_categories
- prompt_templates
- prompt_execution_configs

### LLM Monitoring
- model_runs
- model_responses
- provider_metadata
- monitoring_configs
- monitoring_schedules

### Recommendation Classification
- brand_mentions
- competitor_mentions
- entity_observations
- sentiment_observations
- recommendation_classifications

### Web Intelligence
- sources
- source_observations
- discovered_urls
- crawled_pages
- response_citations
- olostep_jobs

### Analytics
- visibility_snapshots
- visibility_metrics
- competitor_metrics
- historical_observations

### AI Recommendations
- recommendations
- recommendation_evidence
- recommendation_status_history

### SaaS Infrastructure
- usage_events
- api_usage
- jobs
- notifications
- audit_logs

Important database requirements:

1. Every business-related record must have appropriate workspace ownership.
2. Enforce tenant isolation using PostgreSQL RLS.
3. Keep database access behind a server-side authorization layer.
4. Store original LLM responses.
5. Store model identifiers and configurations.
6. Store timestamps for all monitoring observations.
7. Use appropriate foreign keys and indexes.
8. Use database migrations rather than manually changing production schemas.
9. Prevent duplicate monitoring observations using suitable unique constraints and idempotency keys.
10. Do not store secrets or provider API keys in ordinary business records.

---

# 4. Authentication and Security

Use Supabase Auth.

Required capabilities:
- Email/password authentication.
- Email verification.
- Password reset.
- Secure sessions.
- Workspace membership.
- Role-based access.
- Authorization checks on all protected operations.

Security requirements:
- Never expose service-role keys in frontend code.
- Never expose Olostep or LLM API keys to the browser.
- Validate all incoming request data.
- Enforce RLS policies.
- Apply rate limiting to sensitive endpoints.
- Secure webhook endpoints with signature verification or documented authentication mechanisms.
- Protect against cross-tenant data access.
- Validate ownership of records before modification or deletion.
- Store secrets in hosting environment variables.
- Never commit `.env` files.
- Avoid logging API keys, passwords or sensitive customer data.

---

# 5. UI Architecture and Dashboard Modules

The application should initially have these main navigation sections:

1. Overview
2. AI Visibility
3. Prompt Intelligence
4. AI Platforms
5. Competitors
6. Sources and Citations
7. Recommendations
8. Reports
9. Settings

Use reusable component patterns.

Required UI components:
- Sidebar navigation.
- Workspace switcher.
- Business selector.
- Metric cards.
- Interactive charts.
- Data tables.
- Date-range filters.
- Platform filters.
- Prompt filters.
- Competitor comparison components.
- Source and citation lists.
- Detailed model response viewer.
- Job status indicators.
- Notifications.
- Loading skeletons.
- Empty states.
- Error states.

Use a consistent design system with reusable spacing, typography, colors and component variants.

Do not create an excessive number of dashboard cards simply to make the interface look busy.

---

# 6. Analytics and Intelligence Requirements

The system must eventually calculate:

- AI mention rate.
- Recommendation rate.
- Share of voice.
- Top-three presence in explicitly ordered lists.
- Average recommendation position where meaningful.
- Positive, neutral and negative sentiment.
- Competitor mention rate.
- Citation coverage.
- Third-party source coverage.
- Visibility trends.
- Factual accuracy observations.

Important measurement rules:

1. Store raw model answers before classification.
2. Maintain traceability between extracted metrics and original responses.
3. Never invent ranking positions.
4. Distinguish brand recognition from actual recommendations.
5. Distinguish model-only from web-grounded observations.
6. Store the model configuration used for each observation.
7. Account for repeated observations and model randomness.
8. Clearly communicate sample size and measurement coverage.
9. Do not infer that a citation caused an LLM recommendation.
10. Do not claim that an API observation represents every consumer user's experience.

---

# 7. AI Agent Architecture

Build the agent layer separately from the main web application.

Initially use a modular tool-based architecture rather than introducing a complex multi-agent framework.

The future AI Visibility Strategist should have access to these tools:

- Business profile retrieval.
- Olostep web research.
- Website content analysis.
- Competitor research.
- LLM monitoring results.
- Citation analysis.
- Visibility analytics.
- Recommendation generation.

The agent must generate evidence-backed recommendations.

Every recommendation should contain:
- Issue identified.
- Supporting evidence.
- Suggested action.
- Priority.
- Estimated implementation effort.
- Confidence level.
- Related business or competitor.
- Relevant monitoring observations.

Start with recommendation generation and human approval. Do not implement autonomous website modifications in the initial version.

---

# 8. Testing and Code Quality

Required tooling:

- ESLint.
- Prettier.
- Vitest.
- Playwright.
- TypeScript strict checks.
- Git.

Testing requirements:

### Unit tests
- Business entity matching.
- Prompt classification.
- Recommendation classification.
- Metric calculations.
- Provider response normalization.
- Input validation.
- Usage calculations.

### Integration tests
- Database queries.
- Authentication and authorization.
- Olostep integration.
- LLM provider adapters.
- Job queue processing.
- Webhook processing.

### End-to-end tests
- User registration and login.
- Workspace creation.
- Business onboarding.
- Competitor creation.
- Prompt generation.
- Monitoring job creation.
- Monitoring result display.

Do not consider a feature finished merely because its UI renders. Its backend, validation, persistence, error handling and tests must also work.

---

# 9. Deployment and Infrastructure

Use the following deployment architecture:

### Frontend
- Vercel.
- Deploy Next.js application.

### Backend
- Next.js application server through Vercel.
- Keep application APIs lightweight.

### Background workers
- Railway.
- Deploy the separate Node.js worker process.
- Containerize the worker with Docker for reproducible deployments.

### Database
- Supabase PostgreSQL.

### Authentication
- Supabase Auth.

### Redis
- Managed Redis or Railway-compatible Redis infrastructure.

### File storage
- Supabase Storage.

### Monitoring
- Sentry for error monitoring.
- PostHog for product analytics.
- Pino for structured backend logs.

Separate development, staging and production environments.

Use CI checks for type checking, linting, tests and production builds.

---

# 10. Environment Variables

Create a documented `.env.example`.

Include placeholders for:

### Application
- NEXT_PUBLIC_APP_URL
- NODE_ENV

### Supabase
- NEXT_PUBLIC_SUPABASE_URL
- NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
- SUPABASE_SECRET_KEY
- DATABASE_URL

### Redis
- REDIS_URL

### Olostep
- OLOSTEP_API_KEY
- OLOSTEP_BASE_URL (only if required by the documented SDK/API configuration)

### OpenAI
- OPENAI_API_KEY

### Anthropic
- ANTHROPIC_API_KEY

### Gemini
- GEMINI_API_KEY

### Perplexity
- PERPLEXITY_API_KEY

### Monitoring
- SENTRY_DSN
- NEXT_PUBLIC_POSTHOG_KEY
- NEXT_PUBLIC_POSTHOG_HOST

Only include variables actually required by installed integrations. Use the latest documented Supabase key naming and SDK configuration rather than relying on deprecated conventions.

Never place server-only secrets in variables prefixed with `NEXT_PUBLIC_`.

---

# 11. Development and Engineering Rules

These requirements are mandatory.

1. Use TypeScript throughout the application.
2. Do not introduce Python unless a clear, documented requirement emerges.
3. Do not introduce microservices prematurely.
4. Keep the frontend, backend, database and worker responsibilities separated.
5. Use shared types and schemas.
6. Use dependency injection or clear interfaces for external integrations where appropriate.
7. Keep all API integrations modular.
8. Make provider integrations replaceable.
9. Use asynchronous processing for time-consuming operations.
10. Implement retries, timeouts and rate limits.
11. Maintain good error handling.
12. Use structured logging.
13. Never hardcode credentials.
14. Never leave incomplete placeholder implementations presented as finished features.
15. Avoid unnecessary dependencies.
16. Avoid duplicated business logic.
17. Document architectural decisions.
18. Use database migrations.
19. Write tests for critical business logic.
20. Prioritize correctness, maintainability, reliability and performance over rapid code generation.

Use current stable releases with compatible peer dependencies. Pin the selected versions in the lockfile and avoid unnecessary upgrades during implementation.

---

# 12. Explicitly Excluded From Initial Development

Do not introduce the following without a specific requirement:

- Python backend.
- MongoDB.
- LangChain or complex agent frameworks.
- Kubernetes.
- Microservices.
- Multiple database systems.
- Separate vector databases.
- Autonomous website publishing.
- Complex billing infrastructure.
- Unnecessary enterprise infrastructure.

PostgreSQL with optional pgvector support is sufficient initially.

A modular TypeScript architecture is preferred over premature infrastructure complexity.

---

# 13. Implementation Strategy

This project must be developed incrementally.

Do not attempt to implement the entire product in one generation.

Work phase by phase:

Phase 0: Technical validation and architecture decisions.

Phase 1: Monorepo initialization and application foundation.

Phase 2: Database, authentication and multi-tenancy.

Phase 3: Business onboarding and workspace management.

Phase 4: Olostep integration and web intelligence.

Phase 5: Prompt intelligence.

Phase 6: LLM provider integrations and response collection.

Phase 7: Entity recognition and recommendation classification.

Phase 8: Visibility analytics and competitor intelligence.

Phase 9: AI Visibility Strategist.

Phase 10: Reporting, automation and SaaS commercialization.

For every phase:

1. Inspect the existing codebase before making changes.
2. Define the scope and acceptance criteria.
3. Identify required packages and architectural changes.
4. Implement the complete functionality within that phase.
5. Write and execute appropriate tests.
6. Verify integration with existing functionality.
7. Document what was implemented.
8. Identify known limitations.
9. Provide the exact commands needed to run and test the result.

Do not move into the next phase until the current phase meets its acceptance criteria.

Do not rewrite working code unnecessarily.

Do not generate incomplete scaffolding for every future feature just to make the project appear advanced.

**The objective is a reliable, production-quality product built incrementally, not a large collection of half-implemented features.**

Before coding, inspect the repository and provide a technical implementation plan for Phase 0 and Phase 1. Wait for approval before making implementation changes.