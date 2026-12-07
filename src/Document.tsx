import type { ParentProps } from "solid-js";
import { HydrationScript } from "@solidjs/web";
import { APP_NAME } from "~/constants";
import { HEAD_INIT_SCRIPT } from "~/lib/theme";
import monaLatin from "@fontsource-variable/mona-sans/files/mona-sans-latin-wdth-normal.woff2?url";
import monaLatinItalic from "@fontsource-variable/mona-sans/files/mona-sans-latin-wdth-italic.woff2?url";

const basePath = import.meta.env.BASE_URL || "/";

export default function Document(props: ParentProps) {
  return (
    <html lang="en">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        <base href={basePath} />
        <title>{APP_NAME}</title>
        <link rel="manifest" href={`${basePath}manifest.webmanifest`} />
        <link rel="preload" href={monaLatin} as="font" type="font/woff2" crossorigin="anonymous" />
        <link rel="preload" href={monaLatinItalic} as="font" type="font/woff2" crossorigin="anonymous" />
        <link rel="icon" type="image/svg+xml" href={`${basePath}icons/icon.svg`} />
        <link rel="icon" type="image/png" sizes="32x32" href={`${basePath}icons/favicon-32.png`} />
        <link rel="apple-touch-icon" href={`${basePath}icons/apple-touch-icon.png`} />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <meta name="apple-mobile-web-app-title" content={APP_NAME} />
        {/* Not indexed until launch (PRD-57, D-57.8). */}
        <meta name="robots" content="noindex, nofollow" />
        {/* No-flash init before first paint: data-theme, and data-returning
            for the /app loader skeleton (PRD-58). */}
        {/* eslint-disable-next-line solid/no-innerhtml */}
        <script innerHTML={HEAD_INIT_SCRIPT} />
        <HydrationScript />
      </head>
      <body>
        <div id="app">{props.children}</div>
      </body>
    </html>
  );
}
