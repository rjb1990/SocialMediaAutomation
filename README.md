# Social Media Dashboard

A lightweight TypeScript learning project for social media automation. It
combines a React dashboard with a planned local-inference workflow and human
review before publishing. The intended audience is students who want to learn
how the pieces fit together and implement them themselves.

## Intended workflow

1. Provide a topic, trusted source material, instructions and an output schema.
2. Use a local Qwen model served by llama.cpp to produce a platform-specific draft.
3. Validate the draft against the evidence and record the input, output and audit.
4. Have a person review, revise, approve or reject it.
5. Schedule and publish approved content through the relevant provider.

The schema, evidence checks and review step are design goals, not guarantees
provided by the current scaffolding. Provider authentication, rate limiting,
secure credential handling and approval enforcement still need implementation.

## Project architecture

```text
.
├── src/
│   ├── main.tsx                     React entry point
│   ├── components/
│   │   └── SocialApprovalDashboard.tsx
│   ├── types/
│   │   └── socialQueue.ts           Shared queue and payload types
│   └── server/
│       ├── routes/
│       │   ├── socialQueue.ts       Fastify queue API plugin
│       │   └── ConnectionRouter.ts  Planned Fastify connection router
│       ├── connections/
│       │   ├── SocialConnection.ts  Shared provider contracts
│       │   ├── FacebookConnection.ts
│       │   ├── InstagramConnection.ts
│       │   ├── LinkedInConnection.ts
│       │   ├── RedditConnection.ts
│       │   ├── XConnection.ts
│       │   └── YouTubeConnection.ts
│       └── services/
│           ├── DraftWorkflow.ts     Inference, draft and validation skeletons
│           └── ReviewAndPublishing.ts
├── index.html                       Web entry point
├── vite.config.ts                   Web build and development proxy
├── capacitor.config.ts              Capacitor app configuration
├── tsconfig.json                    Front-end and shared TypeScript config
├── tsconfig.server.json             Server TypeScript build config
├── package.json                     Dependencies and scripts
├── package-lock.json                Locked dependency tree
├── node_modules/                    Installed dependencies
├── dist/                            Generated server build output
└── www/                             Generated web build output
```
I love ASCII.

The final three directories are generated locally; `dist/` and `www/` are not
source files.

## Prompt and output scaffolding

The original prompt example was not valid JSON or a JSON Schema: it contained
missing commas and quotes, and placed prose where JSON values or schema
keywords were needed. A prompt request and an output schema serve different
purposes:

- `DraftRequest` in `src/server/services/DraftWorkflow.ts` carries the
  `provider`, `topic`, `evidence`, `instructions` and `outputSchema`. Each
  evidence item has an `id`, `content` and `source`.
- The instructions can ask for British English, a style informed by supplied
  examples, platform-specific writing and claims grounded in the evidence.
  Drafting and validation are separate stages, followed by human review.
- `outputSchema` describes the expected **generated payload**, rather than the
  evidence or the prompt itself. The following example matches the fields of
  `SocialPostPayload` in `src/types/socialQueue.ts`:

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "topic_summary": { "type": "string" },
    "source_excerpt": { "type": "string" },
    "hook": { "type": "string" },
    "segments": {
      "type": "array",
      "items": { "type": "string" }
    },
    "hashtags": {
      "type": "array",
      "items": { "type": "string" }
    },
    "char_count": { "type": "integer", "minimum": 0 },
    "audit": {
      "type": "object",
      "properties": {
        "grounded_in_source": { "type": "boolean" },
        "hallucination_risk": {
          "type": "string",
          "enum": ["low", "medium", "high"]
        },
        "requires_manual_review": { "type": "boolean" },
        "notes": { "type": "string" }
      },
      "required": [
        "grounded_in_source",
        "hallucination_risk",
        "requires_manual_review",
        "notes"
      ],
      "additionalProperties": false
    }
  },
  "required": [
    "topic_summary",
    "hook",
    "segments",
    "hashtags",
    "char_count",
    "audit"
  ],
  "additionalProperties": false
}
```

This is an illustrative schema, not a file or an active validator. The
inference and validation methods are not implemented, and llama.cpp schema
support depends on the version and integration. Schema validation checks
structure, not whether claims are true, whether `char_count` matches the text,
or whether a post has been approved. These need separate checks and human
review.

## Current implementation

- The React dashboard calls `/api/social-queue` to display and manage queue
  items. Vite proxies `/api` to `http://localhost:3000` during development.
- `socialQueueRoutes` implements queue endpoints using Fastify, PostgreSQL and
  Zod. It expects a PostgreSQL pool and a `social_queue` table; draft
  regeneration also requires a supplied Qwen callback.
- There is currently no server entry point that starts Fastify or registers
  these routes, and no database setup is supplied. Starting Vite alone therefore
  does not make the queue API available.
- The connection classes cover Facebook, Instagram, LinkedIn, Reddit, X and
  YouTube. The connection router and workflow services are unregistered
  skeletons whose methods throw until students implement them. There are no
  working provider integrations, inference calls or automatic publishing yet.
- The existing queue types include Facebook, X, LinkedIn, Reddit and separate
  YouTube Short and Community formats, but not Instagram. Connecting the
  skeletons to the queue requires reconciling these types.

## Packages and output

- **React and React DOM** render the dashboard; **Vite** and its React plugin
  build and serve the web application.
- **Fastify**, **pg** and **Zod** support the queue API, PostgreSQL access and
  request validation. TypeScript and the `@types` packages provide development
  and type-checking support.
- **Capacitor core, CLI, Android and iOS** are retained for the intended native
  wrappers. `capacitor.config.ts` points to `www/`; native platform projects
  are not currently present.
- `npm run build:web` generates the web bundle in `www/` and replaces existing
  contents there. `npm run build` compiles the server and shared types into
  `dist/`. Neither output is a configured, runnable API server by itself.

## Getting started

From the project root, with Node.js and npm installed:

```sh
npm ci
npm run typecheck
npm run dev
```

Open the address printed by Vite. The dashboard needs a separately configured
queue API to load data. To build the web or server output, run
`npm run build:web` or `npm run build`, respectively.

Some other scripts in `package.json` refer to project files or server entry
points that are not present; they are not currently usable. No lint
configuration, test suite, Worker project or production deployment is supplied.

## Learning roadmap

- Implement the llama.cpp client and structured draft/validation stages with
  source-grounded prompts and output validation.
- Build the API server, database schema and audit persistence.
- Implement human approval and scheduling so unapproved drafts cannot publish.
- Implement provider-specific authentication, permissions, rate limits and
  publishing, including any manual delivery paths required by a provider.
- Add tests and native projects before deploying or publishing an application.
