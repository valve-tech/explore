import { render, screen, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { expect, it, vi } from "vitest";
import { TxTable } from "../components/explorer/AddressView/TxTable";
import { OWNER, COUNTERPARTY, addressTransaction } from "../storybook/fixtures";

vi.mock("../hooks/useMediaQuery", () => ({ useIsMobile: () => true, useMediaQuery: () => true }));

it("keeps every field of the table in the phone row, and marks only a failure", () => {
  const failed = addressTransaction(0, { isError: "1", functionName: "deposit" });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={["/eip155/369/address/x"]}>
        <TxTable txs={[failed, addressTransaction(1)]} ownerAddress={OWNER} onNavigate={() => {}} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  const [first, second] = screen.getAllByRole("listitem");
  const row = within(first!);
  expect(row.getByTitle(failed.hash)).toBeInTheDocument();
  expect(row.getByTitle(OWNER)).toBeInTheDocument();
  expect(row.getByTitle(COUNTERPARTY)).toBeInTheDocument();
  expect(row.getByText("OUT")).toBeInTheDocument();
  expect(row.getByText("deposit()")).toBeInTheDocument();
  expect(row.getByText("24,371,902")).toBeInTheDocument();
  expect(row.getByText("21,000")).toBeInTheDocument();
  expect(row.getByTestId("relation-icons")).toBeInTheDocument();
  expect(row.getByLabelText("Debug this transaction")).toBeInTheDocument();
  expect(row.getByLabelText("Failed")).toBeInTheDocument();
  expect(within(second!).queryByLabelText("Failed")).toBeNull();
});
