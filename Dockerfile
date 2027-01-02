FROM node:22.23.5-alpine3.23@sha256:6868d4695b947ee120bffaa463fecd68cde370d7bfec92955e7c8ac576b4f475 AS base
ARG SOURCE_DATE_EPOCH
ARG TARGETPLATFORM
ENV TARGETPLATFORM=${TARGETPLATFORM:-linux/amd64}

ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable

WORKDIR /app

# Jer-VM shares CPUs with Plex. Other builders can omit the CPU list.
ARG SEERR_BUILD_CPUS
RUN if [ -n "$SEERR_BUILD_CPUS" ]; then apk add --no-cache util-linux-misc; fi

# Both installs run the prepare hook. Keep source and revision changes out of their cache keys.
COPY package.json pnpm-lock.yaml .npmrc ./
COPY bin/prepare.mjs ./bin/

FROM base AS prod-deps

# Lower scheduling priority for installs and compilation on the shared build host.
RUN --mount=type=cache,id=pnpm,target=/pnpm/store \
  CI=true nice -n 10 ${SEERR_BUILD_CPUS:+taskset -c "$SEERR_BUILD_CPUS"} pnpm install --prod --frozen-lockfile

# Remove large native modules for linux-x64-gnu platform (we use alpine which is musl-based)
# not supported in pnpm for now due to this bug: https://github.com/pnpm/pnpm/issues/9654
RUN du -shL ./node_modules/.pnpm/* | grep '[0-9]M.*' | grep 'linux-x64-gnu@' | awk '{print $2}' | xargs rm -rf

FROM base AS build

RUN \
  case "${TARGETPLATFORM}" in \
  'linux/arm64' | 'linux/arm/v7') \
  apk update && \
  apk add --no-cache python3 make g++ gcc libc6-compat bash && \
  npm install --global node-gyp \
  ;; \
  esac

RUN --mount=type=cache,id=pnpm,target=/pnpm/store \
  CI=true CYPRESS_INSTALL_BINARY=0 nice -n 10 ${SEERR_BUILD_CPUS:+taskset -c "$SEERR_BUILD_CPUS"} \
  pnpm install --frozen-lockfile

COPY . .
ARG COMMIT_TAG
ENV COMMIT_TAG=${COMMIT_TAG}
RUN nice -n 10 ${SEERR_BUILD_CPUS:+taskset -c "$SEERR_BUILD_CPUS"} pnpm build

FROM node:22.23.5-alpine3.23@sha256:6868d4695b947ee120bffaa463fecd68cde370d7bfec92955e7c8ac576b4f475
ARG SOURCE_DATE_EPOCH
ENV NODE_ENV=production

RUN apk add --no-cache tzdata

USER node:node

WORKDIR /app

# @next/swc is only for next build and for next.config.ts
# ts-node, @swc/core, and typescript are only needed for build-time type checking and compilation
# ace-builds, country-flag-icons and @heroicons subfolders are large module files not needed for production
# Source map files are not needed for production
# Remove large module files not needed for production
COPY --chown=node:node --from=prod-deps \
  --exclude=.pnpm/@next+swc-* \
  --exclude=.pnpm/@swc+core* \
  --exclude=.pnpm/ts-node@* \
  --exclude=.pnpm/typescript@* \
  --exclude=**/ace-builds/src-noconflict \
  --exclude=**/ace-builds/src \
  --exclude=**/ace-builds/src-min \
  --exclude=**/country-flag-icons/react \
  --exclude=**/country-flag-icons/string \
  --exclude=**/country-flag-icons/1x1 \
  --exclude=**/@heroicons/react/16 \
  --exclude=**/*.map \
  /app/node_modules ./node_modules
COPY --chown=node:node --exclude=src --exclude=server . .
COPY --chown=node:node --from=build --exclude=cache --exclude=**/*.map /app/.next ./.next
COPY --chown=node:node --from=build /app/dist ./dist

ARG COMMIT_TAG
ENV COMMIT_TAG=${COMMIT_TAG}
RUN touch config/DOCKER && \
  echo "{\"commitTag\": \"${COMMIT_TAG}\"}" > committag.json

EXPOSE 5055

CMD [ "npm", "start" ]
