export default class AudioManager {
  constructor() {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AudioContext();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0.3; // 全体の音量
    this.masterGain.connect(this.ctx.destination);
    
    // BGMシーケンサー用変数
    this.isPlayingBGM = false;
    this.bgmTimer = null;
    this.tempo = 130; // BPM
    this.stepTime = 60 / this.tempo / 4; // 16分音符の長さ(秒)
    this.currentStep = 0;
    this.nextNoteTime = 0;
    
    // ハイハット用のノイズバッファを事前生成
    this._createNoiseBuffer();
  }

  _createNoiseBuffer() {
    const bufferSize = this.ctx.sampleRate * 0.1; // 0.1秒
    this.noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
  }

  /**
   * ユーザーアクション時にAudioContextを再開する
   */
  resume() {
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  /**
   * マスターボリュームを設定する（0〜1）
   * @param {number} value - 0.0（無音）〜 1.0（最大）
   */
  setVolume(value) {
    this.masterGain.gain.value = Math.max(0, Math.min(1, value));
  }

  /**
   * 現在のマスターボリュームを取得する
   * @returns {number} 0.0〜1.0
   */
  getVolume() {
    return this.masterGain.gain.value;
  }

  // ─────────────────────────────────────────────
  // SE (効果音)
  // ─────────────────────────────────────────────

  playJump() {
    this.resume();
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    // ピッチが急上昇
    osc.frequency.setValueAtTime(300, t);
    osc.frequency.exponentialRampToValueAtTime(600, t + 0.1);

    // 音量エンベロープ
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(0.5, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.01, t + 0.15);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(t);
    osc.stop(t + 0.2);
  }

  playFlip() {
    this.resume();
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    // ピッチが急降下（重力が落ちる感じ）
    osc.frequency.setValueAtTime(800, t);
    osc.frequency.exponentialRampToValueAtTime(100, t + 0.2);

    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(0.6, t + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.01, t + 0.3);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(t);
    osc.stop(t + 0.4);
  }

  playExplosion() {
    this.resume();
    const t = this.ctx.currentTime;
    // ノイズを生成するためにオーディオバッファを使用
    const bufferSize = this.ctx.sampleRate * 0.5; // 0.5秒
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    // ローパスフィルタでこもった爆発音にする
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1000, t);
    filter.frequency.exponentialRampToValueAtTime(100, t + 0.5);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.8, t);
    gain.gain.exponentialRampToValueAtTime(0.01, t + 0.5);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    noise.start(t);
  }

  playClear() {
    this.resume();
    // 明るいアルペジオ（C -> E -> G -> C）
    const notes = [523.25, 659.25, 783.99, 1046.50];
    const t = this.ctx.currentTime;

    notes.forEach((freq, index) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'square';
      osc.frequency.value = freq;

      const startTime = t + index * 0.1;
      gain.gain.setValueAtTime(0, startTime);
      gain.gain.linearRampToValueAtTime(0.3, startTime + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.01, startTime + 0.3);

      osc.connect(gain);
      gain.connect(this.masterGain);

      osc.start(startTime);
      osc.stop(startTime + 0.4);
    });
  }

  // ─────────────────────────────────────────────
  // BGM シーケンサー (サイバーパンク・テクノ)
  // ─────────────────────────────────────────────

  startBGM(stageNumber = 1) {
    this.resume();
    // 同じステージの曲が再生中なら何もしない
    if (this.isPlayingBGM && this.currentStageBGM === stageNumber) return;
    
    // 違うステージの曲が鳴っていたら止める
    this.stopBGM();

    this.isPlayingBGM = true;
    this.currentStageBGM = stageNumber;
    
    // ステージによってテンポ(BPM)と激しさを変える
    if (stageNumber === 1) this.tempo = 130; // Electro (STAGE 1)
    if (stageNumber === 2) this.tempo = 145; // High-Energy Trance (STAGE 2)
    if (stageNumber === 3) this.tempo = 170; // Hard Drum & Bass (STAGE 3)

    this.stepTime = 60 / this.tempo / 4;
    this.currentStep = 0;
    this.nextNoteTime = this.ctx.currentTime + 0.1;

    // 定期的にスケジュール関数を呼ぶ（25ms間隔）
    this.bgmTimer = setInterval(() => this._scheduleBGM(), 25);
  }

  stopBGM() {
    this.isPlayingBGM = false;
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  _scheduleBGM() {
    // Lookahead (0.1秒先までスケジュール)
    while (this.nextNoteTime < this.ctx.currentTime + 0.1) {
      this._playStep(this.currentStep, this.nextNoteTime);
      this._advanceNote();
    }
  }

  _advanceNote() {
    this.nextNoteTime += this.stepTime;
    this.currentStep++;
    if (this.currentStep >= 256) {
      // 最初の8小節（ビルドアップ）を飛ばして、メロディが鳴っている9小節目(step 128)にループする
      this.currentStep = 128; 
    }
  }

  _playStep(step, time) {
    const bar = Math.floor(step / 16); // 現在の小節 (0-15)
    const stepInBar = step % 16;       // 小節内のステップ (0-15)

    // ループのつなぎ目（ビルドアップ完了時、およびループ時）でクラッシュシンバルを鳴らし、勢いを維持する
    if (step === 128) {
      this._playCrash(time);
    }

    if (this.currentStageBGM === 1) {
      this._playStage1(bar, stepInBar, time);
    } else if (this.currentStageBGM === 2) {
      this._playStage2(bar, stepInBar, time);
    } else {
      this._playStage3(bar, stepInBar, time);
    }
  }

  // --- STAGE 1: CYBER CITY (Synthwave) ---
  _playStage1(bar, step, time) {
    // キック: 4つ打ち
    if (step % 4 === 0) this._playKick(time);
    
    // スネア: 4小節目(bar 4)から追加
    if (bar >= 4 && (step === 4 || step === 12)) this._playSnare(time);
    
    // ハット: 4小節目から裏打ち、8小節目からは16分
    if (bar >= 4 && bar < 8 && step % 4 === 2) this._playHat(time, false);
    if (bar >= 8 && step % 2 === 0) this._playHat(time, step % 4 !== 2);

    // ベース: C -> Ab -> F -> G (4小節ループ)
    const roots = [36, 32, 29, 31];
    const root = roots[bar % 4];
    // 8分音符の連打
    if (step % 2 === 0) this._playBass(this._midiToFreq(root), time, 0.15);

    // メロディ: 後半8小節(bar 8〜15)
    if (bar >= 8) {
      const p1 = [0, 7, 3, 10, 0, 7, 3, 12];
      const p2 = [0, 7, 12, 10, 15, 12, 10, 7];
      const pattern = bar < 12 ? p1 : p2;
      if (step % 2 === 0) {
        const note = pattern[(step / 2) % 8];
        this._playSynth(this._midiToFreq(root + 24 + note), time, 0.15);
      }
    }
  }

  // --- STAGE 2: SPACE STATION (High-Energy Trance) ---
  _playStage2(bar, step, time) {
    // キック: 強烈な4つ打ち
    if (step % 4 === 0) this._playKick(time);
    
    // スネア: 2拍目と4拍目
    if (bar >= 2 && (step === 4 || step === 12)) this._playSnare(time);
    
    // ハット: 疾走感を出す裏打ち＋16分
    if (step % 4 === 2) this._playHat(time, false); // オープン
    if (bar >= 4 && step % 4 !== 2 && step % 2 === 0) this._playHat(time, true); // クローズド

    // ベース: トランス風のローリングベース（キックの裏で連打）
    const roots = [45, 45, 43, 41]; // A -> A -> G -> F
    const root = roots[bar % 4];
    // 16分音符の裏（1, 2, 3）で鳴らして疾走感を出す
    if (step % 4 !== 0) {
      this._playBass(this._midiToFreq(root), time, 0.1); 
    }

    // メロディ: アグレッシブなアルペジオ
    if (bar >= 6) {
      const p1 = [0, 7, 12, 7, 0, 7, 12, 7];
      const p2 = [0, 3, 7, 12, 15, 12, 7, 3];
      const pattern = bar < 10 ? p1 : p2;
      
      // 16分で細かく刻む
      if (bar >= 12 || step % 2 === 0) {
        const note = pattern[step % 8];
        const octave = bar >= 12 ? 36 : 24; // 終盤はさらにオクターブを上げる
        this._playSynth(this._midiToFreq(root + octave + note), time, 0.1); 
      }
    }
  }

  // --- STAGE 3: CYBER SPACE (Hard Drum & Bass) ---
  _playStage3(bar, step, time) {
    // キック: D&Bパターン (より激しく複雑に)
    if ([0, 10, 11, 14].includes(step)) this._playKick(time);
    
    // スネア: 2拍目・4拍目
    if (bar >= 2 && (step === 4 || step === 12)) this._playSnare(time);
    // ゴーストノート(スネアの代わりにハット)
    if (bar >= 4 && [7, 9].includes(step)) this._playHat(time, true);
    
    // ハット: 常にチキチキ
    if (step % 2 === 0) this._playHat(time, true);

    // ベース: E マイナー
    const roots = [40, 40, 40, 43];
    const root = roots[bar % 4];
    // ドラムンベース特有のウネウネしたベースライン
    if ([0, 3, 6, 8, 11, 13].includes(step)) {
      this._playBass(this._midiToFreq(root), time, 0.15);
    }

    // メロディ: 高速アルペジオ
    if (bar >= 8) {
      const p1 = [0, 3, 7, 0, 10, 7, 3, 0, 12, 0, 7, 0, 3, 0, 7, 0];
      const note = p1[step];
      const octave = bar >= 12 ? 36 : 24; // 最後4小節はさらに1オクターブ上
      this._playSynth(this._midiToFreq(root + octave + note), time, 0.1);
    }
  }

  _midiToFreq(midi) {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  // --- 楽器のシンセサイザー実装 ---

  _playCrash(t) {
    if (!this.noiseBuffer) return;
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    
    // ハイパスフィルタでシャン！というシンバル音を作る
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 3000;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.4, t);
    gain.gain.exponentialRampToValueAtTime(0.01, t + 1.5); // 長い余韻

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    noise.start(t);
  }

  _playKick(t) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    
    // ピッチ・エンベロープ（ドン！というアタック）
    osc.frequency.setValueAtTime(150, t);
    osc.frequency.exponentialRampToValueAtTime(0.01, t + 0.1);

    gain.gain.setValueAtTime(0.6, t);
    gain.gain.exponentialRampToValueAtTime(0.01, t + 0.1);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.1);
  }

  _playSnare(t) {
    // 胴鳴り（オシレーター）
    const osc = this.ctx.createOscillator();
    const oscGain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(250, t);
    osc.frequency.exponentialRampToValueAtTime(0.01, t + 0.2);
    oscGain.gain.setValueAtTime(0.5, t);
    oscGain.gain.exponentialRampToValueAtTime(0.01, t + 0.2);
    osc.connect(oscGain);
    oscGain.connect(this.masterGain);

    // スナッピー（ノイズ）
    if (this.noiseBuffer) {
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const noiseFilter = this.ctx.createBiquadFilter();
      noiseFilter.type = 'highpass';
      noiseFilter.frequency.value = 2000;
      const noiseGain = this.ctx.createGain();
      noiseGain.gain.setValueAtTime(0.4, t);
      noiseGain.gain.exponentialRampToValueAtTime(0.01, t + 0.25);
      
      noise.connect(noiseFilter);
      noiseFilter.connect(noiseGain);
      noiseGain.connect(this.masterGain);
      noise.start(t);
    }

    osc.start(t);
    osc.stop(t + 0.2);
  }

  _playHat(t, isClosed = true) {
    if (!this.noiseBuffer) return;
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    
    // ハイパスフィルタで金属的な音にする
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 8000;

    const gain = this.ctx.createGain();
    const decay = isClosed ? 0.05 : 0.15; // 閉じたハットは短く、開いたハットは少し長く
    gain.gain.setValueAtTime(0.15, t);
    gain.gain.exponentialRampToValueAtTime(0.01, t + decay);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    noise.start(t);
  }

  _playBass(freq, t, dur = 0.15) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();

    osc.type = 'sawtooth';
    osc.frequency.value = freq;

    // ローパスフィルタのエンベロープ
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1000, t);
    filter.frequency.exponentialRampToValueAtTime(100, t + dur);

    gain.gain.setValueAtTime(0.3, t);
    gain.gain.exponentialRampToValueAtTime(0.01, t + dur);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + dur);
  }

  _playSynth(freq, t, dur = 0.15) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    
    osc.type = 'square';
    osc.frequency.value = freq;

    gain.gain.setValueAtTime(0.05, t);
    gain.gain.linearRampToValueAtTime(0, t + dur); // 短く切る

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + dur);
  }
}
