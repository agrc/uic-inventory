set -e
cd "$(dirname "$0")/.."

echo "starting local dependencies"
docker compose up --detach --wait db cache

# Check if GCP credentials are valid
if ! gcloud auth application-default print-access-token &>/dev/null; then
  echo "authenticating with GCP"
  gcloud auth application-default login
fi

echo "starting frontend"
# SpaProxy does not start Vite under dotnet watch
# https://github.com/dotnet/aspnetcore/issues/64519
(cd src/api/uic-inventory && exec node_modules/.bin/vite --strictPort) &
vite_pid=$!
trap 'kill "$vite_pid" 2>/dev/null || true' EXIT

echo "starting api"
cd src/api

# Start API with watch
export ASPNETCORE_ENVIRONMENT=Development
# the launch profile would open the API's URL, which has no UI in development
export DOTNET_WATCH_SUPPRESS_LAUNCH_BROWSER=1
dotnet watch
