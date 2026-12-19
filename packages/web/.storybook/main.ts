import type { StorybookConfig } from "@storybook/react-vite";

/**
 * Storybook reuses `vite.config.ts` (Tailwind, the React plugin, and the
 * `@networkHealth` alias), so a story builds the same way the app does.
 * Telemetry is off here and, for the boot event that fires before this file
 * loads, through STORYBOOK_DISABLE_TELEMETRY in the package scripts.
 */
const config: StorybookConfig = {
  framework: "@storybook/react-vite",
  stories: ["../src/**/*.stories.tsx"],
  core: {
    disableTelemetry: true,
    disableWhatsNewNotifications: true,
  },
};

export default config;
