import { fireEvent, render } from "@solidjs/testing-library";
import { flush } from "solid-js";
import { beforeEach, describe, expect, it } from "vitest";
import ThemeToggle from "~/components/ThemeToggle";

describe("ThemeToggle", () => {
  beforeEach(() => localStorage.clear());

  it("names the current theme and what a press does", () => {
    const { getByRole } = render(() => <ThemeToggle />);
    expect(getByRole("button", { name: "Theme: System. Switch to Light." })).toBeInTheDocument();
  });

  it("keeps the label in step with the stored choice and each press", () => {
    localStorage.setItem("theme", "dark");
    const { getByRole } = render(() => <ThemeToggle />);
    flush();
    const button = getByRole("button", { name: /^Theme:/ });
    expect(button.getAttribute("aria-label")).toBe("Theme: Dark. Switch to System.");
    fireEvent.click(button);
    flush();
    expect(button.getAttribute("aria-label")).toBe("Theme: System. Switch to Light.");
  });
});
