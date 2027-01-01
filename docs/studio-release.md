# The Studio release and watch job

The Studio Mac publishes `main` to [dog.nonarkara.org](https://dog.nonarkara.org) and
watches the live site. Hosting stays on Cloudflare: if the Studio is off, the site keeps
running, but nothing is published and nobody is watching.

**Who publishes now: the laptop** (`npm run deploy`). Publishing from the Studio is off.

The owner must pick **one** automatic publisher, never two:

1. **GitHub Actions** (this repository now carries `.github/workflows/deploy.yml`). After Companion checks pass on `main`, the workflow deploys with Wrangler. It runs only when the `CLOUDFLARE_API_TOKEN` repository secret exists, and skips cleanly otherwise. Until that secret is added, the laptop remains the live publisher.
2. **The Studio Mac job** described below. Leave it off while Actions is the chosen publisher.

Two publishers can roll each other back. Do not enable the Studio job while the Actions deploy is the chosen path, and do not add the Cloudflare token if the Studio job is later turned on.

## What it does

`release`, every 60 seconds: takes a new commit on `main` once its GitHub checks have
passed, updates the Studio checkout (fast-forward only), runs `npm run test:domain`, calls
`scripts/deploy-verified.sh`, then compares the live site with the build. If the live site
answers with something else for about two minutes, it puts the previous Cloudflare version
back once, opens an issue and stops. If the site gives no answer at all, it waits: that is
a network fault, not a bad build.

`watch`, every 5 minutes: the page, `/api/health` and one dog picture. One issue opens per
outage and closes itself on recovery. It runs separately, so a long release never blocks it.

It publishes nothing while any of these is true:

- the Data drive is missing, or is not the expected drive;
- the Studio checkout has uncommitted changes or is not on `main`;
- the checks for the newest commit have not passed;
- `worker/`, `migrations/` or the Wrangler config changed since the last release;
- an earlier release was rolled back and nobody has resumed.

The worker also uses a few files under `src/` and the `@clerk/backend` package. Changes to
those do not wait for the owner.

It only ever rolls back a version it published itself. If it finds a version from anyone else
that it does not recognise, it changes nothing and opens an issue.

## Setting it up on the Studio

In the Studio's own Terminal, signed in as `non`:

```bash
cd /Volumes/Data/Projects/dog && git pull --ff-only && bash scripts/studio/install.sh
```

The installer downloads Node 24 (about 50 MB, from nodejs.org, checksum verified) into the
job's own folder. The Studio's normal Node does not change. Rerun it after any change to
`scripts/studio/`; the job does not update its own guards.

Sign in to GitHub:

```bash
gh auth login
```

Sign in to Cloudflare, using the job's Node:

```bash
cd /Volumes/Data/Projects/dog && export PATH="$HOME/Library/Application Support/dog-release/node/bin:$PATH" && npm ci && node node_modules/wrangler/bin/wrangler.js login
```

Record the commit that is live now, then turn publishing on:

```bash
~/Library/Application\ Support/dog-release/release-watch.sh released COMMIT
```

```bash
~/Library/Application\ Support/dog-release/release-watch.sh enable
```

## Everyday commands

All start with `~/Library/Application\ Support/dog-release/release-watch.sh`:

| Command | Effect |
| --- | --- |
| `status` | what is live, and what it is waiting for |
| `disable` / `enable` | turn publishing off / on |
| `approve COMMIT` | allow a commit that changes server files; run any database migration first |
| `resume` | continue after a rollback or an unclear publish; the failed commit is never published again |

If `status` blames the Data drive although it is mounted, macOS may be denying background
jobs access to it: allow `/bin/bash` under System Settings, Privacy & Security, Full Disk
Access.

Logs: `~/Library/Logs/dog-release.log` and `~/Library/Logs/dog-watch.log`.

## Tests

`bash scripts/studio/test-release-watch.sh` runs every decision against fake services, then
deletes each tagged guard in turn and requires its test to fail. CI runs it too.

Rollback rehearsal (live; ask the owner first). After a normal release, read the current
and previous version ids with
`node node_modules/wrangler/bin/wrangler.js deployments list` (set `PATH` as in the sign-in
step). Add a space to the end of
`dist/index.html`, write `COMMIT PREVIOUS_VERSION` to `pending` in the job's folder (leave its `deploy.log` alone) and wait
two minutes. The job sees a mismatch, rolls back once, opens an issue and stops. Then
`resume` and push a new commit.
