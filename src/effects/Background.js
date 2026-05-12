import * as THREE from 'three';

export default class Background {
  constructor(scene) {
    this.scene = scene;
    this.layers = [];
    this.meshGroups = [];

    // 光る窓のテクスチャを複数パターン動的に生成
    this.windowTextures = this._createWindowTextures();

    // 背景レイヤー1: 遠景のサイバーグリッド（静止、または非常にゆっくり）
    const gridGeo = new THREE.GridHelper(200, 40, 0x6600cc, 0x1a0033);
    gridGeo.rotation.x = Math.PI / 2;
    gridGeo.position.z = -30; // 奥に配置
    this.scene.add(gridGeo);
    this.layers.push({ mesh: gridGeo, parallaxFactor: 0.05 });
    this.meshGroups.push(gridGeo);

    // 下向き（通常の床の下）に広がるビル群（街並み）
    this._createSkyline(-20, 1);
    
    // 上向き（天井の上）に広がるビル群
    this._createSkyline(20, -1);
  }

  /**
   * 複数のカラーパターンの窓テクスチャを生成する
   */
  _createWindowTextures() {
    const textures = [];
    
    // パターン1: シアン基調（少し落ち着いた色）
    textures.push(this._generateTextureCanvas('#0088cc', '#00aabb'));
    
    // パターン2: パープル・マゼンタ基調
    textures.push(this._generateTextureCanvas('#6600aa', '#aa00aa'));
    
    // パターン3: オレンジ・イエロー基調（アクセント）
    textures.push(this._generateTextureCanvas('#aa5500', '#aaaa00'));

    // パターン4: ほぼ消灯している暗いビル
    textures.push(this._generateTextureCanvas('#223344', '#334455', 0.9));

    return textures;
  }

  /**
   * 指定した色でキャンバスを使ってビルの窓用テクスチャを生成する
   */
  _generateTextureCanvas(color1, color2, offProbability = 0.8) {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');

    // ベース色（真っ暗なビル壁面）
    ctx.fillStyle = '#020205';
    ctx.fillRect(0, 0, 128, 128);

    // 窓の描画（少し小さくして密度を下げる）
    const rows = 10;
    const cols = 10;
    const padding = 2;
    const w = (128 / cols) - padding * 2;
    const h = (128 / rows) - padding * 2;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        // 消灯確率を高めにしてチカチカを抑える
        if (Math.random() < offProbability) continue;

        const rand = Math.random();
        if (rand < 0.5) {
          ctx.fillStyle = color1;
        } else if (rand < 0.9) {
          ctx.fillStyle = color2;
        } else {
          ctx.fillStyle = '#ffffff'; // たまに白い明かり
        }

        const x = c * (w + padding * 2) + padding;
        const y = r * (h + padding * 2) + padding;
        ctx.fillRect(x, y, w, h);
      }
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.magFilter = THREE.NearestFilter;
    return texture;
  }

  /**
   * 連続したビル群（スカイライン）を生成する
   * @param {number} yBase ビル群の基準となるY座標
   * @param {number} dir 1なら上方向、-1なら下方向にビルが伸びる
   */
  _createSkyline(yBase, dir) {
    // 遠景（奥）と中景（手前）の2レイヤー
    for (let layer = 0; layer < 2; layer++) {
      const zOffset = layer === 0 ? -25 : -15; 
      const parallax = layer === 0 ? 0.08 : 0.2;
      // 透明度を上げて透け感を減らす
      const opacity = layer === 0 ? 0.8 : 1.0;
      
      const layerGroup = new THREE.Group();
      
      // ビルのマテリアルをテクスチャごとに用意
      const bldgMaterials = this.windowTextures.map(tex => {
        return new THREE.MeshBasicMaterial({
          color: 0xffffff,
          map: tex,
          transparent: true,
          opacity: opacity,
        });
      });
      
      // 左端から右端に向かって順にビルを配置し、不自然な重なり（交差）を防ぐ
      let currentX = -120;
      while (currentX < 120) {
        // 適度に隙間を開ける
        if (Math.random() > 0.6) {
          currentX += Math.random() * 4 + 2; // 隙間の幅
          continue;
        }
        
        const bldgGroup = new THREE.Group();
        
        // ランダムにマテリアル（窓の配色）を選択
        const bldgMat = bldgMaterials[Math.floor(Math.random() * bldgMaterials.length)];
        
        const w = Math.random() * 4 + 3;
        // 手前は低め、奥は高め
        const h = layer === 0 ? (Math.random() * 20 + 15) : (Math.random() * 12 + 6);
        
        // 1. メインボディ
        const mainGeo = new THREE.BoxGeometry(w, h, w);
        // ビルのサイズに合わせて窓の繰り返し数を調整
        const uvs = mainGeo.attributes.uv;
        for (let j = 0; j < uvs.count; j++) {
           uvs.setX(j, uvs.getX(j) * (w / 2));
           uvs.setY(j, uvs.getY(j) * (h / 2));
        }
        const mainMesh = new THREE.Mesh(mainGeo, bldgMat);
        mainMesh.position.y = (h / 2) * dir;
        bldgGroup.add(mainMesh);
        
        // 2. 屋上の段差（高層ビルらしさ）
        if (Math.random() > 0.4) {
          const topW = w * 0.6;
          const topH = Math.random() * 5 + 2;
          const topGeo = new THREE.BoxGeometry(topW, topH, topW);
          const topUvs = topGeo.attributes.uv;
          for (let j = 0; j < topUvs.count; j++) {
             topUvs.setX(j, topUvs.getX(j) * (topW / 2));
             topUvs.setY(j, topUvs.getY(j) * (topH / 2));
          }
          const topMesh = new THREE.Mesh(topGeo, bldgMat);
          topMesh.position.y = (h + topH / 2) * dir;
          bldgGroup.add(topMesh);
        }
        
        // ビルの中心X座標
        const x = currentX + (w / 2);
        
        // Zの乱数ブレを無くし、レイヤーごとに同じ奥行きに固定（不自然な交差を防ぐ）
        bldgGroup.position.set(x, yBase, zOffset);
        layerGroup.add(bldgGroup);
        
        // 次のビルは現在のビルの右端にぴったりくっつくか、ループで隙間が空く
        currentX += w;
      }
      
      this.scene.add(layerGroup);
      this.layers.push({ mesh: layerGroup, parallaxFactor: parallax });
      this.meshGroups.push(layerGroup);
    }
  }

  update(dt, camera) {
    const camX = camera.position.x;
    for (const layer of this.layers) {
      layer.mesh.position.x = camX * layer.parallaxFactor;
    }
  }

  destroy() {
    for (const group of this.meshGroups) {
      this.scene.remove(group);
      
      // GridHelperなどの単一メッシュの場合
      if (group.geometry) group.geometry.dispose();
      if (group.material) group.material.dispose();
      
      // レイヤー内のビルを破棄
      if (group.children) {
        group.children.forEach(bldg => {
          if (bldg.geometry) bldg.geometry.dispose();
          if (bldg.material) bldg.material.dispose();
          // 以前の実装のようにGroupが混ざっていた場合のフォールバック
          if (bldg.children) {
            bldg.children.forEach(child => {
              if (child.geometry) child.geometry.dispose();
              if (child.material) child.material.dispose();
            });
          }
        });
      }
    }
    this.layers = [];
    this.meshGroups = [];
  }
}
