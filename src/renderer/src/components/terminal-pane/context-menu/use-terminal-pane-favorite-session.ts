import { useCallback, useSyncExternalStore } from 'react'
import {
  getAiVaultPinnedSessions,
  subscribeAiVaultPinnedSessions,
  toggleAiVaultProviderSessionPin
} from '../../right-sidebar/ai-vault/scope/use-persisted-ai-vault-view-options'
import { aiVaultPinMatchesProviderSession } from '../../right-sidebar/ai-vault/scope/ai-vault-view-options-persistence'

/** The menu's favorite row: absent without a named provider session, which is also what it pins. */
export type TerminalPaneFavoriteSession = {
  isFavorite: boolean
  onToggle: () => void
}

export function useTerminalPaneFavoriteSession(
  agent: string | null,
  providerSessionId: string | null
): TerminalPaneFavoriteSession | null {
  // Pins live beside the AI Vault view options, so a pin made here shows up in Agent Session History.
  const pinned = useSyncExternalStore(subscribeAiVaultPinnedSessions, getAiVaultPinnedSessions)
  const onToggle = useCallback(() => {
    if (agent && providerSessionId) {
      toggleAiVaultProviderSessionPin(agent, providerSessionId)
    }
  }, [agent, providerSessionId])
  if (!agent || !providerSessionId) {
    return null
  }
  return {
    isFavorite: pinned.some((pin) =>
      aiVaultPinMatchesProviderSession(pin, agent, providerSessionId)
    ),
    onToggle
  }
}
