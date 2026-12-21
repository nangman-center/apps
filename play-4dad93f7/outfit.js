/*! Nango Night Crossing | Copyright (c) 2026 NANGMAN. All rights reserved. | Build NNC-3.5-20261221-08b2bd06 | No copying or redistribution without written permission. */
/* Nango Night Crossing v3.3: shop goods and outfit art (all drawn by code, looks only: no effect on speed, hit area or score) */
(function (global) {
  'use strict';

  // [code, id, kind, price, names en|ko|ja|es|pt|id|vi]. The code is sent to the ranking: never change or reuse one.
  const ROWS = [
    ['01', 'cap', 'hat', 40, 'Street Cap|거리 모자|ストリートキャップ|Gorra urbana|Boné de rua|Topi jalanan|Mũ đường phố'],
    ['02', 'beanie', 'hat', 80, 'Snow Beanie|털모자|ニット帽|Gorro de nieve|Gorro de neve|Kupluk salju|Mũ len tuyết'],
    ['03', 'party', 'hat', 120, 'Party Cone|고깔모자|パーティー帽|Gorro de fiesta|Chapéu de festa|Topi pesta|Mũ tiệc'],
    ['09', 'chef', 'hat', 140, 'Chef Hat|요리사 모자|コック帽|Gorro de chef|Chapéu de chef|Topi koki|Mũ đầu bếp'],
    ['04', 'straw', 'hat', 160, 'Beach Straw|밀짚모자|麦わら帽子|Sombrero de paja|Chapéu de palha|Topi jerami|Mũ rơm'],
    ['0a', 'helmet', 'hat', 180, 'Hard Hat|안전모|ヘルメット|Casco de obra|Capacete de obra|Helm proyek|Mũ bảo hộ'],
    ['0b', 'bunny', 'hat', 220, 'Bunny Band|토끼귀 머리띠|うさ耳バンド|Diadema conejo|Tiara de coelho|Bando kelinci|Băng đô tai thỏ'],
    ['0c', 'flowers', 'hat', 260, 'Flower Crown|꽃 화관|花かんむり|Corona de flores|Coroa de flores|Mahkota bunga|Vòng hoa'],
    ['06', 'headset', 'hat', 300, 'Neon Headset|헤드폰|ネオンヘッドホン|Auriculares neón|Fone neon|Headset neon|Tai nghe neon'],
    ['0d', 'wizard', 'hat', 350, 'Wizard Hat|마법사 모자|魔法使いの帽子|Sombrero de mago|Chapéu de mago|Topi penyihir|Mũ phù thủy'],
    ['0e', 'explorer', 'hat', 360, 'Explorer Hat|탐험가 모자|探検家の帽子|Gorro explorador|Chapéu explorador|Topi penjelajah|Mũ thám hiểm'],
    ['07', 'santa', 'hat', 400, 'Santa Hat|산타 모자|サンタ帽|Gorro navideño|Gorro de Natal|Topi Santa|Mũ ông già Noel'],
    ['0f', 'gat', 'hat', 500, 'Korean Gat|갓|韓国の帽子カッ|Gat coreano|Gat coreano|Gat Korea|Mũ gat Hàn Quốc'],
    ['08', 'crown', 'hat', 800, 'Gold Crown|금 왕관|金の王冠|Corona de oro|Coroa de ouro|Mahkota emas|Vương miện vàng'],

    ['0g', 'round', 'face', 90, 'Round Glasses|동그란 안경|丸メガネ|Gafas redondas|Óculos redondos|Kacamata bulat|Kính tròn'],
    ['0h', 'bowtie', 'face', 110, 'Bow Tie|나비넥타이|蝶ネクタイ|Pajarita|Gravata-borboleta|Dasi kupu-kupu|Nơ cổ'],
    ['0i', 'bandana', 'face', 130, 'Neck Bandana|두건|バンダナ|Bandana|Bandana|Bandana leher|Khăn cổ'],
    ['0j', 'goggles', 'face', 150, 'Swim Goggles|물안경|ゴーグル|Gafas de nadar|Óculos de natação|Kacamata renang|Kính bơi'],
    ['0k', 'heartg', 'face', 160, 'Heart Glasses|하트 안경|ハートメガネ|Gafas corazón|Óculos coração|Kacamata hati|Kính trái tim'],
    ['0l', 'scarf', 'face', 170, 'Warm Scarf|목도리|マフラー|Bufanda|Cachecol|Syal hangat|Khăn quàng'],
    ['0m', 'starg', 'face', 200, 'Star Glasses|별 안경|スターメガネ|Gafas estrella|Óculos estrela|Kacamata bintang|Kính ngôi sao'],
    ['05', 'shades', 'face', 220, 'Cool Shades|선글라스|サングラス|Gafas de sol|Óculos escuros|Kacamata hitam|Kính râm'],

    ['0n', 'pink', 'body', 150, 'Pink Hoodie|분홍 후드|ピンクパーカー|Sudadera rosa|Moletom rosa|Hoodie merah muda|Hoodie hồng'],
    ['0o', 'sky', 'body', 150, 'Sky Hoodie|하늘 후드|空色パーカー|Sudadera celeste|Moletom azul-claro|Hoodie biru langit|Hoodie xanh trời'],
    ['0p', 'green', 'body', 150, 'Green Hoodie|초록 후드|グリーンパーカー|Sudadera verde|Moletom verde|Hoodie hijau|Hoodie xanh lá'],
    ['0q', 'purple', 'body', 150, 'Purple Hoodie|보라 후드|パープルパーカー|Sudadera morada|Moletom roxo|Hoodie ungu|Hoodie tím'],
    // v3.4: full drawings by Astra (T20261220-052, checked against the official Nango guide)
    ['1c', 'raincoat', 'body', 240, 'Yellow Raincoat|노란 비옷|黄色いレインコート|Impermeable amarillo|Capa de chuva amarela|Jas hujan kuning|Áo mưa vàng'],
    ['1d', 'tracksuit', 'body', 260, 'Red Tracksuit|빨간 운동복|赤いジャージ|Chándal rojo|Agasalho vermelho|Baju olahraga merah|Đồ thể thao đỏ'],
    ['1e', 'santasuit', 'body', 450, 'Santa Suit|산타 옷|サンタ服|Traje de Santa|Roupa de Papai Noel|Baju Santa|Bộ đồ ông già Noel'],
    ['1f', 'tiger', 'body', 600, 'Tiger Pajamas|호랑이 잠옷|トラのパジャマ|Pijama de tigre|Pijama de tigre|Piyama harimau|Đồ ngủ hổ'],
    ['1g', 'hanbok', 'body', 700, 'Hanbok|한복|韓服（ハンボク）|Hanbok|Hanbok|Hanbok|Hanbok'],
    ['1h', 'space', 'body', 900, 'Space Suit|우주복|宇宙服|Traje espacial|Traje espacial|Baju antariksa|Bộ đồ phi hành gia'],

    ['0r', 'pack', 'hold', 180, 'Backpack|책가방|リュック|Mochila|Mochila|Ransel|Ba lô'],
    ['0s', 'balloon', 'hold', 200, 'Balloon|풍선|風船|Globo|Balão|Balon|Bóng bay'],
    ['0t', 'candy', 'hold', 220, 'Cotton Candy|솜사탕|わたあめ|Algodón de azúcar|Algodão-doce|Permen kapas|Kẹo bông'],
    ['0u', 'tteok', 'hold', 240, 'Tteokbokki Cup|떡볶이 컵|トッポッキカップ|Vaso de tteokbokki|Copo de tteokbokki|Cup tteokbokki|Cốc tteokbokki'],
    ['0v', 'lantern', 'hold', 300, 'Market Lantern|야시장 등불|夜市ランタン|Farol del mercado|Lanterna da feira|Lampion pasar|Đèn lồng chợ đêm'],
    ['0w', 'guitar', 'hold', 350, 'Guitar|기타|ギター|Guitarra|Violão|Gitar|Đàn ghi-ta'],
    ['0x', 'wings', 'hold', 700, 'Angel Wings|천사 날개|天使の羽|Alas de ángel|Asas de anjo|Sayap malaikat|Cánh thiên thần'],
    ['0y', 'rocket', 'hold', 800, 'Rocket Pack|로켓 가방|ロケットパック|Mochila cohete|Mochila foguete|Ransel roket|Ba lô tên lửa'],

    ['10', 'hearts', 'trail', 100, 'Heart Steps|하트 발자국|ハートの足あと|Rastro corazones|Rastro corações|Jejak hati|Vệt trái tim'],
    ['14', 'paws', 'trail', 120, 'Paw Steps|발바닥 발자국|肉球の足あと|Rastro de patitas|Rastro de patinhas|Jejak cakar|Vệt chân mèo'],
    ['15', 'petals', 'trail', 160, 'Petal Steps|꽃잎 발자국|花びらの足あと|Rastro de pétalos|Rastro de pétalas|Jejak kelopak|Vệt cánh hoa'],
    ['11', 'bubbles', 'trail', 180, 'Bubble Steps|물방울 발자국|あわの足あと|Rastro burbujas|Rastro bolhas|Jejak gelembung|Vệt bong bóng'],
    ['16', 'snow', 'trail', 200, 'Snow Steps|눈송이 발자국|雪の足あと|Rastro de nieve|Rastro de neve|Jejak salju|Vệt bông tuyết'],
    ['17', 'notes', 'trail', 240, 'Music Steps|음표 발자국|音符の足あと|Rastro musical|Rastro musical|Jejak nada|Vệt nốt nhạc'],
    ['12', 'stars', 'trail', 300, 'Star Steps|별 발자국|星の足あと|Rastro estrellas|Rastro estrelas|Jejak bintang|Vệt ngôi sao'],
    ['18', 'fire', 'trail', 350, 'Fire Steps|불꽃 발자국|炎の足あと|Rastro de fuego|Rastro de fogo|Jejak api|Vệt lửa'],
    ['19', 'bolt', 'trail', 400, 'Lightning Steps|번개 발자국|稲妻の足あと|Rastro de rayos|Rastro de raios|Jejak petir|Vệt tia chớp'],
    ['1a', 'coins', 'trail', 500, 'Coin Sparkle|동전 반짝|コインきらり|Brillo de monedas|Brilho de moedas|Kilau koin|Xu lấp lánh'],
    ['13', 'rainbow', 'trail', 600, 'Rainbow Steps|무지개 발자국|虹の足あと|Rastro arcoíris|Rastro arco-íris|Jejak pelangi|Vệt cầu vồng'],
    ['1b', 'galaxy', 'trail', 900, 'Galaxy Steps|은하수 발자국|銀河の足あと|Rastro galaxia|Rastro galáxia|Jejak galaksi|Vệt ngân hà'],

    ['20', 'pop', 'sound', 60, 'Pop Jump|뿅 소리|ピョン音|Salto pop|Pulo pop|Lompat pop|Nhảy bóc'],
    ['21', 'bell', 'sound', 80, 'Bell Jump|방울 소리|すずの音|Salto campanilla|Pulo sininho|Lompat lonceng|Nhảy chuông'],
    ['22', 'drop', 'sound', 80, 'Water Jump|물방울 소리|しずくの音|Salto gota|Pulo gota|Lompat tetes air|Nhảy giọt nước'],
    ['23', 'piano', 'sound', 150, 'Piano Jump|피아노 소리|ピアノの音|Salto piano|Pulo piano|Lompat piano|Nhảy piano'],

    ['30', 'taglamp', 'tag', 100, 'Lantern Name|등불 이름표|ちょうちん名札|Nombre farol|Nome lanterna|Nama lampion|Tên đèn lồng'],
    ['31', 'tagflower', 'tag', 100, 'Flower Name|꽃 이름표|花の名札|Nombre flor|Nome flor|Nama bunga|Tên hoa'],
    ['32', 'tagstar', 'tag', 200, 'Star Name|별 이름표|星の名札|Nombre estrella|Nome estrela|Nama bintang|Tên ngôi sao'],
    ['33', 'tagbolt', 'tag', 250, 'Lightning Name|번개 이름표|稲妻の名札|Nombre rayo|Nome raio|Nama petir|Tên tia chớp'],
    ['34', 'tagrainbow', 'tag', 400, 'Rainbow Name|무지개 이름표|虹の名札|Nombre arcoíris|Nome arco-íris|Nama pelangi|Tên cầu vồng'],
    ['35', 'taggold', 'tag', 1000, 'Gold Name|금테 이름표|金ぶち名札|Nombre dorado|Nome dourado|Nama emas|Tên khung vàng'],

    ['40', 'chick', 'friend', 500, 'Chick|병아리|ひよこ|Pollito|Pintinho|Anak ayam|Gà con'],
    ['41', 'puppy', 'friend', 600, 'Puppy|강아지|子犬|Perrito|Cachorrinho|Anak anjing|Cún con'],
    ['42', 'ghost', 'friend', 700, 'Little Ghost|꼬마 유령|ちびおばけ|Fantasmita|Fantasminha|Hantu kecil|Ma nhỏ'],
    ['43', 'robot', 'friend', 800, 'Cleaning Robot|청소 로봇|おそうじロボ|Robot limpiador|Robô faxineiro|Robot pembersih|Robot dọn dẹp'],
    ['44', 'dragon', 'friend', 1200, 'Baby Dragon|아기 용|ベビードラゴン|Dragoncito|Dragãozinho|Naga kecil|Rồng con'],
    ['45', 'babynango', 'friend', 1500, 'Baby Nango|아기 낭고|ベビーナンゴ|Nango bebé|Nango bebê|Nango kecil|Nango nhí']
  ];
  const LANGS = ['en', 'ko', 'ja', 'es', 'pt', 'id', 'vi'];
  const BEFORE_V33 = ['cap', 'beanie', 'party', 'straw', 'shades', 'headset', 'santa', 'crown', 'hearts', 'bubbles', 'stars', 'rainbow'];
  const ITEMS = ROWS.map(function (r) {
    return { code: r[0], id: r[1], kind: r[2], price: r[3], names: r[4].split('|'), isNew: BEFORE_V33.indexOf(r[1]) < 0 };
  });
  const KINDS = ['hat', 'face', 'body', 'hold', 'trail', 'friend', 'sound', 'tag'];
  const KIND_ICONS = { hat: '🧢', face: '🕶️', body: '👕', hold: '🎒', trail: '👣', friend: '🐥', sound: '🔔', tag: '🏷️' };
  const SOUND_ICONS = { pop: '🎈', bell: '🔔', drop: '💧', piano: '🎹' };

  function find(id, kind) {
    return ITEMS.find(function (it) { return it.id === id && (!kind || it.kind === kind); }) || null;
  }
  function nameOf(it, lang) { return it.names[Math.max(0, LANGS.indexOf(lang))]; }

  // Outfit <-> ranking text: 'z' + two characters each for hat, face, body, hold, tag (the server keeps 16 characters)
  const SENT = ['hat', 'face', 'body', 'hold', 'tag'];
  function encode(worn) {
    return 'z' + SENT.map(function (k) { const it = find(worn[k], k); return it ? it.code : '00'; }).join('');
  }
  function decode(text) {
    const out = {};
    if (/^z[0-9a-z]{10}$/.test(text || '')) {
      SENT.forEach(function (k, i) {
        const code = text.substr(1 + i * 2, 2);
        const it = ITEMS.find(function (x) { return x.code === code && x.kind === k; });
        if (it) out[k] = it.id;
      });
    } else {
      const it = find(text); // records sent before v3.3 hold one hat id
      if (it && (it.kind === 'hat' || it.kind === 'face')) out[it.kind] = it.id;
    }
    return out;
  }

  // ---------- where things sit, in pixels of each official sprite ----------
  const P = {
    front: { w: 199, h: 256, cx: 89.5, top: 51, hw: 123, eyes: [[64, 112], [116, 112]], er: 18, neck: [89, 147], hand: [38, 203], back: [89, 168], side: 0,
      hood: [[84, 148], [66, 173], [114, 173], [36, 184], [142, 184], [71, 199], [110, 199]] },
    back: { w: 204, h: 256, cx: 88, top: 51, hw: 122, eyes: [], er: 0, neck: [88, 138], hand: [35, 196], back: [89, 166], side: 0,
      hood: [[86, 136], [90, 167], [45, 150], [33, 176], [140, 175], [87, 187]] },
    right: { w: 188, h: 256, cx: 113, top: 54, hw: 117, eyes: [[158, 112]], er: 16, neck: [112, 144], hand: [119, 202], back: [58, 162], side: 1,
      hood: [[99, 144], [122, 166], [116, 174], [117, 187], [90, 199], [145, 201]] },
    left: { w: 188, h: 256, cx: 75, top: 54, hw: 117, eyes: [[30, 112]], er: 16, neck: [76, 144], hand: [69, 202], back: [130, 162], side: -1,
      hood: [[87, 144], [65, 166], [70, 174], [69, 187], [96, 199], [41, 201]] },
    excited: { w: 239, h: 256, cx: 103, top: 54, hw: 167, eyes: [[49, 141], [112, 128]], er: 20, neck: [104, 196], hand: [26, 226], back: [112, 226], side: 0, bust: true,
      hood: [[146, 194], [69, 198], [70, 225], [133, 223], [46, 232], [164, 234]] },
    surprised: { w: 238, h: 256, cx: 102, top: 54, hw: 167, eyes: [[52, 135], [121, 132]], er: 24, neck: [103, 196], hand: [26, 226], back: [111, 226], side: 0, bust: true,
      hood: [[145, 194], [68, 198], [69, 225], [132, 223], [45, 232], [163, 234]] }
  };
  const HOODIES = { pink: [244, 114, 182], sky: [56, 189, 248], green: [52, 190, 110], purple: [150, 105, 240],
    // colour used only for the two close-up faces (home / result), which have no full drawing yet
    raincoat: [250, 204, 21], tracksuit: [220, 38, 38], santasuit: [200, 30, 45], tiger: [245, 140, 30], hanbok: [236, 72, 153], space: [203, 213, 225] };
  // full outfit drawings: file name, and the left margin + width of the original sprite inside each 204x256 file
  const FULL = { raincoat: 'raincoat', tracksuit: 'tracksuit', santasuit: 'santa', tiger: 'tiger', hanbok: 'hanbok', space: 'space' };
  const FULL_POSE = { front: ['front', 2, 199], back: ['back', 0, 204], right: ['side-right', 8, 188], left: ['side-left', 8, 188] };
  const fullArt = {};
  function fullSprite(body, pose) {
    if (!FULL[body] || !FULL_POSE[pose]) return null;
    if (!fullArt[body]) {
      fullArt[body] = {};
      Object.keys(FULL_POSE).forEach(function (ps) {
        const im = new Image();
        im.onload = function () {
          const f = FULL_POSE[ps];
          const cv = document.createElement('canvas');
          cv.width = f[2]; cv.height = 256;
          cv.getContext('2d').drawImage(im, f[1], 0, f[2], 256, 0, 0, f[2], 256);
          fullArt[body][ps] = cv;
          if (typeof global.NangoOutfit.onArt === 'function') global.NangoOutfit.onArt();
        };
        im.src = 'assets/outfits/' + FULL[body] + '-' + FULL_POSE[ps][0] + '.png';
      });
    }
    return fullArt[body][pose] || null;
  }
  // ---------- friends that follow behind: looks only, never touch cars or score ----------
  const FRIEND_FILE = { chick: 'chick', puppy: 'puppy', ghost: 'ghost', robot: 'robot', dragon: 'dragon', babynango: 'baby-nango' };
  const FRIEND_POSE = { front: 'front', back: 'back', left: 'side-left', right: 'side-right' };
  const friendArt = {};
  function friendImage(id, pose) {
    if (!FRIEND_FILE[id]) return null;
    if (!friendArt[id]) {
      friendArt[id] = {};
      Object.keys(FRIEND_POSE).forEach(function (ps) {
        const im = new Image();
        im.onload = function () { if (typeof global.NangoOutfit.onArt === 'function') global.NangoOutfit.onArt(); };
        im.src = 'assets/friends/' + FRIEND_FILE[id] + '-' + FRIEND_POSE[ps] + '.png';
        friendArt[id][ps] = im;
      });
    }
    return friendArt[id][pose] || friendArt[id].back;
  }
  /** Draws the friend with its feet at (x, footY); h = height. The robot drawing is small in its file, so it is drawn larger. */
  function drawFriend(c, id, pose, x, footY, h, alpha) {
    const im = friendImage(id, pose);
    if (!im || !im.complete || !im.naturalWidth || alpha <= 0) return false;
    const hh = h * (id === 'robot' ? 1.45 : 1);
    const w = hh * im.naturalWidth / im.naturalHeight;
    c.save();
    c.globalAlpha = Math.min(1, alpha);
    c.drawImage(im, x - w / 2, footY - hh * 250 / 256, w, hh);
    c.restore();
    return true;
  }
  const INK = '#0b1020';

  // ---------- coloured hoodies: only the cloth areas of the sprite are tinted, outlines and stripes stay ----------
  const tinted = {};
  function spriteFor(img, pose, body) {
    const full = fullSprite(body, pose);
    if (full) return full;
    const rgb = HOODIES[body];
    if (!rgb || !P[pose]) return img;
    const key = pose + body;
    if (tinted[key] !== undefined) return tinted[key] || img;
    try {
      const cv = document.createElement('canvas');
      const w = cv.width = img.naturalWidth;
      const h = cv.height = img.naturalHeight;
      const c = cv.getContext('2d', { willReadFrequently: true });
      c.drawImage(img, 0, 0);
      const data = c.getImageData(0, 0, w, h);
      const d = data.data;
      const seen = new Uint8Array(w * h);
      const cloth = function (i) {
        const k = i * 4;
        const hi = Math.max(d[k], d[k + 1], d[k + 2]);
        return d[k + 3] > 200 && hi >= 20 && hi <= 95 && hi - Math.min(d[k], d[k + 1], d[k + 2]) < 22;
      };
      const stack = [];
      const add = function (i) { if (!seen[i] && cloth(i)) { seen[i] = 1; stack.push(i); } };
      P[pose].hood.forEach(function (s) { add(s[1] * w + s[0]); });
      const area = [];
      while (stack.length) {
        const i = stack.pop();
        area.push(i);
        const x = i % w;
        if (x > 0) add(i - 1);
        if (x < w - 1) add(i + 1);
        if (i >= w) add(i - w);
        if (i < w * (h - 1)) add(i + w);
      }
      area.forEach(function (i) {
        const k = i * 4;
        const shade = Math.min(1.25, 0.35 + d[k] / 65);
        for (let n = 0; n < 3; n += 1) d[k + n] = Math.min(255, rgb[n] * shade);
      });
      c.putImageData(data, 0, 0);
      tinted[key] = cv;
      return cv;
    } catch (_) {
      tinted[key] = null; // the browser does not let us read the picture (opened as a file): keep the black hoodie
      return img;
    }
  }

  // ---------- small drawing helpers ----------
  function poly(c, pts, open) {
    c.beginPath();
    pts.forEach(function (p, i) { if (i) c.lineTo(p[0], p[1]); else c.moveTo(p[0], p[1]); });
    if (!open) c.closePath();
  }
  function paint(c, color) { c.fillStyle = color; c.fill(); c.stroke(); }
  function dot(c, x, y, r, color) { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = color; c.fill(); }
  function oval(c, x, y, rx, ry, color) { c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); paint(c, color); }
  function box(c, x, y, w, h, r, color) {
    c.beginPath();
    c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
    paint(c, color);
  }
  function heart(c, x, y, r) {
    c.beginPath(); c.moveTo(x, y + r);
    c.bezierCurveTo(x - r * 1.7, y - r * 0.2, x - r * 0.8, y - r * 1.3, x, y - r * 0.45);
    c.bezierCurveTo(x + r * 0.8, y - r * 1.3, x + r * 1.7, y - r * 0.2, x, y + r); c.closePath();
  }
  function star(c, x, y, r, turn, n) {
    c.beginPath();
    const k = n || 5;
    for (let i = 0; i < k * 2; i += 1) {
      const rr = i % 2 ? r * 0.48 : r;
      const a = (turn || 0) - Math.PI / 2 + i * Math.PI / k;
      c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    c.closePath();
  }
  function bloom(c, x, y, r, petal, core) {
    for (let i = 0; i < 5; i += 1) {
      const a = i * Math.PI * 0.4;
      dot(c, x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, r * 0.52, petal);
    }
    dot(c, x, y, r * 0.42, core);
  }

  // ---------- hats: the origin is the middle of the hat line, 100 units = head width ----------
  const HATS = {
    cap: function (c, a, pose) {
      c.beginPath(); c.moveTo(-42, 4); c.bezierCurveTo(-42, -48, 42, -48, 42, 4); c.closePath(); paint(c, '#ef4444');
      if (pose === 'back') { c.beginPath(); c.arc(0, 2, 13, Math.PI, 0); paint(c, '#fca5a5'); return; }
      oval(c, a.side * 46, 4, a.side ? 34 : 46, 9, '#b91c1c');
      dot(c, a.side * 12, -16, 8, '#ffc020');
    },
    beanie: function (c) {
      c.beginPath(); c.moveTo(-44, 4); c.bezierCurveTo(-46, -56, 46, -56, 44, 4); c.closePath(); paint(c, '#38bdf8');
      c.strokeStyle = '#e0f2fe'; poly(c, [[-34, -20], [-17, -28], [0, -20], [17, -28], [34, -20]], true); c.stroke();
      c.strokeStyle = INK;
      box(c, -48, -4, 96, 15, 4, '#e0f2fe');
      oval(c, 0, -47, 13, 13, '#fff');
    },
    party: function (c) {
      poly(c, [[-30, 4], [4, -78], [32, 4]]); paint(c, '#ec4899');
      [[-8, -10], [12, -18], [2, -42]].forEach(function (p) { dot(c, p[0], p[1], 6, '#fde047'); });
      oval(c, 4, -78, 11, 11, '#fde047');
    },
    straw: function (c) {
      oval(c, 0, 4, 72, 15, '#eab308');
      c.beginPath(); c.moveTo(-34, 2); c.bezierCurveTo(-34, -48, 34, -48, 34, 2); c.closePath(); paint(c, '#facc15');
      c.fillStyle = '#0d9488'; c.fillRect(-33, -12, 66, 11);
    },
    santa: function (c) {
      c.beginPath(); c.moveTo(-42, 4); c.bezierCurveTo(-36, -62, 20, -74, 58, -28); c.bezierCurveTo(40, -34, 40, -12, 42, 4); c.closePath(); paint(c, '#dc2626');
      box(c, -50, -5, 100, 16, 7, '#fff');
      oval(c, 60, -24, 12, 12, '#fff');
    },
    crown: function (c) {
      poly(c, [[-38, 6], [-44, -42], [-20, -18], [0, -54], [20, -18], [44, -42], [38, 6]]); paint(c, '#ffc020');
      dot(c, 0, -8, 6, '#ef4444'); dot(c, -22, -6, 6, '#38bdf8'); dot(c, 22, -6, 6, '#4ade80');
    },
    headset: function (c, a) {
      [[15, INK], [8, '#22d3ee']].forEach(function (s) {
        c.lineWidth = s[0]; c.strokeStyle = s[1]; c.beginPath(); c.arc(0, 28, 52, Math.PI * 1.08, Math.PI * 1.92); c.stroke();
      });
      c.strokeStyle = INK; c.lineWidth = 5;
      (a.side ? [[0, 40]] : [[a.bust ? -59 : -50, 34], [50, 34]]).forEach(function (p) { oval(c, p[0], p[1], 14, 21, '#e879f9'); });
    },
    chef: function (c) {
      c.beginPath(); c.moveTo(-34, 0); c.bezierCurveTo(-66, -24, -46, -58, -22, -50); c.bezierCurveTo(-14, -72, 18, -72, 24, -50);
      c.bezierCurveTo(50, -58, 64, -24, 34, 0); c.closePath(); paint(c, '#fff');
      c.strokeStyle = '#cbd5e1'; c.lineWidth = 3;
      [[-14, -12, -16, -34], [2, -12, 2, -40], [17, -12, 19, -34]].forEach(function (l) { poly(c, [[l[0], l[1]], [l[2], l[3]]], true); c.stroke(); });
      c.strokeStyle = INK; c.lineWidth = 5;
      box(c, -37, -10, 74, 17, 4, '#e2e8f0');
    },
    helmet: function (c, a) {
      c.beginPath(); c.moveTo(-46, 2); c.bezierCurveTo(-46, -56, 46, -56, 46, 2); c.closePath(); paint(c, '#facc15');
      box(c, a.side * 10 - 8, -46, 16, 44, 6, '#fde047');
      box(c, -54 + a.side * 8, -4, 108, 11, 5, '#eab308');
      if (a.eyes.length) box(c, a.side * 34 - 8, -27, 16, 13, 3, '#4ade80');
    },
    bunny: function (c) {
      [[-19, -0.16], [19, 0.16]].forEach(function (e) {
        c.save(); c.translate(e[0], -12); c.rotate(e[1]);
        oval(c, 0, -32, 13, 36, '#fff');
        c.beginPath(); c.ellipse(0, -30, 6, 25, 0, 0, Math.PI * 2); c.fillStyle = '#f9a8d4'; c.fill();
        c.restore();
      });
      c.lineWidth = 13; c.beginPath(); c.arc(0, 34, 52, Math.PI * 1.17, Math.PI * 1.83); c.stroke();
      c.lineWidth = 6; c.strokeStyle = '#f472b6'; c.stroke();
    },
    flowers: function (c) {
      c.lineWidth = 11; c.beginPath(); c.arc(0, 60, 74, Math.PI * 1.2, Math.PI * 1.8); c.stroke();
      c.lineWidth = 6; c.strokeStyle = '#22c55e'; c.stroke();
      [[-50, 4, '#f472b6'], [-27, -10, '#fff'], [0, -15, '#fb7185'], [27, -10, '#fde047'], [50, 4, '#c084fc']].forEach(function (f) {
        dot(c, f[0], f[1], 16, INK); bloom(c, f[0], f[1], 14, f[2], f[2] === '#fde047' ? '#f97316' : '#fbbf24');
      });
    },
    wizard: function (c) {
      poly(c, [[-36, 2], [-12, -50], [26, -76], [18, -42], [36, 2]]); paint(c, '#4c1d95');
      oval(c, 0, 4, 66, 13, '#5b21b6');
      c.fillStyle = '#ffc020'; c.fillRect(-35, -12, 69, 9);
      c.fillStyle = '#fde047'; star(c, -5, -30, 10); c.fill(); star(c, 13, -50, 6); c.fill();
    },
    explorer: function (c) {
      c.beginPath(); c.moveTo(-40, 2); c.bezierCurveTo(-42, -54, 42, -54, 40, 2); c.closePath(); paint(c, '#d6b98c');
      c.lineWidth = 3; poly(c, [[0, -40], [0, -14]], true); c.stroke(); c.lineWidth = 5;
      c.fillStyle = '#7c4a1e'; c.fillRect(-39, -13, 78, 10);
      c.beginPath(); c.moveTo(-64, 10); c.bezierCurveTo(-46, -10, 46, -10, 64, 10); c.bezierCurveTo(40, 14, -40, 14, -64, 10); c.closePath(); paint(c, '#c8a774');
      oval(c, 0, -40, 6, 4, '#7c4a1e');
    },
    gat: function (c, a) {
      c.lineWidth = 3; c.strokeStyle = '#d97706'; c.setLineDash([2, 6]);
      (a.side ? [a.side * -12] : [-47, 47]).forEach(function (x) { poly(c, [[x, 8], [x * 0.98, 50]], true); c.stroke(); });
      c.setLineDash([]); c.lineWidth = 4;
      c.beginPath(); c.ellipse(0, 2, 76, 14, 0, 0, Math.PI * 2); c.fillStyle = 'rgba(30, 32, 48, 0.92)'; c.fill(); c.strokeStyle = '#64748b'; c.stroke();
      poly(c, [[-30, 0], [-25, -50], [25, -50], [30, 0]]); c.fillStyle = '#1e2030'; c.fill(); c.stroke();
      c.beginPath(); c.ellipse(0, -50, 25, 6, 0, 0, Math.PI * 2); c.fillStyle = '#334155'; c.fill(); c.stroke();
      c.fillStyle = '#475569'; c.fillRect(-29, -9, 58, 7);
    }
  };

  // ---------- eyes and neck: drawn in sprite pixels ----------
  const FRAMES = { shades: INK, round: '#b45309', heartg: '#db2777', starg: '#d97706', goggles: '#f97316' };
  const LENSES = { round: 'rgba(186,230,253,0.3)', heartg: 'rgba(251,113,133,0.42)', starg: 'rgba(253,224,71,0.42)', goggles: 'rgba(56,189,248,0.42)' };
  function eyewear(c, id, a) {
    const thick = id === 'goggles';
    if (!a.eyes.length) {
      if (thick) { c.lineWidth = 11; poly(c, [[a.cx - 55, 106], [a.cx + 55, 106]], true); c.stroke(); c.lineWidth = 6; c.strokeStyle = FRAMES.goggles; c.stroke(); }
      return;
    }
    const r = a.er;
    const bridge = function (w, col) {
      c.lineWidth = w; c.strokeStyle = col;
      const e = a.eyes;
      if (a.side) poly(c, [[e[0][0] - a.side * r * 1.2, e[0][1] - 4], [a.cx - a.side * 20, e[0][1] - 8]], true);
      else poly(c, [[e[0][0] + r * 1.1, e[0][1] - 2], [e[1][0] - r * 1.1, e[1][1] - 2]], true);
      c.stroke();
    };
    bridge(thick ? 10 : 7, INK);
    if (id !== 'shades') bridge(thick ? 5 : 3, FRAMES[id]);
    a.eyes.forEach(function (e) {
      const x = e[0];
      const y = e[1];
      c.strokeStyle = INK; c.lineWidth = 3.5;
      if (id === 'shades') {
        c.beginPath(); c.moveTo(x - r * 1.2, y - r * 0.75); c.lineTo(x + r * 1.2, y - r * 0.75);
        c.bezierCurveTo(x + r * 1.2, y + r * 1.25, x - r * 1.2, y + r * 1.25, x - r * 1.2, y - r * 0.75); c.closePath(); paint(c, '#111827');
        c.fillStyle = 'rgba(56,189,248,0.75)'; c.fillRect(x - r * 0.8, y - r * 0.5, r * 1.1, r * 0.3);
        return;
      }
      if (id === 'heartg') heart(c, x, y, r * 1.25);
      else if (id === 'starg') star(c, x, y, r * 1.65);
      else { c.beginPath(); c.ellipse(x, y, r * (thick ? 1.25 : 1.15), r * (thick ? 1 : 1.15), 0, 0, Math.PI * 2); }
      c.fillStyle = LENSES[id]; c.fill();
      c.lineWidth = 8; c.stroke(); c.lineWidth = 4; c.strokeStyle = FRAMES[id]; c.stroke();
    });
  }
  function neckwear(c, id, a, pose) {
    const x = a.neck[0];
    const y = a.neck[1];
    const half = a.side ? 40 : a.bust ? 56 : 45;
    c.strokeStyle = INK; c.lineWidth = 3.5;
    if (id === 'bowtie') {
      if (pose === 'back') return;
      const bx = x + a.side * 32;
      const k = a.bust ? 1.3 : 1;
      const s = k * (a.side ? 0.75 : 1);
      [-1, 1].forEach(function (d) { poly(c, [[bx, y + 6], [bx + d * 21 * s, y - 5 * k], [bx + d * 21 * s, y + 17 * k]]); paint(c, '#ef4444'); });
      oval(c, bx, y + 6, 6 * k, 7 * k, '#b91c1c');
    } else if (id === 'bandana') {
      poly(c, [[x - half, y - 5], [x + a.side * 14, y + (pose === 'back' ? 20 : 34)], [x + half, y - 5], [x, y + 6]]); paint(c, '#2563eb');
      c.beginPath(); c.moveTo(x - half, y - 7); c.quadraticCurveTo(x, y + 13, x + half, y - 7); c.quadraticCurveTo(x, y + 26, x - half, y - 7); c.closePath(); paint(c, '#3b82f6');
      [[-12, 15], [4, 19], [14, 13]].forEach(function (p) { dot(c, x + p[0] + a.side * 8, y + p[1], 2.4, '#fff'); });
    } else {
      box(c, (a.side ? x - a.side * 24 : x + 21) - 9, y + 4, 19, 42, 4, '#16a34a');
      c.fillStyle = '#fef3c7'; c.fillRect((a.side ? x - a.side * 24 : x + 21) - 7, y + 29, 15, 6);
      c.beginPath(); c.moveTo(x - half, y - 9); c.quadraticCurveTo(x, y + 8, x + half, y - 9); c.lineTo(x + half, y + 7); c.quadraticCurveTo(x, y + 26, x - half, y + 7); c.closePath(); paint(c, '#22c55e');
      c.strokeStyle = '#fef3c7'; c.lineWidth = 4;
      [-0.55, 0, 0.55].forEach(function (k) { const d = 1 - k * k; poly(c, [[x + half * k, y - 6 + 9 * d], [x + half * k, y + 5 + 10 * d]], true); c.stroke(); });
    }
  }

  // ---------- things to hold or carry: called once before the sprite (over = false) and once after it ----------
  function carry(c, id, a, pose, over) {
    const bx = a.back[0];
    const by = a.back[1];
    const isBack = pose === 'back';
    const k = a.bust ? 1.3 : 1;
    const out = a.side || -1; // the hand is on the left in the front and back views
    const hx = a.hand[0];
    const hy = a.hand[1];
    c.strokeStyle = INK; c.lineWidth = 3.5;
    const straps = function (color) {
      if (a.side) return;
      [-1, 1].forEach(function (s) {
        const x = a.neck[0] + s * 27 * k;
        poly(c, [[x, a.neck[1] + 8], [x + s * 5, a.neck[1] + 46]], true);
        c.lineWidth = 12; c.strokeStyle = INK; c.stroke(); c.lineWidth = 7; c.strokeStyle = color; c.stroke();
      });
    };
    if (id === 'pack') {
      if (over === isBack && !a.bust) {
        const w = a.side ? 44 : 72 * k;
        box(c, bx - w / 2, by - 30, w, 62, 13, '#dc2626');
        box(c, bx - w / 2 + 6, by + 2, w - 12, 24, 7, '#f87171');
        if (isBack) dot(c, bx, by + 13, 4, '#fde047');
      }
      if (over && !isBack) straps('#dc2626');
    } else if (id === 'wings') {
      if (over !== isBack) return;
      (a.side ? [-a.side] : [-1, 1]).forEach(function (s) {
        c.save(); c.translate(bx + (a.side ? a.side * 12 : s * 10), by - 12); c.scale(s * k, k);
        c.beginPath(); c.moveTo(0, 6); c.bezierCurveTo(24, -42, 74, -46, 104, -34); c.bezierCurveTo(102, -14, 94, -6, 86, -2);
        c.bezierCurveTo(88, 12, 74, 18, 66, 18); c.bezierCurveTo(64, 32, 48, 34, 40, 30); c.bezierCurveTo(28, 40, 4, 32, 0, 20); c.closePath(); paint(c, '#f8fafc');
        c.strokeStyle = '#a5b4fc'; c.lineWidth = 3;
        [[[22, 2], [84, -4]], [[20, 12], [64, 16]]].forEach(function (l) { poly(c, l, true); c.stroke(); });
        c.restore();
      });
    } else if (id === 'rocket') {
      if (over === isBack) {
        const wide = a.bust ? 83 : 74;
        (a.side ? [0] : isBack ? [-20, 20] : [-wide, wide]).forEach(function (dx) {
          const x = bx + dx;
          poly(c, [[x - 8, by + 26], [x, by + 54], [x + 8, by + 26]]); paint(c, '#f97316');
          poly(c, [[x - 4, by + 26], [x, by + 42], [x + 4, by + 26]]); c.fillStyle = '#fde047'; c.fill();
          c.beginPath(); c.moveTo(x - 15, by - 16); c.quadraticCurveTo(x - 12, by - 36, x, by - 42); c.quadraticCurveTo(x + 12, by - 36, x + 15, by - 16); c.closePath(); paint(c, '#ef4444');
          box(c, x - 15, by - 18, 30, 46, 6, '#e2e8f0');
          oval(c, x, by, 6, 6, '#38bdf8');
        });
      }
      if (over && !isBack) straps('#64748b');
    } else if (id === 'guitar') {
      if (over !== isBack) return;
      c.save();
      if (a.side) { c.translate(bx - a.side * 6, by + 26); c.scale(a.side, 1); c.rotate(-2.0); c.scale(0.85, 0.85); }
      else if (a.bust) { c.translate(34, 218); c.rotate(-0.42); c.scale(1.35, 1.35); }
      else { c.translate(bx - 62, by + 36); c.rotate(-0.5); }
      box(c, 20, -6, 128, 11, 3, '#78350f');
      box(c, 146, -10, 22, 19, 4, '#451a03');
      oval(c, -2, 0, 27, 25, '#f59e0b');
      oval(c, 28, 0, 20, 19, '#f59e0b');
      c.beginPath(); c.ellipse(12, 0, 22, 14, 0, 0, Math.PI * 2); c.fillStyle = '#f59e0b'; c.fill();
      dot(c, 22, 0, 8, INK);
      c.strokeStyle = '#fef3c7'; c.lineWidth = 1.6;
      poly(c, [[-12, -2], [148, -2]], true); c.stroke(); poly(c, [[-12, 2], [148, 2]], true); c.stroke();
      c.restore();
    } else if (id === 'balloon') {
      if (over) return;
      const x = a.side ? a.cx - a.side * 112 : a.bust ? 4 : -12;
      const y = a.bust ? 62 : 66;
      c.lineWidth = 2.5; c.strokeStyle = '#e2e8f0'; c.beginPath(); c.moveTo(x, y + 27); c.quadraticCurveTo(x + 4, (y + hy) / 2 + 20, hx, hy - 4); c.stroke();
      c.strokeStyle = INK; c.lineWidth = 3.5;
      poly(c, [[x - 6, y + 33], [x, y + 24], [x + 6, y + 33]]); paint(c, '#e11d48');
      oval(c, x, y, 23, 27, '#fb7185');
      c.beginPath(); c.ellipse(x - 8, y - 10, 5, 8, 0.5, 0, Math.PI * 2); c.fillStyle = 'rgba(255,255,255,0.7)'; c.fill();
    } else if (over && id === 'candy') {
      const x = hx + out * (a.side ? 34 : 14);
      const y = hy - (a.side ? 22 : 40);
      poly(c, [[hx, hy + 5], [x, y]], true); c.lineWidth = 7; c.stroke(); c.lineWidth = 3; c.strokeStyle = '#fef3c7'; c.stroke();
      const puffs = [[0, -9, 15, '#f9a8d4'], [-12, 1, 13, '#f9a8d4'], [12, 1, 13, '#93c5fd'], [0, 7, 13, '#fbcfe8']];
      puffs.forEach(function (p) { dot(c, x + p[0], y + p[1], p[2] + 3, INK); });
      puffs.forEach(function (p) { dot(c, x + p[0], y + p[1], p[2], p[3]); });
    } else if (over && id === 'tteok') {
      const x = hx + out * 4;
      const y = hy - 4;
      [[-7, -0.12], [6, 0.14]].forEach(function (s) {
        c.save(); c.translate(x + s[0], y - 8); c.rotate(s[1]);
        poly(c, [[0, 0], [0, -32]], true); c.lineWidth = 6; c.stroke(); c.lineWidth = 2.5; c.strokeStyle = '#fef3c7'; c.stroke();
        c.strokeStyle = INK; c.lineWidth = 3; box(c, -5, -24, 10, 18, 4, '#f97316');
        c.restore();
      });
      oval(c, x, y - 9, 18, 6, '#dc2626');
      poly(c, [[x - 18, y - 9], [x - 12, y + 24], [x + 12, y + 24], [x + 18, y - 9], [x, y - 4]]); paint(c, '#fff');
      c.fillStyle = '#ef4444'; c.fillRect(x - 13, y + 5, 26, 8);
    } else if (over && id === 'lantern') {
      const x = hx + out * 8;
      const y = hy + (a.bust ? -4 : 20);
      const glow = c.createRadialGradient(x, y, 4, x, y, 42);
      glow.addColorStop(0, 'rgba(255, 192, 32, 0.6)'); glow.addColorStop(1, 'rgba(255, 192, 32, 0)');
      c.fillStyle = glow; c.fillRect(x - 42, y - 42, 84, 84);
      poly(c, [[hx, hy - 6], [x, y - 18]], true); c.stroke();
      oval(c, x, y, 18, 17, '#ef4444');
      c.strokeStyle = '#fca5a5'; c.lineWidth = 2; c.beginPath(); c.ellipse(x, y, 8, 16, 0, 0, Math.PI * 2); c.stroke();
      c.fillStyle = '#ffc020'; c.fillRect(x - 9, y - 20, 18, 5); c.fillRect(x - 9, y + 15, 18, 5); c.fillRect(x - 2, y + 20, 4, 9);
    }
  }

  /** Draw Nango with everything worn. (x, y, w, h) is the box of the bare sprite. */
  function drawNango(c, img, pose, x, y, w, h, worn) {
    const a = P[pose];
    const o = worn || {};
    const inSprite = function (fn) {
      c.save(); c.translate(x, y); c.scale(w / a.w, h / a.h); c.lineJoin = 'round'; c.lineCap = 'round';
      fn();
      c.restore();
    };
    if (o.hold) inSprite(function () { carry(c, o.hold, a, pose, false); });
    c.drawImage(spriteFor(img, pose, o.body), x, y, w, h);
    inSprite(function () {
      const neck = o.face === 'bowtie' || o.face === 'bandana' || o.face === 'scarf';
      if (neck && pose !== 'back') neckwear(c, o.face, a, pose);
      if (o.hold) carry(c, o.hold, a, pose, true);
      if (neck && pose === 'back') neckwear(c, o.face, a, pose);
      if (o.face && !neck) { c.strokeStyle = INK; eyewear(c, o.face, a); }
      if (HATS[o.hat]) {
        c.translate(a.cx, a.top); c.scale(a.hw / 100, a.hw / 100);
        c.strokeStyle = INK; c.lineWidth = 5;
        HATS[o.hat](c, a, pose);
      }
    });
  }

  // ---------- step trails ----------
  const TRAILS = {
    hearts: function (c, x, y, r) { heart(c, x, y, r * 0.85); c.fillStyle = '#fb7185'; c.fill(); },
    bubbles: function (c, x, y, r) { c.strokeStyle = '#7dd3fc'; c.fillStyle = 'rgba(186,230,253,0.35)'; c.lineWidth = 2; c.beginPath(); c.arc(x, y, r * 0.8, 0, Math.PI * 2); c.fill(); c.stroke(); },
    stars: function (c, x, y, r, t) { star(c, x, y, r, t); c.fillStyle = '#fde047'; c.fill(); },
    rainbow: function (c, x, y, r) { ['#ef4444', '#f59e0b', '#facc15', '#4ade80', '#38bdf8', '#a78bfa'].forEach(function (col, i) { c.fillStyle = col; c.fillRect(x - r * 1.1 + i * r * 0.37, y - r * 0.5, r * 0.38, r); }); },
    paws: function (c, x, y, r) {
      c.fillStyle = '#fdba74'; c.beginPath(); c.ellipse(x, y + r * 0.35, r * 0.6, r * 0.48, 0, 0, Math.PI * 2); c.fill();
      [[-0.68, -0.2], [-0.25, -0.62], [0.25, -0.62], [0.68, -0.2]].forEach(function (p) { dot(c, x + p[0] * r, y + p[1] * r, r * 0.23, '#fdba74'); });
    },
    petals: function (c, x, y, r, t) {
      [0, 2.1, 4.2].forEach(function (a, i) {
        c.beginPath(); c.ellipse(x + Math.cos(a + t * 0.4) * r * 0.55, y + Math.sin(a + t * 0.4) * r * 0.55, r * 0.5, r * 0.27, a + t, 0, Math.PI * 2);
        c.fillStyle = i ? '#fbcfe8' : '#f472b6'; c.fill();
      });
    },
    snow: function (c, x, y, r, t) {
      c.strokeStyle = '#e0f2fe'; c.lineWidth = Math.max(1.5, r * 0.18);
      for (let i = 0; i < 3; i += 1) { const a = t * 0.4 + i * Math.PI / 3; poly(c, [[x - Math.cos(a) * r, y - Math.sin(a) * r], [x + Math.cos(a) * r, y + Math.sin(a) * r]], true); c.stroke(); }
      dot(c, x, y, r * 0.28, '#fff');
    },
    notes: function (c, x, y, r) {
      c.strokeStyle = '#a78bfa'; c.lineWidth = Math.max(1.5, r * 0.2);
      poly(c, [[x - r * 0.25, y + r * 0.6], [x - r * 0.25, y - r * 0.8], [x + r * 0.75, y - r], [x + r * 0.75, y + r * 0.4]], true); c.stroke();
      dot(c, x - r * 0.5, y + r * 0.6, r * 0.34, '#c4b5fd'); dot(c, x + r * 0.5, y + r * 0.4, r * 0.34, '#c4b5fd');
    },
    fire: function (c, x, y, r, t) {
      [[1, '#ef4444'], [0.7, '#fb923c'], [0.4, '#fde047']].forEach(function (f) {
        const k = r * f[0]; const b = y + r * 0.9;
        c.beginPath(); c.moveTo(x, b); c.bezierCurveTo(x - k * 1.2, b, x - k * 0.8, b - k * 1.1, x + Math.sin(t * 4) * k * 0.2, b - k * 2);
        c.bezierCurveTo(x + k * 0.8, b - k * 1.1, x + k * 1.2, b, x, b); c.fillStyle = f[1]; c.fill();
      });
    },
    bolt: function (c, x, y, r) {
      poly(c, [[x + r * 0.35, y - r], [x - r * 0.65, y + r * 0.15], [x - r * 0.05, y + r * 0.15], [x - r * 0.35, y + r], [x + r * 0.65, y - r * 0.2], [x + r * 0.05, y - r * 0.2]]);
      c.fillStyle = '#fef08a'; c.fill(); c.strokeStyle = '#38bdf8'; c.lineWidth = Math.max(1, r * 0.1); c.stroke();
    },
    coins: function (c, x, y, r, t) {
      c.beginPath(); c.ellipse(x, y, r * (0.35 + 0.35 * Math.abs(Math.cos(t))), r * 0.7, 0, 0, Math.PI * 2);
      c.fillStyle = '#ffc020'; c.fill(); c.strokeStyle = '#d97706'; c.lineWidth = Math.max(1, r * 0.13); c.stroke();
      star(c, x + r * 0.75, y - r * 0.65, r * 0.42, 0, 4); c.fillStyle = '#fff'; c.fill();
    },
    galaxy: function (c, x, y, r, t) {
      const g = c.createRadialGradient(x, y, 0, x, y, r * 1.25);
      g.addColorStop(0, 'rgba(240, 171, 252, 0.95)'); g.addColorStop(0.5, 'rgba(99, 102, 241, 0.7)'); g.addColorStop(1, 'rgba(30, 27, 75, 0)');
      dot(c, x, y, r * 1.25, g);
      for (let i = 0; i < 5; i += 1) { const a = t * 0.8 + i * 1.26; dot(c, x + Math.cos(a) * r * (0.35 + i * 0.14), y + Math.sin(a) * r * (0.35 + i * 0.14), Math.max(1, r * 0.1), '#fff'); }
    }
  };
  function drawTrailDot(c, id, x, y, r, alpha, phase) {
    if (!TRAILS[id]) return;
    c.save();
    c.globalAlpha = Math.max(0, Math.min(1, alpha));
    c.lineCap = 'round';
    TRAILS[id](c, x, y, r, phase);
    c.restore();
  }

  global.NangoOutfit = {
    ITEMS: ITEMS, KINDS: KINDS, KIND_ICONS: KIND_ICONS, SOUND_ICONS: SOUND_ICONS,
    find: find, nameOf: nameOf, encode: encode, decode: decode, drawNango: drawNango, drawTrailDot: drawTrailDot,
    drawFriend: drawFriend, friendImage: friendImage
  };
})(window);
