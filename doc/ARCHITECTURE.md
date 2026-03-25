# 花粉の大爆発 2024 - アーキテクチャ

## 1. ディレクトリ構成

```text
pollen-heatmap_codex/
├── .dev_start_time
├── .gitignore
├── CONVERSATION.md
├── Dockerfile
├── PROMPT.md
├── README.md
├── docker-compose.yml
├── nginx.conf
├── doc/
│   └── ARCHITECTURE.md
└── src/
    ├── app.js
    ├── data.js
    ├── index.html
    ├── narration-script.json
    └── summary.html
```

## 2. 使用ライブラリ一覧

| 区分 | 技術 | 用途 |
| --- | --- | --- |
| Runtime | Vanilla JavaScript | タイムライン制御、補間、UI状態管理 |
| Map | Leaflet + CARTO Dark Matter | 実際の日本地図タイル表示 |
| Rendering | Canvas API | 花粉粒子、トレイル、HUDエフェクト描画 |
| Styling | CSS3 | 9:16 レイアウト、ネオン表現、summary アニメーション |
| Font | Google Fonts `Orbitron` / `Noto Sans JP` | 見出しと日本語UIの視認性確保 |
| Server | Nginx Alpine | 静的ファイル配信 |
| Container | Docker Compose | ローカル起動、ポート `8887` 固定 |

## 3. コンテナレベルのデータフロー

```mermaid
flowchart LR
    Browser["モバイル/デスクトップブラウザ"]
    Docker["Docker Compose"]
    Nginx["Nginx Container :8887"]
    App["index.html / summary.html"]
    Tile["Leaflet tile layer"]
    Data["data.js"]
    Logic["app.js"]
    Narration["narration-script.json"]

    Browser -->|HTTP| Docker
    Docker --> Nginx
    Nginx --> App
    Nginx --> Data
    Nginx --> Logic
    Nginx --> Narration
    App --> Data
    App --> Logic
    App --> Tile
```

## 4. モジュールレベルのデータフロー

```mermaid
flowchart TB
    Checkpoint["地域別チェックポイント値"]
    Interp["buildDailySeries()"]
    Frame["getFrame(dayFloat)"]
    Camera["updateCamera() / Leaflet setView()"]
    Hud["updateHud()"]
    Spawn["spawnParticles()"]
    DrawBg["drawBackground()"]
    DrawMap["drawMap()"]
    DrawFx["drawParticles()"]
    Controls["timeline / buttons / tap"]

    Checkpoint --> Interp
    Interp --> Frame
    Controls --> Frame
    Frame --> Camera
    Frame --> Hud
    Frame --> Spawn
    Camera --> DrawBg
    Camera --> DrawMap
    Spawn --> DrawFx
    Frame --> DrawMap
    Frame --> DrawFx
```

## 5. 状態遷移図

```mermaid
stateDiagram-v2
    [*] --> Running
    Running --> Locked: 画面タップ / スライダー操作
    Locked --> Running: 再度タップ / Play
    Running --> Running: ループ再生
    Locked --> Peak: PEAK ボタン
    Peak --> Running: Play
    Peak --> Locked: スライダー調整
```

## 6. 実装メモ

- 背景地図は Leaflet のダークタイルを使い、実際の日本地図上に粒子レイヤーを重ねる。
- 花粉量は地域別に持つチェックポイント値を日次補間し、さらに 1 日の中で朝夕に脈動する係数を掛けて「24時間動いている」見え方を作る。
- 粒子は発生源ノードから都市側へ流し、風ベクトルと乱流ノイズを乗せて濁流感を出す。
- カメラは最も強い地域へ自動でゆっくり寄るため、花粉ピーク時に画面密度が上がる。
- `summary.html` は JavaScript に依存せず、CSS と SVG のみで 5 秒以内に全情報を提示する。
