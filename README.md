# envdiff

Detect `.env` drift across environments before it breaks your deploys.

Zero dependencies. Works anywhere Node runs.

## The problem

You add `STRIPE_WEBHOOK_SECRET` to your app. It works locally. You deploy to staging — silent crash. Someone forgot to set the key. `envdiff` catches this in CI before it ever ships.

## Install

```bash
npm install -g envdiff
# or use without installing:
npx envdiff
```

## Usage

```bash
# compare .env.example → .env (defaults)
envdiff

# check a specific env file
envdiff --env .env.local

# compare against multiple environments
envdiff --env .env.local --against .env.staging .env.production

# fail CI on any issue (not just missing keys)
envdiff --strict
```

## Output

```
  envdiff v0.1.0
  source of truth: .env.example

  → .env
  ✗  MISSING (2)
       STRIPE_WEBHOOK_SECRET
       REDIS_URL
  ⚠  EMPTY (1)
       DATABASE_URL  (set but blank)
  ~  UNDOCUMENTED (1)
       LEGACY_AUTH_TOKEN  (in env, not in .env.example)
  ✓  40 keys match
```

## CI integration

```yaml
# GitHub Actions
- name: Check env drift
  run: npx envdiff --env .env.ci --strict
```

```bash
# Pre-deploy hook
envdiff --env .env.production && ./deploy.sh
```

## Exit codes

| Code | Meaning |
|------|---------|
| `0`  | All keys present and set |
| `1`  | Issues found (missing keys, or any issue with `--strict`) |
| `2`  | File not found or bad arguments |

## Options

| Flag | Description | Default |
|------|-------------|---------|
| `--example <file>` | Source of truth | `.env.example` |
| `--env <file>` | Primary env to check | `.env` |
| `--against <files...>` | Additional envs to compare | — |
| `--strict` | Exit 1 on any issue | off |
| `--version` | Print version | — |
| `--help` | Show help | — |

## License

MIT