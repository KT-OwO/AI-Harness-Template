# 開発の進め方

- 依頼の目的と受入条件、変更範囲、既存の作業ツリーを確認する。対象階層の AGENTS.override.md / AGENTS.md を確認し、利用者の変更を残す。仕様の曖昧さで結果が変わる場合は確認する。
- harness/context/project.md を入口に、操作前は constraints.md、設計時は architecture.md、編集時は coding-rules.md、UI は design-system.md を同じディレクトリから必要な分だけ読む。未記入項目は既存コードと正本を調査する。
- 目的に合う .agents/skills/<名前>/SKILL.md を読む。初期導入は project-setup、機能追加は implementation、共通部の調査は impact-analysis、テストは testing、レビューは code-review、障害は debugging、ハーネス改善は harness-improvement。
- 秘密を出力しない。破壊操作、本番反映、権限・依存・品質基準の変更は依頼または承認の範囲内で行う。合格目的でテストや検査を無効化しない。
- 変更後はルートから node harness/scripts/validate.mjs を実行し、ハーネス変更時は node --test harness/tests/harness.test.mjs も実行する。信頼済みの設定で node harness/scripts/quality-gate.mjs を実行する。テンプレート配布前は未設定の終了コード 2 を確認し、移植先の合格とは区別する。
- 失敗時は原因を調べ、同じ入力での自動再試行は criteria.json の上限に従う。権限不足・判定不能・上限到達時は根拠と対応案を報告する。
- 完了には受入条件、必須検証、必要なレビュー・承認を確認する。変更点、実行結果、レポート、未確認事項を伝える。読み取り専用の依頼では成果物を書き込まない。
