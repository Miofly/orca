import {
  AI_VAULT_AGENTS,
  AI_VAULT_SEARCH_SORTS,
  aiVaultHistoryAgents,
  type AiVaultAgent,
  type AiVaultGroup,
  type AiVaultSearchSort,
  type AiVaultSort
} from '../../../../../../shared/ai-vault/contracts/ai-vault-types'
import {
  DEFAULT_AI_VAULT_GROUP,
  DEFAULT_AI_VAULT_HIDE_EMPTY_SESSIONS,
  DEFAULT_AI_VAULT_SEARCH_SORT,
  DEFAULT_AI_VAULT_SORT
} from './ai-vault-view-defaults'
import {
  DEFAULT_AI_VAULT_SESSION_LIMIT,
  normalizeAiVaultSessionLimit,
  type AiVaultSessionLimit
} from '../session-list/ai-vault-session-limit'

export const AI_VAULT_VIEW_OPTIONS_STORAGE_KEY = 'orca.aiVault.viewOptions.v1'

export const AI_VAULT_PINNED_SESSIONS_MAX = 200

export type AiVaultViewOptions = {
  disabledAgents: AiVaultAgent[]
  sort: AiVaultSort
  searchSort: AiVaultSearchSort
  group: AiVaultGroup
  hideEmptySessions: boolean
  sessionLimit: AiVaultSessionLimit
  pinnedSessions: string[]
}

type AiVaultViewOptionsStorage = {
  getItem: (key: string) => string | null
  setItem: (key: string, value: string) => void
}

export function createDefaultAiVaultViewOptions(): AiVaultViewOptions {
  return {
    disabledAgents: [],
    sort: DEFAULT_AI_VAULT_SORT,
    searchSort: DEFAULT_AI_VAULT_SEARCH_SORT,
    group: DEFAULT_AI_VAULT_GROUP,
    hideEmptySessions: DEFAULT_AI_VAULT_HIDE_EMPTY_SESSIONS,
    sessionLimit: DEFAULT_AI_VAULT_SESSION_LIMIT,
    pinnedSessions: []
  }
}

export function enabledAiVaultAgents(disabledAgents: readonly AiVaultAgent[]): AiVaultAgent[] {
  const disabled = new Set<AiVaultAgent>(disabledAgents)
  return AI_VAULT_AGENTS.filter((agent) => !disabled.has(agent))
}

function isAiVaultSort(value: unknown): value is AiVaultSort {
  return value === 'updated' || value === 'created'
}

function isAiVaultSearchSort(value: unknown): value is AiVaultSearchSort {
  return AI_VAULT_SEARCH_SORTS.some((sort) => sort === value)
}

function isAiVaultGroup(value: unknown): value is AiVaultGroup {
  return value === 'project' || value === 'folder' || value === 'agent'
}

// Newest pins first; the cap drops the oldest when a long list survives normalization.
function normalizeAiVaultPinnedSessions(value: unknown): string[] {
  return Array.isArray(value)
    ? [...new Set(value)]
        .filter((id): id is string => typeof id === 'string')
        .slice(0, AI_VAULT_PINNED_SESSIONS_MAX)
    : []
}

export function normalizeAiVaultViewOptions(value: unknown): AiVaultViewOptions {
  const record = value && typeof value === 'object' ? (value as Record<string, unknown>) : {}
  const catalog = new Set<string>(AI_VAULT_AGENTS)
  // Empty selection intentionally supports Clear all before enabling one agent.
  const disabledAgents = Array.isArray(record.disabledAgents)
    ? [...new Set(record.disabledAgents)].filter(
        (agent): agent is AiVaultAgent => typeof agent === 'string' && catalog.has(agent)
      )
    : []

  return {
    disabledAgents,
    sort: isAiVaultSort(record.sort) ? record.sort : DEFAULT_AI_VAULT_SORT,
    searchSort: isAiVaultSearchSort(record.searchSort)
      ? record.searchSort
      : DEFAULT_AI_VAULT_SEARCH_SORT,
    group: isAiVaultGroup(record.group) ? record.group : DEFAULT_AI_VAULT_GROUP,
    hideEmptySessions:
      typeof record.hideEmptySessions === 'boolean'
        ? record.hideEmptySessions
        : DEFAULT_AI_VAULT_HIDE_EMPTY_SESSIONS,
    sessionLimit: normalizeAiVaultSessionLimit(record.sessionLimit),
    pinnedSessions: normalizeAiVaultPinnedSessions(record.pinnedSessions)
  }
}

