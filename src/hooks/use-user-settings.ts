import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { userApi } from '@/api/user.api';
import { useAuthContext } from '@/context/auth-context';
import type { SettingsPatch, UserSettings } from '@/types/user-settings';

export const settingsKey = (userId?: string) => ['user', userId, 'settings'] as const;

export function useUserSettings() {
  const { user, isSignedIn, isLoaded } = useAuthContext();
  return useQuery({
    queryKey: settingsKey(user?.id),
    queryFn: userApi.getSettings,
    enabled: isLoaded && isSignedIn && !!user?.id,
    staleTime: 60_000,
    retry: 1,
  });
}

export function useUpdateSettings() {
  const client = useQueryClient();
  const { user } = useAuthContext();
  const queryKey = settingsKey(user?.id);

  return useMutation({
    mutationFn: (patch: SettingsPatch) => userApi.updateSettings(patch),
    networkMode: 'always',
    onMutate: async (patch) => {
      await client.cancelQueries({ queryKey });
      const previous = client.getQueryData<UserSettings>(queryKey);
      if (previous) {
        client.setQueryData(queryKey, {
          ...previous,
          ...patch,
          notifications: previous.notifications
            ? { ...previous.notifications, ...patch.notifications }
            : undefined,
        });
      }
      return previous;
    },
    onSuccess: (saved) => {
      client.setQueryData(queryKey, saved);
    },
    onError: (_error, _patch, previous) => {
      if (previous) client.setQueryData(queryKey, previous);
    },
  });
}
