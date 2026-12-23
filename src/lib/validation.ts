import { z } from "zod";

export const zEmail = z.string().trim().toLowerCase().email("Enter a valid email address").max(200);
export const zPassword = z
  .string()
  .min(10, "Use at least 10 characters")
  .max(128)
  .refine((p) => /[a-zA-Z]/.test(p) && /\d/.test(p), "Include at least one letter and one number");
