# One-shot API test-runner image (RRDPLAT-97). Runs a suite against RR_BASE_URL, writes JUnit, spec output and
# summary.json to $RR_OUT_DIR/$RR_RUN_ID/ and exits 0 (passed), 1 (failures) or 2 (config error). See README "Runner image".
# The build needs the GitHub Packages token for @pamirascent/code-governance as a BuildKit secret, never as a build argument:
#   docker build --secret id=npmrc,src=$HOME/.npmrc -t api-runner .
FROM node:24-bookworm-slim@sha256:873f586f3794f52281bd039bf02c048a0be08fde619338f9941bad1eb6b34530 AS build
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
RUN --mount=type=secret,id=npmrc,target=/run/secrets/npmrc \
    corepack enable && pnpm install --frozen-lockfile --ignore-scripts --config.userconfig=/run/secrets/npmrc
COPY tsconfig.json ./
COPY src ./src
COPY performance/loopback.ts ./performance/loopback.ts
COPY tests ./tests
RUN pnpm run build

FROM node:24-bookworm-slim@sha256:873f586f3794f52281bd039bf02c048a0be08fde619338f9941bad1eb6b34530 AS runtime
ENV NODE_ENV=production \
    RR_OUT_DIR=/out
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
RUN corepack enable && pnpm install --frozen-lockfile --prod --ignore-scripts && pnpm store prune || true
COPY --from=build /app/dist ./dist
RUN mkdir /out && chown node:node /out
USER node
ENTRYPOINT ["node", "dist/src/runner/main.js"]
