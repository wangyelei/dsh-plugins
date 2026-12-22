# 安装「删除会话」插件

[session-delete](../session-delete/README.md)（包名 `@local/dsh-session-delete`）用于从 DeepSeek Harness 的侧边栏会话菜单中永久删除会话。

## 前置条件

- DeepSeek Harness `^0.3.0-rc.4`（当前插件在该版本上验证）。
- 能打开 DSH 的 **Plugins** 页面；Desktop 和 Web 都可以。
- DSH 的插件管理器已启用（默认 desktop profile 包含）。

## 方式一：从本地目录安装（推荐）

### 1. 获取仓库

```sh
git clone https://github.com/wangyelei/dsh-plugins.git ~/dsh-plugins
```

仓库是私有的时，使用 `gh repo clone wangyelei/dsh-plugins ~/dsh-plugins`，或使用自己有权限的 SSH 地址。也可以下载 ZIP 后解压到任意目录。

### 2. 在 DSH 中添加本地插件

1. 打开 DeepSeek Harness，在左侧进入 **Plugins**（中文界面为「插件」）页面。
2. 点击 **Add plugin**（添加插件）。
3. 在输入框中填入 `session-delete` 目录的**绝对路径**，不要填仓库根目录，也不要用 `~` 简写：

   ```text
   /Users/your-name/dsh-plugins/session-delete
   ```

   请把 `/Users/your-name` 换成你自己的实际用户目录。
4. 点击 **Install**。安装完成后点击 **Enable now**；如果已经关闭弹窗，在 Installed 列表里找到 **Delete session**（删除会话），打开它的开关。
5. 切换到任意会话，点击侧边栏会话行的 `…`（也可以右键会话行），应该能看到菜单末尾新增的 **删除会话…**。

## 方式二：直接从 Git 地址安装

不需要先克隆仓库。在 **Plugins → Add plugin** 的输入框中填：

```text
github:wangyelei/dsh-plugins#path:/session-delete
```

或者使用完整的 Git URL：

```text
https://github.com/wangyelei/dsh-plugins.git#path:/session-delete
```

`#path:/session-delete` 是 pnpm 的 Git 仓库子目录语法，不能省略：本仓库根目录不是 npm 包，`session-delete` 才是插件包。

这种方式需要本机能用 Git 访问仓库。仓库为私有时，需要先配置好 GitHub 凭据（例如 `gh auth setup-git` 或 SSH key）；没有配置时请使用方式一。

## 使用

1. 在侧边栏某个会话行上点击 `…`，或右键该行。
2. 选择 **删除会话…**。
3. 在确认弹窗中点击 **永久删除**。

确认后会：

- 先停止该会话正在运行的工作；
- 删除该会话及其子代理会话的 JSONL 日志；
- 清理其在工作区中的归属、置顶和归档状态；
- 清理会话 projection 缓存，搜索索引在下一次搜索时自动校准。

注意：

- **删除不可恢复。** 上传的附件和工作区文件不会被删除。
- 如果会话在插件加载前就已经是运行中的活动会话，删除会被拒绝并提示先重启 DeepSeek Harness；重启后再删除即可。
- 只能删除侧边栏列出的顶层会话；子代理会话会随其顶层会话一起删除。

## 更新

本地目录安装指向克隆目录，更新时执行：

```sh
cd ~/dsh-plugins
git pull
```

DSH 通常会按 HMR 规则重新加载插件文件；如果没有变化，在 **Plugins** 里关闭再打开该插件，或重启 DSH。

如果使用方式二的 Git 地址安装，在 **Plugins** 页面卸载后重新用相同的 Git 地址安装即可。

## 卸载

1. 打开 **Plugins** 页面，找到 **Delete session** 插件。
2. 关闭它，然后使用该页面的卸载操作移除插件包。
3. 已经克隆的 `~/dsh-plugins` 目录可以保留，用于更新或再次安装。

## 排错

- **输入路径后提示找不到包 / 不是插件包**：确认填写的是真正包含 `package.json` 的 `session-delete` 目录，而不是仓库根目录；使用绝对路径，展开 `~`。
- **提示版本不兼容**：插件要求 `engines.dsh: ^0.3.0-rc.4`。DSH 升级后需等插件更新声明或安装适配版本。
- **菜单里没有「删除会话…」**：确认插件已安装且已启用；刷新页面，或在 Plugins 页面关闭再打开插件。安装前已经打开的会话在删除时如提示需要重启，请按提示重启一次。
