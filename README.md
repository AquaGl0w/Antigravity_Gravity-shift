# Gravity Shift

**重力反転3Dアクションゲーム** — 重力を操り、ネオンの世界を駆け抜けろ。

![Gravity Shift](https://img.shields.io/badge/Platform-Web%20Browser-00ffff?style=for-the-badge)
![Three.js](https://img.shields.io/badge/Three.js-0.170-ff00ff?style=for-the-badge)

## 🎮 概要

Gravity Shiftは、**重力反転**をコアメカニクスとした2.5Dプラットフォーマーです。
Three.jsによるネオン/サイバーパンク風のビジュアルと、Web Audio APIによるプログラム生成BGMが特徴です。

**ビルドツール不要** — HTML + JavaScript + CSSのみで動作します。

## 🕹️ 操作方法

### キーボード
| キー | アクション |
|---|---|
| ← → / A D | 左右移動 |
| Space | ジャンプ |
| W / ↑ / Shift | 重力反転 |
| ESC | ポーズ |

### タッチ（スマートフォン）
画面下部のボタンで操作できます。

## 🌟 特徴

- **3ステージ構成** — チュートリアルから高難度まで段階的に挑戦
- **重力反転** — 天地逆転で天井を歩き、新たなルートを切り開く
- **ダッシュパッド** — 踏むと加速。大穴を飛び越えるための必須ギミック
- **自動反転ゾーン** — 通過すると強制的に重力が反転するトラップ
- **レーザー** — 点滅するレーザーのタイミングを読んで突破
- **プログラム生成BGM** — ステージごとに異なるテクノBGMをリアルタイム合成
- **ポストプロセッシング** — Bloom・色収差によるサイバーパンク表現

## 🛠️ 技術スタック

| 技術 | 用途 |
|---|---|
| Three.js (CDN) | 3Dレンダリング・ポストプロセッシング |
| Vanilla JS (ES Modules) | ゲームロジック・物理演算 |
| Web Audio API | BGM・効果音のプログラム生成 |
| CSS | UI / HUD |

## 📁 プロジェクト構成

```
WebGame/
├── index.html              # エントリーポイント
├── src/
│   ├── main.js             # アプリケーション初期化
│   ├── core/
│   │   ├── Game.js         # ゲームループ・状態管理
│   │   ├── InputManager.js # キーボード・タッチ入力の統合管理
│   │   └── AudioManager.js # BGMシーケンサー・効果音
│   ├── game/
│   │   ├── Player.js       # プレイヤー物理・衝突判定
│   │   ├── Level.js        # ステージ描画・ハザード管理
│   │   └── GameCamera.js   # カメラ追従
│   ├── effects/
│   │   ├── PostProcess.js  # Bloom・色収差
│   │   ├── Particles.js    # パーティクルエフェクト
│   │   └── Background.js   # サイバーパンク背景
│   ├── stages/
│   │   └── StageData.js    # 全ステージの配置データ
│   └── styles/
│       └── index.css       # UIスタイルシート
└── .gitignore
```

## 🚀 ローカルで遊ぶ

任意のHTTPサーバーでプロジェクトルートを配信してください。

```bash
# 例: Node.jsがインストールされている場合
npx http-server . -p 8080

# 例: Pythonがインストールされている場合
python -m http.server 8080
```

ブラウザで `http://localhost:8080` にアクセスすると遊べます。

## 📝 ライセンス

MIT License
