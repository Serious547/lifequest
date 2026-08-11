import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { env } from "../config/env.js";
import { PrismaClient } from "../generated/prisma/client.js";

const url = new URL(env.DATABASE_URL);
export const prismaDatabaseHost = url.hostname;
export const prismaDatabasePort = Number(url.port || 3306);
export const prismaDatabaseName = url.pathname.slice(1);

const adapter = new PrismaMariaDb({
  host: prismaDatabaseHost,
  port: prismaDatabasePort,
  user: decodeURIComponent(url.username),
  password: decodeURIComponent(url.password),
  database: prismaDatabaseName,
  connectionLimit: env.NODE_ENV === "test" ? 2 : 10,
});

export const prisma = new PrismaClient({ adapter });
