import { createContext } from "react";
import type { UploadStoreApi } from "../types";

/**
 * Stores are generic over their response type. The context stores the widest
 * version; hooks and components cast it back to the caller's response type.
 */
export const DropkitStoreContext = createContext<UploadStoreApi<unknown> | null>(
  null
);
