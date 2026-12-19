import type { ReactNode } from "react";

/** One labelled state in a story that stacks several. */
export function Variant({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-tight mb-4">
      <h3 className="text-[10px] uppercase tracking-wider theme-text-muted">{label}</h3>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

const SPOTS = [
  "top-1 left-1",
  "top-1 inset-x-0 justify-center",
  "top-1 right-1",
  "inset-y-0 left-1 items-center",
  "inset-y-0 right-1 items-center",
  "bottom-1 left-1",
  "bottom-1 inset-x-0 justify-center",
  "bottom-1 right-1",
] as const;

/**
 * Puts one copy of a trigger at each corner and edge of the viewport, to
 * check that its tooltip or menu stays on screen wherever it opens.
 */
export function EdgeFrame({ trigger }: { trigger: (index: number) => ReactNode }) {
  return (
    <div className="h-[calc(100vh-2rem)]">
      {SPOTS.map((spot, index) => (
        <div key={spot} data-testid="edge-spot" className={`fixed flex pointer-events-none ${spot}`}>
          <div className="pointer-events-auto">{trigger(index)}</div>
        </div>
      ))}
    </div>
  );
}
