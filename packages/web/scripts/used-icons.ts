import { readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type { IconifyJSON } from "@iconify/types";
import type { Plugin } from "vite";

const MODULE_ID = "virtual:used-icons";
const ICON_SET = createRequire(import.meta.url).resolve("@iconify-json/heroicons/icons.json");

/** The names after `heroicons:` in a piece of source text. */
export function iconNamesIn(source: string): string[] {
  return [...source.matchAll(/heroicons:([a-z0-9-]+)/g)].map((match) => match[1]!);
}

/** The part of an icon set that holds `names`. Throws on a name it does not have. */
export function pickIcons(set: IconifyJSON, names: Iterable<string>): IconifyJSON {
  const icons: IconifyJSON["icons"] = {};
  for (const name of new Set(names)) {
    const icon = set.icons[name];
    if (!icon) throw new Error(`No icon named "${set.prefix}:${name}"`);
    icons[name] = icon;
  }
  return { prefix: set.prefix, width: set.width, height: set.height, icons };
}

function appSources(directory: string): string[] {
  return readdirSync(directory, { recursive: true, encoding: "utf8" })
    .filter((file) => /\.tsx?$/.test(file) && !/\.(test|stories)\./.test(file))
    .map((file) => readFileSync(join(directory, file), "utf8"));
}

/**
 * Serves `virtual:used-icons`: the icons the app's source names, so the app
 * never asks the Iconify service for one. An icon added while the dev server
 * runs comes from that service until the server restarts.
 */
export function usedIcons(): Plugin {
  const sources = fileURLToPath(new URL("../src", import.meta.url));
  return {
    name: "used-icons",
    resolveId: (id) => (id === MODULE_ID ? `\0${MODULE_ID}` : undefined),
    load(id) {
      if (id !== `\0${MODULE_ID}`) return undefined;
      const set = JSON.parse(readFileSync(ICON_SET, "utf8")) as IconifyJSON;
      return `export default ${JSON.stringify(pickIcons(set, appSources(sources).flatMap(iconNamesIn)))}`;
    },
  };
}
