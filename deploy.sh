#!/usr/bin/env bash
set -Eeuo pipefail
umask 077

# The existing Jer-VM Compose service uses this local production image.
compose_dir=/docker-volumes
service=seerr
production_image=seerr-yeet:2025-old-movies
mode=${1:---check}
case "$mode" in
  --check|--deploy) ;;
  -h|--help)
    printf 'Usage: bash deploy.sh [--check|--deploy]\n'
    exit 0 ;;
  *) printf 'Unknown option: %s\n' "$mode" >&2; exit 2 ;;
esac
[[ $# -le 1 ]] || exit 2

repo=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
cd "$repo"

# Run the freshly pulled script, so changes to deployment logic apply now.
if [[ ${SEERR_DEPLOY_UPDATED:-} != "$$" ]]; then
  checkout_status=$(git status --porcelain)
  [[ -z $checkout_status ]] || {
    echo 'Source checkout is not clean; refusing to pull.' >&2
    exit 1
  }
  git pull --ff-only
  SEERR_DEPLOY_UPDATED=$$ exec bash "$repo/deploy.sh" "$mode"
fi

exec 9>"$compose_dir/.seerr-deploy.lock"
flock -n 9 || { echo 'Another Seerr deployment is running.' >&2; exit 1; }

compose() { (cd "$compose_dir" && docker compose "$@"); }
compose config --quiet
[[ $(compose config --images "$service") == "$production_image" ]] || {
  echo "Expected $service to use $production_image in Compose." >&2
  exit 1
}

production=$(compose ps -a -q "$service")
[[ -n $production && $production != *$'\n'* ]] || {
  echo 'Expected exactly one existing Compose Seerr container.' >&2
  exit 1
}
state=$(docker inspect -f '{{.State.Status}}' "$production")
case "$mode:$state" in
  --check:exited|--deploy:exited|--deploy:running) ;;
  *) echo 'Check mode requires stopped Seerr; deploy mode requires an existing running or stopped Seerr.' >&2
     exit 1 ;;
esac
[[ $(docker inspect -f '{{range .Mounts}}{{if eq .Destination "/app/config"}}{{.Type}}{{end}}{{end}}' "$production") =~ ^(bind|volume)$ ]] || {
  echo 'Expected /app/config to be backed by a persistent Docker mount.' >&2
  exit 1
}

revision=$(git rev-parse HEAD)
candidate="seerr-yeet:candidate-$revision"
# Both parallel installs and compilation share the same two CPUs on Jer-VM.
DOCKER_BUILDKIT=1 docker build \
  --build-arg SEERR_BUILD_CPUS=0,1 \
  --build-arg "COMMIT_TAG=$revision" -t "$candidate" .

if [[ $mode == --deploy && $(docker inspect -f '{{.State.Status}}' "$production") == running ]]; then
  compose stop "$service"
fi
[[ $(docker inspect -f '{{.State.Status}}' "$production") == exited ]] || {
  echo 'Seerr must be stopped to take a consistent SQLite backup.' >&2
  exit 1
}

stage=$(mktemp -d "$compose_dir/seerr-security.XXXXXX")
mkdir "$stage/backup" "$stage/smoke"
docker cp -a "$production:/app/config/." "$stage/backup/"
test -s "$stage/backup/db/db.sqlite3"
cp -a "$stage/backup/." "$stage/smoke/"
# The image runs as node (1000:1000); leave the rollback backup unchanged.
chown -R 1000:1000 "$stage/smoke"
printf 'Config and database backup: %s/backup\n' "$stage"

wait_for_status() {
  local container=$1 attempt
  for ((attempt=0; attempt<30; ++attempt)); do
    if docker exec "$container" node -e '
      fetch("http://127.0.0.1:5055/api/v1/status?checkUpdateAvailable=false", {signal: AbortSignal.timeout(2000)})
        .then(r => { if (!r.ok) process.exitCode = 1; })
        .catch(() => { process.exitCode = 1; });
    ' >/dev/null 2>&1; then
      return 0
    fi
    [[ $(docker inspect -f '{{.State.Running}}' "$container") == true ]] || break
    sleep 2
  done
  docker logs --tail 40 "$container" >&2
  return 1
}

smoke=
trap 'if [[ -n $smoke ]]; then docker rm -f "$smoke" >/dev/null 2>&1 || true; fi' EXIT
smoke=$(docker run -d --network none --name "seerr-smoke-${stage##*.}" \
  --mount "type=bind,src=$stage/smoke,dst=/app/config" "$candidate")
wait_for_status "$smoke" || {
  echo 'Isolated smoke test failed. Production was not restarted.' >&2
  exit 1
}
echo 'Isolated smoke test passed: HTTP 200.'
docker rm -f "$smoke" >/dev/null
smoke=

if [[ $mode == --check ]]; then
  echo 'Production is still stopped. Use --deploy when ready to reopen the site.'
  exit 0
fi

previous="seerr-yeet:rollback-${stage##*.}"
docker image tag "$(docker inspect -f '{{.Image}}' "$production")" "$previous"
printf 'Previous image: %s\n' "$previous"
docker image tag "$candidate" "$production_image"
if ! compose up -d --no-deps --no-build --pull never --force-recreate "$service"; then
  compose stop "$service" || true
  echo 'Seerr failed to start. Keep the config backup and prior image for recovery.' >&2
  exit 1
fi
production=$(compose ps -a -q "$service")
if ! wait_for_status "$production"; then
  compose stop "$service"
  echo 'Production health check failed; Seerr was stopped. Keep the backup for recovery.' >&2
  exit 1
fi
compose ps "$service"
printf 'Seerr is running at commit %s. Check the public HTTPS URL from a browser.\n' "$revision"
