import { createEffect, createSignal, onCleanup } from "solid-js";

// Small stand-in for Solid 1's createResource: fetch whenever `source`
// changes, keep the last value while refetching, never suspend. Solid 2
// async memos would suspend into the nearest <Loading>; these reads are
// optional extras (names, status) that must not blank the screen.
// `loading` starts true so the first render matches the old resource.
// Solid 2 effects re-run on every source recompute, so sources are
// compared by JSON value: a refreshed but equal object does not refetch.
export function createFetched<S, T>(
  source: () => S | null | undefined | false,
  fetcher: (s: S) => Promise<T>,
) {
  const [value, setValue] = createSignal<T | undefined>(undefined);
  const [loading, setLoading] = createSignal(true);
  let run = 0;
  let last: S | undefined;
  let lastKey: string | undefined;
  onCleanup(() => {
    run++;
  });

  const load = (s: S) => {
    const id = ++run;
    setLoading(true);
    fetcher(s).then(
      (v) => {
        if (id !== run) return;
        setValue(() => v);
        setLoading(false);
      },
      () => {
        if (id === run) setLoading(false);
      },
    );
  };

  createEffect(source, (s) => {
    if (s === null || s === undefined || s === false) {
      run++;
      last = undefined;
      lastKey = undefined;
      setLoading(false);
      return;
    }
    const key = JSON.stringify(s);
    if (key === lastKey) return;
    lastKey = key;
    last = s;
    load(s);
  });

  return {
    value,
    loading,
    refetch: () => {
      if (last !== undefined) load(last);
    },
  };
}