// Shortcut: a terminal pane knows the provider session but not its transcript path, so its favorite
// records `pin:` + agent + provider session id and matches any history row that names them; upgrade
// to storing full ids if a host ever reuses a provider session id across agents.
export const AI_VAULT_TERMINAL_PIN_PREFIX = 'pin:'

export function aiVaultTerminalPinKey(agent: string, providerSessionId: string): string {
  return `${AI_VAULT_TERMINAL_PIN_PREFIX}${agent}:${providerSessionId}`
}

/** Index of the pin covering this history row in newest-pin-first order; -1 when the row is unpinned. */
export function aiVaultPinnedRank(
  pinned: readonly string[],
  session: { id: string; agent: AiVaultAgent; sessionId: string }
): number {
  for (let index = 0; index < pinned.length; index += 1) {
    const pin = pinned[index]
    if (pin === session.id) {
      return index
    }
    if (
      pin.startsWith(AI_VAULT_TERMINAL_PIN_PREFIX) &&
      aiVaultHistoryAgents(session.agent).some(
        (agent) => pin === aiVaultTerminalPinKey(agent, session.sessionId)
      )
    ) {
      return index
    }
  }
  return -1
}

/** True when a pin names the given provider session, whatever shape stored it. */
export function aiVaultPinMatchesProviderSession(
  pin: string,
  agent: string,
  providerSessionId: string
): boolean {
  if (pin === aiVaultTerminalPinKey(agent, providerSessionId)) {
    return true
  }
  return (
    !pin.startsWith(AI_VAULT_TERMINAL_PIN_PREFIX) && pin.includes(`:${agent}:${providerSessionId}:`)
  )
}

/** Pins with no row in the loaded history: counted so the panel can offer the full scan. */
export function aiVaultPinsOutsideHistory(
  pinned: readonly string[],
  sessions: readonly { id: string; agent: AiVaultAgent; sessionId: string }[]
): number {
  if (pinned.length === 0) {
    return 0
  }
  const covered = new Set<number>()
  for (const session of sessions) {
    const rank = aiVaultPinnedRank(pinned, session)
    if (rank >= 0) {
      covered.add(rank)
    }
  }
  return pinned.length - covered.size
}

function getRendererStorage(): AiVaultViewOptionsStorage | null {
  if (typeof window === 'undefined') {
    return null
  }
  try {
    return window.localStorage
  } catch {
    return null
  }
}

export function readAiVaultViewOptions(
  storage: AiVaultViewOptionsStorage | null = getRendererStorage()
): AiVaultViewOptions {
  if (!storage) {
    return createDefaultAiVaultViewOptions()
  }
  try {
    const raw = storage.getItem(AI_VAULT_VIEW_OPTIONS_STORAGE_KEY)
    return raw ? normalizeAiVaultViewOptions(JSON.parse(raw)) : createDefaultAiVaultViewOptions()
  } catch {
    return createDefaultAiVaultViewOptions()
  }
}

export function writeAiVaultViewOptions(
  options: AiVaultViewOptions,
  storage: AiVaultViewOptionsStorage | null = getRendererStorage()
): boolean {
  if (!storage) {
    return false
  }
  try {
    // Persist per client so desktop and mobile preferences cannot overwrite each other.
    storage.setItem(
      AI_VAULT_VIEW_OPTIONS_STORAGE_KEY,
      JSON.stringify(normalizeAiVaultViewOptions(options))
    )
    return true
  } catch {
    return false
  }
}
