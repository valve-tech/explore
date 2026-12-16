import { useState } from "react";

/**
 * Hold a live value still while the pointer is over its list.
 *
 * A list that refreshes every few seconds moves the row under the cursor away
 * before the reader can click it. Spread `bind` onto the list; while the
 * pointer is inside, `shown` is the value from the moment it entered. The live
 * value keeps updating underneath and shows again when the pointer leaves.
 */
export function useHoldWhileHovered<T>(live: T) {
  const [held, setHeld] = useState<{ value: T } | null>(null);
  return {
    shown: held ? held.value : live,
    holding: held !== null,
    bind: {
      onMouseEnter: () => setHeld({ value: live }),
      onMouseLeave: () => setHeld(null),
    },
  };
}
