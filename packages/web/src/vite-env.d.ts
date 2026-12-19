/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Absolute backend origin baked into the IPFS build (e.g. https://explore.valve.city). Empty/undefined → same-origin. */
  readonly VITE_API_BASE?: string;
  /** Set ("1") for the IPFS dual-build: relative asset base, baked backend origin. Unset → canonical build. Both use HashRouter. */
  readonly VITE_IPFS?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

/** Built by scripts/used-icons.ts: the icons the app's source names. */
declare module "virtual:used-icons" {
  import type { IconifyJSON } from "@iconify/types";
  const icons: IconifyJSON;
  export default icons;
}
