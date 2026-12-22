# dsh-plugins

个人使用的 DeepSeek Harness（DSH）插件集合。每个子目录是一个完整、可单独安装的插件 bundle。

| 插件 | 功能 |
| --- | --- |
| [session-delete](session-delete/README.md) | 在侧边栏会话菜单中永久删除会话（含子代理会话、日志、缓存与搜索索引），带二次确认。 |
| [today-token-usage](today-token-usage/README.md) | 在会话标题栏左上角显示当天全部会话的 Token 用量，悬停可看分类明细。 |

## 环境要求

- 当前插件声明 `engines.dsh: ^0.3.0-rc.4`，已在 DeepSeek Harness `0.3.0-rc.4` 上验证。
- 需要能打开 DSH 的 **Plugins**（插件）页面。Desktop 和 Web 版都提供该页面。

## 安装 session-delete

完整步骤、升级和卸载说明见 [docs/install-session-delete.md](docs/install-session-delete.md)。

最短安装路径：

1. 克隆仓库到本地：

   ```sh
   git clone https://github.com/wangyelei/dsh-plugins.git
   ```

2. 打开 DeepSeek Harness 的 **Plugins** 页面，点击 **Add plugin**。
3. 在输入框中填入 `session-delete` 目录的绝对路径（把路径换成自己的实际路径）：

   ```text
   /Users/your-name/dsh-plugins/session-delete
   ```

4. 点击安装；完成后点击 **Enable now**，或在插件列表里打开它。
5. 在侧边栏的会话行上点击 `…`（或右键），选择 **删除会话…** 并确认。

也可以直接在 **Add plugin** 输入以下 Git 地址，不需要先克隆：

```text
github:wangyelei/dsh-plugins#path:/session-delete
```

> 仓库是私有的时，安装用 Git 地址需要本机已经配置好 GitHub Git 凭据；没有凭据时请用上面的本地目录方式，或先执行 `gh auth setup-git`。

`today-token-usage` 的安装方式相同，把路径/子目录换成 `today-token-usage` 即可。

## 仓库结构

```text
dsh-plugins/
├─ README.md
├─ docs/
│  └─ install-session-delete.md
├─ session-delete/
└─ today-token-usage/
```

## 备注

- 插件通过 DSH 的 Plugins 页面安装和管理，不需要手动修改 profile 文件。
- 本地目录方式安装的是指向克隆目录的链接：更新时在仓库里 `git pull`；如果页面没有自动刷新，在 Plugins 页面关闭再打开该插件，或重启 DSH。
- 在 Plugins 页面关闭插件即可卸载其功能；要彻底移除依赖，再使用该页面的卸载操作。
