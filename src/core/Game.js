// ============================================
// Game.js
// ゲームの中核クラス
// Three.jsセットアップ・ゲームループ・状態管理を担当
// ============================================

import * as THREE from 'three';
import InputManager, { Actions } from './InputManager.js';
import Level from '../game/Level.js';
import Player from '../game/Player.js';
import GameCamera from '../game/GameCamera.js';
import PostProcess from '../effects/PostProcess.js';
import Particles from '../effects/Particles.js';
import Background from '../effects/Background.js';
import AudioManager from './AudioManager.js';

// ─────────────────────────────────────────────
// ゲームの状態を表す定数
// ─────────────────────────────────────────────
export const GameState = {
  TITLE:        'title',        // タイトル画面
  STAGE_SELECT: 'stageSelect',  // ステージ選択画面
  PLAYING:      'playing',      // ゲームプレイ中
  PAUSED:       'paused',       // ポーズ中
  CLEAR:        'clear',        // ステージクリア
  GAMEOVER:     'gameover',     // ゲームオーバー
};

// 固定タイムステップ（1/60秒）
const FIXED_DELTA = 1 / 60;

// ─────────────────────────────────────────────
// Gameクラス本体
// ─────────────────────────────────────────────
export default class Game {
  /**
   * @param {HTMLCanvasElement} canvas - 描画先のキャンバス要素
   */
  constructor(canvas) {
    this.canvas = canvas;

    // 現在のゲーム状態
    this.state = GameState.TITLE;

    // 現在プレイ中のステージ番号（1〜3）
    this.currentStage = 1;

    // ゲーム内時間（秒）
    this.elapsedTime = 0;

    // ゲームループの前フレームのタイムスタンプ
    this._lastTime = 0;

    // requestAnimationFrameの返り値（キャンセル用）
    this._animFrameId = null;

    // 物理シミュレーション用の累積時間
    this._accumulator = 0;

    // 入力管理
    this.input = new InputManager();

    // Three.js の初期化
    this._initThree();

    // ゲーム内の各種オブジェクト初期化
    this.level = new Level(this.scene);
    this.player = new Player(this.scene);
    this.gameCamera = new GameCamera(this.camera);

    // エフェクト類の初期化
    this.postProcess = new PostProcess(this.renderer, this.scene, this.camera);
    this.particles = new Particles(this.scene);
    this.background = new Background(this.scene);

    // サウンドの初期化
    this.audio = new AudioManager();

    // UIイベントのバインド
    this._bindUI();

    // ウィンドウリサイズに対応
    window.addEventListener('resize', () => this._onResize());

    // ゲームループ開始
    this._animFrameId = requestAnimationFrame((t) => this._loop(t));

    console.log('[Game] 初期化完了 — Gravity Shift 起動');
  }

  // ─────────────────────────────────────────────
  // Three.js 初期化
  // ─────────────────────────────────────────────

