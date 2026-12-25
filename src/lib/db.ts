import postgres, { type Sql, type TransactionSql } from "postgres";

const globalDb = globalThis as unknown as { umbraSql?: Sql };

/** Owner connection. Only for authentication, administration and bookkeeping. */
export const sql: Sql =
  globalDb.umbraSql ??
  postgres(process.env.DATABASE_URL ?? "postgres://localhost/umbra", { max: 12, idle_timeout: 60, onnotice: () => {} });
globalDb.umbraSql = sql;

export type Tx = TransactionSql;
export type SpoilerMode = "strict" | "reveal" | "full";
export interface ReaderContext {
  userId: string | null;
  /** Highest chapter whose content may be served. */
  limit: number;
  mode: SpoilerMode;
}

/**
 * Every reader-facing query goes through here. The transaction drops to the
 * umbra_reader role, which can only see chapter-bounded views and its own rows.
 */
export async function asReader<T>(ctx: ReaderContext, run: (tx: Tx) => Promise<T>): Promise<T> {
  return (await sql.begin(async (tx) => {
    await tx`select set_config('umbra.chapter', ${String(ctx.limit)}, true),
                    set_config('umbra.mode', ${ctx.mode}, true),
                    set_config('umbra.user', ${ctx.userId ?? ""}, true)`;
    await tx`set local role umbra_reader`;
    return run(tx);
  })) as T;
}
