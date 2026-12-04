# Repository instructions

## Git handoff

Jeremiah wants the coding agent to handle commits and pushes when authorized.
Verify the changes, then commit and push the intended branch yourself instead
of handing Jeremiah commands to run. Preserve unrelated work. If access or
branch protection blocks the push, report what is needed to unblock it.

A push does not authorize merging, force-pushing, deploying, or restarting
Jer-VM services.

## Deployments

Keep a versioned `deploy.sh` in this repository. It pulls the checkout's
configured upstream with `git pull --ff-only` and builds the local Docker
image with BuildKit. Run `bash deploy.sh --check` to back up and smoke-test
the build while production is stopped. Run `bash deploy.sh --deploy` only
when authorized to update the Seerr service; it builds first, then stops
Seerr for the backup before replacing it. Do not restart the shared
Compose stack. Keep the production config backup and previous image for
rollback; don't start an older image against a migrated database blindly.

On Jer-VM, run from `/docker-volumes/seerr-yeet-source`. For the first run,
fetch and check out the supported deployment branch with its remote set as
upstream. Subsequent updates only need `bash deploy.sh --deploy`.
