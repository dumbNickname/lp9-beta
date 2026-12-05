import { fireEvent, render, screen } from "@solidjs/testing-library";
import { createSignal } from "solid-js";
import { beforeEach, describe, expect, it } from "vitest";
import KindPicker from "~/components/KindPicker";
import type { Archetype } from "~/lib/data/types";
import { KINDS_HINT_KEY, pairKinds, readKindsHint, writeKindsHint } from "~/lib/kinds";

describe("kinds lib", () => {
  beforeEach(() => localStorage.clear());

  it("pairKinds falls back to the archetype and drops unknown values", () => {
    expect(pairKinds({ archetype: "close_friends" })).toEqual(["close_friends"]);
    expect(pairKinds({ archetype: "close_friends", kinds: [] })).toEqual(["close_friends"]);
    expect(
      pairKinds({ archetype: "close_friends", kinds: ["established_couple", "bogus" as Archetype] }),
    ).toEqual(["established_couple"]);
  });

  it("hint reads old single values and new lists", () => {
    expect(readKindsHint()).toEqual(["getting_to_know"]);
    localStorage.setItem(KINDS_HINT_KEY, "established_couple");
    expect(readKindsHint()).toEqual(["established_couple"]);
    writeKindsHint(["close_friends", "established_couple"]);
    expect(readKindsHint()).toEqual(["close_friends", "established_couple"]);
  });
});

describe("KindPicker", () => {
  it("toggles a mix and never leaves zero picked", () => {
    let picked: Archetype[] = ["getting_to_know"];
    const [value, setValue] = createSignal(picked);
    const onChange = (v: Archetype[]) => {
      picked = v;
      setValue(v);
    };
    render(() => <KindPicker legend="You two are" value={value()} onChange={onChange} />);
    const btn = (name: RegExp) => screen.getByRole("button", { name });
    fireEvent.click(btn(/Close friends/));
    expect(picked).toEqual(["getting_to_know", "close_friends"]);
    expect(btn(/Close friends/).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(btn(/New together/));
    expect(picked).toEqual(["close_friends"]);
    fireEvent.click(btn(/Close friends/));
    expect(picked).toEqual(["close_friends"]);
  });
});
