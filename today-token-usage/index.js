/**
 * Host half of the today-token-usage plugin.
 *
 * The Client shows one number: the provider-reported token total for the
 * current local calendar day across every Session. The Host owns the complete
 * Session corpus, so it folds the durable logs and serves the result over the
 * authenticated, owner-only Connection RPC carrier.
 */

const CHANNEL = '/today-token-usage'

function fail(code, message) {
  return { ok: false, error: { code, message, details: {} } }
}

function errorMessage(error) {
  return error instanceof Error ? error.message : String(error)
}

function isCount(value) {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
}

/**
 * Normalize one provider-reported usage record into the four disjoint token
 * buckets the Host `tokenUsage` projection and the chat UsagePill add up.
 */
function bucketsFrom(usage) {
  if (typeof usage !== 'object' || usage === null) return undefined
  const inputTokens = usage.inputTokens
  const outputTokens = usage.outputTokens
  const cacheReadTokens = usage.cacheReadTokens ?? 0
  const cacheWriteTokens = usage.cacheWriteTokens ?? 0
  if (!isCount(inputTokens) || !isCount(outputTokens)
    || !isCount(cacheReadTokens) || !isCount(cacheWriteTokens)) return undefined
  return {
    uncachedInputTokens: inputTokens,
    outputTokens,
    cacheReadTokens,
    cacheWriteTokens,
  }
}

function bucketsEqual(left, right) {
  return left.uncachedInputTokens === right.uncachedInputTokens
    && left.outputTokens === right.outputTokens
    && left.cacheReadTokens === right.cacheReadTokens
    && left.cacheWriteTokens === right.cacheWriteTokens
}

function addBuckets(totals, buckets) {
  totals.uncachedInputTokens += buckets.uncachedInputTokens
  totals.outputTokens += buckets.outputTokens
  totals.cacheReadTokens += buckets.cacheReadTokens
  totals.cacheWriteTokens += buckets.cacheWriteTokens
}

function subtractBuckets(totals, buckets) {
  totals.uncachedInputTokens -= buckets.uncachedInputTokens
  totals.outputTokens -= buckets.outputTokens
  totals.cacheReadTokens -= buckets.cacheReadTokens
  totals.cacheWriteTokens -= buckets.cacheWriteTokens
}

/**
 * Read the last usage sample carried by one durable assistant settlement.
 * `assistant/message` may carry usage directly; both it and a retried
 * `assistant/attempt` fall back to the last usage chunk in the stream.
 */
function usageOfEvent(event) {
  if (event.type === 'assistant/message' && event.data.usage !== undefined) {
    return event.data.usage
  }
  const stream = event.data.stream
  if (!Array.isArray(stream)) return undefined
  for (let index = stream.length - 1; index >= 0; index -= 1) {
    const record = stream[index]
    if (record !== null && typeof record === 'object'
      && record.type === 'chunk' && record.chunk !== null && record.chunk !== undefined
      && record.chunk.type === 'usage') {
      return record.chunk.usage
    }
  }
  return undefined
}

