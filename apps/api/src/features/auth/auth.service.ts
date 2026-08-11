import type {
  LoginInput,
  PublicUser,
  RegisterInput
} from "@lifequest/shared";
import { compare, hash } from "bcrypt";
import {
  Prisma,
  type PrismaClient
} from "../../generated/prisma/client.js";
import {
  createRefreshToken,
  hashRefreshToken,
  signAccessToken
} from "./auth.tokens.js";
import {
  AuthError,
  type AuthResult,
  type SessionMetadata
} from "./auth.types.js";

const PASSWORD_COST = 12;
const REFRESH_TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const DUMMY_PASSWORD_HASH =
  "$2b$12$U259M9BV4S7zcxFzQKCkwu.n6O8JiOr8G1J8afjk/ZR9J4ygR7COe";

const exceedsBcryptByteLimit = (password: string): boolean =>
  new TextEncoder().encode(password).byteLength > 72;

const publicUserSelect = {
  id: true,
  name: true,
  email: true,
  avatarUrl: true,
  level: true,
  totalXp: true
} satisfies Prisma.UserSelect;

type SelectedPublicUser = Prisma.UserGetPayload<{
  select: typeof publicUserSelect;
}>;

export class AuthService {
  constructor(
    private readonly database: PrismaClient,
    private readonly accessSecret: Uint8Array,
    private readonly now: () => Date = () => new Date(),
    private readonly refreshTokenFactory: () => string = createRefreshToken
  ) {}

  async register(
    input: RegisterInput,
    metadata: SessionMetadata
  ): Promise<AuthResult> {
    const passwordHash = await hash(input.password, PASSWORD_COST);
    const refreshToken = this.refreshTokenFactory();
    const refreshTokenHash = hashRefreshToken(refreshToken);
    const now = this.now();

    try {
      const user = await this.database.$transaction(async (transaction) => {
        const createdUser = await transaction.user.create({
          data: {
            name: input.name,
            email: input.email,
            passwordHash
          },
          select: publicUserSelect
        });

        await transaction.authSession.create({
          data: {
            userId: createdUser.id,
            refreshTokenHash,
            userAgent: metadata.userAgent,
            ipAddress: metadata.ipAddress,
            expiresAt: this.refreshExpiry(now)
          }
        });

        return createdUser;
      });

      return this.createResult(user, refreshToken, now);
    } catch (error: unknown) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002" &&
        error.meta?.modelName === "User"
      ) {
        throw new AuthError(
          "EMAIL_ALREADY_EXISTS",
          "该邮箱已被注册"
        );
      }

      throw error;
    }
  }

  async login(
    input: LoginInput,
    metadata: SessionMetadata
  ): Promise<AuthResult> {
    const userWithPassword = await this.database.user.findUnique({
      where: { email: input.email }
    });
    const passwordIsTooLong = exceedsBcryptByteLimit(input.password);
    const passwordMatches = await compare(
      input.password,
      userWithPassword && !passwordIsTooLong
        ? userWithPassword.passwordHash
        : DUMMY_PASSWORD_HASH
    );

    if (!userWithPassword || passwordIsTooLong || !passwordMatches) {
      throw new AuthError(
        "INVALID_CREDENTIALS",
        "邮箱或密码不正确"
      );
    }

    const refreshToken = this.refreshTokenFactory();
    const now = this.now();

    await this.database.authSession.create({
      data: {
        userId: userWithPassword.id,
        refreshTokenHash: hashRefreshToken(refreshToken),
        userAgent: metadata.userAgent,
        ipAddress: metadata.ipAddress,
        expiresAt: this.refreshExpiry(now)
      }
    });

    return this.createResult(this.toPublicUser(userWithPassword), refreshToken, now);
  }

  async refresh(
    rawRefreshToken: string,
    metadata: SessionMetadata
  ): Promise<AuthResult> {
    const oldRefreshTokenHash = hashRefreshToken(rawRefreshToken);
    const newRefreshToken = this.refreshTokenFactory();
    const newRefreshTokenHash = hashRefreshToken(newRefreshToken);
    const now = this.now();

    const user = await this.database.$transaction(async (transaction) => {
      const session = await transaction.authSession.findUnique({
        where: { refreshTokenHash: oldRefreshTokenHash },
        select: {
          id: true,
          revokedAt: true,
          expiresAt: true,
          user: { select: publicUserSelect }
        }
      });

      if (
        !session ||
        session.revokedAt !== null ||
        session.expiresAt <= now
      ) {
        throw this.invalidSession();
      }

      const revoked = await transaction.authSession.updateMany({
        where: {
          id: session.id,
          revokedAt: null,
          expiresAt: { gt: now }
        },
        data: { revokedAt: now }
      });

      if (revoked.count !== 1) {
        throw this.invalidSession();
      }

      await transaction.authSession.create({
        data: {
          userId: session.user.id,
          refreshTokenHash: newRefreshTokenHash,
          userAgent: metadata.userAgent,
          ipAddress: metadata.ipAddress,
          expiresAt: this.refreshExpiry(now)
        }
      });

      return session.user;
    });

    return this.createResult(user, newRefreshToken, now);
  }

  async logout(rawRefreshToken: string): Promise<void> {
    await this.database.authSession.updateMany({
      where: {
        refreshTokenHash: hashRefreshToken(rawRefreshToken),
        revokedAt: null
      },
      data: { revokedAt: this.now() }
    });
  }

  async getCurrentUser(userId: string): Promise<PublicUser | null> {
    return this.database.user.findUnique({
      where: { id: userId },
      select: publicUserSelect
    });
  }

  private refreshExpiry(now: Date): Date {
    return new Date(now.getTime() + REFRESH_TOKEN_TTL_MS);
  }

  private async createResult(
    user: SelectedPublicUser,
    refreshToken: string,
    now: Date
  ): Promise<AuthResult> {
    return {
      user,
      accessToken: await signAccessToken(user.id, this.accessSecret, now),
      refreshToken
    };
  }

  private toPublicUser(user: SelectedPublicUser): PublicUser {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      avatarUrl: user.avatarUrl,
      level: user.level,
      totalXp: user.totalXp
    };
  }

  private invalidSession(): AuthError {
    return new AuthError(
      "INVALID_SESSION",
      "登录会话无效或已过期"
    );
  }
}
