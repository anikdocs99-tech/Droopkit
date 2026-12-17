import { useContext } from "react";
import { useStore } from "zustand";
import { DropkitStoreContext } from "../store/context";
import type {
  UploadStoreApi,
  UploadStoreState
} from "../types";

function useStoreValue<TResponse>(
  store: UploadStoreApi<TResponse>
): UploadStoreState<TResponse> {
  return useStore(store);
}

/**
 * Returns the nearest DropkitProvider's queue state and actions. The provider
 * keeps uploads alive while it stays mounted, including across route changes.
 *
 * @throws When called outside a DropkitProvider.
 */
export function useDropkit<TResponse = unknown>(): UploadStoreState<TResponse> {
  const store = useContext(DropkitStoreContext);
  if (!store) {
    throw new Error(
      "useDropkit must be used inside a <DropkitProvider>. Wrap your upload interface in the provider."
    );
  }
  return useStoreValue(store as unknown as UploadStoreApi<TResponse>);
}
