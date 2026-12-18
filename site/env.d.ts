/// <reference types="astro/client" />
/// <reference types="vite-plugin-svgr/client" />

interface Window {
  feedbackParams?: string;
}

interface ImportMetaEnv {
  /** Overrides where the feedback form submits, e.g. a local copy of the feedback service. */
  readonly PUBLIC_FEEDBACK_ENDPOINT?: string;
}

declare namespace App {
  interface Locals {
    user?: {
      name: string;
      email: string;
    };

    accessToken?: string;
  }
}
