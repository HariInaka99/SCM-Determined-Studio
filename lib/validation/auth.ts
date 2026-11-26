import { z } from "zod";
import { MESSAGES } from "@/lib/messages";

export const APP_ROLES = ["admin", "produksi", "pemilik"] as const;

export const appRoleSchema = z.enum(APP_ROLES);

export const loginSchema = z.object({
  email: z.string().trim().email("Masukkan alamat email yang valid."),
  password: z.string().min(1, "Kata sandi wajib diisi."),
  next: z.string().optional(),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email("Masukkan alamat email yang valid."),
});

export const changePasswordSchema = z
  .object({
    password: z.string().min(10, MESSAGES.auth.passwordTooShort),
    confirmPassword: z.string().min(1, "Konfirmasi kata sandi wajib diisi."),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: MESSAGES.auth.passwordMismatch,
    path: ["confirmPassword"],
  });

export const createUserSchema = z.object({
  fullName: z.string().trim().min(2, "Nama lengkap minimal 2 karakter.").max(120),
  email: z.string().trim().email("Masukkan alamat email yang valid."),
  phone: z.string().trim().max(30).optional().or(z.literal("")),
  roles: z.array(appRoleSchema).min(1, "Pilih minimal satu peran pengguna."),
});

export const toggleUserRoleSchema = z.object({
  userId: z.uuid("ID pengguna tidak valid."),
  role: appRoleSchema,
  grant: z.boolean(),
});

export const setUserActiveSchema = z.object({
  userId: z.uuid("ID pengguna tidak valid."),
  active: z.boolean(),
});

export const resetUserPasswordSchema = z.object({
  userId: z.uuid("ID pengguna tidak valid."),
});

export const updateProfileSchema = z.object({
  fullName: z.string().trim().min(2, "Nama lengkap minimal 2 karakter.").max(120),
  phone: z
    .string()
    .trim()
    .max(30, "Nomor telepon maksimal 30 karakter.")
    .optional()
    .or(z.literal("")),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
export type CreateUserInput = z.infer<typeof createUserSchema>;
export type ToggleUserRoleInput = z.infer<typeof toggleUserRoleSchema>;
export type SetUserActiveInput = z.infer<typeof setUserActiveSchema>;
export type ResetUserPasswordInput = z.infer<typeof resetUserPasswordSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
