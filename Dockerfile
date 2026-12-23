FROM node:24.22.3-bookworm-slim AS packages
RUN apt-get update \
  && apt-get install -y --no-install-recommends ca-certificates g++ make python3 \
  && rm -rf /var/lib/apt/lists/*
RUN corepack enable
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm fetch
RUN cp node_modules/.pnpm/@supabase+cli-linux-x64@*/node_modules/@supabase/cli-linux-x64/bin/* /usr/local/bin/

FROM packages AS build
ENV NUXT_PUBLIC_SUPABASE_URL=http://supabase.invalid
ENV NUXT_PUBLIC_SUPABASE_KEY=set-when-the-container-starts
COPY . .
RUN pnpm install --frozen-lockfile --offline --ignore-scripts && pnpm rebuild better-sqlite3
RUN pnpm build

FROM debian:bookworm-slim AS migrate
RUN apt-get update \
  && apt-get install -y --no-install-recommends ca-certificates \
  && rm -rf /var/lib/apt/lists/*
WORKDIR /app
RUN chown nobody /app
COPY --from=packages /usr/local/bin/supabase* /usr/local/bin/
COPY --chown=nobody supabase ./supabase
ENV HOME=/tmp
USER nobody
CMD ["sh", "-c", "exec supabase db push --remote=\"${DATABASE_URL:?}\" --yes --include-all"]

FROM node:24.22.3-bookworm-slim AS app
WORKDIR /app
RUN chown node:node /app
COPY --from=build --chown=node:node /app/.output ./.output
ARG RELEASE=
ENV NODE_ENV=production NUXT_RELEASE=$RELEASE
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=10s --start-period=60s --start-interval=1s \
  CMD ["node", "-e", "fetch(`http://127.0.0.1:${process.env.PORT || 3000}/api/health`).then((res) => process.exit(res.ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", ".output/server/index.mjs"]
