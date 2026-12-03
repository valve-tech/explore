import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { Dropdown } from "../components/primitives/Dropdown";

const OPTS = [
  { value: "25", label: "25 rows" },
  { value: "50", label: "50 rows" },
  { value: "100", label: "100 rows" },
];

function setup(onChange = vi.fn()) {
  render(
    <div style={{ overflow: "hidden" }} data-testid="clip">
      <Dropdown value="25" options={OPTS} onChange={onChange} ariaLabel="Rows per page" />
    </div>,
  );
  return onChange;
}

describe("Dropdown popover", () => {
  it("renders the list outside any overflow ancestor", () => {
    setup();
    fireEvent.click(screen.getByRole("button", { name: "Rows per page" }));
    const list = screen.getByRole("listbox", { name: "Rows per page" });
    expect(screen.getByTestId("clip").contains(list)).toBe(false);
    expect(list.className).toContain("fixed");
  });

  it("focuses the selected option, moves with arrows, and picks with a click", () => {
    const onChange = setup();
    const trigger = screen.getByRole("button", { name: "Rows per page" });
    fireEvent.click(trigger);
    const opts = screen.getAllByRole("option");
    expect(document.activeElement).toBe(opts[0]);
    fireEvent.keyDown(opts[0]!, { key: "ArrowDown" });
    expect(document.activeElement).toBe(opts[1]);
    fireEvent.keyDown(opts[1]!, { key: "End" });
    expect(document.activeElement).toBe(opts[2]);
    fireEvent.keyDown(opts[2]!, { key: "ArrowDown" });
    expect(document.activeElement).toBe(opts[0]);
    fireEvent.keyDown(opts[0]!, { key: "ArrowUp" });
    expect(document.activeElement).toBe(opts[2]);
    fireEvent.keyDown(opts[2]!, { key: "Home" });
    expect(document.activeElement).toBe(opts[0]);
    fireEvent.click(opts[2]!);
    expect(onChange).toHaveBeenCalledWith("100");
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it("closes on Escape and on Tab, and returns focus to the button", () => {
    setup();
    const trigger = screen.getByRole("button", { name: "Rows per page" });
    fireEvent.click(trigger);
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(document.activeElement).toBe(trigger);
    fireEvent.click(trigger);
    fireEvent.keyDown(document.activeElement!, { key: "Tab" });
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it("stays open through a scroll, and closes on an outside click or a resize", () => {
    setup();
    const trigger = screen.getByRole("button", { name: "Rows per page" });
    fireEvent.click(trigger);
    fireEvent.scroll(window);
    expect(screen.getByRole("listbox")).toBeTruthy();
    fireEvent.mouseDown(document.body);
    expect(screen.queryByRole("listbox")).toBeNull();
    fireEvent.click(trigger);
    fireEvent(window, new Event("resize"));
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  it("closes when the trigger scrolls out of the viewport", async () => {
    setup();
    const trigger = screen.getByRole("button", { name: "Rows per page" });
    fireEvent.click(trigger);
    trigger.getBoundingClientRect = () => ({ top: -100, bottom: -70, left: 10, right: 90, width: 80, height: 30, x: 10, y: -100, toJSON: () => ({}) });
    await new Promise((r) => setTimeout(r, 50));
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  it("ignores keys other than the arrow set", () => {
    setup();
    fireEvent.click(screen.getByRole("button", { name: "Rows per page" }));
    const before = document.activeElement;
    fireEvent.keyDown(before!, { key: "a" });
    expect(document.activeElement).toBe(before);
  });
});
