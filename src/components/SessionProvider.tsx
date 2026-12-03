import { createEffect, type ParentProps } from "solid-js";
import { initSession, subscribeToAuthChanges } from "~/lib/session";

// Public pages never sign anyone in: the anonymous user is created only
// once the app itself is shown (REVIEW 16).
export default function SessionProvider(props: ParentProps<{ active: () => boolean }>) {
  let started = false;
  createEffect(
    () => props.active(),
    (on) => {
      if (on && !started) {
        started = true;
        void initSession();
      }
    },
  );
  subscribeToAuthChanges();
  return <>{props.children}</>;
}
