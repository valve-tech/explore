import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import type { AddressRelation } from "../../../lib/addressRelations";
import { RelationFilter } from "./RelationFilter";
import { Variant } from "../../../storybook/Variant";

const meta: Meta = { title: "Explorer/Address/RelationFilter" };
export default meta;

type Counts = Record<AddressRelation, number>;

const NONE: Counts = { sender: 0, recipient: 0, creation: 0, calldata: 0, token: 0, event: 0, trace: 0 };

function Demo({ counts, hide = [], total }: { counts: Counts; hide?: AddressRelation[]; total: number }) {
  const [hidden, setHidden] = useState<ReadonlySet<AddressRelation>>(new Set(hide));
  const toggle = (kind: AddressRelation) =>
    setHidden((previous) => {
      const next = new Set(previous);
      if (!next.delete(kind)) next.add(kind);
      return next;
    });
  return (
    <div className="card">
      <RelationFilter
        counts={counts}
        hidden={hidden}
        onToggle={toggle}
        shown={hidden.size === 0 ? total : Math.floor(total / 2)}
        total={total}
      />
    </div>
  );
}

export const Variants: StoryObj = {
  render: () => (
    <>
      <Variant label="Every kind present">
        <Demo counts={{ sender: 21, recipient: 14, creation: 1, calldata: 3, token: 9, event: 12, trace: 2 }} total={50} />
      </Variant>
      <Variant label="One kind present">
        <Demo counts={{ ...NONE, sender: 1 }} total={1} />
      </Variant>
      <Variant label="No kind present">
        <Demo counts={NONE} total={0} />
      </Variant>
      <Variant label="Two kinds switched off">
        <Demo
          counts={{ sender: 21, recipient: 14, creation: 1, calldata: 3, token: 9, event: 12, trace: 2 }}
          hide={["sender", "token"]}
          total={50}
        />
      </Variant>
      <Variant label="Counts of 100 on every kind, some switched off">
        <Demo
          counts={{ sender: 100, recipient: 100, creation: 100, calldata: 100, token: 100, event: 100, trace: 100 }}
          hide={["trace"]}
          total={100}
        />
      </Variant>
    </>
  ),
};
