import "@testing-library/jest-dom/vitest";
import { configure } from "@solidjs/testing-library";
import { flush } from "solid-js";

// Solid 2 batches writes until a microtask; tests read the DOM right after
// fireEvent, so apply queued updates synchronously after every event.
configure({
  eventWrapper: (cb) => {
    const result = cb();
    flush();
    return result;
  },
});
