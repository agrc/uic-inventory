# UIC Inventory

[![Release Events](https://github.com/agrc/uic-inventory/actions/workflows/release.yml/badge.svg)](https://github.com/agrc/uic-inventory/actions/workflows/release.yml)

UIC Inventory is a web application for managing Underground Injection Control (UIC) inventories. The app has a .NET API and a Vite/React frontend.

- Production: <https://uic-inventory.deq.utah.gov/>
- Staging: <https://uic-inventory.dev.utah.gov/> (Not currently working, receives error 500)

## Run locally

### Requirements

Install these before starting:

- .NET 10 SDK
- Node.js 22.12 or newer and npm
- [Rancher Desktop](https://rancherdesktop.io/), running with the **dockerd (moby)** container engine (this provides the `docker` and `docker compose` commands)
- Google Cloud CLI (`gcloud`)
- Access to the `ut-dts-ugrc-uic-inventory-dev` Google Cloud project and its secrets
- UtahID development OAuth credentials

The app uses local PostgreSQL and Redis containers, but some integrations still require UGRC Google Cloud and UtahID access. If you do not have that access, ask a project maintainer to help you get set up.

### 1. Install frontend dependencies

From the repository root:

```sh
cd src/api/uic-inventory
npm ci
cd ../../..
```

### 2. Configure development credentials

From the repository root, authenticate to Google Cloud. This command logs in to the gcloud CLI (needed by the secrets helper) and updates Application Default Credentials (used by the Vite dev server to read `VITE_API_KEY` from Secret Manager).

```sh
gcloud auth login --update-adc
```

`sync_gsm_secret_to_user_secrets` is a shell function defined in [`bash/secrets.sh` in MISC](https://github.com/utahugrc/MISC/blob/main/bash/secrets.sh); it is not a command installed with this repository. If you have not already checked out MISC, clone it next to this repository, then load the function into your current terminal:

```sh
git clone https://github.com/utahugrc/MISC.git ../MISC
source ../MISC/bash/secrets.sh
```

If MISC is already checked out elsewhere, use its path in the `source` command instead. You need to source the file again in each new terminal where you want to use the helper.

From the repository root, point the API at the local database and Redis, then use the helper to copy the development values into .NET user-secrets:

```sh
cd src/api
dotnet user-secrets set "CloudSql:Host" "localhost"
dotnet user-secrets set "Redis:Configuration" "localhost:6379"
sync_gsm_secret_to_user_secrets ut-dts-ugrc-uic-inventory-dev "UtahId_Authority" "UtahId:Authority"
sync_gsm_secret_to_user_secrets ut-dts-ugrc-uic-inventory-dev "UtahId_ClientId" "UtahId:ClientId"
sync_gsm_secret_to_user_secrets ut-dts-ugrc-uic-inventory-dev "UtahId_ClientSecret" "UtahId:ClientSecret"
sync_gsm_secret_to_user_secrets ut-dts-ugrc-uic-inventory-dev "App_AdminEmail" "App:AdminEmail"
sync_gsm_secret_to_user_secrets ut-dts-ugrc-uic-inventory-dev "SendGrid_Key" "SendGrid:Key"
sync_gsm_secret_to_user_secrets ut-dts-ugrc-uic-inventory-dev "UPLOAD_BUCKET" "UPLOAD_BUCKET"
sync_gsm_secret_to_user_secrets ut-dts-ugrc-uic-inventory-dev "STORAGE_BUCKET" "STORAGE_BUCKET"
sync_gsm_secret_to_user_secrets ut-dts-ugrc-uic-inventory-dev "GroundWaterContacts_Connection" "GroundWaterContacts:Connection"
cd ../..
```

Do not put credentials in the repository. The local database and Redis use development-only settings and should not be exposed outside your machine.

### 3. Start local services and create the database schema

Start Rancher Desktop and wait for it to finish starting. Then, from the repository root:

```sh
docker compose up --detach --wait db cache
dotnet tool install --global dotnet-ef --version "10.*"
./scripts/migrate_db.sh
```

The database and Redis are available on `localhost:5432` and `localhost:6379`. The migration script connects to this local database. On a new database, it logs an `ERR` for a failed `SELECT ... FROM "__EFMigrationsHistory"` query. This is expected because that table does not exist yet. A warning that `~/.dotnet/tools` is not on your `PATH` does not stop `dotnet ef` from working.

### 4. Run the app

From the repository root:

```sh
./scripts/watch.sh
```

The script starts the local services if needed, checks Google Cloud credentials, starts the Vite dev server, and runs the API with `dotnet watch`. Open <http://localhost:5173> (the API itself listens on <https://localhost:7004> and has no UI in development). Sign-in uses the configured UtahID development account. Stop the app with `Ctrl+C`; stop the containers later with `docker compose down` (database data is retained in the Compose volume).

Before the first run, trust the local HTTPS certificate with `dotnet dev-certs https --trust`, or your browser will warn you during sign-in.

## Optional: PDF report function

The API expects the report function at `http://localhost:8080/pdf` when running in Development. To work on report generation, install pnpm and start the function in a separate terminal:

```sh
cd src/functions
pnpm install
pnpm start
```

This development command returns PDF bytes directly, which is useful for testing the function but is not compatible with downloading reports through the app (the app expects a signed-URL response). Full report downloads require a function configured for signed-URL generation and the appropriate Google Cloud Storage access.

## Troubleshooting

- **Vite cannot read `VITE_API_KEY`:** Confirm that `gcloud auth application-default login` succeeded and your account can access the development project's Secret Manager secret.
- **The API stops during startup mentioning UtahID settings:** Set `UtahId:Authority`, `UtahId:ClientId`, and `UtahId:ClientSecret` in .NET user-secrets as described above.
- **`failed to connect to the docker API`:** Start Rancher Desktop and confirm its container engine is set to **dockerd (moby)**.
- **`Value cannot be null. (Parameter 'database')`:** Set `CloudSql:Host` as shown in step 2.
- **Database connection or migration errors:** Confirm that Rancher Desktop is running and `docker compose ps` shows `db` and `cache` running. To recreate the database from scratch, run `docker compose down --volumes` and then repeat step 3. This permanently deletes the local database data.

## Other development commands

- Build the API: `./scripts/build.sh`
- Run API tests: `dotnet test src/api.tests/api.tests.csproj`
- Run frontend tests: from `src/api/uic-inventory`, run `npm test`

## Deployment

> [!WARNING]
> Deployment has infrastructure dependencies and ordering requirements; coordinate with the project maintainers before deploying.

### API

1. Attach the Cloud Run service account to the DTS shared VPC.
1. Request an authorized network for Memorystore Redis.
1. Update the Terraform values and apply the plan (the first apply may fail while dependencies are created).
1. Update `secret-appsettings` with the database password, Redis URI, UtahID client information, and report function URI.

### Malware scanner

1. Run the `Scheduled Events` GitHub Action to create the ClamAV data.
1. Run the `Workflow Dispatch Events` GitHub Action to create the ClamAV Cloud Run service.
1. Rerun Terraform.
