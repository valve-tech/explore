import { describe, expect, it } from "vitest";
import { iconNamesIn, pickIcons } from "../../scripts/used-icons";

const set = { prefix: "heroicons", width: 24, height: 24, icons: { fire: { body: "<a/>" }, cube: { body: "<b/>" } } };

describe("bundled icons", () => {
  it("finds every icon a source file names", () => {
    expect(iconNamesIn(`<Icon icon={on ? "heroicons:fire" : "heroicons:chevron-down-20-solid"} />`)).toEqual([
      "fire",
      "chevron-down-20-solid",
    ]);
  });

  it("keeps only the named icons, and the size they are drawn at", () => {
    expect(pickIcons(set, ["fire", "fire"])).toEqual({ ...set, icons: { fire: { body: "<a/>" } } });
  });

  it("fails on a name the set does not have", () => {
    expect(() => pickIcons(set, ["fier"])).toThrow('No icon named "heroicons:fier"');
  });
});
