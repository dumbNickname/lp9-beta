import { onSettled, type ParentProps } from "solid-js";
import { initSession, subscribeToAuthChanges } from "~/lib/session";

export default function SessionProvider(props: ParentProps) {
  onSettled(() => {
    void initSession();
  });
  subscribeToAuthChanges();
  return <>{props.children}</>;
}
