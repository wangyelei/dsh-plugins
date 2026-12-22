window.__ModuleLoader__.load({
  id: '@local/today-token-usage',
  factory(require) {
    const React = require('react')
    const h = React.createElement

    const NS = 'todayTokenUsage'
    const CHANNEL = '/today-token-usage'
    const POLL_MS = 15_000

    const en = {
      'badge.loading': 'Today …',
      'badge.unavailable': 'Today —',
      'badge.label': 'Today {count} tokens',
      'badge.title': 'Tokens used today ({date})\nInput {input} · Cache read {cacheRead} · Cache write {cacheWrite} · Output {output}',
      'badge.description': 'Today {count} tokens. Input {input} · Cache read {cacheRead} · Cache write {cacheWrite} · Output {output}.',
      'badge.error': 'Could not read today’s token usage.',
      'badge.partial': 'Some sessions could not be read, so today’s total is unavailable.',
      'number.thousand': '{value}K',
      'number.million': '{value}M',
      'number.groupSeparator': ',',
    }

    const zh = {
      'badge.loading': '今日 …',
      'badge.unavailable': '今日 —',
      'badge.label': '今日 {count} tokens',
      'badge.title': '今日已用 Token（{date}）\n输入 {input} · 缓存读取 {cacheRead} · 缓存写入 {cacheWrite} · 输出 {output}',
      'badge.description': '今日已用 {count} tokens。输入 {input} · 缓存读取 {cacheRead} · 缓存写入 {cacheWrite} · 输出 {output}。',
      'badge.error': '无法读取今日 Token 用量。',
      'badge.partial': '部分会话无法读取，暂时无法显示今日总用量。',
      'number.thousand': '{value}K',
      'number.million': '{value}M',
      'number.groupSeparator': ',',
    }

    const CSS = `
.dsh-ttu-slot {
  display: inline-flex;
  align-items: center;
  min-width: 0;
  /* The header leading seat sits before the title row's own window-chrome
     clearance, so clear the same band here when the sidebar is collapsed or
     a drawer is open. The expression is zero in the ordinary expanded layout.
     The negative end margin cancels the offset from the leading grid track:
     the Host title row still reserves its own clearance, and both meet
     exactly at the badge's trailing edge instead of leaving a second gap. */
  margin-inline-start: max(0px, calc(var(--dsh-frame-leading-clearance, 0px) - 20px));
  margin-inline-end: min(0px, calc(20px - var(--dsh-frame-leading-clearance, 0px)));
}
.dsh-ttu-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  box-sizing: border-box;
  height: 24px;
  min-width: 0;
  max-width: min(260px, 60vw);
  padding: 0 9px;
  border: 0.5px solid var(--dsw-alias-border-l2);
  border-radius: 999px;
  background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  line-height: 18px;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
  user-select: none;
}
.dsh-ttu-badge[data-state='error'] {
  color: var(--dsw-alias-state-error-primary);
}
.dsh-ttu-clock {
  flex: none;
  color: var(--dsw-alias-brand-primary);
}
.dsh-ttu-badge[data-state='loading'] .dsh-ttu-clock,
.dsh-ttu-badge[data-state='error'] .dsh-ttu-clock {
  color: var(--dsw-alias-state-idle-primary);
}
.dsh-ttu-label {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}
`

    /** Same K/M vocabulary the chat UsagePill uses for a compact count. */
    function compactCount(value, t) {
      const scaled = (candidate) => candidate >= 100
        ? String(Math.round(candidate))
        : String(Math.round(candidate * 10) / 10)
      if (value < 1_000) return String(Math.round(value))
      if (value < 1_000_000) return t('number.thousand', { value: scaled(value / 1_000) })
      return t('number.million', { value: scaled(value / 1_000_000) })
    }

    /** Exact integer token count with locale-owned digit grouping. */
    function exactCount(value, t) {
      const digits = String(Math.max(0, Math.round(value)))
      const groups = []
      for (let end = digits.length; end > 0; end -= 3) {
        groups.unshift(digits.slice(Math.max(0, end - 3), end))
      }
      return groups.join(t('number.groupSeparator'))
    }

    function ClockGlyph() {
      return h('svg', {
        className: 'dsh-ttu-clock',
        width: 12,
        height: 12,
        viewBox: '0 0 16 16',
        fill: 'none',
        'aria-hidden': true,
        focusable: 'false',
      },
      h('circle', { cx: 8, cy: 8, r: 6.25, stroke: 'currentColor', strokeWidth: 1.4 }),
      h('path', {
        d: 'M8 4.7V8l2.3 1.4',
        stroke: 'currentColor',
        strokeWidth: 1.4,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
      }))
    }

    return {
      inject: ['slots', 'locale', 'connection'],
      apply(ctx) {
        function TodayTokenBadge(props) {
          const { t } = props
          const [state, setState] = React.useState({ phase: 'loading' })

          React.useEffect(() => {
            let disposed = false
            let timer
            const load = async () => {
              let next
              try {
                const result = await ctx.connection.rpc.call(CHANNEL, 'today', {})
                if (result && result.ok === true && result.value !== null
                  && typeof result.value === 'object' && typeof result.value.totalTokens === 'number') {
                  next = typeof result.value.skippedSessions === 'number' && result.value.skippedSessions > 0
                    ? { phase: 'error', message: t('badge.partial') }
                    : { phase: 'ready', value: result.value }
                } else {
                  const message = result && result.error && typeof result.error.message === 'string'
                    ? result.error.message
                    : 'invalid response'
                  next = { phase: 'error', message }
                }
              } catch (error) {
                next = { phase: 'error', message: error instanceof Error ? error.message : String(error) }
              }
              if (disposed) return
              setState(next)
              timer = setTimeout(() => { void load() }, POLL_MS)
            }
            void load()
            return () => {
              disposed = true
              if (timer !== undefined) clearTimeout(timer)
            }
          }, [t])

          const style = h('style', null, CSS)

          if (state.phase === 'ready') {
            const value = state.value
            const input = exactCount(value.uncachedInputTokens, t)
            const cacheRead = exactCount(value.cacheReadTokens, t)
            const cacheWrite = exactCount(value.cacheWriteTokens, t)
            const output = exactCount(value.outputTokens, t)
            const count = compactCount(value.totalTokens, t)
            const title = t('badge.title', {
              date: value.day,
              input,
              cacheRead,
              cacheWrite,
              output,
            })
            const description = t('badge.description', { count, input, cacheRead, cacheWrite, output })
            return h('span', { className: 'dsh-ttu-slot' },
              style,
              h('span', {
                className: 'dsh-ttu-badge',
                'data-state': 'ready',
                role: 'status',
                title,
                'aria-label': description,
              },
                ClockGlyph(),
                h('span', { className: 'dsh-ttu-label' },
                  t('badge.label', { count }))))
          }

          const phase = state.phase === 'error' ? 'error' : 'loading'
          return h('span', { className: 'dsh-ttu-slot' },
            style,
            h('span', {
              className: 'dsh-ttu-badge',
              'data-state': phase,
              title: phase === 'error' ? `${t('badge.error')} ${state.message}` : t('badge.loading'),
            },
            ClockGlyph(),
            h('span', { className: 'dsh-ttu-label' },
              phase === 'error' ? t('badge.unavailable') : t('badge.loading'))))
        }

        ctx.effect(() => ctx.locale.register(NS, { en, zh }), 'today-token-usage: locale')
        ctx.effect(() => ctx.slots.inject('conversation.header.leading', () => ctx.slots.register({
          name: 'conversation.header.leading',
          locale: NS,
        }, TodayTokenBadge)), 'today-token-usage: header badge')
      },
    }
  },
})
