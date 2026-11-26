import fs from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const requireRoleMock = vi.fn();
vi.mock("@/lib/auth/roles", async () => {
  const actual =
    await vi.importActual<typeof import("@/lib/auth/role-config")>("@/lib/auth/role-config");
  return {
    ...actual,
    requireRole: (...args: unknown[]) => requireRoleMock(...args),
    ForbiddenError: class ForbiddenError extends Error {},
  };
});

const callRpcMock = vi.fn();
vi.mock("@/lib/rpc", () => ({
  callRpc: (...args: unknown[]) => callRpcMock(...args),
}));

const deleteEq2Mock = vi.fn();
vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(async () => ({
    from: () => ({
      delete: () => ({
        eq: () => ({
          eq: deleteEq2Mock,
        }),
      }),
    }),
  })),
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: vi.fn(),
}));

import { setUserActiveAction, toggleUserRoleAction } from "@/app/(app)/master/pengguna/actions";
import { ERROR_MESSAGES } from "@/lib/messages";
import { createUserSchema, updateProfileSchema } from "@/lib/validation/auth";

function walkFiles(dir: string, acc: string[] = []): string[] {
  if (!fs.existsSync(dir)) return acc;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(full, acc);
    else if (/\.(ts|tsx)$/.test(entry.name)) acc.push(full);
  }
  return acc;
}

describe("P3-03, P3-04, P3-05: bootstrap, manajemen pengguna, dan batas admin client", () => {
  beforeEach(() => {
    requireRoleMock.mockReset();
    callRpcMock.mockReset();
    deleteEq2Mock.mockReset();
    requireRoleMock.mockResolvedValue({
      id: "550e8400-e29b-41d4-a716-446655440000",
      roles: ["pemilik"],
    });
  });

  it("memastikan scripts/bootstrap-owner.sql ada dan tidak mengandung email/sandi nyata", () => {
    const sqlPath = path.resolve("scripts/bootstrap-owner.sql");
    expect(fs.existsSync(sqlPath)).toBe(true);
    const sql = fs.readFileSync(sqlPath, "utf8");
    expect(sql).toContain("GANTI_DENGAN_EMAIL_PEMILIK@contoh.id");
    expect(sql).not.toMatch(/gmail\.com|yahoo\.com|outlook\.com/i);
    expect(sql).not.toMatch(/password\s*:=/i);
  });

  it("memastikan lib/supabase/admin hanya diimpor oleh rute P3-04 (master/pengguna)", () => {
    const files = [
      ...walkFiles(path.resolve("app")),
      ...walkFiles(path.resolve("components")),
      ...walkFiles(path.resolve("lib")),
    ];
    const importers: string[] = [];
    for (const file of files) {
      const content = fs.readFileSync(file, "utf8");
      if (content.includes("@/lib/supabase/admin")) {
        importers.push(path.relative(process.cwd(), file).replace(/\\/g, "/"));
      }
    }
    expect(importers.every((f) => f.startsWith("app/(app)/master/pengguna/"))).toBe(true);
    expect(importers.length).toBeGreaterThan(0);
  });

  it("memvalidasi skema createUserSchema dan updateProfileSchema", () => {
    expect(
      createUserSchema.safeParse({
        fullName: "CONTOH Admin",
        email: "admin@contoh.test",
        roles: ["admin"],
      }).success,
    ).toBe(true);

    expect(
      createUserSchema.safeParse({
        fullName: "A",
        email: "bukan-email",
        roles: [],
      }).success,
    ).toBe(false);

    expect(
      updateProfileSchema.safeParse({ fullName: "CONTOH Nama Baru", phone: "08123456" }).success,
    ).toBe(true);
  });

  it("memetakan galat LAST_OWNER dan CANNOT_DEACTIVATE_SELF ke pesan Indonesia", async () => {
    deleteEq2Mock.mockResolvedValue({ error: { message: "LAST_OWNER" } });
    const roleRes = await toggleUserRoleAction({
      userId: "550e8400-e29b-41d4-a716-446655440000",
      role: "pemilik",
      grant: false,
    });
    expect(roleRes).toEqual({ ok: false, message: ERROR_MESSAGES.LAST_OWNER });

    callRpcMock.mockResolvedValue({
      ok: false,
      code: "CANNOT_DEACTIVATE_SELF",
      message: ERROR_MESSAGES.CANNOT_DEACTIVATE_SELF,
    });
    const activeRes = await setUserActiveAction({
      userId: "550e8400-e29b-41d4-a716-446655440000",
      active: false,
    });
    expect(activeRes).toEqual({ ok: false, message: ERROR_MESSAGES.CANNOT_DEACTIVATE_SELF });
  });
});
