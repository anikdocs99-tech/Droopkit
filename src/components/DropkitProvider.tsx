import { useEffect, useRef } from "react";
import type { ReactNode } from "react";
import { DropkitStoreContext } from "../store/context";
import { createUploadStore } from "../store/upload-store";
import type {
  UploadHandler,
  UploadStoreApi,
  ValidationOptions
} from "../types";

export interface DropkitProviderProps<TResponse = unknown> {
  children: ReactNode;
  /** Default handler for every upload started through this provider's state. */
  upload?: UploadHandler<TResponse> | null;
  /** Maximum number of simultaneous uploads. Defaults to 2. */
  concurrency?: number;
  /** Default validation rules for `addFiles`; per-call options take precedence. */
  validation?: ValidationOptions;
}

/**
 * Owns one upload queue and engine for its subtree. Mount it above routes (for
 * example in a layout) to keep uploads running while the user navigates.
 * Unmounting the provider cancels active uploads and clears the queue.
 */
export function DropkitProvider<TResponse = unknown>({
  children,
  upload = null,
  concurrency = 2,
  validation
}: DropkitProviderProps<TResponse>) {
  const storeRef = useRef<UploadStoreApi<TResponse> | null>(null);
  if (storeRef.current === null) {
    storeRef.current = createUploadStore<TResponse>({
      upload,
      concurrency,
      validation
    });
  }
  const store = storeRef.current;

  useEffect(() => {
    store.getState().setUploadHandler(upload);
  }, [store, upload]);

  useEffect(() => {
    store.getState().setConcurrency(concurrency);
  }, [store, concurrency]);

  useEffect(() => {
    store.getState().setValidation(validation ?? {});
  }, [store, validation]);

  useEffect(
    () => () => {
      store.getState().dispose();
    },
    [store]
  );

  return (
    <DropkitStoreContext.Provider
      value={store as unknown as UploadStoreApi<unknown>}
    >
      {children}
    </DropkitStoreContext.Provider>
  );
}
