/**
 * Host half of the Session-delete plugin.
 *
 * The plugin exposes one owner-only RPC on the authenticated Host Connection
 * carrier. The Client only asks for a Session id to be deleted; every
 * filesystem, Workspace and cache decision remains here on the Host.
 */
import { rm } from 'node:fs/promises'
import { dirname } from 'node:path'

const CHANNEL = '/session-delete'
const CAPTURE_KEY = Symbol.for('@local/dsh-session-delete/capture/v1')

function fail(code, message, details = {}) {
  return { ok: false, error: { code, message, details } }
}

function succeed(value) {
  return { ok: true, value }
}

function errorText(error) {
  return error instanceof Error ? error.message : String(error)
}

function captureState() {
  let state = globalThis[CAPTURE_KEY]
  if (state === undefined) {
    state = {
      agents: null,
      handles: new Map(),
      installed: false,
      users: 0,
      original: null,
    }
    Object.defineProperty(globalThis, CAPTURE_KEY, {
      value: state,
      configurable: true,
      writable: true,
      enumerable: false,
    })
  }
  return state
}

/**
 * Resolve the raw Cordis service behind the traceable Context proxy.
 *
 * A Context proxy creates a fresh method shadow for every property access, so
 * assigning a wrapper to `ctx.agents.resume` would only patch one ephemeral
 * proxy. The Service instance in Cordis's reflection store is the object every
 * consumer reaches, and replacing its own method there covers all callers.
 */
function rawService(ctx, name) {
  try {
    const reflect = ctx.reflect
    if (reflect && typeof reflect._getImpl === 'function') {
      const impl = reflect._getImpl(name)
      if (impl && impl.value) return impl.value
    }
    const store = reflect && reflect.store
    if (store && typeof store === 'object') {
      for (const key of Reflect.ownKeys(store)) {
        const impl = store[key]
        if (impl && impl.name === name && impl.value) return impl.value
      }
    }
  } catch {
    // A future Cordis without this reflection shape simply loses the live
    // Agent fast path; deletion still works for cold Sessions.
  }
  return undefined
}

/**
 * Wrap AgentRegistry.create/resume so this plugin can recover the capability
 * that alone may tear a live Agent down (AgentHandle.dispose). The wrapper is
 * shared by every copy of this plugin in the Host process and is in place only
 * while at least one copy is active.
 */
function acquireAgentCapture(ctx, state) {
  const agents = rawService(ctx, 'agents')
  if (agents === undefined || typeof agents.create !== 'function' || typeof agents.resume !== 'function') {
    return () => {}
  }
  if (state.agents !== agents) {
    state.agents = agents
    state.handles = new Map()
    state.installed = false
    state.original = null
    state.users = 0
  }
  if (!state.installed) {
    const originalCreate = agents.create
    const originalResume = agents.resume
    const remember = (handle) => {
      if (handle && handle.agent && handle.agent.id && typeof handle.dispose === 'function') {
        state.handles.set(handle.agent.id, handle)
      }
      return handle
    }
    const wrappedCreate = async function (...args) {
      return remember(await originalCreate.apply(this, args))
    }
    const wrappedResume = async function (...args) {
      return remember(await originalResume.apply(this, args))
    }
    agents.create = wrappedCreate
    agents.resume = wrappedResume
    state.original = { originalCreate, originalResume, wrappedCreate, wrappedResume }
    state.installed = true
  }
  state.users += 1
  let released = false
  return () => {
    if (released) return
    released = true
    state.users -= 1
    if (state.users !== 0 || !state.installed || state.agents !== agents) return
    const { originalCreate, originalResume, wrappedCreate, wrappedResume } = state.original
    if (agents.create === wrappedCreate) agents.create = originalCreate
    if (agents.resume === wrappedResume) agents.resume = originalResume
    state.original = null
    state.installed = false
  }
}

function headerSnapshot(snapshots, sessions) {
  const byId = new Map()
  for (const snapshot of snapshots) byId.set(snapshot.header.id, snapshot)
  for (const session of sessions) {
    if (!byId.has(session.id)) byId.set(session.id, { header: session.header })
  }
  return byId
}

/**
 * Delete one ordinary Session and its subagent descendants.
 *
 * @param ctx Host Cordis context.
 * @param state Shared capture state holding live Agent handles.
 * @param payload `{ sessionId: string }`.
 * @param signal Caller cancellation.
 * @returns A Connection result envelope.
 */
