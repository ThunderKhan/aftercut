import { afterEach, expect, test, vi } from "vitest";

import config from "../next.config";
import StudioExperimentPage from "@/app/studio-experiment/page";

const { MockExperiment } = vi.hoisted(() => ({ MockExperiment: vi.fn(() => null) }));
vi.mock("@/app/studio-experiment/studio-experiment", () => ({ StudioExperiment: MockExperiment }));

const props = (value: Record<string, string | string[] | undefined>) => ({ searchParams: Promise.resolve(value) });
const notFound = /NEXT_HTTP_ERROR_FALLBACK;404/;
afterEach(() => vi.unstubAllEnvs());

test.each(["production", "test"])("does not enable rewrites or a direct experiment mount in %s", async environment => {
  vi.stubEnv("NODE_ENV", environment);
  expect(await config.rewrites()).toEqual([]);
  await expect(StudioExperimentPage(props({ experiment: "1" }))).rejects.toThrow(notFound);
});

test("development rewrites only the opted-in Studio request to a disconnected route", async () => {
  vi.stubEnv("NODE_ENV", "development");
  expect(await config.rewrites()).toEqual({
    beforeFiles: [{ source: "/studio", has: [{ type: "query", key: "experiment", value: "1" }], destination: "/studio-experiment" }],
    afterFiles: [], fallback: [],
  });
  expect((await StudioExperimentPage(props({ experiment: "1" }))).type).toBe(MockExperiment);
});

test.each([{}, { experiment: "0" }, { experiment: ["1", "1"] }, { experiment: ["0", "1"] },
  { experiment: "1", extra: "1" }])("rejects absent, duplicate or invalid development entry %j", async input => {
  vi.stubEnv("NODE_ENV", "development");
  await expect(StudioExperimentPage(props(input))).rejects.toThrow(notFound);
});
