import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { expect, it } from "vitest";
import SimulationResultPanel from "../components/SimulationResult";

it.each([
  ["/eip155/1/simulate", "Ethereum"],
  ["/eip155/369/simulate", "PulseChain"],
])("names the active chain while a simulation runs at %s", (route, chain) => {
  render(
    <MemoryRouter initialEntries={[route]}>
      <SimulationResultPanel result={null} loading error={null} />
    </MemoryRouter>,
  );
  expect(screen.getByText(`Running against ${chain} state`)).toBeInTheDocument();
});
