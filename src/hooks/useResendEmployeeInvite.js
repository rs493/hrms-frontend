import { useMutation, useQueryClient } from '@tanstack/react-query'
import { resendInvite } from '../api/onboardingApi'

export function useResendEmployeeInvite() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: employee => resendInvite(employee.userId),
    retry: false,
    // Refresh status even on failure: the backend may deactivate an invite
    // if email delivery fails, or another request may have activated it.
    onSettled: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['employees'] }),
        queryClient.invalidateQueries({ queryKey: ['manager-options'] }),
      ])
    },
  })
}
