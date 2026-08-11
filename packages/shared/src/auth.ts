import { z } from "zod";

const emailSchema = z
  .string({ error: "邮箱必须是字符串" })
  .trim()
  .min(1, "邮箱不能为空")
  .email("请输入有效的邮箱地址")
  .transform((value) => value.toLowerCase());

const isWithinBcryptByteLimit = (value: string): boolean =>
  new TextEncoder().encode(value).byteLength <= 72;

const passwordSchema = z
  .string({ error: "密码必须是字符串" })
  .min(10, "密码至少需要 10 个字符")
  .max(72, "密码不能超过 72 个字符")
  .regex(/[a-z]/, "密码必须包含小写字母")
  .regex(/[A-Z]/, "密码必须包含大写字母")
  .regex(/\d/, "密码必须包含数字")
  .regex(/[^A-Za-z0-9]/, "密码必须包含特殊字符")
  .refine(isWithinBcryptByteLimit, "密码的 UTF-8 编码不能超过 72 字节");

export const registerInputSchema = z.object({
  name: z
    .string({ error: "姓名必须是字符串" })
    .trim()
    .min(2, "姓名至少需要 2 个字符")
    .max(40, "姓名不能超过 40 个字符"),
  email: emailSchema,
  password: passwordSchema,
});

export const loginInputSchema = z.object({
  email: emailSchema,
  password: z
    .string({ error: "密码必须是字符串" })
    .min(1, "密码不能为空")
    .refine(isWithinBcryptByteLimit, "密码的 UTF-8 编码不能超过 72 字节"),
});

export const publicUserSchema = z.object({
  id: z.string({ error: "用户 ID 必须是字符串" }),
  name: z.string({ error: "姓名必须是字符串" }),
  email: z.string({ error: "邮箱必须是字符串" }).email("请输入有效的邮箱地址"),
  avatarUrl: z
    .string({ error: "头像地址必须是字符串" })
    .url("头像地址必须是有效的 URL")
    .nullable(),
  level: z
    .number({ error: "等级必须是数字" })
    .int("等级必须是整数")
    .positive("等级必须大于 0"),
  totalXp: z
    .number({ error: "总经验值必须是数字" })
    .int("总经验值必须是整数")
    .nonnegative("总经验值不能为负数"),
});

export type RegisterInput = z.infer<typeof registerInputSchema>;
export type LoginInput = z.infer<typeof loginInputSchema>;
export type PublicUser = z.infer<typeof publicUserSchema>;
