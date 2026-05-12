// ============================================
// InputManager.js
// キーボード＋タッチ入力の統合管理クラス
// ============================================

/**
 * アクション名の定数
 * ゲーム内の操作をアクション名で抽象化し、
 * キーボードでもタッチでも同じインターフェースで扱う
 */
const Actions = {
  LEFT: 'left',
  RIGHT: 'right',
  JUMP: 'jump',
  FLIP: 'flip',   // 重力反転
  PAUSE: 'pause',
};

/**
 * キーボードのキー → アクション名 のマッピング
 * 複数キーで同じアクションを発動できるようにする
 */
const KEY_MAP = {
  'ArrowLeft':  Actions.LEFT,
  'KeyA':       Actions.LEFT,
  'ArrowRight': Actions.RIGHT,
  'KeyD':       Actions.RIGHT,
  'Space':      Actions.JUMP,
  'ShiftLeft':  Actions.FLIP,
  'ShiftRight': Actions.FLIP,
  'KeyW':       Actions.FLIP,
  'ArrowUp':    Actions.FLIP,
  'Escape':     Actions.PAUSE,
};

/**
 * タッチボタンのDOM ID → アクション名 のマッピング
 */
const TOUCH_MAP = {
  'btn-move-left':  Actions.LEFT,
  'btn-move-right': Actions.RIGHT,
  'btn-jump':       Actions.JUMP,
  'btn-gravity':    Actions.FLIP,
  'btn-pause':      Actions.PAUSE,
};

export default class InputManager {
  constructor() {
    // 現在押されているアクションのセット
    this._pressed = new Set();

    // 今フレームで新たに押されたアクションのセット（1フレームだけtrue）
    this._justPressed = new Set();

    // バインドしたハンドラの参照（destroy時に解除するため保持）
    this._boundHandlers = {
      keydown: this._onKeyDown.bind(this),
      keyup: this._onKeyUp.bind(this),
      blur: this._onBlur.bind(this),
    };

    // タッチボタンのハンドラ参照を格納
    this._touchHandlers = [];

    this._setupKeyboard();
    this._setupTouch();
  }

  // --- パブリックAPI ---

  /**
   * アクションが現在押されているかどうか
   * @param {string} action - Actions定数のいずれか
   * @returns {boolean}
   */
  isPressed(action) {
    return this._pressed.has(action);
  }

  /**
   * アクションが今フレームで新たに押されたかどうか（1フレームだけtrue）
   * ジャンプや重力反転など、押した瞬間だけ発動する操作に使用
   * @param {string} action - Actions定数のいずれか
   * @returns {boolean}
   */
  isJustPressed(action) {
    return this._justPressed.has(action);
  }

  /**
   * フレーム末尾で呼び出し、justPressedフラグをリセットする
   * Game.jsのupdateループから毎フレーム呼ぶ
   */
  update() {
    this._justPressed.clear();
  }

  /**
   * 全入力状態をクリアする（画面遷移時に呼ぶ）
   */
  reset() {
    this._pressed.clear();
    this._justPressed.clear();
  }

  /**
   * 全リスナーを解除してクリーンアップ
   */
  destroy() {
    window.removeEventListener('keydown', this._boundHandlers.keydown);
    window.removeEventListener('keyup', this._boundHandlers.keyup);
    window.removeEventListener('blur', this._boundHandlers.blur);

    // タッチボタンのリスナーを解除
    for (const { element, type, handler } of this._touchHandlers) {
      element.removeEventListener(type, handler);
    }
    this._touchHandlers = [];
    this._pressed.clear();
    this._justPressed.clear();
  }

  // --- 内部メソッド ---

  /**
   * キーボードイベントの登録
   */
  _setupKeyboard() {
    window.addEventListener('keydown', this._boundHandlers.keydown);
    window.addEventListener('keyup', this._boundHandlers.keyup);
    window.addEventListener('blur', this._boundHandlers.blur);
  }

  /**
   * ウィンドウからフォーカスが外れたときのハンドラ
   */
  _onBlur() {
    this._pressed.clear();
    this._justPressed.clear();
  }

  /**
   * キーダウンハンドラ
   * @param {KeyboardEvent} e
   */
  _onKeyDown(e) {
    const action = KEY_MAP[e.code];
    if (action === undefined) return;

    // ブラウザのデフォルト動作を抑制（Spaceでのスクロール等）
    e.preventDefault();

    // リピート（長押し）は justPressed にしない
    if (!e.repeat && !this._pressed.has(action)) {
      this._justPressed.add(action);
    }
    this._pressed.add(action);
  }

  /**
   * キーアップハンドラ
   * @param {KeyboardEvent} e
   */
  _onKeyUp(e) {
    const action = KEY_MAP[e.code];
    if (action === undefined) return;
    this._pressed.delete(action);
  }

  /**
   * タッチボタンのイベント登録
   * タッチデバイスではポインターイベントを使用し、
   * 押している間はpressed、離したらrelease
   */
  _setupTouch() {
    for (const [id, action] of Object.entries(TOUCH_MAP)) {
      const el = document.getElementById(id);
      if (!el) continue;

      // PAUSEボタンはタップのみ（押しっぱなしは不要）
      if (action === Actions.PAUSE) {
        const handler = (e) => {
          e.preventDefault();
          this._justPressed.add(action);
          this._pressed.add(action);
          // 次フレームで自動解除
          requestAnimationFrame(() => {
            this._pressed.delete(action);
          });
        };
        el.addEventListener('pointerdown', handler);
        this._touchHandlers.push({ element: el, type: 'pointerdown', handler });
        continue;
      }

      // 通常ボタン: 押している間ずっと有効
      const downHandler = (e) => {
        e.preventDefault();
        if (!this._pressed.has(action)) {
          this._justPressed.add(action);
        }
        this._pressed.add(action);
      };

      const upHandler = (e) => {
        e.preventDefault();
        this._pressed.delete(action);
      };

      el.addEventListener('pointerdown', downHandler);
      el.addEventListener('pointerup', upHandler);
      el.addEventListener('pointerleave', upHandler);
      el.addEventListener('pointercancel', upHandler);

      this._touchHandlers.push(
        { element: el, type: 'pointerdown', handler: downHandler },
        { element: el, type: 'pointerup', handler: upHandler },
        { element: el, type: 'pointerleave', handler: upHandler },
        { element: el, type: 'pointercancel', handler: upHandler },
      );
    }
  }
}

// アクション定数をエクスポート（他モジュールから参照用）
export { Actions };
