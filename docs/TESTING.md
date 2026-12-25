# Testing

```bash
npm run typecheck
npm test
npm run build && npm run test:e2e -- --trace off
```

| Suite | Needs | Covers |
|---|---|---|
| `tests/unit` | nothing | Dataset checks, templates, AI adapters against a local stand-in server |
| `tests/integration` | database `umbra_test` | Spoiler views, roles, row-level security, community visibility, imports |
| `tests/e2e` | a build, database `umbra_e2e` | The production build in Chromium |

The integration tests **wipe their database**, so its name must contain "test". Create it once with `createdb umbra_test`. The browser tests create and fill theirs. Set `TEST_DATABASE_URL` or `E2E_DATABASE_URL` to use others. If no browser is installed, run `npx playwright install chromium`.

## The spoiler audit

`tests/e2e/checkpoints.spec.ts` reads as a strict reader at chapters **100, 500, 1000 and 1886**. It lists every later name, sentence, value and chapter title in the dataset, requests every section, several profiles and the APIs, and fails if one of them appears anywhere in the response. It also checks that undiscovered entries answer like unknown ones and that every archive section has content.

Titles of up to 15 letters, and texts that match something already known, are left out of the list because they would give false alarms.

## Not covered

- Real AI, embedding, e-mail and OAuth providers. The code for them has not run against the live services.
- Browsers other than Chromium, and real devices.
- Load.
