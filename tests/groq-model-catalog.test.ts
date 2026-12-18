import { expect, it, vi } from "vitest";
import { parseGroqCatalog, readGroqCatalog } from "@/server/byok/groq-model-catalog";
vi.mock("server-only", () => ({}));
// Transport injection is mandatory here. This made-up value never leaves the test.
const mockKey = "gsk_" + "x".repeat(30);
const row = (id: string, active = true) => ({ object: "model", id, active });
const list = (...data: ReturnType<typeof row>[]) => ({ object: "list", data });

it("projects sorted unique active IDs only", () => {
  expect(parseGroqCatalog(list(row("z"), row("a"), row("z"), row("inactive", false)))).toEqual({state:"listed", ids:["a","z"]});
  expect(parseGroqCatalog(list(row("https://outside.example")))).toEqual({state:"unavailable"});
});
it("uses a fixed metadata transport and redacts upstream failure", async () => {
  const result = await readGroqCatalog(mockKey, new AbortController().signal, async (url, init) => {
    expect(url).toBe("https://api.groq.com/openai/v1/models");
    expect(init).toMatchObject({method:"GET", cache:"no-store", redirect:"error"});
    expect(new Headers(init?.headers).get("Authorization")).toBe("Bearer " + mockKey);
    return Response.json(list(row("test/model")));
  });
  expect(result).toEqual({state:"listed", ids:["test/model"]});
  expect(await readGroqCatalog(mockKey, new AbortController().signal, async () =>
    new Response("this body must not escape", {status:401}))).toEqual({state:"unavailable"});
});
