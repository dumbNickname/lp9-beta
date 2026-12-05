import { createSignal, Show } from "solid-js";
import { look } from "~/lib/look";
import { promptOfDay } from "~/lib/prompts";

interface Props {
  relationshipId: string;
  date: string;
  onUse: (prompt: string) => void;
}

// A face-down card; one tap turns it over to today's prompt and puts
// it in the note placeholder. "Another"
// is allowed once a day. Motion is a flip; reduced motion just swaps.
export default function DailyPrompt(props: Props) {
  const [open, setOpen] = createSignal(false);
  const [skip, setSkip] = createSignal(0);
  const text = () => promptOfDay(props.relationshipId, props.date, look(), skip());

  return (
    <section class="daily" aria-labelledby="daily-title">
      <h2 id="daily-title" class="visually-hidden">
        Today's prompt
      </h2>
      <div class={["daily-card", { "is-open": open() }]}>
        <button
          type="button"
          class="daily-face daily-back"
          aria-expanded={open() ? "true" : "false"}
          aria-controls="daily-front"
          onClick={() => {
            setOpen(true);
            props.onUse(text());
          }}
          inert={open() || undefined}
        >
          <span class="daily-pattern" aria-hidden="true" />
          <span class="daily-back-label">Today's prompt</span>
          <span class="daily-back-hint">Tap to turn over</span>
        </button>
        <div id="daily-front" class="daily-face daily-front" inert={!open() || undefined}>
          <p class="daily-eyebrow">Today, notice</p>
          <p class="daily-text" aria-live="polite">
            {text()}
          </p>
          <div class="daily-actions">
            <Show when={skip() === 0}>
              <button type="button" class="link-button" onClick={() => {
                  setSkip(1);
                  // Signals commit on flush; read the new prompt directly.
                  props.onUse(promptOfDay(props.relationshipId, props.date, look(), 1));
                }}>
                Another one
              </button>
            </Show>
          </div>
        </div>
      </div>
    </section>
  );
}
