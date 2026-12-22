import { afterEach, describe, expect, it, vi } from "vitest";
import { fabricRequest, fetchAllFacts, fetchAllPages } from "@/lib/data/fabric/queries";

describe("fetchAllPages", () => {
  it("pages over two pages until hasNextPage is false", async () => {
    const fetchPage = vi
      .fn()
      .mockResolvedValueOnce({ items: [1, 2], hasNextPage: true, endCursor: "cursor-1" })
      .mockResolvedValueOnce({ items: [3], hasNextPage: false, endCursor: null });

    const all = await fetchAllPages("Test", fetchPage);

    expect(all).toEqual([1, 2, 3]);
    expect(fetchPage).toHaveBeenCalledTimes(2);
    expect(fetchPage).toHaveBeenNthCalledWith(1, undefined);
    expect(fetchPage).toHaveBeenNthCalledWith(2, "cursor-1");
  });

  it("throws if hasNextPage is true but endCursor is missing", async () => {
    const fetchPage = vi.fn().mockResolvedValueOnce({ items: [1], hasNextPage: true, endCursor: null });
    await expect(fetchAllPages("Test", fetchPage)).rejects.toThrow(/endCursor is missing/);
  });
});

describe("fabricRequest", () => {
  const baseOpts = { endpoint: "https://example.test/graphql", getToken: async () => "test-token" };

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("treats a GraphQL errors array as a failure even at HTTP 200, and retries once", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ errors: [{ message: "boom" }] }),
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(fabricRequest("query {}", undefined, baseOpts)).rejects.toThrow(/boom/);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("aborts after the configured timeout and retries once", async () => {
    const fetchMock = vi.fn((_url: string, init: { signal: AbortSignal }) => {
      return new Promise((_resolve, reject) => {
        init.signal.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")));
      });
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(fabricRequest("query {}", undefined, { ...baseOpts, timeoutMs: 20 })).rejects.toThrow();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("succeeds on the second attempt after the first fails", async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new Error("network blip"))
      .mockResolvedValueOnce({ ok: true, json: async () => ({ data: { ok: true } }) });
    vi.stubGlobal("fetch", fetchMock);

    const data = await fabricRequest<{ ok: boolean }>("query {}", undefined, baseOpts);
    expect(data).toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("sends after:null (not a missing key) on the first page of a paged query", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ data: { fact_monthlies: { items: [], hasNextPage: false, endCursor: null } } }),
    });
    vi.stubGlobal("fetch", fetchMock);

    await fetchAllFacts(baseOpts);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [, init] = fetchMock.mock.calls[0] as [string, { body: string }];
    const body = JSON.parse(init.body);
    expect(body.variables).toEqual({ after: null });
    expect(JSON.stringify(body.variables)).toContain('"after":null');
  });
});
