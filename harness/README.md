# ハーネスの設定と運用

## 初期設定

プロジェクトルートで実行します。`context/` の未設定項目を調査し、既存資料へのリンクと更新担当者を記入します。対象外は理由を記録します。参照条件は各ファイルの冒頭にあります。

[Node.js](examples/nodejs/criteria.json)・[Python](examples/python/criteria.json)・[.NET](examples/dotnet/criteria.json) のうち近い例を [criteria.json](evaluations/criteria.json) に統合し、実在するコマンドを登録します。移植先の実行環境と依存パッケージはそのプロジェクトの手順で準備します。

| キー | 意味 |
|---|---|
| version | 設定形式は 1 |
| project | 英数字・ハイフン・アンダースコアで1〜80文字。空設定時のみ空文字可 |
| checks | 順番に実行するチェック。空なら未設定。登録時は必須を1つ以上指定 |
| id | project と同じ文字制限で一意の識別子 |
| command / args | 実行ファイル名と文字列配列。シェル展開なし。Windows の npm は `test` または `run スクリプト名` に対応 |
| required | true は必須。false は結果のみ記録 |
| timeoutSeconds | 各試行の制限秒数。1〜3600 の整数 |
| guardrails.protectedPaths | ルート相対のファイル・ディレクトリ名。区切りは /、末尾 / なし。大文字小文字を区別せず配下も検出。ワイルドカードなし |
| retry.maxAttempts | 初回を含め1〜3回。既定1。通常の非ゼロ終了時のみ再実行。副作用のある処理は再試行しない |

追加するチェックの例です。

```json
{
  "id": "lint",
  "command": "npm",
  "args": ["run", "lint"],
  "required": true,
  "timeoutSeconds": 120
}
```

実行内容は任意のコードです。設定、参照スクリプト、実行環境を信頼できる場合だけ実行します。子プロセスは環境変数を継承します。資格情報を渡さず、分離された環境を使ってください。タイムアウトは直接起動したプロセスが対象です。子孫プロセスの停止は保証しません。

## 日常の操作

```powershell
# 再検証時は同じ作業IDを指定する
$env:HARNESS_TASK = 'issue-42'
node harness/scripts/validate.mjs
node harness/scripts/impact-analysis.mjs
node harness/scripts/quality-gate.mjs
$LASTEXITCODE
node harness/scripts/metrics.mjs
```

- `validate` は設定構造、Context、Skill の基本書式と評価ケースを確認します。記述の正しさやコマンドの実在は判定しません。
- `impact-analysis` は変更ファイルと保護対象の一覧を JSON で表示します。依存関係は参照検索で補います。
- `quality-gate` と `evaluate` は同じ判定を実行します。どちらか一方を使います。設定検証 → Git 差分 → チェック実行 → 同じ基準との再比較 → 保存の順です。過去の合格結果を再利用しません。
- 終了コード 0 は全必須成功、1 は必須失敗または保護対象変更、2 は未設定・設定不正・Git 取得不能・必須起動エラー・タイムアウト・記録失敗です。任意項目の失敗は合否に影響しません。加点相殺はありません。保存失敗時は終了コードを優先します。
- 実行したチェックの標準出力と標準エラーは保存しません。原因調査では対象コマンドのみローカルで再実行します。テスト0件でも終了コード0を返すツールでは、移植先で0件を失敗にするオプションを指定します。

## 差分と権限

基準は既定で HEAD です。PR やコミット済みの変更には `HARNESS_BASE` を比較元コミットに設定します。基準、作業ツリー、インデックスの差分と未追跡ファイルを確認します。リネームは削除と追加に分けます。Git の所有者エラー時は所有者と実行アカウントを確認し、一律の信頼設定は避けてください。

Git の無視対象となる未追跡ファイル、実行中に元へ戻った変更、外部操作は検出できません。特に無視された .env は保護リストだけでは守れません。秘密を作業環境から分離し、読み書き制限は実行環境で設定します。基準・テストの弱体化はレビューで確認し、必要なら信頼済みの CI 側で判定処理を管理します。

## 結果と継続的改善

`reports/latest.md` が要約、`latest.json` と `history/<実行ID>.json` が [結果形式](evaluations/result.schema.json) に沿った記録です。同時実行時は履歴を参照します。ファイル名や識別子は記録されるので秘密を含めません。保存目安は30日です。自動削除は行わず、担当者が期間を過ぎた履歴を整理します。

`metrics` は結果の版と設定ハッシュごとに件数、合格率、初回で再試行なしに合格したタスクの割合、再試行数、平均検証時間を集計します。タスクID省略時は各実行が別タスクです。未設定や異常も母数に含みます。モデル、トークン、開発時間、人間の介入回数は自動取得しません。

導入前後で [代表タスク](evaluations/test-cases.json) を新規セッションで複数回試し、実際の Skill、参照資料、差分、誤合格と誤不合格を照合します。自己テストはメタデータのみ確認します。比較条件を固定し、設定変更と未測定項目を [改善記録](feedback/improvement-log.md) に明記します。再発を防ぐケースを [回帰テスト](tests/harness.test.mjs) に追加します。

## 任意の連携

- [Codex 設定](https://developers.openai.com/codex/config-basic) は既存のモデル・承認・Sandbox を維持します。[AGENTS.md](https://developers.openai.com/codex/guides/agents-md) から独自ファイルを案内し、[Skills](https://developers.openai.com/codex/skills) の自動選択が不明な時は名前を明示します。
- [SessionStart 例](examples/hooks/hooks.json) はルートから起動する場合の設定確認です。信頼済みプロジェクトの .codex/hooks.json に統合し、[Hooks](https://developers.openai.com/codex/hooks) の内容を確認して信頼後に使います。入力 JSON は利用せず、10秒以内に終了する診断用です。失敗しても作業を強制停止できません。
- [GitHub Actions 例](examples/github-actions/quality-gate.yml) に言語環境と依存準備を追加し、承認後に .github/workflows/ に置きます。実行時は PR の比較元を取得できる履歴が必要です。未信頼 PR に秘密を渡さず、必須チェック化やブランチ保護は管理者が別途設定します。
