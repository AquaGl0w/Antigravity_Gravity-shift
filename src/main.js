// ============================================
// main.js
// アプリケーションエントリーポイント
// DOMの準備完了後にGameクラスを初期化する
// ============================================

import Game from './core/Game.js';

/**
 * メイン処理
 * DOMContentLoaded後にゲームを初期化する。
 * キャンバス要素が見つからない場合はエラーを表示して停止。
 */
function main() {
  const canvas = document.getElementById('game-canvas');

  if (!canvas) {
    console.error('[main] #game-canvas が見つかりません。index.htmlを確認してください。');
    return;
  }

  // ゲームインスタンスを生成（以降はGameクラス内でループが走る）
  const game = new Game(canvas);

  // 開発用: ローカルホスト環境の場合のみコンソールからゲームオブジェクトにアクセス可能にする
  // GitHub Pages等の本番環境では自動的に無効になる
  if (location.hostname === 'localhost' || location.hostname === '127.0.0.1') {
    window.__game = game;
    console.info('[main] デバッグ用: window.__game でゲームオブジェクトにアクセス可能');
  }
}

// DOM構築完了後に実行
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', main);
} else {
  // 既にDOMが準備済みの場合は即時実行
  main();
}
