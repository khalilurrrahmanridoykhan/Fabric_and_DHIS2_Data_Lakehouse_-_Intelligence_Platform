import "server-only";

export type FabricCredentials = {
  tenantId: string;
  clientId: string;
  clientSecret: string;
};

export type TokenFetcher = () => Promise<string>;

/**
 * Builds a function that fetches an OAuth2 client-credentials token for the
 * Fabric GraphQL API (phase 5 section 2) and caches it in memory until 5
 * minutes before it expires. Call this once per process and reuse the
 * returned function - each call to this factory starts its own cache.
 */
export function createFabricTokenFetcher(credentials: FabricCredentials): TokenFetcher {
  let cached: { accessToken: string; expiresAt: number } | undefined;

  return async function getFabricToken(): Promise<string> {
    const now = Date.now();
    if (cached && cached.expiresAt - 5 * 60 * 1000 > now) {
      return cached.accessToken;
    }

    const body = new URLSearchParams({
      grant_type: "client_credentials",
      client_id: credentials.clientId,
      client_secret: credentials.clientSecret,
      scope: "https://api.fabric.microsoft.com/.default",
    });

    const res = await fetch(`https://login.microsoftonline.com/${credentials.tenantId}/oauth2/v2.0/token`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
    });

    if (!res.ok) {
      // Never include the response body: it can echo back request details.
      throw new Error(`Fabric token request failed with status ${res.status}`);
    }

    const json = (await res.json()) as { access_token?: string; expires_in?: number };
    if (!json.access_token || typeof json.expires_in !== "number") {
      throw new Error("Fabric token response is missing access_token or expires_in");
    }

    cached = { accessToken: json.access_token, expiresAt: now + json.expires_in * 1000 };
    return cached.accessToken;
  };
}