async function deleteSession(ctx, state, payload, signal) {
  const sessionId = payload && typeof payload === 'object' ? payload.sessionId : undefined
  if (typeof sessionId !== 'string' || sessionId.length === 0 || sessionId.length > 1024) {
    return fail('session-delete/invalid-request', 'Expected a non-empty sessionId.')
  }
  signal?.throwIfAborted()

  // Complete headers, live or persisted. The body is deliberately never read.
  let persisted = []
  if (ctx.sessionPersistence) {
    try {
      persisted = await ctx.sessionPersistence.list({ signal })
    } catch (error) {
      return fail('session-delete/storage-unreadable', `Could not read session storage: ${errorText(error)}`)
    }
  }
  signal?.throwIfAborted()
  const byId = headerSnapshot(persisted, ctx.sessions.list())
  const root = byId.get(sessionId)
  if (root === undefined) {
    // Deletion is idempotent: a stale menu entry may target an already-deleted id.
    return succeed({ deletedSessionIds: [], alreadyAbsent: true, warnings: [] })
  }
  if (root.header.origin === 'subagent') {
    return fail('session-delete/subagent', 'A subagent Session is deleted together with its top-level Session.')
  }

  // Cascade only hidden subagent lineage; ordinary forks and side chats stay.
  const children = new Map()
  for (const snapshot of byId.values()) {
    const header = snapshot.header
    if (header.origin === 'subagent' && typeof header.parentSession === 'string') {
      const list = children.get(header.parentSession) ?? []
      list.push(header.id)
      children.set(header.parentSession, list)
    }
  }
  const ordered = [sessionId]
  const seen = new Set(ordered)
  for (let index = 0; index < ordered.length; index += 1) {
    for (const childId of children.get(ordered[index]) ?? []) {
      if (seen.has(childId)) continue
      seen.add(childId)
      ordered.push(childId)
    }
  }

  // Preflight everything that can refuse before changing durable state.
  const snapshots = new Map()
  const liveBefore = new Set()
  for (const id of ordered) {
    const snapshot = byId.get(id)
    snapshots.set(id, snapshot)
    const location = snapshot.location
    if (location !== undefined && location.kind !== 'jsonl') {
      return fail(
        'session-delete/unsupported-backend',
        `Session storage backend "${location.kind}" is not supported by this plugin; only JSONL session logs can be deleted.`,
      )
    }
    const live = ctx.agents.get(id)
    if (live !== undefined) {
      liveBefore.add(id)
      const handle = state.handles.get(id)
      if (handle === undefined || handle.agent !== live) {
        return fail(
          'session-delete/restart-required',
          `Session "${id}" is held by a live Agent that was created before this plugin loaded. Restart DeepSeek Harness, then try deleting it again.`,
          { sessionId: id },
        )
      }
    } else if (ctx.sessions.get(id) !== undefined) {
      return fail(
        'session-delete/restart-required',
        `Session "${id}" is still attached to the runtime without a live Agent. Restart DeepSeek Harness before deleting it.`,
        { sessionId: id },
      )
    }
  }
  signal?.throwIfAborted()

  const warnings = []
  const warn = (message) => {
    warnings.push(message)
    ctx.logger?.warn?.(`session-delete: ${message}`)
  }

  // Archive admission stops the turn, child runs, owned jobs and reminders,
  // and gates any new step while deletion is in flight.
  const wasArchived = ctx.workspaceRegistry.archivedSessionIds.includes(sessionId)
  let archivedHere = false
  const restoreArchive = async () => {
    if (!archivedHere) return
    try {
      await ctx.workspaceRegistry.unarchiveSession(sessionId)
    } catch (error) {
      warn(`could not restore archive state for "${sessionId}": ${errorText(error)}`)
    }
  }
  if (!wasArchived) {
    try {
      await ctx.workspaceRegistry.archiveSession(sessionId, { stopActivity: true })
      archivedHere = true
    } catch (error) {
      return fail('session-delete/stop-failed', `Could not stop the Session before deletion: ${errorText(error)}`)
    }
  }

  // Release every live Agent in the deleted lineage. handle.dispose() stops
  // and drains the loop, removes the Agent and detaches the Session, emitting
  // the ordinary api-session/removed notification.
  const disposed = new Set()
  for (const id of ordered) {
    const agent = ctx.agents.get(id)
    if (agent === undefined) continue
    const handle = state.handles.get(id)
    if (handle === undefined || handle.agent !== agent) {
      return fail(
        'session-delete/restart-required',
        `Session "${id}" became live without a captured Agent handle. Restart DeepSeek Harness and try again.`,
        { sessionId: id },
      )
    }
    try {
      await handle.dispose()
      disposed.add(id)
      state.handles.delete(id)
    } catch (error) {
      await restoreArchive()
      return fail('session-delete/dispose-failed', `Could not close the live Agent for "${id}": ${errorText(error)}`)
    }
  }
  signal?.throwIfAborted()

  // Disposing the last Agent handle can materialize a previously pending
  // Session directory (the loop flushes on close), so re-read its location
  // after disposal. A pre-dispose snapshot may correctly have no location.
  // Remove descendants before the top-level Session: a failed descendant
  // removal then leaves the root listed, so retry rediscovers its lineage.
  for (const id of [...ordered].reverse()) {
    let snapshot
    try {
      snapshot = await ctx.sessionPersistence.stat(id, { signal })
    } catch (error) {
      await restoreArchive()
      return fail(
        'session-delete/storage-unreadable',
        `Could not read the stored Session "${id}" before removal: ${errorText(error)}`,
        { sessionId: id },
      )
    }
    const location = snapshot?.location
    if (location === undefined) continue
    if (location.kind !== 'jsonl') {
      await restoreArchive()
      return fail(
        'session-delete/unsupported-backend',
        `Session storage backend "${location.kind}" is not supported by this plugin; only JSONL session logs can be deleted.`,
        { sessionId: id },
      )
    }
    // Node fs.rm removes a symlink itself, not its target; the location came
    // from the persistence service and addresses exactly this Session.
    const directory = dirname(location.path)
    try {
      await rm(directory, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 })
    } catch (error) {
      await restoreArchive()
      return fail(
        'session-delete/delete-failed',
        `Could not remove the stored Session "${id}": ${errorText(error)}. The root Session is removed last, so retrying finishes any remaining descendant logs.`,
        { sessionId: id },
      )
    }
  }

  // Workspace membership, pins and the archive set are Session bookkeeping,
  // not history: detach them only after the log is gone. The cache domain is
  // shared with the projection-cache plugin, so use its open Domain handle
  // rather than opening the domain a second time.
  for (const id of ordered) {
    for (const workspace of ctx.workspaceRegistry.list()) {
      try {
        await workspace.detachSession(id)
      } catch (error) {
        warn(`could not detach "${id}" from workspace "${workspace.id}": ${errorText(error)}`)
      }
    }
    try {
      await ctx.workspaceRegistry.unpinSession(id)
    } catch (error) {
      warn(`could not clear the pin for "${id}": ${errorText(error)}`)
    }
    try {
      await ctx.workspaceRegistry.unarchiveSession(id)
    } catch (error) {
      warn(`could not clear the archive mark for "${id}": ${errorText(error)}`)
    }
    try {
      const domain = ctx.storageDomain?.get?.('session_projcache')
      const table = domain?.table?.('sessions')
      if (table !== undefined) await table.delete(id)
    } catch (error) {
      warn(`could not remove the projection cache for "${id}": ${errorText(error)}`)
    }
  }

  // Cold Sessions have no session/disposed edge to announce their removal.
  // A Session that was live before may already have emitted it through
  // handle.dispose() (including a child stopped during archive admission).
  for (const id of ordered) {
    if (!liveBefore.has(id) && !disposed.has(id)) ctx.emit('api-session/removed', id)
  }

  const deleted = ordered.length
  ctx.logger?.info?.(`session-delete: deleted ${deleted} session(s) starting at "${sessionId}"`)
  return succeed({ deletedSessionIds: ordered, alreadyAbsent: false, warnings })
}

