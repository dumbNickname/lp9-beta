// Runs in the browser before hydration (start.clientSetup in vite.config.ts).
import { registerServiceWorker } from "~/lib/pwa";

void registerServiceWorker();
