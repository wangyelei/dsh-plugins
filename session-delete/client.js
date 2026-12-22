window.__ModuleLoader__.load({
  id: '@local/dsh-session-delete',
  factory(require) {
    const React = require('react')
    const h = React.createElement

    const NS = 'sessionDelete'

    const en = {
      'menu.delete': 'Delete session…',
      'dialog.title': 'Delete this session permanently?',
      'dialog.body': '“{title}” and any subagent sessions it created will be permanently removed, including logs, cache and search entries. Running work is stopped first. This cannot be undone.',
      'dialog.note': 'Uploaded attachments and workspace files are not deleted.',
      'dialog.cancel': 'Cancel',
      'dialog.delete': 'Delete permanently',
      'dialog.deleting': 'Deleting…',
      'dialog.untitled': 'Untitled session',
      'dialog.close': 'Close',
      'toast.deleted': 'Session permanently deleted',
      'toast.deletedWithWarnings': 'Session deleted, but some cleanup did not finish',
      'toast.alreadyDeleted': 'This session was already deleted',
      'error.forbidden': 'Only the owner of this Harness can delete sessions.',
      'error.storage': 'Could not read session storage: {message}',
      'error.stopFailed': 'Could not stop the session before deleting it: {message}',
      'error.disposeFailed': 'Could not close the live session: {message}',
      'error.deleteFailed': 'Could not remove the session files: {message}',
      'error.cancelled': 'Deletion was cancelled.',
      'error.invalidRequest': 'The delete request was invalid.',
      'error.subagent': 'A subagent session cannot be deleted by itself. Delete its top-level session instead.',
      'error.restartRequired': 'This session was opened before the plugin loaded and cannot be closed safely. Restart DeepSeek Harness, then try again.',
      'error.unsupportedBackend': 'Only the JSONL Session storage backend is supported by this plugin.',
      'error.generic': 'Delete failed: {message}',
    }

    const zh = {
      'menu.delete': '删除会话…',
      'dialog.title': '永久删除此会话？',
      'dialog.body': '“{title}”及其创建的子代理会话将被永久删除，包括日志、缓存和搜索索引。仍在运行的工作会先停止。此操作无法撤销。',
      'dialog.note': '上传的附件和工作区文件不会被删除。',
      'dialog.cancel': '取消',
      'dialog.delete': '永久删除',
      'dialog.deleting': '正在删除…',
      'dialog.untitled': '未命名会话',
      'dialog.close': '关闭',
      'toast.deleted': '会话已永久删除',
      'toast.deletedWithWarnings': '会话已删除，但部分清理未完成',
      'toast.alreadyDeleted': '该会话已经删除',
      'error.forbidden': '只有此 DeepSeek Harness 的所有者可以删除会话。',
      'error.storage': '无法读取会话存储：{message}',
      'error.stopFailed': '删除前无法停止该会话：{message}',
      'error.disposeFailed': '无法关闭仍在运行的会话：{message}',
      'error.deleteFailed': '无法删除会话文件：{message}',
      'error.cancelled': '删除已取消。',
      'error.invalidRequest': '删除请求无效。',
      'error.subagent': '子代理会话不能单独删除，请删除它的顶层会话。',
      'error.restartRequired': '该会话在插件加载前已经打开，当前无法安全关闭。请重启 DeepSeek Harness 后再试。',
      'error.unsupportedBackend': '此插件仅支持 JSONL 会话存储后端。',
      'error.generic': '删除失败：{message}',
    }

    const CSS = `
.dsh-session-delete-backdrop {
  position: fixed;
  inset: 0;
  z-index: 1000;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: max(24px, var(--dsh-frame-overlay-top, 24px)) 24px 24px;
  pointer-events: auto;
}
.dsh-session-delete-mask {
  position: absolute;
  inset: var(--dsh-frame-chrome-top, 0px) 0 0;
  backdrop-filter: var(--dsw-mask-blur, blur(12px));
}
.dsh-session-delete-mask::after {
  content: '';
  position: absolute;
  inset: 0;
  background: var(--dsw-alias-bg-mask-1, color-mix(in srgb, var(--dsw-alias-label-primary) 28%, transparent));
}
.dsh-session-delete-dialog {
  box-sizing: border-box;
  position: relative;
  z-index: 1;
  width: min(440px, 100%);
  max-height: 100%;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 22px 24px 24px;
  border: 0;
  border-radius: var(--dsw-radius-panel, 14px);
  background: var(--dsw-alias-bg-layer-2);
  box-shadow: var(--dsw-elevation-prominent, 0 16px 40px color-mix(in srgb, var(--dsw-alias-label-primary) 18%, transparent));
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 14px;
  line-height: 22px;
}
.dsh-session-delete-dialog:focus { outline: none; }
.dsh-session-delete-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 12px;
}
.dsh-session-delete-title {
  margin: 0;
  padding-top: 3px;
  font-size: 16px;
  line-height: 24px;
  font-weight: 500;
  color: var(--dsw-alias-label-primary);
}
.dsh-session-delete-close {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  padding: 0;
  border: none;
  border-radius: var(--dsw-radius-sm, 8px);
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  cursor: pointer;
}
.dsh-session-delete-close:hover:not(:disabled) {
  background: var(--dsw-alias-interactive-bg-hover, var(--dsw-alias-bg-layer-1));
}
.dsh-session-delete-close:disabled { cursor: default; opacity: 0.5; }
.dsh-session-delete-close:focus-visible,
.dsh-session-delete-button:focus-visible {
  outline: 2px solid var(--dsw-alias-brand-primary);
  outline-offset: 2px;
}
.dsh-session-delete-body {
  margin: 0;
  color: var(--dsw-alias-label-secondary);
  overflow-wrap: anywhere;
}
.dsh-session-delete-note {
  margin: 10px 0 0;
  color: var(--dsw-alias-label-secondary);
  font-size: 12px;
  line-height: 18px;
}
.dsh-session-delete-error {
  margin-top: 12px;
  padding: 8px 10px;
  border: 1px solid color-mix(in srgb, var(--dsw-alias-state-error-primary) 35%, transparent);
  border-radius: 8px;
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 10%, transparent);
  color: var(--dsw-alias-label-primary);
  font-size: 12px;
  line-height: 18px;
  overflow-wrap: anywhere;
}
.dsh-session-delete-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 20px;
}
.dsh-session-delete-button {
  min-height: 32px;
  padding: 0 13px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-sm, 8px);
  background: transparent;
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 13px;
  line-height: 18px;
  font-weight: 500;
  cursor: pointer;
}
.dsh-session-delete-button:hover:not(:disabled) {
  background: var(--dsw-alias-interactive-bg-hover, var(--dsw-alias-bg-layer-1));
}
.dsh-session-delete-button:disabled { cursor: default; opacity: 0.6; }
.dsh-session-delete-confirm:not(:disabled) {
  color: var(--dsw-alias-state-error-primary);
}
.dsh-session-delete-confirm:hover:not(:disabled) {
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 8%, transparent);
}
@media (max-width: 520px) {
  .dsh-session-delete-backdrop { padding: 12px; }
  .dsh-session-delete-dialog { padding: 16px; }
  .dsh-session-delete-actions { flex-direction: column; align-items: stretch; }
  .dsh-session-delete-button { width: 100%; }
}
@supports (height: 100dvh) {
  .dsh-session-delete-dialog { max-height: calc(100dvh - 48px); }
}
`

    function createStore() {
      let snapshot = null
      const listeners = new Set()
      const emit = () => {
        for (const listener of [...listeners]) listener()
      }
      return {
        subscribe(listener) {
          listeners.add(listener)
          return () => listeners.delete(listener)
        },
        getSnapshot() {
          return snapshot
        },
        open(sessionId, title) {
          snapshot = { sessionId, title, phase: 'idle', error: null }
          emit()
        },
        update(patch) {
          if (snapshot === null) return
          snapshot = { ...snapshot, ...patch }
          emit()
        },
        close() {
          if (snapshot === null) return
          snapshot = null
          emit()
        },
      }
    }

    function errorMessage(error, t) {
      const code = error && typeof error === 'object' ? error.code : undefined
      const message = error && typeof error === 'object' && 'message' in error
        ? String(error.message)
        : String(error)
      if (code === 'session-delete/subagent') return t('error.subagent')
      if (code === 'session-delete/restart-required') return t('error.restartRequired')
      if (code === 'session-delete/unsupported-backend') return t('error.unsupportedBackend')
      if (code === 'session-delete/forbidden') return t('error.forbidden')
      if (code === 'session-delete/storage-unreadable') return t('error.storage', { message })
      if (code === 'session-delete/stop-failed') return t('error.stopFailed', { message })
      if (code === 'session-delete/dispose-failed') return t('error.disposeFailed', { message })
      if (code === 'session-delete/delete-failed') return t('error.deleteFailed', { message })
      if (code === 'session-delete/cancelled') return t('error.cancelled')
      if (code === 'session-delete/invalid-request') return t('error.invalidRequest')
      return t('error.generic', { message })
    }

    async function confirmDelete(ctx, store) {
      const current = store.getSnapshot()
      if (current === null || current.phase === 'deleting') return
      store.update({ phase: 'deleting', error: null })
      let result
      try {
        result = await ctx.connection.rpc.call('/session-delete', 'delete', { sessionId: current.sessionId })
      } catch (error) {
        const latest = store.getSnapshot()
        if (latest !== null && latest.sessionId === current.sessionId) {
          store.update({ phase: 'idle', error: errorMessage(error, ctx.locale.bind(NS)) })
        }
        return
      }
      const latest = store.getSnapshot()
      if (latest === null || latest.sessionId !== current.sessionId) return
      if (!result || result.ok !== true) {
        store.update({ phase: 'idle', error: errorMessage(result && result.error, ctx.locale.bind(NS)) })
        return
      }
      const t = ctx.locale.bind(NS)
      if (result.value && result.value.alreadyAbsent === true) {
        store.close()
        ctx.contextMenus.notify(t('toast.alreadyDeleted'), true)
        return
      }
      const warnings = result.value && Array.isArray(result.value.warnings) ? result.value.warnings.length : 0
      store.close()
      ctx.contextMenus.notify(
        warnings > 0 ? t('toast.deletedWithWarnings') : t('toast.deleted'),
        warnings === 0,
      )
    }

    function TrashIcon() {
      return h('svg', {
        viewBox: '0 0 24 24', width: 16, height: 16,
        'aria-hidden': true, focusable: 'false',
        fill: 'none', stroke: 'currentColor', strokeWidth: 1.8,
        strokeLinecap: 'round', strokeLinejoin: 'round',
      },
      h('path', { d: 'M4 7h16' }),
      h('path', { d: 'M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2' }),
      h('path', { d: 'M6 7l1 12a1.5 1.5 0 0 0 1.5 1.4h7A1.5 1.5 0 0 0 17 19L18 7' }),
      h('path', { d: 'M10 11v5M14 11v5' }))
    }

    function CloseIcon() {
      return h('svg', {
        viewBox: '0 0 24 24', width: 14, height: 14,
        'aria-hidden': true, focusable: 'false',
        fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round',
      }, h('path', { d: 'M6 6l12 12M18 6L6 18' }))
    }

    return {
      inject: ['slots', 'locale', 'contextMenus', 'connection'],
      apply(ctx) {
        const store = createStore()
        const dialog = function SessionDeleteDialog(props) {
          const state = React.useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot)
          if (state === null) return null
          return h(DialogWithContext, { ...props, state })
        }
        function DialogWithContext(props) {
          const { state, t } = props
          const dialogRef = React.useRef(null)
          const cancelRef = React.useRef(null)
          const deleting = state.phase === 'deleting'
          const title = state.title || t('dialog.untitled')

          React.useEffect(() => {
            const previous = document.activeElement
            const onKeyDown = (event) => {
              if (event.defaultPrevented) return
              if (event.key === 'Escape') {
                const latest = store.getSnapshot()
                if (latest !== null && latest.phase !== 'deleting') {
                  event.preventDefault()
                  store.close()
                }
                return
              }
              if (event.key !== 'Tab') return
              const dialogNode = dialogRef.current
              if (dialogNode === null) return
              const focusable = [...dialogNode.querySelectorAll('button:not(:disabled), input:not(:disabled), textarea:not(:disabled), select:not(:disabled), a[href], [tabindex="0"]')]
                .filter(item => !item.closest('[inert], [hidden]'))
              const first = focusable[0] ?? dialogNode
              const last = focusable[focusable.length - 1] ?? dialogNode
              const active = document.activeElement
              const atEdge = event.shiftKey ? active === first : active === last
              if (active === dialogNode || !dialogNode.contains(active) || atEdge) {
                event.preventDefault()
                const target = event.shiftKey ? last : first
                target.focus()
              }
            }
            document.addEventListener('keydown', onKeyDown)
            const timer = window.setTimeout(() => cancelRef.current?.focus(), 0)
            return () => {
              window.clearTimeout(timer)
              document.removeEventListener('keydown', onKeyDown)
              if (previous instanceof HTMLElement && previous.isConnected) previous.focus()
            }
          }, [])

          React.useEffect(() => {
            if (state.phase === 'deleting') dialogRef.current?.focus()
            else if (state.error !== null) cancelRef.current?.focus()
          }, [state.phase, state.error])

          const cancel = () => {
            const latest = store.getSnapshot()
            if (latest !== null && latest.phase !== 'deleting') store.close()
          }

          return h(React.Fragment, null,
            h('style', null, CSS),
            h('div', { className: 'dsh-session-delete-backdrop', role: 'presentation' },
              h('div', {
                className: 'dsh-session-delete-mask',
                'aria-hidden': 'true',
                onClick: cancel,
              }),
              h('div', {
                ref: dialogRef,
                tabIndex: -1,
                className: 'dsh-session-delete-dialog',
                role: 'dialog',
                'aria-modal': 'true',
                'aria-labelledby': 'dsh-session-delete-dialog-title',
                'aria-describedby': 'dsh-session-delete-dialog-body',
                'aria-busy': deleting,
              },
              h('div', { className: 'dsh-session-delete-header' },
                h('h2', { id: 'dsh-session-delete-dialog-title', className: 'dsh-session-delete-title' }, t('dialog.title')),
                h('button', {
                  type: 'button',
                  className: 'dsh-session-delete-close',
                  'aria-label': t('dialog.close'),
                  disabled: deleting,
                  onClick: cancel,
                }, h(CloseIcon))),
              h('p', { id: 'dsh-session-delete-dialog-body', className: 'dsh-session-delete-body' }, t('dialog.body', { title })),
              h('p', { className: 'dsh-session-delete-note' }, t('dialog.note')),
              state.error === null ? null : h('div', { className: 'dsh-session-delete-error', role: 'alert' }, state.error),
              h('div', { className: 'dsh-session-delete-actions' },
                h('button', {
                  ref: cancelRef,
                  type: 'button',
                  className: 'dsh-session-delete-button',
                  disabled: deleting,
                  onClick: cancel,
                }, t('dialog.cancel')),
                h('button', {
                  type: 'button',
                  className: 'dsh-session-delete-button dsh-session-delete-confirm',
                  disabled: deleting,
                  onClick: () => { void confirmDelete(ctx, store) },
                }, deleting ? t('dialog.deleting') : t('dialog.delete')))))
          )
        }

        ctx.effect(() => ctx.locale.register(NS, { en, zh }), 'session-delete: locale')
        ctx.effect(() => ctx.contextMenus.register({
          id: 'session-delete.menu',
          target: 'session',
          order: 700,
          observe: () => [ctx.locale],
          resolve: (target) => [{
            id: 'delete-session',
            label: ctx.locale.bind(NS)('menu.delete'),
            icon: { key: 'session-delete.trash' },
            danger: true,
            separatorBefore: true,
            afterContent: true,
            run: () => { store.open(target.sessionId, target.displayTitle) },
          }],
        }), 'session-delete: menu')

        ctx.effect(() => ctx.slots.inject('contextMenu.icon', () => ctx.slots.register({
          name: 'contextMenu.icon',
          key: 'session-delete.trash',
        }, TrashIcon)), 'session-delete: icon')

        ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register({
          name: 'shell.overlay',
          id: 'session-delete.dialog',
          locale: NS,
        }, dialog)), 'session-delete: dialog')
      },
    }
  },
})
