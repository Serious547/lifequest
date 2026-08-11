import { z } from "zod";

const apiUrlSchema = z
  .string({ error: "VITE_API_URL 必须是字符串" })
  .url("VITE_API_URL 必须是有效的 URL")
  .transform((value) => value.replace(/\/$/, ""));

const configuredApiUrl = import.meta.env.VITE_API_URL;
const apiUrl =
  configuredApiUrl ??
  (import.meta.env.PROD ? undefined : "http://localhost:4000");

export const env = Object.freeze({
  API_URL: apiUrlSchema.parse(apiUrl),
});
