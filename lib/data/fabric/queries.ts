import "server-only";
import type { TokenFetcher } from "./token";

// Query and field names come from the generated gql_health schema (phase 5
// section 3) - do not rename or guess at alternates.

const FACTS_QUERY = `
  query Facts($after: String) {
    fact_monthlies(first: 5000, after: $after, orderBy: { element_id: ASC, district_id: ASC, month: ASC }) {
      items { element_id district_id month value is_reported }
      hasNextPage
      endCursor
    }
  }
`;

const ALERTS_QUERY = `
  query Alerts($after: String) {
    alerts(first: 5000, after: $after, orderBy: { element_id: ASC, district_id: ASC, month: ASC }) {
      items { element_id district_id month value n_prior mean_prior sd_prior threshold status }
      hasNextPage
      endCursor
    }
  }
`;

const DISTRICTS_QUERY = `
  query Districts {
    dim_districts(first: 1000, orderBy: { district_id: ASC }) {
      items { district_id district }
      hasNextPage
    }
  }
`;

const ELEMENTS_QUERY = `
  query Elements {
    dim_elements(first: 1000, orderBy: { element_id: ASC }) {
      items { element_id element category }
      hasNextPage
    }
  }
`;

export type RawFactRow = {
  element_id: string;
  district_id: string;
  month: string;
  value: number | null;
  is_reported: boolean;
};

export type RawAlertRow = {
  element_id: string;
  district_id: string;
  month: string;
  value: number | null;
  n_prior: number;
  mean_prior: number | null;
  sd_prior: number | null;
  threshold: number | null;
  status: string;
};

export type RawDistrict = { district_id: string; district: string };
export type RawElement = { element_id: string; element: string; category: string };

export type FabricRequestOptions = {
  endpoint: string;
  getToken: TokenFetcher;
  timeoutMs?: number;
};

type GraphQLResponse<T> = { data?: T; errors?: { message: string }[] };

async function requestOnce<T>(
  query: string,
  variables: Record<string, unknown> | undefined,
  opts: { endpoint: string; token: string; timeoutMs: number }
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs);
  try {
    const res = await fetch(opts.endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${opts.token}`,
      },
      body: JSON.stringify({ query, variables }),
      signal: controller.signal,
    });

    if (!res.ok) {
      throw new Error(`Fabric GraphQL request failed with status ${res.status}`);
    }

    const json = (await res.json()) as GraphQLResponse<T>;
    // An `errors` array is a failure even at HTTP 200 (section 3).
    if (json.errors && json.errors.length > 0) {
      throw new Error(`Fabric GraphQL returned errors: ${json.errors.map((e) => e.message).join("; ")}`);
    }
    if (!json.data) {
      throw new Error("Fabric GraphQL response has no data");
    }
    return json.data;
  } finally {
    clearTimeout(timer);
  }
}

/** POSTs a GraphQL query, timing out after 20s and retrying the whole
 * request (including the token) once (phase 5 section 5). */
export async function fabricRequest<T>(
  query: string,
  variables: Record<string, unknown> | undefined,
  opts: FabricRequestOptions
): Promise<T> {
  const timeoutMs = opts.timeoutMs ?? 20_000;
  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const token = await opts.getToken();
      return await requestOnce<T>(query, variables, { endpoint: opts.endpoint, token, timeoutMs });
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError;
}

export type Page<TItem> = { items: TItem[]; hasNextPage: boolean; endCursor?: string | null };

/** Pages through a `{ items, hasNextPage, endCursor }` connection until
 * exhausted (phase 5 section 3): the default page is 100 rows, and there
 * are far more fact rows than that, so stopping after one page would
 * silently give wrong totals. */
export async function fetchAllPages<TItem>(
  queryName: string,
  fetchPage: (after: string | undefined) => Promise<Page<TItem>>
): Promise<TItem[]> {
  const all: TItem[] = [];
  let after: string | undefined;
  // A defensive cap so a server-side bug (hasNextPage never false) can't loop forever.
  for (let i = 0; i < 1000; i++) {
    const page = await fetchPage(after);
    all.push(...page.items);
    if (!page.hasNextPage) return all;
    after = page.endCursor ?? undefined;
    if (!after) {
      throw new Error(`${queryName}: hasNextPage is true but endCursor is missing`);
    }
  }
  throw new Error(`${queryName}: exceeded the page limit while paging`);
}

export async function fetchAllFacts(opts: FabricRequestOptions): Promise<RawFactRow[]> {
  return fetchAllPages("Facts", async (after) => {
    // Fabric rejects a declared query variable that's missing from
    // "variables" entirely - JSON.stringify drops an `undefined` value, so
    // the first page must send `after: null`, not `after: undefined`.
    const data = await fabricRequest<{ fact_monthlies: Page<RawFactRow> }>(
      FACTS_QUERY,
      { after: after ?? null },
      opts
    );
    return data.fact_monthlies;
  });
}

export async function fetchAllAlerts(opts: FabricRequestOptions): Promise<RawAlertRow[]> {
  return fetchAllPages("Alerts", async (after) => {
    const data = await fabricRequest<{ alerts: Page<RawAlertRow> }>(
      ALERTS_QUERY,
      { after: after ?? null },
      opts
    );
    return data.alerts;
  });
}

export async function fetchDistricts(opts: FabricRequestOptions): Promise<RawDistrict[]> {
  const data = await fabricRequest<{ dim_districts: { items: RawDistrict[]; hasNextPage: boolean } }>(
    DISTRICTS_QUERY,
    undefined,
    opts
  );
  if (data.dim_districts.hasNextPage) {
    throw new Error("Districts: more than 1000 districts, this query doesn't page");
  }
  return data.dim_districts.items;
}

export async function fetchElements(opts: FabricRequestOptions): Promise<RawElement[]> {
  const data = await fabricRequest<{ dim_elements: { items: RawElement[]; hasNextPage: boolean } }>(
    ELEMENTS_QUERY,
    undefined,
    opts
  );
  if (data.dim_elements.hasNextPage) {
    throw new Error("Elements: more than 1000 elements, this query doesn't page");
  }
  return data.dim_elements.items;
}
