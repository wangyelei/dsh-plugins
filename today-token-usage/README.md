# Today's token usage

Shows **today's total token usage** in the top-left corner of the conversation header, before the Session title. The badge is available with or without an open Session.

The compact badge shows the total, for example `Today 12.3M tokens` / `今日 12.3M tokens`. Hover it to see the exact breakdown (also exposed as the badge's accessible label):

- uncached input tokens
- cache read tokens
- cache write tokens
- output tokens

## What counts

- The total is the sum of provider-reported usage for the current **local calendar day on the Host** (the same timezone as the machine running DeepSeek Harness).
- All Sessions count, including subagent Sessions.
- A fork or subagent Session's inherited history is not counted again; only its own events are folded.
- The fold follows the Host `tokenUsage` projection: a later usage sample for the same turn and step replaces the previous sample, and `llm/retry-started` closes the replacement slot so a retried attempt is counted separately.
- A Session's whole-session token count is not used directly because it has no per-day attribution; the plugin folds the durable `assistant/message` and `assistant/attempt` usage samples by their event time.

## Updates

The Host computes the total from durable Session logs and caches per-Session contributions; a Session is re-read only after its own events change or the local day rolls over. The badge polls the owner-only `today` endpoint of the `/today-token-usage` Connection RPC every 15 seconds, and the Host invalidates its cache on `session/event`, `session/created` and `session/disposed`. The day rolls over automatically when the Host's local date changes.

## Limitations

- Only provider-reported usage counts. A provider response without a usage report contributes nothing.
- A Session whose log cannot be read is skipped for that attempt and logged; the badge shows its unavailable state and the next poll retries the Session rather than caching a partial total.
- The total is a token count, not a cost estimate. It does not split usage by model or provider.
- "Today" uses the Host's local timezone, not the browser's timezone.

## Implementation

- Host entry: `index.js` folds the Session corpus through `ctx.sessionQuery` and serves the unary RPC `today` on `/today-token-usage` through `ctx.connection.rpc`. Only the Host owner may call it.
- Client entry: `client.js` registers a component in the `conversation.header.leading` slot, reads the RPC through `ctx.connection.rpc.call`, and localizes its text in English and Simplified Chinese.
- Bundle metadata: `locale/en.json`, `locale/zh.json`, `icon.svg`; detail content is this README.
- Supported DSH version: `^0.3.0-rc.4` (`engines.dsh`).

## Install

Installed through **Plugins** with this directory. For a manual installation, use **Plugins** > **Add plugin** and select this local directory. Disabling or removing the bundle removes the badge and its Host route; no Session data is modified.
