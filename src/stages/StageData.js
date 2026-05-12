export const StageData = {
  1: {
    name: "CYBER CITY",
    start: { x: -10, y: -2 },
    goal: { x: 100, y: 0, width: 2, height: 4 },
    platforms: [
      // スタート地点
      { x: -5, y: -4, w: 15, h: 1, color: 0xff00aa }, 
      
      // ジャンプ練習（幅を狭く、隙間を広く）
      { x: 10, y: -2, w: 4, h: 1, color: 0x00ffff },
      { x: 18, y: 0, w: 4, h: 1, color: 0x00ffff },
      { x: 26, y: -2, w: 4, h: 1, color: 0x00ffff },
      
      // ダッシュパッド体験エリア（大きな穴 — ダッシュなしでは飛び越えられない）
      { x: 34, y: -2, w: 6, h: 1, color: 0x00ffff },
      // ↑ここにダッシュパッドを配置。ジャンプ+ダッシュで大穴を越える
      { x: 55, y: -2, w: 6, h: 1, color: 0x00ffff },
      
      // 自動重力反転体験（天井に着地する必須セクション）
      // ↓ここに自動反転ゾーンを配置。反転後に天井足場に着地
      { x: 70, y: 5, w: 12, h: 1, color: 0xaa44ff },
      
      // 天井から床に戻る（手動反転で戻る）
      { x: 86, y: -2, w: 6, h: 1, color: 0x00ffff },
      
      // ゴール足場
      { x: 98, y: -2, w: 10, h: 1, color: 0x00ff66 },
    ],
    hazards: [
      { x: 72, y: -3.5, w: 2, h: 1 },
    ],
    zones: [
      // ダッシュパッド体験: この大穴はダッシュなしでは越えられない
      { x: 36, y: -1, w: 3, h: 2, type: 'dash', forceX: 25 },
      // 自動重力反転体験: 床が途切れた先に反転ゾーン → 天井に着地が必須
      { x: 60, y: 0, w: 4, h: 14, type: 'gravity', forceScale: -1 },
    ]
  },
  2: {
    name: "SPACE STATION",
    start: { x: -10, y: -2 },
    goal: { x: 150, y: 6, width: 2, height: 4 },
    platforms: [
      { x: -5, y: -4, w: 12, h: 1, color: 0x00aaff },
      
      // 動く足場セクション
      { x: 12, y: -4, w: 4, h: 1, color: 0x00aaff, move: { dx: 0, dy: 6, speed: 2 } },
      { x: 22, y: 4, w: 6, h: 1, color: 0x00aaff },

      // ダッシュ必須: 動く足場→ダッシュで大ジャンプ→遠くの足場へ
      { x: 30, y: 4, w: 4, h: 1, color: 0x00aaff },
      // ↑ここにダッシュパッドを配置
      { x: 52, y: 2, w: 6, h: 1, color: 0x00aaff },
      
      // レーザー通路（天井と床の間）
      { x: 65, y: -4, w: 20, h: 1, color: 0x00aaff },
      { x: 65, y: 4, w: 20, h: 1, color: 0x00aaff },
      
      // 自動反転必須通路: 通路の途中に自動反転ゾーン → 天井に移らないとレーザーに当たる
      // （反転ゾーンの先にはレーザーが床側にしかない）
      
      // リフトで長距離移動
      { x: 85, y: -2, w: 4, h: 1, color: 0x00aaff, move: { dx: 15, dy: 0, speed: 1.2 } },
      
      // アスレチック地帯（自動反転が連続で来る）
      { x: 110, y: -4, w: 8, h: 1, color: 0x00aaff },
      // ↑ここに自動反転ゾーン → 天井へ
      { x: 120, y: 6, w: 6, h: 1, color: 0x00aaff },
      // ↑ここに自動反転ゾーン → 床へ戻る
      { x: 130, y: -2, w: 6, h: 1, color: 0x00aaff },
      
      // ゴールへのエレベーター
      { x: 140, y: 0, w: 4, h: 1, color: 0x00aaff, move: { dx: 0, dy: 5, speed: 2 } },
      { x: 148, y: 4, w: 12, h: 1, color: 0x00ff66 }
    ],
    hazards: [
      // レーザー通路内
      { x: 58, y: 0, w: 1, h: 8, interval: 1.5, offset: 0 },
      { x: 65, y: 0, w: 1, h: 8, interval: 1.5, offset: 0.75 },
      { x: 72, y: 0, w: 1, h: 8, interval: 1.5, offset: 1.5 },
      
      // アスレチック地帯の妨害トゲ
      { x: 115, y: 0, w: 2, h: 2 },
      { x: 125, y: 0, w: 2, h: 2 },
    ],
    zones: [
      // ダッシュ必須: 天井から大ジャンプで遠くの足場へ飛ぶ
      { x: 31, y: 5, w: 3, h: 2, type: 'dash', forceX: 30 },
      
      // レーザー通路内の自動反転: 天井に移ってレーザーを回避
      { x: 62, y: 0, w: 3, h: 8, type: 'gravity', forceScale: -1 },
      
      // アスレチック地帯の連続自動反転
      { x: 114, y: 0, w: 4, h: 14, type: 'gravity', forceScale: -1 },
      { x: 126, y: 0, w: 4, h: 14, type: 'gravity', forceScale: 1 },
    ]
  },
  3: {
    name: "CYBER SPACE",
    start: { x: -10, y: -2 },
    goal: { x: 200, y: 0, width: 2, height: 4 },
    platforms: [
      { x: -5, y: -4, w: 12, h: 1, color: 0x00ff00 },
      
      // ダッシュ＆自動反転コンボ: ダッシュで飛び出し→反転で天井へ
      { x: 5, y: -4, w: 4, h: 1, color: 0x00ff00 },
      // ↓ 大穴（ダッシュ+反転なしでは到達不可能）
      { x: 30, y: 6, w: 15, h: 1, color: 0x00ff00 },
      
      // 天井ダッシュ→反転で床へ
      { x: 60, y: -6, w: 15, h: 1, color: 0x00ff00 },
      
      // 細かい足場ジャンプ地帯
      { x: 85, y: -2, w: 2, h: 1, color: 0x00ff00 },
      { x: 95, y: 2, w: 2, h: 1, color: 0x00ff00 },
      { x: 105, y: 6, w: 2, h: 1, color: 0x00ff00 },
      
      // 動く壁（手動反転で超える）
      { x: 120, y: 0, w: 6, h: 1, color: 0x00ff00 },
      { x: 135, y: 8, w: 6, h: 1, color: 0x00ff00 },
      { x: 150, y: -8, w: 6, h: 1, color: 0x00ff00 },
      
      // ダッシュ必須の最終ストレート（大穴の先にゴール）
      { x: 165, y: 0, w: 8, h: 1, color: 0x00ff00 },
      // ↓ ダッシュなしでは越えられない大穴
      { x: 196, y: -2, w: 12, h: 1, color: 0x00ff66 }
    ],
    hazards: [
      // コンボ地帯の妨害トゲ
      { x: 18, y: 6, w: 4, h: 1 },
      { x: 45, y: -6, w: 4, h: 1 },
      
      // 後半のレーザー地帯
      // interval:1.2でON/OFFを長めに、offset均等割りで「全部同時点灯」を防止
      // → 常にどこか1本は消えている状態を保証
      { x: 178, y: 0, w: 1, h: 10, interval: 1.2, offset: 0.0 },
      { x: 185, y: 0, w: 1, h: 10, interval: 1.2, offset: 0.4 },
      { x: 192, y: 0, w: 1, h: 10, interval: 1.2, offset: 0.8 },
    ],
    zones: [
      // --- ダッシュ＆反転コンボ (必須) ---
      // 1. ダッシュで大穴を飛び越える（足場端にダッシュパッド）
      { x: 6, y: -3, w: 3, h: 2, type: 'dash', forceX: 30 },
      // 2. 空中の強制重力反転（通過必須 — これがないと天井に着けない）
      { x: 18, y: 0, w: 6, h: 14, type: 'gravity', forceScale: -1 },
      
      // 3. 天井に着地後、ダッシュで床側の足場まで飛ぶ
      { x: 34, y: 5, w: 3, h: 2, type: 'dash', forceX: 30 },
      // 4. 空中の強制重力反転（床へ戻る）
      { x: 48, y: 0, w: 6, h: 14, type: 'gravity', forceScale: 1 },
      // ---------------------------------
      
      // 最終ストレートのダッシュパッド（レーザー地帯を突破してゴールまで届く）
      { x: 167, y: 1, w: 4, h: 2, type: 'dash', forceX: 35 },
    ]
  }
};
