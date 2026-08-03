# SmartLearn Self-hosting

This deployment replaces the Lab C Railway backend with the owner's Linux server while preserving the same public health, upload, chat, citation, CORS, and restart/re-upload checks.

## Public architecture

```text
demo.wenxiangtao.com/smartlearn (Vercel frontend)
  -> smartlearn-api.wenxiangtao.com (Cloudflare Tunnel)
  -> smartlearn-api:8000 (Docker, bound to host loopback only)
  -> OpenRouter using the visitor's temporary credential
```

The server has no owner OpenRouter key. The frontend either completes OpenRouter OAuth PKCE or accepts a manually supplied visitor key. The key is held in the current browser tab, sent as an Authorization header for a chat request, and discarded on reload. It is never stored by the API.

## Server preparation

1. Clone this repository under `/home/mount/services/smartlearn`.
2. Copy `deployment/smartlearn/.env.example` to `deployment/smartlearn/.env`.
3. Create a dedicated locally managed Cloudflare Tunnel and route the DNS hostname.
4. Store its tunnel-scoped credentials JSON at `deployment/smartlearn/secrets/cloudflare-tunnel-credentials.json` with mode `0600`. Do not copy the account-wide origin certificate to the server.
5. Keep `deployment/smartlearn/cloudflared.yml` aligned with the tunnel ID and public hostname:

   ```text
   smartlearn-api.wenxiangtao.com -> http://smartlearn-api:8000
   ```

6. Start the stack:

   ```bash
   docker compose --env-file deployment/smartlearn/.env \
     -f deployment/smartlearn/docker-compose.yml up -d --build
   ```

   If the host reaches package/model registries through an SSH-forwarded local
   proxy, set `BUILD_HTTPS_PROXY` and `BUILD_HTTP_PROXY` for the build command.
   These are build-only arguments and are not added to the running API
   container. The Compose build uses the host network so a loopback proxy can
   be reached during dependency and model download.

The API is also available to the host only at `http://127.0.0.1:8100` for health checks and rollback diagnosis. Do not expose the container port, PDF state, or an owner API key publicly.

## Frontend publishing

The public frontend is built from `smartlearn-frontend` by the `demo-router`
Vercel project. That repository pins this repository as a public Git submodule,
sets `VITE_APP_BASE_PATH=/smartlearn/` and
`VITE_API_URL=https://smartlearn-api.wenxiangtao.com`, then publishes the build
at `https://demo.wenxiangtao.com/smartlearn/`. This keeps the demo route on the
existing portfolio domain without placing any secret in Vercel.

## Verification and rollback

Verify the loopback `/health` endpoint before configuring the public hostname. Then verify public `/health`, a text PDF under 30 pages and 10 MB, a cited known answer, an honest unknown answer, CORS from the exact frontend origin, expiry/re-upload behavior, and that requests without a visitor key receive 401.

For rollback, keep the previous frontend deployment available and redeploy its last known-good commit. Stopping this Compose project removes temporary document state only; there is no SmartLearn database to restore.
