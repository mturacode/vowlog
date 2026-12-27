<p align="center"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/banner-dark.svg"><img src="docs/banner-light.svg" alt="vowlog" width="100%"></picture></p>

<p align="center"><a href="README.md">English</a></p>

“不要动 `db/`。”代理答应了。四十分钟、一次上下文压缩之后，它还是改了 `db/schema.sql`。`vowlog` 在你输入规则时就记下来，并用它检查每一次工具调用。

```sh
# Claude Code, 在对话里输入
/plugin marketplace add mturacode/vowlog
/plugin install vowlog@vowlog

# Codex
codex plugin marketplace add mturacode/vowlog
codex plugin add vowlog@vowlog
```

Codex 会先让你确认信任插件的 hooks，确认后才会生效。

照常说话就行：

- “不要改 `config.yaml`”“只改 `src/`”“先不要修改代码”“不要提交”“不要引入新的依赖”
- 压缩之后规则会重新交给代理，子代理也会收到。
- 说“可以提交了”就解除。
- 输入 `vowlog` 查看规则，`vowlog drop 2` 删除一条。不消耗 token。

先试一句，不用安装：`npx github:mturacode/vowlog try "别动 db/，也不要提交代码"`

用 73 个公开仓库里的 23,248 条真实消息测试过。在 40 个从未见过的仓库上第一次运行，找到 54 条规则，其中 49 条正确，错的 5 条已修复。

完整说明、测试方法和限制见 [English README](README.md)。MIT 许可。
