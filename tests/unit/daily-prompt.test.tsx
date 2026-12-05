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
  it("turns over on tap, offers one reroll, hands the prompt on", () => {
    const onUse = vi.fn();
    render(() => (
      <DailyPrompt relationshipId="rel-1" date="2026-12-05" partnerName="Bo" onUse={onUse} />
    ));
    const back = screen.getByRole("button", { name: /Today's prompt/ });
    expect(back.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(back);
    flush();
    expect(back.getAttribute("aria-expanded")).toBe("true");
    const first = promptOfDay("rel-1", "2026-12-05", "couple");
    fireEvent.click(screen.getByRole("button", { name: "Another one" }));
    flush();
    expect(screen.queryByRole("button", { name: "Another one" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Write to Bo" }));
    expect(onUse).toHaveBeenCalledWith(promptOfDay("rel-1", "2026-12-05", "couple", 1));
    expect(onUse).not.toHaveBeenCalledWith(first);
  });
});
