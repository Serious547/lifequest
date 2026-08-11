import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import type { PublicUser } from "@lifequest/shared";
import { ApiClientError } from "../../../lib/http-client";
import { authApi, authKeys } from "../api/auth-api";

async function currentUser(): Promise<PublicUser | null> {
  try {
    return await authApi.me();
  } catch (error) {
    if (error instanceof ApiClientError && error.status === 401) {
      return null;
    }
    throw error;
  }
}

export function useCurrentUser(): UseQueryResult<PublicUser | null> {
  return useQuery({
    queryKey: authKeys.currentUser,
    queryFn: currentUser,
    retry: false,
  });
}