export const inject = ['connection', 'sessions', 'agents', 'sessionPersistence', 'workspaceRegistry', 'storageDomain']

export async function apply(ctx) {
  const state = captureState()
  const releaseCapture = acquireAgentCapture(ctx, state)
  ctx.effect(() => releaseCapture, 'session-delete.agentCapture')

  // Stale entries are harmless but this drops the common case promptly.
  ctx.on('agent/disposed', ({ agent }) => {
    const handle = state.handles.get(agent.id)
    if (handle !== undefined && handle.agent === agent) state.handles.delete(agent.id)
  })

  const disposeRpc = await ctx.connection.rpc.handle(CHANNEL, async (endpoint, payload, signal, peer) => {
    if (peer?.principal?.kind !== 'owner') {
      return fail('session-delete/forbidden', 'Only the owner of this Host may delete Sessions.')
    }
    if (endpoint !== 'delete') {
      return fail('session-delete/unknown-endpoint', `Unknown session-delete endpoint "${endpoint}".`)
    }
    try {
      return await deleteSession(ctx, state, payload, signal)
    } catch (error) {
      if (signal?.aborted) return fail('session-delete/cancelled', 'Deletion was cancelled before it completed.')
      ctx.logger?.warn?.(`session-delete: failed to delete session: ${errorText(error)}`)
      return fail('session-delete/internal', `Deleting the Session failed: ${errorText(error)}`)
    }
  })
  ctx.effect(() => () => disposeRpc(), 'session-delete.rpc')

}