function localDayKey(time) {
  const date = new Date(time)
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function dayBounds(now) {
  const startDate = new Date(now)
  startDate.setHours(0, 0, 0, 0)
  const endDate = new Date(startDate)
  endDate.setDate(endDate.getDate() + 1)
  return {
    day: localDayKey(now),
    start: startDate.getTime(),
    end: endDate.getTime(),
  }
}

/**
 * Sum one Session's provider-reported usage for the day.
 *
 * The fold mirrors the Host `tokenUsage` projection: a later usage sample for
 * the same turn/step replaces the previous sample, and `llm/retry-started`
 * closes that replacement slot so a retried attempt counts separately. A
 * replacement is attributed to the local day of the sample that wins.
 *
 * Inherited prefix events are skipped: a fork or subagent Session repeats
 * events already counted under its source Session.
 */
function foldSessionUsage(snapshot, bounds) {
  const totals = {
    uncachedInputTokens: 0,
    outputTokens: 0,
    cacheReadTokens: 0,
    cacheWriteTokens: 0,
  }
  const inherited = Number(snapshot.inheritedEventCount ?? 0)
  let last = null
  for (const event of snapshot.events) {
    if (typeof event.seq === 'number' && event.seq < inherited) continue
    if (event.type === 'llm/retry-started') {
      if (last !== null && last.turn === event.data.turn && last.step === event.data.step) last = null
      continue
    }
    if (event.type !== 'assistant/message' && event.type !== 'assistant/attempt') continue
    const usage = usageOfEvent(event)
    if (usage === undefined) continue
    const buckets = bucketsFrom(usage)
    if (buckets === undefined) continue
    const turn = event.data.turn
    const step = event.data.step
    const previous = last !== null && last.turn === turn && last.step === step ? last : null
    if (previous !== null && bucketsEqual(previous.buckets, buckets)) continue
    if (previous !== null && previous.inDay) subtractBuckets(totals, previous.buckets)
    const inDay = event.time >= bounds.start && event.time < bounds.end
    if (inDay) addBuckets(totals, buckets)
    last = { turn, step, buckets, inDay }
  }
  return totals
}

/**
 * Compute the day's total from per-Session cached contributions.
 *
 * A Session is re-read only when its own revision changed (a durable event
 * arrived) or when the local day rolled over. This keeps the 15-second badge
 * refresh cheap while still following live Sessions.
 */
async function computeTodayUsage(ctx, bounds, state) {
  const records = await ctx.sessionQuery.listSessions()
  const present = new Set()
  let skippedSessions = 0
  for (const record of records) {
    const id = record.header.id
    present.add(id)
    const revision = state.sessionRevisions.get(id) ?? 0
    const cached = state.sessionUsage.get(id)
    if (cached !== undefined && cached.day === bounds.day && cached.revision === revision) continue
    let snapshot
    try {
      snapshot = await ctx.sessionQuery.readSession(id)
    } catch (error) {
      skippedSessions += 1
      state.sessionUsage.delete(id)
      ctx.logger?.warn?.(`today-token-usage: skipped session ${id}: ${errorMessage(error)}`)
      continue
    }
    const buckets = foldSessionUsage(snapshot, bounds)
    const current = state.sessionUsage.get(id)
    if (!(current !== undefined && current.day === bounds.day && current.revision > revision)) {
      state.sessionUsage.set(id, { day: bounds.day, revision, buckets })
    }
  }
  for (const id of [...state.sessionUsage.keys()]) {
    if (!present.has(id)) state.sessionUsage.delete(id)
  }
  const totals = {
    uncachedInputTokens: 0,
    outputTokens: 0,
    cacheReadTokens: 0,
    cacheWriteTokens: 0,
  }
  for (const record of records) {
    const cached = state.sessionUsage.get(record.header.id)
    if (cached !== undefined && cached.day === bounds.day) addBuckets(totals, cached.buckets)
  }
  const totalTokens = totals.uncachedInputTokens + totals.outputTokens
    + totals.cacheReadTokens + totals.cacheWriteTokens
  return {
    day: bounds.day,
    totalTokens,
    ...totals,
    updatedAt: Date.now(),
    ...(skippedSessions === 0 ? {} : { skippedSessions }),
  }
}

export const inject = ['connection', 'sessionQuery']

export async function apply(ctx) {
  const state = {
    revision: 0,
    sessionRevisions: new Map(),
    sessionUsage: new Map(),
    cache: null,
    inflight: null,
  }

  const invalidate = (session) => {
    const id = session?.id
    if (id !== undefined) state.sessionRevisions.set(id, (state.sessionRevisions.get(id) ?? 0) + 1)
    state.revision += 1
  }
  ctx.on('session/event', invalidate)
  ctx.on('session/created', invalidate)
  ctx.on('session/disposed', invalidate)

  const readToday = () => {
    const bounds = dayBounds(Date.now())
    const revision = state.revision
    const cache = state.cache
    if (cache !== null && cache.revision === revision && cache.day === bounds.day) {
      return Promise.resolve(cache.value)
    }
    if (state.inflight !== null && state.inflight.revision === revision && state.inflight.day === bounds.day) {
      return state.inflight.promise
    }
    const promise = computeTodayUsage(ctx, bounds, state).then((value) => {
      // A partial total must not be cached: the next poll retries the skipped
      // Sessions and replaces this result once they can be read.
      const complete = value.skippedSessions === undefined
      if (complete && (state.cache === null || state.cache.day !== bounds.day || state.cache.revision <= revision)) {
        state.cache = { revision, day: bounds.day, value }
      }
      return value
    }).finally(() => {
      if (state.inflight !== null && state.inflight.promise === promise) state.inflight = null
    })
    state.inflight = { revision, day: bounds.day, promise }
    return promise
  }

  const disposeRpc = await ctx.connection.rpc.handle(CHANNEL, async (endpoint, _payload, _signal, peer) => {
    if (peer?.principal?.kind !== 'owner') {
      return fail('today-token-usage/forbidden', 'Only the owner of this Host may read token usage.')
    }
    if (endpoint !== 'today') {
      return fail('today-token-usage/unknown-endpoint', `Unknown today-token-usage endpoint "${endpoint}".`)
    }
    try {
      return { ok: true, value: await readToday() }
    } catch (error) {
      ctx.logger?.warn?.(`today-token-usage: failed to read usage: ${errorMessage(error)}`)
      return fail('today-token-usage/internal', `Reading today's token usage failed: ${errorMessage(error)}`)
    }
  })
  ctx.effect(() => () => disposeRpc(), 'today-token-usage.rpc')
}
