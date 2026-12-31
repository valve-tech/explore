import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { OtterscanLink } from "../components/explorer/OtterscanLink";

/** Render test: the link names the active chain's site, opens a new tab, and is safe for a new tab. */
describe("OtterscanLink", () => {
  it("links the entity to the active chain's Otterscan site in a new tab", () => {
    render(
      <MemoryRouter initialEntries={["/eip155/369/tx/0xabc"]}>
        <OtterscanLink kind="tx" value="0xabc" />
      </MemoryRouter>,
    );
    const link = screen.getByRole("link", { name: "Open in Otterscan (new tab)" });
    expect(link.getAttribute("href")).toBe("https://evm-369-otter.valve.city/tx/0xabc");
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toBe("noopener noreferrer");
  });
});