  /**
   * WebGLRenderer・Scene・Camera を生成してセットアップする
   */
  _initThree() {
    // ── レンダラー ──────────────────────────────
    this.renderer = new THREE.WebGLRenderer({
      canvas:      this.canvas,
      antialias:   true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setClearColor(0x000010, 1); // 深い宇宙色の背景

    // 物理的に正確な光源計算（Three.js v0.150+）
    this.renderer.useLegacyLights = false;

    // ── シーン ──────────────────────────────────
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x000010, 0.02); // 奥行きの霧

    // ── カメラ ──────────────────────────────────
    // 2.5DサイドビューのPerspectiveCamera
    // Z軸方向からゲームフィールドを見下ろすように配置
    this.camera = new THREE.PerspectiveCamera(
      60,                                    // FOV
      window.innerWidth / window.innerHeight, // アスペクト比
      0.1,                                   // near
      1000                                   // far
    );
    this.camera.position.set(0, 0, 20);
    this.camera.lookAt(0, 0, 0);

    // ── 環境光 ──────────────────────────────────
    const ambientLight = new THREE.AmbientLight(0x111133, 1.5);
    this.scene.add(ambientLight);

    // ディレクショナルライト（足場に軽い反射を加える）
    const dirLight = new THREE.DirectionalLight(0x4444ff, 0.3);
    dirLight.position.set(5, 10, 10);
    this.scene.add(dirLight);
  }

  // ─────────────────────────────────────────────
  // ゲームループ
  // ─────────────────────────────────────────────

  /**
   * メインゲームループ（requestAnimationFrame）
   * 固定タイムステップ方式で物理を更新し、毎フレームレンダリングする。
   * @param {number} timestamp - DOMHighResTimeStamp（ミリ秒）
   */
  _loop(timestamp) {
    this._animFrameId = requestAnimationFrame((t) => this._loop(t));

    // 経過時間を秒に変換（最大0.1秒でクランプ：タブ非アクティブ対策）
    const deltaTime = Math.min((timestamp - this._lastTime) / 1000, 0.1);
    this._lastTime = timestamp;

    // 固定タイムステップ物理更新
    this._accumulator += deltaTime;
    while (this._accumulator >= FIXED_DELTA) {
      this._fixedUpdate(FIXED_DELTA);
      this._accumulator -= FIXED_DELTA;
    }

    // 可変フレームレートの更新（アニメーション・UI等）
    this._update(deltaTime);

    // 描画（ポストプロセッシングがあればそれを使う）
    if (this.postProcess) {
      this.postProcess.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  /**
   * 固定タイムステップで呼ばれる物理更新
   * Phase 2 以降、Player.js / Level.js の物理処理をここで呼ぶ
   * @param {number} dt - 固定デルタタイム（1/60秒）
   */
  _fixedUpdate(dt) {
    // ゲーム中のみタイマーを加算
    if (this.state === GameState.PLAYING) {
      this.elapsedTime += dt;
      this._updateHUDTimer();

      // レベル（動く足場・レーザーなど）の更新
      this.level.update(dt);

      // プレイヤーの更新 (パーティクル・サウンド・ポストプロセスも渡す)
      this.player.update(dt, this.input, this.level, this.particles, this.audio, this.postProcess);

      // ゴール判定
      if (this.player.isGoal) {
        this.audio.stopBGM();
        this.audio.playClear();
        // ゴール演出: パーティクル爆発 + フラッシュ
        if (this.particles) {
          this.particles.spawnClearBurst(
            this.player.mesh.position.x,
            this.player.mesh.position.y
          );
        }
        this._triggerFlash('flash-clear');
        // 演出を見せてから画面遷移（0.8秒後）
        this.state = 'CLEAR_ANIM'; // 一時的にアニメーション中状態にする
        setTimeout(() => {
          this.setState(GameState.CLEAR);
        }, 800);
      }
      
      // 落下・ミス判定
      if (this.player.isDead) {
        this.audio.stopBGM();
        this.audio.playExplosion();
        // 死亡演出: 赤い爆発 + フラッシュ
        if (this.particles) {
          this.particles.spawnDeathBurst(
            this.player.mesh.position.x,
            this.player.mesh.position.y
          );
        }
        this._triggerFlash('flash-death');
        // 演出を見せてから画面遷移（0.5秒後）
        this.state = 'DEATH_ANIM';
        setTimeout(() => {
          this.setState(GameState.GAMEOVER);
        }, 500);
      }

      // ポーズ入力チェック
      if (this.input.isJustPressed(Actions.PAUSE)) {
        this.setState(GameState.PAUSED);
      }
    } else if (this.state === GameState.PAUSED) {
      // ポーズ中の再開入力チェック
      if (this.input.isJustPressed(Actions.PAUSE)) {
        this.setState(GameState.PLAYING);
      }
    }

    // 入力管理の更新（処理が終わったあとにjustPressedをクリア）
    this.input.update();
  }

  /**
   * 可変フレームレートで呼ばれるアニメーション更新
   * カメラアニメーション・パーティクル・背景スクロール等をここで行う
   * @param {number} dt - 実際の経過時間（秒）
   */
  _update(dt) {
    // カメラの更新（演出アニメーション中もカメラを維持する）
    const cameraActive = this.state === GameState.PLAYING 
      || this.state === GameState.PAUSED
      || this.state === 'CLEAR_ANIM'
      || this.state === 'DEATH_ANIM';
    if (cameraActive) {
      this.gameCamera.update(dt, this.player);
    }

    // エフェクトの更新
    if (this.particles) this.particles.update(dt, this.camera.position.x);
    if (this.background) this.background.update(dt, this.camera);
  }

  // ─────────────────────────────────────────────
  // 状態管理
  // ─────────────────────────────────────────────

  /**
   * ゲームの状態を変更し、対応するUI画面を表示する
   * @param {string} newState - GameState定数のいずれか
   * @param {Object} [options] - 追加オプション（例: { stage: 2 }）
   */
  setState(newState, options = {}) {
    const prev = this.state;
    this.state = newState;
    console.log(`[Game] 状態遷移: ${prev} → ${newState}`);

    // 全画面を非表示にしてから対象を表示
    this._hideAllScreens();

    switch (newState) {
      case GameState.TITLE:
        this._showScreen('title-screen');
        this.elapsedTime = 0;
        this.input.destroy();
        // InputManagerを再生成して正しい状態にリセット
        this.input = new InputManager();
        break;

      case GameState.STAGE_SELECT:
        this._showScreen('stage-select');
        this._buildStageList();
        break;

      case GameState.PLAYING:
        this._showScreen('hud');
        this._showTouchControls(true);
        // 前画面の入力状態をクリア（リトライ時に勝手に動くのを防止）
        this.input.reset();

        if (options.stage) {
          this.currentStage = options.stage;
          this.elapsedTime = 0;
          document.getElementById('hud-stage').textContent =
            `STAGE ${this.currentStage}`;

          // ステージ読み込みとプレイヤーのスポーン
          const stageData = this.level.loadStage(this.currentStage);
          if (stageData) {
            this.player.spawn(stageData.start.x, stageData.start.y);
          }
        }

        // BGM開始（ステージ番号に応じて曲を切り替える）
        this.audio.startBGM(this.currentStage);
        break;

      case GameState.PAUSED:
        this._showScreen('hud');
        this._showScreen('pause-menu');
        break;

      case GameState.CLEAR:
        this._showScreen('clear-screen');
        this._showTouchControls(false);
        document.getElementById('clear-time').textContent =
          `TIME: ${this._formatTime(this.elapsedTime)}`;
        break;

      case GameState.GAMEOVER:
        this._showScreen('gameover-screen');
        this._showTouchControls(false);
        break;
    }
  }

  // ─────────────────────────────────────────────
  // UI ヘルパー
  // ─────────────────────────────────────────────

  /**
   * フラッシュオーバーレイを発火させる
   * @param {string} className - 'flash-clear' または 'flash-death'
   */
  _triggerFlash(className) {
    const flash = document.getElementById('flash-overlay');
    if (!flash) return;
    // 前回のクラスとアニメーションをリセット
    flash.className = '';
    // リフロー強制（アニメーションを再トリガーするため）
    void flash.offsetWidth;
    flash.classList.add(className);
  }

  /** 全てのscreen要素を非表示にする */
  _hideAllScreens() {
    document.querySelectorAll('.screen').forEach((el) => {
      el.classList.remove('active');
    });
    this._showTouchControls(false);
  }

  /**
   * 指定IDの画面を表示する
   * @param {string} id
   */
  _showScreen(id) {
    const el = document.getElementById(id);
    if (el) el.classList.add('active');
  }

  /**
   * タッチ操作ボタンの表示・非表示
   * @param {boolean} visible
   */
  _showTouchControls(visible) {
    const tc = document.getElementById('touch-controls');
    if (!tc) return;
    if (visible) {
      tc.classList.add('active');
    } else {
      tc.classList.remove('active');
    }
  }

  /**
   * ステージ選択画面のボタンリストを動的に生成する
   */
  _buildStageList() {
    const stageData = [
      { num: 1, name: 'CYBER CITY',        sub: 'チュートリアル' },
      { num: 2, name: 'SPACE STATION',      sub: '動く足場・レーザー' },
      { num: 3, name: 'DIGITAL DIMENSION',  sub: '高速ギミック' },
    ];

    const list = document.getElementById('stage-list');
    if (!list) return;
    list.innerHTML = '';

    for (const stage of stageData) {
      const btn = document.createElement('button');
      btn.className = 'stage-card';
      btn.id = `stage-btn-${stage.num}`;
      btn.innerHTML = `
        <div class="stage-card-number">${stage.num}</div>
        <div class="stage-card-name">${stage.name}</div>
        <div class="stage-card-name" style="font-size:0.75rem;opacity:0.6">${stage.sub}</div>
      `;
      btn.addEventListener('click', () => {
        this.setState(GameState.PLAYING, { stage: stage.num });
      });
      list.appendChild(btn);
    }
  }

  /**
   * HUDのタイマー表示を更新する
   */
  _updateHUDTimer() {
    const timerEl = document.getElementById('hud-timer');
    if (timerEl) timerEl.textContent = this._formatTime(this.elapsedTime);
  }

  /**
   * 秒数を「MM:SS.d」形式の文字列に変換する
   * @param {number} seconds
   * @returns {string}
   */
  _formatTime(seconds) {
    const m  = Math.floor(seconds / 60);
    const s  = Math.floor(seconds % 60);
    const ds = Math.floor((seconds % 1) * 10); // 1/10秒
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${ds}`;
  }

  // ─────────────────────────────────────────────
  // UIイベントのバインド
  // ─────────────────────────────────────────────

  /**
   * index.html 上のボタンにクリックイベントを登録する
   */
  _bindUI() {
    // タイトル → ステージ選択
    document.getElementById('btn-start')?.addEventListener('click', () => {
      this.setState(GameState.STAGE_SELECT);
    });

    // ステージ選択 → タイトル
    document.getElementById('btn-back-title')?.addEventListener('click', () => {
      this.setState(GameState.TITLE);
    });

    // ポーズ → ポーズメニュー
    document.getElementById('btn-pause')?.addEventListener('click', () => {
      if (this.state === GameState.PLAYING) {
        this.setState(GameState.PAUSED);
      }
    });

    // ポーズメニュー → 再開
    document.getElementById('btn-resume')?.addEventListener('click', () => {
      this.setState(GameState.PLAYING);
    });

    // ポーズメニュー → タイトルへ戻る
    document.getElementById('btn-quit')?.addEventListener('click', () => {
      this.setState(GameState.TITLE);
    });

    // クリア画面 → 次のステージ
    document.getElementById('btn-next-stage')?.addEventListener('click', () => {
      const next = this.currentStage < 3 ? this.currentStage + 1 : 1;
      this.setState(GameState.PLAYING, { stage: next });
    });

    // クリア画面 → ステージ選択
    document.getElementById('btn-clear-select')?.addEventListener('click', () => {
      this.setState(GameState.STAGE_SELECT);
    });

    // ゲームオーバー → リトライ
    document.getElementById('btn-retry')?.addEventListener('click', () => {
      this.setState(GameState.PLAYING, { stage: this.currentStage });
    });

    // ゲームオーバー → ステージ選択
    document.getElementById('btn-gameover-select')?.addEventListener('click', () => {
      this.setState(GameState.STAGE_SELECT);
    });

    // ボリュームスライダー
    const volumeSlider = document.getElementById('volume-slider');
    const volumeValue = document.getElementById('volume-value');
    if (volumeSlider) {
      // 初期値をAudioManagerの値に同期
      const initVol = Math.round(this.audio.getVolume() * 100);
      volumeSlider.value = initVol;
      if (volumeValue) volumeValue.textContent = `${initVol}%`;

      volumeSlider.addEventListener('input', (e) => {
        const val = parseInt(e.target.value, 10);
        this.audio.setVolume(val / 100);
        if (volumeValue) volumeValue.textContent = `${val}%`;
      });
    }
  }

  // ─────────────────────────────────────────────
  // ウィンドウリサイズ対応
  // ─────────────────────────────────────────────

  /**
   * ウィンドウサイズ変更時にカメラとレンダラーを更新する
   */
  _onResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    if (this.postProcess) {
      this.postProcess.resize(w, h);
    }
  }

  // ─────────────────────────────────────────────
  // クリーンアップ
  // ─────────────────────────────────────────────

  /**
   * ゲームを破棄してリソースを解放する
   */
  destroy() {
    if (this._animFrameId !== null) {
      cancelAnimationFrame(this._animFrameId);
    }
    this.input.destroy();
    this.renderer.dispose();
    console.log('[Game] リソースを解放しました');
  }
}
