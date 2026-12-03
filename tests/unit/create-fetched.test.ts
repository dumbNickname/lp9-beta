import { createRoot, createSignal, flush } from "solid-js";
import { describe, expect, it, vi } from "vitest";
import { createFetched } from "~/lib/createFetched";

const tick = () => new Promise((r) => setTimeout(r, 0));

describe("createFetched", () => {
  it("fetches on real source changes only, ignores stale and disposed results", async () => {
    const fetcher = vi.fn((s: { id: string }) => Promise.resolve(`name:${s.id}`));
    const [src, setSrc] = createSignal({ id: "a" });
    let value!: () => string | undefined;
    const dispose = createRoot((d) => {
      ({ value } = createFetched(src, fetcher));
      return d;
    });
    flush();
    await tick();
    expect(value()).toBe("name:a");
    expect(fetcher).toHaveBeenCalledTimes(1);

    setSrc({ id: "a" }); // equal but new object: no refetch
    flush();
    expect(fetcher).toHaveBeenCalledTimes(1);

    setSrc({ id: "b" });
    flush();
    expect(fetcher).toHaveBeenCalledTimes(2);
    dispose();
    await tick();
    expect(value()).toBe("name:a");
  });
});
