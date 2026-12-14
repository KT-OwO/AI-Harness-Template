# AI Harness Template

Codex での開発手順と品質検証を他の Git プロジェクトに移植するためのテンプレートです。Windows PowerShell 5.1、Node.js 22.17.1、Git 2.44 で動作確認しています。ハーネス本体に追加の npm パッケージは不要です。

## このリポジトリで試す

```powershell
node harness/scripts/validate.mjs
node --test harness/tests/harness.test.mjs
node harness/scripts/quality-gate.mjs
```

最初の2つは成功します。3つ目は初期状態では **unconfigured（終了コード 2）** です。空の設定でアプリケーションの品質を保証してしまうことを防ぎます。自己テストは一時リポジトリで実際に成功と失敗の両方を検証します。

## 別のプロジェクトで使う

1. 初回コミットのある Git ルートに `harness/`（`reports/` を除く）、`.agents/skills/`、`AGENTS.md` を配置します。既存の指示や同名 Skill は差分を見て統合し、`.gitignore` に `/harness/reports/` を追記します。`paste.md` は設計用資料で、移植は不要です。
2. 移植先の設定を維持します。付属の `.codex/config.toml` と `.codex/hooks.json` は初期状態では設定を追加しないためコピー不要です。
3. 移植先ルートで Codex の新しいセッションを開き、下記を依頼します。手動なら [設定ガイド](harness/README.md) に沿って編集します。

```text
$project-setup
既存のコード、設計書、CI を調べ、利用できるテストと保護対象を提示してください。
合意した内容で Context と評価設定を更新し、動作確認してください。
```

4. [Context](harness/context/project.md) の正本と [必須チェック](harness/evaluations/criteria.json) を確認します。既存の開発環境を準備し、上記3コマンドを再実行します。最後が `passed` になれば機械検証は成功です。必要なレビューと承認は別途確認します。

## どこを変更するか

| 目的 | 編集先 |
|---|---|
| 技術構成・開発ルール・承認条件 | [context](harness/context/) |
| テスト・ビルド・保護パス | [criteria.json](harness/evaluations/criteria.json) |
| 定性評価・期待する Skill | [rubric.md](harness/evaluations/rubric.md) と [test-cases.json](harness/evaluations/test-cases.json) |
| Codex の作業手順 | [AGENTS.md](AGENTS.md) と [Skills](.agents/skills/) |
| 判定処理そのもの | [scripts](harness/scripts/) と [回帰テスト](harness/tests/harness.test.mjs) |

実行例、判定の制限、CI 連携、改善方法は [運用ガイド](harness/README.md) にまとめています。
