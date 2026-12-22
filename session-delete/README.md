# Delete session

Adds a **Delete session** action to the Session `…` menu and the Session right-click menu in the DeepSeek Harness Web sidebar.

Clicking it opens a confirmation dialog. On confirmation, the plugin:

1. Stops the Session's running work (the current turn, subagent descendants, background jobs and scheduled reminders).
2. Disposes a live Agent when the plugin captured its handle, so the Session can leave memory safely.
3. Removes the Session and its subagent descendants from Workspace membership, pins, archive state and the Session projection cache.
4. Permanently removes their JSONL Session directories (all historical format generations and locks).
5. Removes the rows from connected Web clients.

Search results are reconciled lazily by the existing SQLite query backend, so deleted Session content stops matching on the next search.

## Installation

Install this directory through DeepSeek Harness's **Plugins** page:

1. Open **Plugins → Add plugin**.
2. Enter the absolute path to this `session-delete` directory, or this Git address:

   ```text
   github:wangyelei/dsh-plugins#path:/session-delete
   ```

3. Click **Install**, then **Enable now**.

The full guide, including how to clone the repository and how to update or uninstall the plugin, is in [docs/install-session-delete.md](../docs/install-session-delete.md).

## Safety and retention

- Deletion is permanent: there is no Trash and no Undo.
- Uploaded attachments and files in the workspace are not deleted; attachment blobs can be shared by forks and are not owned by one Session.
- The root Session is the only kind offered in the sidebar. Calling the Host RPC for a hidden subagent Session is rejected; delete its top-level Session instead.
- Stored logs are removed descendants-first and the top-level Session directory last, so a failed descendant removal leaves a retryable Session row rather than an unreachable orphan.
- A Session whose live Agent existed before this plugin was loaded has no captured handle. The deletion is refused with a restart hint instead of removing data under a live Agent. After restarting DeepSeek Harness, the plugin captures every Agent created afterward and deletion works for active Sessions too.

## Implementation

- Host entry: registers the owner-only `session-delete/delete` RPC on `/session-delete` over the authenticated Host Connection carrier, and removes files through `node:fs/promises`.
- Client entry: contributes a structured `contextMenus` action, a `contextMenu.icon`, and a `shell.overlay` confirmation dialog using host theme tokens. Its text is localized in English and Simplified Chinese.
- The bundle declares `engines.dsh: ^0.3.0-rc.4`.

## Limitations

- Only the shipped JSONL Session persistence backend is supported; another backend is refused before any data is changed.
- A live Agent created before the plugin loaded prevents deletion until the Host restarts. This is a safety check: writing files beneath live open handles is unsafe.
- Session logs deleted by another process may leave the in-memory list stale until the next Host list refresh.
