---
name: impact-analysis
description: 変更前の影響調査や差分範囲の特定時に使う。実装は行わない。
---

# impact-analysis

リポジトリのルートを基準に AGENTS.md を参照する。

1. 基準コミットと調査対象を特定し、node harness/scripts/impact-analysis.mjs で変更一覧を得る。
2. 参照検索で呼び出し元、公開契約、データ、関連テストまで追う。動的参照は推測と区別する。
3. 影響先、根拠のパス、必要な検証、承認対象を一覧にする。
