# Marlytics UI

Angular 18 web app for **Marlytics**, wired to the [marlytics-api](../marlytics-api) gateway. It uses the same design system as the HTML prototype (tokens and components in `src/styles`).

## Run

```bash
# 1. Start the API (see marlytics-api README): gateway on http://127.0.0.1:4000
# 2. Start the UI; /api is proxied to the gateway (proxy.conf.json)
npm ci
npm start            # http://localhost:4200
npm run build        # production build in dist/marlytics-ui/browser
```

In production, serve `dist/marlytics-ui/browser` from any static host or CDN, routing `/api` to the gateway on the same origin. Otherwise, set `environment.apiUrl` and add the UI origin to the API's `CORS_ORIGINS`. A `Dockerfile` (nginx) is included.

## Screens (all live against the API)

| Screen | What it does |
|---|---|
| Sign in / Create account | Validation messages come from the API (problem+json). |
| Onboarding (4 steps) | Workspace and customer type, industry pack, region and goals, approval policy, business profile with *confirmed* facts, channel connection. |
| Dashboard | KPIs, per-channel table ("Not provided", never a fake zero), evidence-gated recommendations, inbox attention, upcoming posts. Panels load independently. |
| Content Studio | Draft, per-channel caption variants and media, **live channel-rule checks**, submit, schedule or publish now. Per-channel publishing results update live. |
| Calendar | Month view of scheduled and published posts. |
| Publishing queue | One job per post and channel: automatic retries with backoff, manual retry or cancel. |
| Approvals | Approve or request changes (a note is required). You cannot approve your own post. |
| Engagement inbox | Intents from the industry pack, lead, urgent and sensitive flags, which keywords matched. Template drafts from confirmed facts only. **Sensitive comments cannot be auto-drafted.** Sending needs the approval permission. Intent correction. |
| Intelligence | Recommendations with sample size, baseline and lift; day × hour heatmap in the workspace time zone; posts ranked by engagement rate. |
| Channels | Capability matrix per network, connect and disconnect (simulated OAuth in development), Phase 2/3 networks listed. |
| Settings & team | Workspace settings, members and roles, invitations, business profile, audit log (Owner/Admin). |

## Security in the browser

- **Access token kept in memory only.** The refresh token is in `sessionStorage` (per tab) and is rotated by the API on every use.
- **One refresh at a time.** Parallel 401s share a single refresh, so tabs never race into reuse detection. Requests are retried transparently after a refresh.
- **Idempotency-Key on every unsafe request.** A retried request never creates a duplicate.
- **Roles only hide controls.** The UI hides what a role cannot do, but the API enforces every permission.
- **Optimistic concurrency.** Every edit sends the `version` it was based on, and conflicts reload the latest data instead of overwriting.

## Tested

A Playwright journey runs in Chromium against the real API and MongoDB. It covers:

- register → 4-step onboarding → connect channels
- create a post (live rule checks) → mark ready → publish now → per-channel results
- second post → queue → calendar → inbox (sync, draft, approve and send; sensitive guard)
- dashboard with data → intelligence → channels → settings and audit
- session survives reload → mobile layout (no horizontal scroll) → sign out

## Not in this release

These Phase 2 screens exist in the prototype only:

- AI agents
- campaigns and budgets
- report builder
- learning loop
- ads connectors

Media upload storage is also not included: media is described by type, ratio and size so channel rules can be checked.
