import { createSignal, Show } from "solid-js";
import KindPicker from "~/components/KindPicker";
import { setRelationshipKinds } from "~/lib/data/relationship";
import type { Archetype } from "~/lib/data/types";
import { pairKinds } from "~/lib/kinds";
import { refreshRelationship, relationship } from "~/lib/stores/relationship";

// Settings: either partner changes what the pair is (any mix of kinds).
export default function PairKinds() {
  const [draft, setDraft] = createSignal<Archetype[] | null>(null);
  const [busy, setBusy] = createSignal(false);
  const [error, setError] = createSignal("");
  const current = () => draft() ?? (relationship() ? pairKinds(relationship()!) : []);

  const change = async (next: Archetype[]) => {
    const rel = relationship();
    if (!rel) return;
    setDraft(next);
    setError("");
    setBusy(true);
    try {
      await setRelationshipKinds(rel.id, next);
      await refreshRelationship(true);
      setDraft(null);
    } catch {
      setDraft(null);
      setError("Could not save. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Show when={relationship()}>
      <div class="settings-kinds">
        <KindPicker
          legend="You two are"
          note="Any mix. Either of you can change it; it sets which wish ideas come first."
          value={current()}
          onChange={change}
          disabled={busy()}
        />
        <Show when={error()}>
          <p class="error" role="alert">{error()}</p>
        </Show>
      </div>
    </Show>
  );
}
