import { expect, it } from 'vitest'
import {
  AI_VAULT_PINNED_SESSIONS_MAX,
  aiVaultPinnedRank,
  aiVaultPinsOutsideHistory,
  aiVaultPinMatchesProviderSession,
  aiVaultTerminalPinKey,
  normalizeAiVaultViewOptions
} from './ai-vault-view-options-persistence'

it('keeps only unique string pins, newest first, capped', () => {
  const overCap = Array.from({ length: AI_VAULT_PINNED_SESSIONS_MAX + 5 }, (_, i) => `pin-${i}`)
  expect(normalizeAiVaultViewOptions({ pinnedSessions: overCap }).pinnedSessions).toEqual(
    overCap.slice(0, AI_VAULT_PINNED_SESSIONS_MAX)
  )
  expect(
    normalizeAiVaultViewOptions({ pinnedSessions: ['a', 7, 'a', null, 'b'] }).pinnedSessions
  ).toEqual(['a', 'b'])
  expect(normalizeAiVaultViewOptions({ pinnedSessions: 'a' }).pinnedSessions).toEqual([])
  expect(normalizeAiVaultViewOptions({}).pinnedSessions).toEqual([])
})

it('matches a history row through either pin shape', () => {
  const row = { id: 'local:claude:s1:/tmp/a.jsonl', agent: 'claude' as const, sessionId: 's1' }
  const other = { id: 'local:codex:s2:/tmp/b.jsonl', agent: 'codex' as const, sessionId: 's2' }
  expect(aiVaultPinnedRank(['pin:claude:s1'], row)).toBe(0)
  expect(aiVaultPinnedRank([row.id], row)).toBe(0)
  expect(aiVaultPinnedRank(['pin:claude:s1'], other)).toBe(-1)
  // A terminal pin for the row must not match a same-id row of another agent.
  expect(aiVaultPinnedRank(['pin:claude:s1'], { ...other, sessionId: 's1' })).toBe(-1)
  // opencode and opencode2 share one store, so either label matches.
  expect(
    aiVaultPinnedRank(['pin:opencode2:s3'], { ...other, agent: 'opencode', sessionId: 's3' })
  ).toBe(0)
})

it('toggles off whichever shape named the provider session', () => {
  expect(
    aiVaultPinMatchesProviderSession(aiVaultTerminalPinKey('claude', 's1'), 'claude', 's1')
  ).toBe(true)
  expect(aiVaultPinMatchesProviderSession('local:claude:s1:/tmp/a.jsonl', 'claude', 's1')).toBe(
    true
  )
  expect(aiVaultPinMatchesProviderSession('local:codex:s1:/tmp/a.jsonl', 'claude', 's1')).toBe(
    false
  )
  expect(aiVaultPinMatchesProviderSession('pin:codex:s1', 'claude', 's1')).toBe(false)
})

it('counts pins with no row in the loaded history', () => {
  const rows = [{ id: 'local:claude:s1:/tmp/a.jsonl', agent: 'claude' as const, sessionId: 's1' }]
  expect(aiVaultPinsOutsideHistory(['pin:claude:s1'], rows)).toBe(0)
  expect(aiVaultPinsOutsideHistory([rows[0].id, 'pin:claude:s9'], rows)).toBe(1)
  expect(aiVaultPinsOutsideHistory([], rows)).toBe(0)
})
