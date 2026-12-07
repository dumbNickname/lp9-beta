import { fireEvent, render, screen } from "@solidjs/testing-library";
import { createSignal, flush } from "solid-js";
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
    ).toEqual(["close_friends", "established_couple"]);
    // Regression: the server sorts kinds; the archetype (first pick) leads.
    expect(
      pairKinds({ archetype: "getting_to_know", kinds: ["close_friends", "getting_to_know"] }),
    ).toEqual(["getting_to_know", "close_friends"]);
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

describe("look by kind", () => {
  it("first kind decides; friends get stars and the data-look flag", async () => {
    const { lookFor, setLook, unit, units } = await import("~/lib/look");
    expect(lookFor(["established_couple", "close_friends"])).toBe("couple");
    expect(lookFor(["close_friends", "established_couple"])).toBe("friends");
    setLook("friends");
    flush();
    expect(document.documentElement.dataset.look).toBe("friends");
    expect(localStorage.getItem("pair_look")).toBe("friends");
    expect(unit(1)).toBe("star");
    expect(units()).toBe("stars");
    setLook("couple");
    flush();
    expect(document.documentElement.dataset.look).toBeUndefined();
    expect(unit(3)).toBe("hearts");
  });
});

describe("KindPicker look switch", () => {
  it("shows Hearts/Stars only for a couple+friends mix and reorders kinds", () => {
    let picked: Archetype[] = ["established_couple"];
    const [value, setValue] = createSignal(picked);
    const onChange = (v: Archetype[]) => {
      picked = v;
      setValue(v);
    };
    render(() => <KindPicker legend="You two are" value={value()} onChange={onChange} />);
    expect(screen.queryByRole("radio", { name: "Stars" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Close friends/ }));
    flush();
    fireEvent.click(screen.getByRole("radio", { name: "Stars" }));
    expect(picked).toEqual(["close_friends", "established_couple"]);
  });
});
