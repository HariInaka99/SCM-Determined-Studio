import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/supabase/types";
import { mapDbError, type AppErrorCode } from "@/lib/errors";

export type RpcResult<T> =
  { ok: true; data: T } | { ok: false; code: AppErrorCode; detail?: unknown; message: string };

export type RpcFunctionName = keyof Database["public"]["Functions"];

export type RpcArgs<F extends RpcFunctionName> = Database["public"]["Functions"][F]["Args"];

export type RpcReturn<F extends RpcFunctionName> = Database["public"]["Functions"][F]["Returns"];

export async function callRpc<F extends RpcFunctionName>(
  name: F,
  args: RpcArgs<F>,
): Promise<RpcResult<RpcReturn<F>>> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc(name, args as never);

  if (error) {
    return { ok: false, ...mapDbError(error.message) };
  }

  const body = data as { ok?: boolean; code?: string } | null;
  if (body && typeof body === "object" && body.ok === false && typeof body.code === "string") {
    return { ok: false, ...mapDbError(body.code, body) };
  }

  return { ok: true, data: data as RpcReturn<F> };
}
