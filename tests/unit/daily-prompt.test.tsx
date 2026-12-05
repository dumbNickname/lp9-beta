import { fireEvent, render, screen } from "@solidjs/testing-library";
import { flush } from "solid-js";
import { describe, expect, it, vi } from "vitest";
import DailyPrompt from "~/components/DailyPrompt";
import { promptCount, promptOfDay } from "~/lib/prompts";

describe("promptOfDay", () => {
  it("is stable per pair and day, and differs by look", () => {
    const a = promptOfDay("rel-1", "2026-12-05", "couple");
    expect(promptOfDay("rel-1", "2026-12-05", "couple")).toBe(a);
    expect(promptOfDay("rel-1", "2026-12-05", "couple", 1)).not.toBe(a);
    expect(promptCount("friends")).toBeGreaterThan(5);
  });
});

describe("DailyPrompt", () => {
  it("turns over on tap, hands the prompt on, offers one reroll", () => {
    const onUse = vi.fn();
    render(() => (
      <DailyPrompt relationshipId="rel-1" date="2026-12-05" onUse={onUse} />
    ));
    const back = screen.getByRole("button", { name: /Today's prompt/ });
    expect(back.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(back);
    flush();
    expect(back.getAttribute("aria-expanded")).toBe("true");
    expect(onUse).toHaveBeenLastCalledWith(promptOfDay("rel-1", "2026-12-05", "couple"));
    fireEvent.click(screen.getByRole("button", { name: "Another one" }));
    flush();
    expect(screen.queryByRole("button", { name: "Another one" })).toBeNull();
    expect(onUse).toHaveBeenLastCalledWith(promptOfDay("rel-1", "2026-12-05", "couple", 1));
  });
});
