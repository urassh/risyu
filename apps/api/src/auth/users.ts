import { drizzle } from "drizzle-orm/d1";
import { users } from "../db/schema";
import type { Bindings } from "../env";

/** ログインユーザーの保存（ADR 0008）。ID と作成日時だけを持つ */
export type UserRepository = {
  /** 初回ログインで作る。あれば何もしない */
  ensure(id: string, createdAt: string): Promise<void>;
};

export type UserRepositoryFactory = (env: Bindings) => UserRepository;

export function createD1UserRepository(db: D1Database): UserRepository {
  const orm = drizzle(db);
  return {
    async ensure(id, createdAt) {
      await orm.insert(users).values({ id, createdAt }).onConflictDoNothing();
    },
  };
}
