import type {
  ApiErrorCode,
  PublicUser
} from "@lifequest/shared";

export type AuthErrorCode = Extract<
  ApiErrorCode,
  "EMAIL_ALREADY_EXISTS" | "INVALID_CREDENTIALS" | "INVALID_SESSION"
>;

export class AuthError extends Error {
  readonly code: AuthErrorCode;

  constructor(code: AuthErrorCode, message: string) {
    super(message);
    this.name = "AuthError";
    this.code = code;
  }
}

export interface SessionMetadata {
  userAgent?: string | null;
  ipAddress?: string | null;
}

export interface AuthResult {
  user: PublicUser;
  accessToken: string;
  refreshToken: string;
}
