/* Velvet Booth — Procedural High-DPI Backing Paper & Fair Isle Knit Texture Engine */
(function () {
  window.VB = window.VB || {};

  var cache = {};
  var cssUrlCache = {};

  function createCanvas(w, h) {
    var c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  function addNoise(ctx, w, h, alpha, warm) {
    var img = ctx.getImageData(0, 0, w, h);
    var d = img.data;
    var amt = Math.round(alpha * 255);
    for (var i = 0; i < d.length; i += 4) {
      var n = (Math.random() - 0.5) * amt;
      d[i] = Math.max(0, Math.min(255, d[i] + n + (warm ? 3 : 0)));
      d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
      d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n - (warm ? 3 : 0)));
    }
    ctx.putImageData(img, 0, 0);
  }

  /* Authentic V-stitch knitted loop renderer */
  function drawStitch(ctx, x, y, cw, ch, baseHex, shadowHex, hiHex) {
    var hw = cw * 0.48;
    var pad = cw * 0.06;
    ctx.lineCap = 'round';

    // Shadow backing
    ctx.strokeStyle = shadowHex;
    ctx.lineWidth = Math.max(1.8, cw * 0.28);
    ctx.beginPath();
    ctx.moveTo(x + pad + hw * 0.15, y + ch * 0.16);
    ctx.lineTo(x + cw * 0.47, y + ch * 0.92);
    ctx.moveTo(x + cw - pad - hw * 0.15, y + ch * 0.16);
    ctx.lineTo(x + cw * 0.53, y + ch * 0.92);
    ctx.stroke();

    // Main yarn arms
    ctx.strokeStyle = baseHex;
    ctx.lineWidth = Math.max(1.5, cw * 0.25);
    ctx.beginPath();
    ctx.moveTo(x + pad + 0.5, y + ch * 0.14);
    ctx.quadraticCurveTo(x + cw * 0.24, y + ch * 0.6, x + cw * 0.46, y + ch * 0.88);
    ctx.moveTo(x + cw - pad - 0.5, y + ch * 0.14);
    ctx.quadraticCurveTo(x + cw * 0.76, y + ch * 0.6, x + cw * 0.54, y + ch * 0.88);
    ctx.stroke();

    // Subtle top ply highlight
    ctx.strokeStyle = hiHex;
    ctx.lineWidth = Math.max(0.7, cw * 0.09);
    ctx.beginPath();
    ctx.moveTo(x + cw * 0.22, y + ch * 0.22);
    ctx.lineTo(x + cw * 0.4, y + ch * 0.66);
    ctx.moveTo(x + cw * 0.78, y + ch * 0.22);
    ctx.lineTo(x + cw * 0.6, y + ch * 0.66);
    ctx.stroke();
  }

  function renderFairIsleTile(palette, rowsPattern, cw, ch) {
    var rows = rowsPattern.length;
    var cols = rowsPattern[0].length;
    var w = cols * cw;
    var h = rows * ch;
    var c = createCanvas(w, h);
    var ctx = c.getContext('2d');
    ctx.fillStyle = palette.bg;
    ctx.fillRect(0, 0, w, h);

    for (var r = 0; r < rows; r++) {
      var line = rowsPattern[r];
      for (var col = 0; col < cols; col++) {
        var chCode = line[col];
        var p = palette.map[chCode] || palette.map['R'];
        drawStitch(ctx, col * cw, r * ch, cw, ch, p[0], p[1], p[2]);
      }
    }
    return c;
  }

  var XMAS_PATTERN = [
    'RRRRRRRRWWRRRRRRRRRRRR',
    'RRRRRRRWGGWRRRRRRRRRRR',
    'RRRRRRWGGGGWRRRRRRRRRR',
    'RRRRRRRRWWRRRRRRRRRRRR',
    'WRRRRRRRWWRRRRRRRWRRWR',
    'WWRRRRRWWWWWRRRRRWWRWW',
    'WWWRRWWWWWWWWWRRWWWRWW',
    'RRRRRWWRRWWRRWRRRRRRRR',
    'GGGGGGGGGGGGGGGGGGGGGG',
    'GGWGGWGGGGGGGGGGWGGWGG',
    'GWWWWWWGGGGGGGGWWWWWWG',
    'GGGGWGGGGGGGGGGGGWGGGG',
    'GGGGGGGGGGWGGGGGGGGGGG',
    'GGGGGGGGGWGGWGGGGGGGGG',
    'GGGGGGGGWWWWWWGGGGGGGG',
    'GGGGGGWGGGGGGGGWGGGGGG',
    'RRRRRRRRRRRRRRRRRRRRRR',
    'RRWRRRRRRRWWRRRRRRRWRR',
    'RWWWRRRRRWWWWWRRRRWWWR',
    'RRWRRRWWWWWWWWWWWRRWRR',
    'RRRRRRWWRRWRRWWRRRRRRR',
    'RRRRRRRRRRRRRRRRRRRRRR',
  ];

  var MIDNIGHT_PATTERN = [
    'NNNNNNNNNNNNNNNNNNNNNN',
    'NNNGNNNNNNNNNNYNNNNNNN',
    'NNGGGNNNNNNNNYYNNNNNNN',
    'NNNGNNNNNNNNNNYNNNNNNN',
    'NNNNNNNNWWNNNNNNNNNNNN',
    'NNNNNNWNNNNWNNNNNNNWNN',
    'NNNNWWNNYYNNWWNNNNWWWN',
    'NNNNNNWNNNNWNNNNNNNWNN',
    'NNNNNNNNWWNNNNNNNNNNNN',
    'BBBBBBBBBBBBBBBBBBBBBB',
    'BBYBBBYBBBBBBBBYBBYBBB',
    'BYYBYYYYBBBBBBYYYYBYBB',
    'BBYBBBYBBBBBBBBYBBYBBB',
    'BBBBBBBBBBBBBBBBBBBBBB',
    'NNNNNWNNNNNNNWNNNNNNNN',
    'NNNNWWWNNNNNWWWNNNNNNN',
    'NNWWWWWWWNNWWWWWNNNNNN',
    'NNNNWWWNNNNNWWWNNNNNNN',
    'NNNNNWNNNNNNNWNNNNNNGN',
    'NNNNNNNNNGNNNNNNNNNNGG',
    'NNNNNNNNGGGNNNNNNNNNGN',
    'NNNNNNNNNNNNNNNNNNNNNN',
  ];

  var CABLE_PATTERN = [
    'OODDOOLLOODDOOLLOODD',
    'OODDOOLLOODDOOLLOODD',
    'ODDOOLLOODDOOLLOODDO',
    'ODDOOLLOODDOOLLOODDO',
    'DDOOLLOODDOOLLOODDOO',
    'OODDOOLLOODDOOLLOODD',
    'OODDOOLLOODDOOLLOODD',
    'OOLLOODDOOLLOODDOOLL',
    'OOLLOODDOOLLOODDOOLL',
    'LLOODDOOLLOODDOOLLOW',
    'OOLLOODDOOLLOODDOOLL',
    'OODDOOLLOODDOOLLOODD',
  ];

  function generatePaper(paperId, w, h) {
    var key = paperId + '_' + w + 'x' + h;
    if (cache[key]) return cache[key];

    var c = createCanvas(w, h);
    var ctx = c.getContext('2d');

    if (paperId === 'fair-isle-xmas') {
      var tile = renderFairIsleTile(
        {
          bg: '#7A161E',
          map: {
            R: ['#A5242D', '#691218', '#C93E46'],
            G: ['#26593E', '#163826', '#3E7A58'],
            W: ['#F6F0E6', '#CEC4B4', '#FFFFFF'],
          },
        },
        XMAS_PATTERN,
        14,
        16
      );
      var pat = ctx.createPattern(tile, 'repeat');
      ctx.fillStyle = pat;
      ctx.fillRect(0, 0, w, h);
      addVignette(ctx, w, h, 'rgba(38, 6, 9, 0.28)');
    } else if (paperId === 'crimson-knit') {
      var rTile = renderFairIsleTile(
        {
          bg: '#621319',
          map: {
            R: ['#8C1E25', '#581015', '#AD343B'],
            D: ['#78171E', '#4C0D12', '#992A32'],
            L: ['#9D2830', '#63141A', '#BC434B'],
          },
        },
        [
          'RDRLRDRLRDRLRDRLRDRL',
          'DRLRDRLRDRLRDRLRDRLR',
          'RLRDRLRDRLRDRLRDRLRD',
          'LRDRLRDRLRDRLRDRLRDR',
        ],
        13,
        15
      );
      ctx.fillStyle = ctx.createPattern(rTile, 'repeat');
      ctx.fillRect(0, 0, w, h);
      addVignette(ctx, w, h, 'rgba(34, 6, 9, 0.36)');
    } else if (paperId === 'fair-isle-midnight') {
      var mTile = renderFairIsleTile(
        {
          bg: '#0D172B',
          map: {
            N: ['#142442', '#0B1528', '#233A63'],
            B: ['#1E3156', '#101D36', '#334E80'],
            W: ['#EFE8DB', '#BEB4A2', '#FFFFFF'],
            G: ['#D8B268', '#967432', '#F3D89A'],
            Y: ['#E4C37A', '#A58238', '#FFF0C2'],
          },
        },
        MIDNIGHT_PATTERN,
        14,
        16
      );
      ctx.fillStyle = ctx.createPattern(mTile, 'repeat');
      ctx.fillRect(0, 0, w, h);
      addVignette(ctx, w, h, 'rgba(5, 10, 24, 0.42)');
    } else if (paperId === 'oatmeal-knit') {
      var oTile = renderFairIsleTile(
        {
          bg: '#DDD3C4',
          map: {
            O: ['#E7DFD2', '#C9BFAE', '#F6F1E9'],
            D: ['#DDD3C4', '#BEB3A1', '#EEE7DC'],
            L: ['#EFE9DF', '#CEC4B3', '#FFFFFF'],
            W: ['#F4EFE6', '#D5CBB9', '#FFFFFF'],
          },
        },
        CABLE_PATTERN,
        13,
        15
      );
      ctx.fillStyle = ctx.createPattern(oTile, 'repeat');
      ctx.fillRect(0, 0, w, h);
      addVignette(ctx, w, h, 'rgba(110, 92, 68, 0.14)');
    } else if (paperId === 'cream-dots') {
      ctx.fillStyle = '#F6F1E7';
      ctx.fillRect(0, 0, w, h);
      var sp = Math.max(24, Math.round(Math.min(w, h) * 0.14));
      var r = Math.max(2.6, sp * 0.105);
      ctx.fillStyle = '#25211F';
      for (var y = sp * 0.45; y < h + sp; y += sp) {
        var rowIdx = Math.round(y / sp);
        var ox = rowIdx % 2 === 0 ? 0 : sp * 0.5;
        for (var x = -sp * 0.5; x < w + sp; x += sp) {
          ctx.beginPath();
          ctx.arc(x + ox, y, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      addNoise(ctx, w, h, 0.025, true);
    } else if (paperId === 'navy-polka') {
      ctx.fillStyle = '#182848';
      ctx.fillRect(0, 0, w, h);
      var nsp = Math.max(28, Math.round(Math.min(w, h) * 0.16));
      var nr = Math.max(3.8, nsp * 0.155);
      ctx.fillStyle = 'rgba(246, 241, 232, 0.94)';
      for (var ny = nsp * 0.5; ny < h + nsp; ny += nsp) {
        var nri = Math.round(ny / nsp);
        var nox = nri % 2 === 0 ? 0 : nsp * 0.5;
        for (var nx = -nsp * 0.5; nx < w + nsp; nx += nsp) {
          ctx.beginPath();
          ctx.arc(nx + nox, ny, nr, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      addNoise(ctx, w, h, 0.025, false);
      addVignette(ctx, w, h, 'rgba(6, 12, 28, 0.30)');
    } else if (paperId === 'candy-stripe') {
      ctx.fillStyle = '#F7F1E7';
      ctx.fillRect(0, 0, w, h);
      ctx.save();
      ctx.translate(w / 2, h / 2);
      ctx.rotate((-38 * Math.PI) / 180);
      var diag = Math.hypot(w, h) * 1.4;
      var bw = Math.max(18, Math.round(Math.min(w, h) * 0.055));
      ctx.fillStyle = '#A72830';
      for (var sx = -diag; sx < diag; sx += bw * 2) {
        ctx.fillRect(sx, -diag, bw, diag * 2);
      }
      // Thin pinstripe
      ctx.fillStyle = 'rgba(247, 241, 231, 0.35)';
      for (var px = -diag + bw * 0.5; px < diag; px += bw * 2) {
        ctx.fillRect(px, -diag, 2, diag * 2);
      }
      ctx.restore();
      addNoise(ctx, w, h, 0.04, true);
      addVignette(ctx, w, h, 'rgba(68, 14, 18, 0.16)');
    } else if (paperId === 'crimson-velvet' || paperId === 'rose-velvet') {
      var isRose = paperId === 'rose-velvet';
      var grad = ctx.createRadialGradient(w * 0.5, h * 0.38, w * 0.08, w * 0.5, h * 0.5, Math.max(w, h) * 0.8);
      if (isRose) {
        grad.addColorStop(0, '#A54860');
        grad.addColorStop(0.55, '#7D2F44');
        grad.addColorStop(1, '#4C1725');
      } else {
        grad.addColorStop(0, '#8E1D2D');
        grad.addColorStop(0.55, '#64111D');
        grad.addColorStop(1, '#3A070F');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      addNoise(ctx, w, h, 0.05, true);
    } else if (paperId === 'woven-linen') {
      ctx.fillStyle = '#EAE2D4';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(130, 114, 92, 0.08)';
      ctx.lineWidth = 1;
      for (var lx = 0; lx < w; lx += 6) {
        ctx.beginPath();
        ctx.moveTo(lx, 0);
        ctx.lineTo(lx, h);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(255, 250, 240, 0.16)';
      for (var ly = 0; ly < h; ly += 6) {
        ctx.beginPath();
        ctx.moveTo(0, ly);
        ctx.lineTo(w, ly);
        ctx.stroke();
      }
      addNoise(ctx, w, h, 0.04, true);
      addVignette(ctx, w, h, 'rgba(90, 74, 54, 0.12)');
    } else if (paperId === 'gold-flake-2027') {
      var gGrad = ctx.createRadialGradient(w * 0.5, h * 0.3, w * 0.05, w * 0.5, h * 0.5, Math.max(w, h) * 0.85);
      gGrad.addColorStop(0, '#222B43');
      gGrad.addColorStop(0.6, '#131A2D');
      gGrad.addColorStop(1, '#090C16');
      ctx.fillStyle = gGrad;
      ctx.fillRect(0, 0, w, h);
      // Deterministic champagne gold flakes & stars
      var seed = 2027;
      function rand() {
        seed = (seed * 1664525 + 1013904223) % 4294967296;
        return seed / 4294967296;
      }
      for (var i = 0; i < 160; i++) {
        var fx = rand() * w;
        var fy = rand() * h;
        var fs = 1.8 + rand() * 7;
        ctx.save();
        ctx.translate(fx, fy);
        ctx.rotate(rand() * Math.PI);
        ctx.fillStyle = rand() > 0.3 ? 'rgba(229, 194, 114, ' + (0.28 + rand() * 0.55) + ')' : 'rgba(255, 241, 200, ' + (0.35 + rand() * 0.5) + ')';
        if (rand() > 0.78) {
          // 4-point sparkle star
          ctx.beginPath();
          ctx.moveTo(0, -fs * 1.4);
          ctx.quadraticCurveTo(0, 0, fs * 1.4, 0);
          ctx.quadraticCurveTo(0, 0, 0, fs * 1.4);
          ctx.quadraticCurveTo(0, 0, -fs * 1.4, 0);
          ctx.quadraticCurveTo(0, 0, 0, -fs * 1.4);
          ctx.fill();
        } else {
          ctx.fillRect(-fs * 0.5, -fs * 0.32, fs, fs * 0.64);
        }
        ctx.restore();
      }
      addNoise(ctx, w, h, 0.025, true);
    } else if (paperId === 'seoul-fog') {
      var sGrad = ctx.createLinearGradient(0, 0, w, h);
      sGrad.addColorStop(0, '#E9EDF2');
      sGrad.addColorStop(1, '#D5DCE6');
      ctx.fillStyle = sGrad;
      ctx.fillRect(0, 0, w, h);
      addNoise(ctx, w, h, 0.028, false);
      addVignette(ctx, w, h, 'rgba(30, 42, 60, 0.12)');
    } else if (paperId === 'rose-gingham') {
      ctx.fillStyle = '#FCF3F3';
      ctx.fillRect(0, 0, w, h);
      var gs = Math.max(24, Math.round(Math.min(w, h) * 0.065));
      ctx.fillStyle = 'rgba(205, 134, 150, 0.24)';
      for (var gx = 0; gx < w; gx += gs * 2) ctx.fillRect(gx, 0, gs, h);
      for (var gy = 0; gy < h; gy += gs * 2) ctx.fillRect(0, gy, w, gs);
      addNoise(ctx, w, h, 0.025, true);
    } else {
      // contact-black
      ctx.fillStyle = '#151518';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(255,255,255,0.035)';
      ctx.lineWidth = 1;
      for (var cx = 0; cx < w; cx += 40) {
        ctx.beginPath();
        ctx.moveTo(cx, 0);
        ctx.lineTo(cx, h);
        ctx.stroke();
      }
      addNoise(ctx, w, h, 0.045, false);
      addVignette(ctx, w, h, 'rgba(0,0,0,0.45)');
    }

    cache[key] = c;
    return c;
  }

  function addVignette(ctx, w, h, color) {
    var g = ctx.createRadialGradient(w * 0.5, h * 0.5, Math.min(w, h) * 0.22, w * 0.5, h * 0.5, Math.max(w, h) * 0.78);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, color);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }

  function getBackgroundUrl(paperId) {
    if (cssUrlCache[paperId]) return cssUrlCache[paperId];
    var c = generatePaper(paperId, 440, 440);
    var url = c.toDataURL('image/jpeg', 0.88);
    cssUrlCache[paperId] = url;
    return url;
  }

  function getSwatchUrl(paperId) {
    var key = 'sw_' + paperId;
    if (cssUrlCache[key]) return cssUrlCache[key];
    var c = generatePaper(paperId, 240, 180);
    var url = c.toDataURL('image/jpeg', 0.92);
    cssUrlCache[key] = url;
    return url;
  }

  window.VB.Textures = {
    generatePaper: generatePaper,
    getBackgroundUrl: getBackgroundUrl,
    getSwatchUrl: getSwatchUrl,
  };
})();
