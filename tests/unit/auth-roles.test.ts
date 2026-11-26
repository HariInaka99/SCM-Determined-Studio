import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const getUserMock = vi.fn();
const fromMock = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(async () => ({
    auth: { getUser: getUserMock },
    from: fromMock,
  })),
}));

import {
  ForbiddenError,
  getHomeForRoles,
  getNavItemsForRoles,
  getSessionUser,
  isSafeInternalRedirect,
  requireRole,
} from "@/lib/auth/roles";
import { isSessionIdleExpired, resolveIdleMinutes } from "@/lib/supabase/proxy";

function mockUserTables(
  roles: string[],
  profile: { full_name: string; phone: string | null; is_active: boolean } | null,
) {
  fromMock.mockImplementation((table: string) => {
    if (table === "user_roles") {
      return {
        select: () => ({
          eq: async () => ({ data: roles.map((role) => ({ role })), error: null }),
        }),
      };
    }
    if (table === "profiles") {
      return {
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({ data: profile, error: null }),
          }),
        }),
      };
    }
    throw new Error(`Unexpected table: ${table}`);
  });
}

describe("lib/auth/roles dan penjaga sesi (P3-01)", () => {
  beforeEach(() => {
    getUserMock.mockReset();
    fromMock.mockReset();
  });

  it("getSessionUser mengembalikan null saat tamu tidak memiliki sesi", async () => {
    getUserMock.mockResolvedValue({ data: { user: null }, error: null });
    expect(await getSessionUser()).toBeNull();
  });

  it("requireRole menolak tamu, pengguna nonaktif, dan peran yang tidak sesuai", async () => {
    // 1) Tamu
    getUserMock.mockResolvedValue({ data: { user: null }, error: null });
    await expect(requireRole(["admin"])).rejects.toBeInstanceOf(ForbiddenError);

    // 2) Peran tidak sesuai (produksi mencoba aksi admin/pemilik)
    getUserMock.mockResolvedValue({
      data: { user: { id: "u-prod", email: "prod@contoh.test", user_metadata: {} } },
      error: null,
    });
    mockUserTables(["produksi"], { full_name: "CONTOH Produksi", phone: null, is_active: true });
    await expect(requireRole(["admin", "pemilik"])).rejects.toBeInstanceOf(ForbiddenError);

    // 3) Pengguna nonaktif (RLS profiles mengembalikan null)
    mockUserTables(["admin"], null);
    await expect(requireRole(["admin"])).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("requireRole mengembalikan SessionUser untuk peran aktif yang berhak", async () => {
    getUserMock.mockResolvedValue({
      data: {
        user: {
          id: "u-admin",
          email: "admin@contoh.test",
          user_metadata: { must_change_password: false },
        },
      },
      error: null,
    });
    mockUserTables(["admin", "produksi"], {
      full_name: "CONTOH Admin Packing",
      phone: "0812",
      is_active: true,
    });

    const user = await requireRole(["produksi"]);
    expect(user.id).toBe("u-admin");
    expect(user.roles).toEqual(["admin", "produksi"]);
    expect(user.isActive).toBe(true);
    expect(getHomeForRoles(user.roles)).toBe("/pesanan");
    expect(getNavItemsForRoles(user.roles).map((i) => i.label)).toEqual([
      "Pesanan",
      "Stok",
      "Pelanggan",
      "Antrean",
      "Opname",
    ]);
  });

  it("memeriksa batas waktu idle sesi dan keamanan redirect internal", () => {
    expect(resolveIdleMinutes(undefined)).toBe(480);
    expect(resolveIdleMinutes("0")).toBe(480);
    expect(resolveIdleMinutes("60")).toBe(60);

    const now = 1_700_000_000_000;
    expect(isSessionIdleExpired(undefined, now, 480)).toBe(false);
    expect(isSessionIdleExpired(String(now - 60_000), now, 480)).toBe(false);
    expect(isSessionIdleExpired(String(now - 481 * 60_000), now, 480)).toBe(true);

    expect(isSafeInternalRedirect("/pesanan")).toBe(true);
    expect(isSafeInternalRedirect("//evil.example")).toBe(false);
    expect(isSafeInternalRedirect("https://evil.example")).toBe(false);
    expect(isSafeInternalRedirect("/masuk")).toBe(false);
  });
});
