# LifeQuest Full-Stack Learning Project — Design Specification

**Date:** 2026-08-10  
**Status:** Approved for implementation planning

## 1. Product Summary

LifeQuest is a full-stack, game-inspired personal growth application. Users turn long-term goals into quests, track recurring habits, run focus sessions, and earn experience points and achievements from verified actions.

The project has two equal goals:

1. Be polished and distinctive enough to present as a public GitHub portfolio project.
2. Be organized as a practical React and Node.js learning reference for a developer who already knows modern JavaScript and is learning React with TypeScript.

The application will use original product design and implementation. Its structural conventions are informed by [Bulletproof React](https://github.com/alan2207/bulletproof-react), while its REST authentication and CRUD layering take inspiration from the [RealWorld Express/Prisma example](https://github.com/gothinkster/node-express-realworld-example-app). The learning coverage follows the React documentation's emphasis on components, state, events, lists, forms, one-way data flow, reducers, context, and Hooks.

## 2. Goals and Non-Goals

### Goals

- Teach common React syntax and application patterns in production-shaped code.
- Demonstrate a complete TypeScript data flow from React to Node.js and MySQL.
- Include secure email/password registration, login, refresh, logout, and ownership checks.
- Cover meaningful CRUD, filtering, pagination, forms, charts, timers, themes, responsive layout, and error states.
- Supply seed data, Docker-based local setup, automated tests, CI, and learning documentation.
- Keep feature modules small enough to understand independently.

### Non-Goals for Version 1

- Friends, social feeds, leaderboards, chat, or real-time collaboration.
- Payments, subscriptions, maps, or third-party OAuth.
- Native mobile applications.
- A microservice architecture or event broker.
- User-authored achievement rules or arbitrary workflow automation.

These omissions keep the first version focused on React fundamentals and a coherent full-stack architecture.

## 3. Core User Journey

1. A visitor registers or logs in.
2. The user creates a long-term goal such as “Master React.”
3. The goal is divided into tasks with priority, tags, due dates, difficulty, and XP rewards.
4. The user creates daily or weekly habits and records check-ins.
5. The user runs Pomodoro-style focus sessions, optionally linked to a task.
6. Completing eligible actions awards XP through backend-controlled rules.
7. Total XP determines the user's level and can unlock achievements.
8. The dashboard and analytics pages visualize daily and weekly progress.

## 4. Feature Scope and React Learning Map

### Authentication

- Registration, login, logout, session refresh, and current-user profile.
- Controlled inputs, event handlers, conditional rendering, React Hook Form, Zod, Context, and protected routes.

### Dashboard

- Level and XP progress, today's quests, habit summary, focus snapshot, recent achievements, and quick actions.
- Component composition, props, list rendering, parallel queries, skeletons, empty states, and derived values.

### Goals and Tasks

- Goal and task CRUD, status changes, search, tags, sorting, filters, and server pagination.
- Query parameters, modal forms, mutations, optimistic UI where safe, cache invalidation, and rollback.

### Habit Tracking

- Daily or weekly habits, check-in toggling, streak calculation, and a calendar heatmap.
- Date utilities, state lifting, reusable controlled components, custom Hooks, and accessible grid UI.

### Focus Mode

- Configurable focus/break intervals, pause/resume, task linking, completion recording, and history.
- `useEffect`, cleanup, `useRef`, Zustand, document visibility, and timer restoration from timestamps.

### Achievements and Analytics

- Achievement gallery, unlock states, task/habit/focus trends, completion rate, XP history, and focus duration charts.
- Recharts, `useMemo`, API aggregation data, responsive visualization, and accessible chart summaries.

### Profile and Preferences

- Display name, avatar, theme, timer defaults, and account actions.
- File upload, forms, Theme Context, cache invalidation, and authenticated updates.

## 5. Visual Direction

The approved direction is **Adventure Console**:

- Default dark appearance built from deep navy surfaces.
- Fluorescent green for progress and primary actions.
- Amber for rewards, urgency, and quest highlights.
- Teal, violet, and coral as restrained category accents.
- Compact game-terminal flavor without fantasy ornamentation or visual clutter.
- A complete light theme using the same semantic design tokens.
- Responsive navigation: persistent sidebar on desktop and drawer/bottom-level navigation on small screens.
- Clear keyboard focus states, semantic headings, labeled controls, reduced-motion support, and AA-level contrast targets.

## 6. Technical Architecture

The repository will be an npm-workspaces TypeScript monorepo:

```text
lifequest/
├── apps/
│   ├── web/                 # Vite + React client
│   └── api/                 # Node.js + Express REST API
├── packages/
│   └── shared/              # DTOs, enums, constants, and Zod schemas
├── docs/                    # Architecture and learning guides
├── docker-compose.yml       # Local MySQL services
└── package.json             # Root scripts and workspace configuration
```

### Web Application

- React 19 with TypeScript and Vite.
- React Router for route layout, URL state, protected routes, and not-found handling.
- TanStack Query for all server state, request deduplication, caching, mutations, retries, and invalidation.
- Zustand only for genuine client state such as the focus timer and small cross-page UI preferences.
- React Hook Form and Zod for typed forms.
- Tailwind CSS and shadcn/ui components built on accessible primitives.
- Recharts for analytics and Lucide for icons.
- `date-fns` for date calculations and formatting.

The client will follow a feature-first structure. Shared primitives live under `components`, while each feature owns its API hooks, components, types, and utilities. Cross-feature composition occurs at the application or route level.

### API Application

- Node.js and Express with strict TypeScript.
- Routes map HTTP endpoints to thin controllers.
- Middleware handles authentication, authorization, validation, rate limiting, and request IDs.
- Controllers translate HTTP input and output only.
- Services contain business rules and transaction boundaries.
- Prisma provides typed MySQL access and migrations.
- Zod validates environment variables and incoming request data.
- Helmet, CORS credential rules, bcrypt password hashing, and structured logging provide baseline security and diagnostics.

### Shared Package

The shared package exposes request/response DTO schemas, enums, validation rules, and safe constants. It does not expose server implementation details or Prisma models to the web application.

## 7. State Ownership and Data Flow

- URL state owns shareable filters, search text, sorting, and page numbers.
- Local React state owns component-specific interaction state such as an open dialog.
- React Hook Form owns in-progress form values and validation state.
- TanStack Query owns remote entities and aggregated dashboard data.
- Zustand owns the resumable focus-timer state and no server entity data.
- MySQL is the source of truth for users, quests, check-ins, sessions, XP, and achievements.

Example task-completion flow:

1. The user marks a task complete.
2. A TanStack Query mutation sends the authenticated request.
3. Authentication and Zod middleware validate the user and payload.
4. The task service verifies ownership and current status.
5. A database transaction completes the task, creates an XP ledger entry, updates cached total XP, evaluates achievements, and commits together.
6. The API returns the updated task, XP delta, level, and newly unlocked achievements.
7. The client updates or invalidates the affected task, dashboard, profile, and achievement queries.
8. The interface shows a toast and reduced-motion-aware XP feedback.

Duplicate completion requests are idempotent at the service and database constraint level and cannot award XP twice.

## 8. Data Model

### User

Stores identity, password hash, profile fields, cached total XP, level, and user preferences. Email is unique and normalized.

### AuthSession

Stores a hash of each refresh token, expiry, creation, and revocation metadata. Refresh rotation revokes the previous token.

### Goal

Belongs to a user and stores title, description, status, color, target date, and timestamps.

### Task

Belongs to a user and optionally a goal. Stores title, description, priority, status, tags, due date, XP reward, and completion time.

### Habit

Belongs to a user and stores name, schedule type, target weekdays or weekly target, XP reward, active state, and display metadata.

### HabitCheckin

Belongs to a habit and user. Stores the check-in date and awarded XP. A unique constraint on habit and local date prevents duplicate rewards.

### FocusSession

Belongs to a user and optionally a task. Stores planned duration, actual duration, status, start/end timestamps, and awarded XP.

### XpTransaction

An immutable ledger entry with user, amount, source type, source record ID, and timestamp. A unique source constraint prevents duplicate awards.

### Achievement and UserAchievement

`Achievement` is seeded reference data describing a stable achievement key and threshold. `UserAchievement` records when a specific user unlocked it, with a unique user/achievement pair.

## 9. Authentication and Authorization

- Passwords are hashed with bcrypt and are never returned or logged.
- A short-lived access token and rotating refresh token are stored in `HttpOnly`, `Secure` in production, and `SameSite` cookies.
- The client sends credentialed requests and never reads token values.
- Refresh is attempted once after an authentication failure; a failed refresh clears session state and returns to login.
- Every user-owned resource query includes the authenticated user ID. Knowing another resource ID never grants access.
- Authentication routes are rate-limited, request bodies are size-limited, and production CORS origins are explicit.

## 10. API Conventions

- REST routes are versioned under `/api/v1`.
- Collection endpoints use query parameters for search, filters, sorting, and pagination.
- Successful list responses include items and pagination metadata.
- Mutating endpoints return the resource state needed to update the UI.
- Expected errors use a stable structure:

```json
{
  "error": {
    "code": "TASK_ALREADY_COMPLETED",
    "message": "This task is already complete.",
    "details": {},
    "requestId": "request-id"
  }
}
```

- Error codes, rather than English messages, drive client behavior and localization-safe logic.

## 11. Error Handling

- Client and server both validate forms, but server validation is authoritative.
- The API distinguishes invalid input, unauthenticated access, forbidden access, missing resources, business conflicts, rate limits, and unexpected failures.
- A central Express error middleware maps known errors and hides internal stack traces in production.
- Each screen includes loading, empty, recoverable error, and success states.
- Query retries are limited to transient failures and never blindly retry validation or authorization errors.
- React Error Boundaries handle unexpected render failures; ordinary request errors remain local to the affected screen.
- Structured logs include a request ID and exclude passwords, raw tokens, cookies, and private request bodies.

## 12. Testing Strategy

### Unit Tests

Vitest covers date utilities, XP/level calculations, streak rules, custom Hooks, reducers or stores, and service-level domain rules.

### Component Tests

React Testing Library and MSW cover authentication forms, protected routing, task and habit interactions, loading and empty states, errors, and accessible keyboard behavior.

### API Integration Tests

Supertest runs the Express application against a dedicated MySQL test database. Tests cover registration, login, refresh rotation, CRUD, ownership isolation, validation, transaction rollback, and duplicate XP prevention.

### End-to-End Tests

Playwright covers the critical public demonstration path: register, create a goal, add and complete a task, observe XP growth, check in a habit, and inspect analytics.

### Continuous Integration

GitHub Actions runs formatting checks, ESLint, TypeScript checks, unit tests, integration tests, and production builds. CI uses a MySQL service container and never relies on a developer's local database.

## 13. Documentation and Teaching Aids

The repository will include:

- A polished README with screenshots, feature list, architecture overview, local setup, scripts, test instructions, and deployment notes.
- `docs/learning-path.md`, ordering source modules from beginner to advanced.
- `docs/react-concepts.md`, mapping React syntax and Hooks to concrete project files.
- `docs/api.md`, documenting authentication, endpoint conventions, and example requests.
- `.env.example`, seed credentials, and deterministic demo data.
- Focused comments only where the reason is not obvious; comments will explain decisions rather than restate code.

## 14. Delivery and Deployment Shape

- `docker compose up` starts local MySQL services.
- Root scripts install, develop, test, lint, type-check, build, migrate, and seed the workspaces consistently.
- Web and API builds remain independently deployable.
- Production configuration is environment-driven; secrets are never committed.
- The repository will be ready to push to the user's GitHub account and suitable for adding a public web/API deployment later without changing application boundaries.

## 15. Acceptance Criteria

The first version is complete when:

- A new developer can follow the README and run web, API, and MySQL locally.
- Users can register, log in, refresh a session, log out, and only access their own data.
- Goals, tasks, habits, check-ins, and focus sessions persist in MySQL.
- Completing eligible actions awards XP exactly once and unlocks deterministic achievements.
- Dashboard and analytics views update after mutations without a full-page reload.
- All defined pages have responsive, keyboard-accessible loading, empty, error, and success states.
- Formatting, linting, type checking, automated tests, and production builds pass in CI.
- Learning documents point to real, working examples of the React concepts promised by the project.
