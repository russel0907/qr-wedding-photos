#!/usr/bin/env node
/**
 * One-time helper that turns your Google OAuth client into a refresh token.
 *
 * 1. Google Cloud Console → Credentials → Create OAuth client ID
 *    Application type: Web application
 *    Authorised redirect URI: http://localhost:4321/oauth2callback
 * 2. Put GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET into .env.local
 * 3. node --env-file=.env.local scripts/google-auth.mjs
 * 4. Paste the printed token into .env.local as GOOGLE_REFRESH_TOKEN
 */

import { createServer } from "node:http";
import { exec } from "node:child_process";

const CLIENT_ID = process.env.GOOGLE_CLIENT_ID;
const CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET;
const PORT = Number(process.env.OAUTH_PORT ?? 4321);
const REDIRECT_URI = `http://localhost:${PORT}/oauth2callback`;
const SCOPE = "https://www.googleapis.com/auth/drive.file";

if (!CLIENT_ID || !CLIENT_SECRET) {
  console.error("\nMissing GOOGLE_CLIENT_ID or GOOGLE_CLIENT_SECRET.");
  console.error("Run this as:");
  console.error("  node --env-file=.env.local scripts/google-auth.mjs\n");
  process.exit(1);
}

const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
authUrl.searchParams.set("client_id", CLIENT_ID);
authUrl.searchParams.set("redirect_uri", REDIRECT_URI);
authUrl.searchParams.set("response_type", "code");
authUrl.searchParams.set("scope", SCOPE);
authUrl.searchParams.set("access_type", "offline");
authUrl.searchParams.set("prompt", "consent");

function openBrowser(target) {
  const command =
    process.platform === "darwin"
      ? `open "${target}"`
      : process.platform === "win32"
        ? `start "" "${target}"`
        : `xdg-open "${target}"`;
  exec(command, () => {});
}

const server = createServer(async (request, response) => {
  const url = new URL(request.url ?? "/", `http://localhost:${PORT}`);

  if (url.pathname !== "/oauth2callback") {
    response.writeHead(404).end("Not found");
    return;
  }

  const error = url.searchParams.get("error");
  if (error) {
    response.writeHead(200, { "Content-Type": "text/plain" });
    response.end(`Google returned an error: ${error}`);
    console.error(`\nGoogle returned: ${error}\n`);
    server.close();
    process.exit(1);
  }

  const code = url.searchParams.get("code");
  if (!code) {
    response.writeHead(400, { "Content-Type": "text/plain" });
    response.end("No code in the callback.");
    return;
  }

  const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: CLIENT_ID,
      client_secret: CLIENT_SECRET,
      redirect_uri: REDIRECT_URI,
      grant_type: "authorization_code",
    }),
  });

  const tokens = await tokenResponse.json();

  if (!tokens.refresh_token) {
    response.writeHead(200, { "Content-Type": "text/plain" });
    response.end("No refresh token returned. See the terminal.");
    console.error("\nNo refresh token in the response:");
    console.error(JSON.stringify(tokens, null, 2));
    console.error(
      "\nThis usually means the account already granted access. Remove the app at" +
        "\nhttps://myaccount.google.com/permissions and try again.\n",
    );
    server.close();
    process.exit(1);
  }

  response.writeHead(200, { "Content-Type": "text/html" });
  response.end(
    "<body style='font-family:system-ui;padding:3rem;text-align:center'>" +
      "<h1>Connected ✓</h1><p>You can close this tab and go back to the terminal.</p></body>",
  );

  console.log("\n✓ Refresh token obtained. Add this to .env.local:\n");
  console.log(`GOOGLE_REFRESH_TOKEN=${tokens.refresh_token}\n`);

  server.close();
  process.exit(0);
});

server.listen(PORT, () => {
  console.log("\nOpen this URL to approve access:\n");
  console.log(authUrl.toString());
  console.log("\nWaiting for the callback on", REDIRECT_URI, "…\n");
  openBrowser(authUrl.toString());
});
