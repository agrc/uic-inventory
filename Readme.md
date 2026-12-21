# UIC Inventory

[![Release Events](https://github.com/agrc/uic-inventory/actions/workflows/release.yml/badge.svg)](https://github.com/agrc/uic-inventory/actions/workflows/release.yml)

Production: <https://uic-inventory.deq.utah.gov/>

Staging: <https://uic-inventory.dev.utah.gov/>

## Debugging

```sh
./scripts/watch.sh
```

## Rebuilding database

```sh
./scripts/rebuild_db.sh
```

chmod +x ./scripts/yada yada

## Secrets

### API secrets

Get `sync_gsm_secret_to_user_secrets` from our [MISC repository](https://github.com/utahugrc/MISC).

```sh
cd src/api
dotnet user-secrets init

sync_gsm_secret_to_user_secrets ut-dts-ugrc-uic-inventory-dev "Redis_Configuration" "Redis:Configuration"
sync_gsm_secret_to_user_secrets ut-dts-ugrc-uic-inventory-dev "UtahId_Authority" "UtahId:Authority"
sync_gsm_secret_to_user_secrets ut-dts-ugrc-uic-inventory-dev "UtahId_ClientId" "UtahId:ClientId"
sync_gsm_secret_to_user_secrets ut-dts-ugrc-uic-inventory-dev "UtahId_ClientSecret" "UtahId:ClientSecret"
sync_gsm_secret_to_user_secrets ut-dts-ugrc-uic-inventory-dev "CloudSql_Host" "CloudSql:Host"
sync_gsm_secret_to_user_secrets ut-dts-ugrc-uic-inventory-dev "CloudSql_Port" "CloudSql:Port"
sync_gsm_secret_to_user_secrets ut-dts-ugrc-uic-inventory-dev "CloudSql_Db" "CloudSql:Db"
sync_gsm_secret_to_user_secrets ut-dts-ugrc-uic-inventory-dev "CloudSql_Username" "CloudSql:Username"
sync_gsm_secret_to_user_secrets ut-dts-ugrc-uic-inventory-dev "CloudSql_Password" "CloudSql:Password"
sync_gsm_secret_to_user_secrets ut-dts-ugrc-uic-inventory-dev "App_AdminEmail" "App:AdminEmail"
sync_gsm_secret_to_user_secrets ut-dts-ugrc-uic-inventory-dev "SendGrid_Key" "SendGrid:Key"
sync_gsm_secret_to_user_secrets ut-dts-ugrc-uic-inventory-dev "UPLOAD_BUCKET" "UPLOAD_BUCKET"
sync_gsm_secret_to_user_secrets ut-dts-ugrc-uic-inventory-dev "STORAGE_BUCKET" "STORAGE_BUCKET"
sync_gsm_secret_to_user_secrets ut-dts-ugrc-uic-inventory-dev "GroundWaterContacts_Connection" "GroundWaterContacts:Connection"
```

### App secrets

For local development, the Vite dev server loads `VITE_API_KEY` from Secret Manager in
`ut-dts-ugrc-uic-inventory-dev`. Use Node.js 22.12 or newer and authenticate with
`gcloud auth application-default login`; your account needs access to the secret.
Production builds continue to receive the API key through the build environment.

## Database

Install the EF Core tools to run the migrations.

```sh
dotnet tool install --global dotnet-ef
```

Run migration script to setup and create schema.

```sh
./scripts/migrate_db.sh
```

May need to create an empty migration to get it to work the first time.

```sh
dotnet ef migrations add empty
```

One time per dotnet sdk install

```sh
dotnet dev-certs https --trust
```

## Running the project

### Start Containers

```shell
gcloud auth login --update-adc
docker compose -f docker-compose.yaml -f docker-compose.override.yaml up db cache
```

If the ports aren't mapping correctly, you may need to run `docker compose down` and then try the above command again.

### Start Functions

```shell
cd src/functions
pnpm start
```

The start script sets `dev=true`, so the report function returns PDF bytes directly instead of the signed URL JSON expected by the app. This mode is useful for testing with curl (using the bash scripts in `./scripts`), but downloading an inventory through the app will fail when the API tries to parse the PDF as JSON. Testing through the app requires running the function without `dev=true` and configuring credentials for signed URL generation.

### Start Dotnet Project

VSCode -> Debug -> .NET Core Launch (web)

## Deployment

> [!WARNING]
> There are a lot of chicken and egg issues with this project deployment.

### API deployment

1. Request the Cloud Run service account is attached to the DTS shared VPC
1. Request an authorized network for the Memorystore Redis
1. Update those values in the terraform and apply the plan. It will fail.
1. Update the `secret-appsettings` with the database password, redis URI, UtahID client information, and report function URI.

### Malware scanner deployment

1. Run the `Scheduled Events` GitHub Action to create the clam AV data
1. Run the `Workflow Dispatch Events` GitHub Action to create the clam AV Cloud Run

1. Rerun the terraform
