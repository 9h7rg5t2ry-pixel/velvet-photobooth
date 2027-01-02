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
    } else if (paperId === 'cny-brocade') {
      var cnyGrad = ctx.createRadialGradient(w * 0.5, h * 0.35, w * 0.06, w * 0.5, h * 0.5, Math.max(w, h) * 0.85);
      cnyGrad.addColorStop(0, '#A61C22');
      cnyGrad.addColorStop(0.55, '#7A1016');
      cnyGrad.addColorStop(1, '#4B080C');
      ctx.fillStyle = cnyGrad;
      ctx.fillRect(0, 0, w, h);
      // Subtle auspicious golden interlocking coin/cloud arcs
      var cr = Math.max(24, Math.round(Math.min(w, h) * 0.08));
      ctx.strokeStyle = 'rgba(238, 194, 102, 0.13)';
      ctx.lineWidth = Math.max(1.2, cr * 0.045);
      for (var cy2 = -cr; cy2 < h + cr * 2; cy2 += cr) {
        var cRow = Math.round(cy2 / cr);
        var cox = cRow % 2 === 0 ? 0 : cr * 0.5;
        for (var cx2 = -cr; cx2 < w + cr * 2; cx2 += cr) {
          ctx.beginPath();
          ctx.arc(cx2 + cox, cy2, cr * 0.55, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      // Fine gold-leaf flakes
      var cnySeed = 8888;
      function cnyRand() {
        cnySeed = (cnySeed * 1664525 + 1013904223) % 4294967296;
        return cnySeed / 4294967296;
      }
      for (var gi = 0; gi < 90; gi++) {
        var gfx = cnyRand() * w;
        var gfy = cnyRand() * h;
        var gfs = 1.6 + cnyRand() * 5.2;
        ctx.save();
        ctx.translate(gfx, gfy);
        ctx.rotate(cnyRand() * Math.PI);
        ctx.fillStyle = 'rgba(242, 204, 118, ' + (0.22 + cnyRand() * 0.42) + ')';
        ctx.fillRect(-gfs * 0.5, -gfs * 0.35, gfs, gfs * 0.7);
        ctx.restore();
      }
      addNoise(ctx, w, h, 0.032, true);
      addVignette(ctx, w, h, 'rgba(38, 4, 6, 0.34)');
    } else if (paperId === 'hk-mosaic') {
      // Hong Kong Cha Chaan Teng retro jade/emerald square mosaic tile grid
      ctx.fillStyle = '#0E221E';
      ctx.fillRect(0, 0, w, h);
      var tile = Math.max(22, Math.round(Math.min(w, h) * 0.068));
      var grout = Math.max(2, Math.round(tile * 0.08));
      var jadePalette = ['#1C4B42', '#23584E', '#173F37', '#205249', '#1A463E'];
      var hkSeed = 1997;
      function hkRand() {
        hkSeed = (hkSeed * 1664525 + 1013904223) % 4294967296;
        return hkSeed / 4294967296;
      }
      for (var ty = 0; ty < h; ty += tile) {
        for (var tx = 0; tx < w; tx += tile) {
          var glaze = jadePalette[Math.floor(hkRand() * jadePalette.length)];
          ctx.fillStyle = glaze;
          ctx.fillRect(tx + grout, ty + grout, tile - grout * 2, tile - grout * 2);
          // Subtle top-left ceramic specular highlight line
          ctx.strokeStyle = 'rgba(182, 240, 224, 0.16)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(tx + grout + 2, ty + tile - grout - 2);
          ctx.lineTo(tx + grout + 2, ty + grout + 2);
          ctx.lineTo(tx + tile - grout - 2, ty + grout + 2);
          ctx.stroke();
          // Soft bottom-right ceramic edge shade
          ctx.strokeStyle = 'rgba(6, 20, 18, 0.35)';
          ctx.beginPath();
          ctx.moveTo(tx + tile - grout - 1.5, ty + grout + 2);
          ctx.lineTo(tx + tile - grout - 1.5, ty + tile - grout - 1.5);
          ctx.lineTo(tx + grout + 2, ty + tile - grout - 1.5);
          ctx.stroke();
        }
      }
      addNoise(ctx, w, h, 0.025, false);
      addVignette(ctx, w, h, 'rgba(6, 14, 18, 0.42)');
    } else if (paperId === 'y2k-checker') {
      var ykGrad = ctx.createLinearGradient(0, 0, w, h);
      ykGrad.addColorStop(0, '#EAEEFF');
      ykGrad.addColorStop(0.5, '#DCE2FE');
      ykGrad.addColorStop(1, '#CFD7FC');
      ctx.fillStyle = ykGrad;
      ctx.fillRect(0, 0, w, h);
      var ykSize = Math.max(26, Math.round(Math.min(w, h) * 0.075));
      ctx.fillStyle = 'rgba(112, 120, 218, 0.20)';
      for (var yy = 0; yy < h; yy += ykSize) {
        var yRow = Math.floor(yy / ykSize);
        for (var yx = 0; yx < w; yx += ykSize) {
          var yCol = Math.floor(yx / ykSize);
          if ((yRow + yCol) % 2 === 0) {
            ctx.fillRect(yx, yy, ykSize, ykSize);
          }
        }
      }
      // Diagonal metallic sheen
      var sheen = ctx.createLinearGradient(0, 0, w, h);
      sheen.addColorStop(0, 'rgba(255,255,255,0.34)');
      sheen.addColorStop(0.35, 'rgba(255,255,255,0)');
      sheen.addColorStop(0.5, 'rgba(255,255,255,0.22)');
      sheen.addColorStop(0.7, 'rgba(255,255,255,0)');
      sheen.addColorStop(1, 'rgba(255,255,255,0.28)');
      ctx.fillStyle = sheen;
      ctx.fillRect(0, 0, w, h);
      // Crisp '+' cyber registration crosshairs at grid intersections
      ctx.strokeStyle = 'rgba(91, 79, 207, 0.36)';
      ctx.lineWidth = 1.25;
      var chLen = Math.max(4, Math.round(ykSize * 0.14));
      for (var cy3 = ykSize; cy3 < h; cy3 += ykSize) {
        for (var cx3 = ykSize; cx3 < w; cx3 += ykSize) {
          ctx.beginPath();
          ctx.moveTo(cx3 - chLen, cy3);
          ctx.lineTo(cx3 + chLen, cy3);
          ctx.moveTo(cx3, cy3 - chLen);
          ctx.lineTo(cx3, cy3 + chLen);
          ctx.stroke();
        }
      }
      addNoise(ctx, w, h, 0.02, false);
    } else if (paperId === 'matcha-plaid') {
      ctx.fillStyle = '#F4F1E6';
      ctx.fillRect(0, 0, w, h);
      var ms = Math.max(30, Math.round(Math.min(w, h) * 0.095));
      var mbw = Math.round(ms * 0.38);
      ctx.fillStyle = 'rgba(102, 138, 94, 0.24)';
      for (var mx = 0; mx < w; mx += ms) ctx.fillRect(mx, 0, mbw, h);
      for (var my = 0; my < h; my += ms) ctx.fillRect(0, my, w, mbw);
      // Thin roasted-hojicha windowpane lines
      ctx.strokeStyle = 'rgba(154, 128, 92, 0.18)';
      ctx.lineWidth = 1.5;
      for (var hx = Math.round(ms * 0.68); hx < w; hx += ms) {
        ctx.beginPath();
        ctx.moveTo(hx, 0);
        ctx.lineTo(hx, h);
        ctx.stroke();
      }
      for (var hy = Math.round(ms * 0.68); hy < h; hy += ms) {
        ctx.beginPath();
        ctx.moveTo(0, hy);
        ctx.lineTo(w, hy);
        ctx.stroke();
      }
      addNoise(ctx, w, h, 0.032, true);
      addVignette(ctx, w, h, 'rgba(68, 86, 58, 0.11)');
    } else if (paperId === 'sakura-petals') {
      var skGrad = ctx.createLinearGradient(0, 0, w, h);
      skGrad.addColorStop(0, '#FFF6F8');
      skGrad.addColorStop(0.5, '#FCECEF');
      skGrad.addColorStop(1, '#F9E2E8');
      ctx.fillStyle = skGrad;
      ctx.fillRect(0, 0, w, h);
      var skSeed = 202704;
      function skRand() {
        skSeed = (skSeed * 1664525 + 1013904223) % 4294967296;
        return skSeed / 4294967296;
      }
      var blossomCount = Math.max(12, Math.round((w * h) / 28000));
      for (var bi = 0; bi < blossomCount; bi++) {
        var bx = skRand() * w;
        var by = skRand() * h;
        var br = 8 + skRand() * 14;
        var bRot = skRand() * Math.PI * 2;
        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate(bRot);
        for (var p = 0; p < 5; p++) {
          ctx.save();
          ctx.rotate((p * Math.PI * 2) / 5);
          ctx.fillStyle = skRand() > 0.3 ? 'rgba(236, 146, 172, 0.34)' : 'rgba(255, 255, 255, 0.65)';
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.quadraticCurveTo(br * 0.45, -br * 0.5, br * 0.25, -br);
          ctx.lineTo(0, -br * 0.8);
          ctx.lineTo(-br * 0.25, -br);
          ctx.quadraticCurveTo(-br * 0.45, -br * 0.5, 0, 0);
          ctx.fill();
          ctx.restore();
        }
        ctx.fillStyle = 'rgba(232, 184, 84, 0.55)';
        ctx.beginPath();
        ctx.arc(0, 0, Math.max(1.5, br * 0.14), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      var petalCount = Math.max(24, Math.round((w * h) / 14000));
      for (var pi = 0; pi < petalCount; pi++) {
        var px2 = skRand() * w;
        var py2 = skRand() * h;
        var pr = 4 + skRand() * 7;
        ctx.save();
        ctx.translate(px2, py2);
        ctx.rotate(skRand() * Math.PI * 2);
        ctx.fillStyle = pi % 3 === 0 ? 'rgba(255, 255, 255, 0.65)' : 'rgba(236, 146, 172, 0.34)';
        ctx.beginPath();
        ctx.ellipse(0, 0, pr * 0.55, pr, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      addNoise(ctx, w, h, 0.022, true);
    } else if (paperId === 'confetti-party') {
      var cfGrad = ctx.createLinearGradient(0, 0, w, h);
      cfGrad.addColorStop(0, '#FFF9EC');
      cfGrad.addColorStop(1, '#F7ECD8');
      ctx.fillStyle = cfGrad;
      ctx.fillRect(0, 0, w, h);
      var cfColors = ['#E26D8A', '#6FA8DC', '#E8B84B', '#7CC4A4', '#A98EDA'];
      var cfSeed = 12345;
      function cfRand() {
        cfSeed = (cfSeed * 1664525 + 1013904223) % 4294967296;
        return cfSeed / 4294967296;
      }
      var cfCount = Math.max(55, Math.round((w * h) / 7000));
      for (var ci = 0; ci < cfCount; ci++) {
        var cfx = cfRand() * w;
        var cfy = cfRand() * h;
        var cfs = 3.5 + cfRand() * 7;
        ctx.save();
        ctx.translate(cfx, cfy);
        ctx.rotate(cfRand() * Math.PI * 2);
        ctx.fillStyle = cfColors[Math.floor(cfRand() * cfColors.length)];
        ctx.globalAlpha = 0.58 + cfRand() * 0.28;
        var kind = ci % 4;
        if (kind === 0 || kind === 1) {
          ctx.fillRect(-cfs * 0.85, -cfs * 0.32, cfs * 1.7, cfs * 0.64);
        } else if (kind === 2) {
          ctx.beginPath();
          ctx.arc(0, 0, cfs * 0.48, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // 4-point star
          ctx.beginPath();
          ctx.moveTo(0, -cfs * 1.05);
          ctx.quadraticCurveTo(0, 0, cfs * 1.05, 0);
          ctx.quadraticCurveTo(0, 0, 0, cfs * 1.05);
          ctx.quadraticCurveTo(0, 0, -cfs * 1.05, 0);
          ctx.quadraticCurveTo(0, 0, 0, -cfs * 1.05);
          ctx.fill();
        }
        ctx.restore();
      }
      ctx.globalAlpha = 1;
      addNoise(ctx, w, h, 0.022, true);
    } else if (paperId === 'coastal-stripe') {
      ctx.fillStyle = '#F7FBFF';
      ctx.fillRect(0, 0, w, h);
      var csW = Math.max(20, Math.round(Math.min(w, h) * 0.056));
      ctx.fillStyle = 'rgba(92, 156, 212, 0.28)';
      for (var csx = 0; csx < w; csx += csW * 2) {
        ctx.fillRect(csx, 0, csW, h);
      }
      ctx.fillStyle = 'rgba(43, 108, 176, 0.16)';
      for (var cpx = csW * 1.45; cpx < w; cpx += csW * 2) {
        ctx.fillRect(cpx, 0, 2, h);
      }
      addNoise(ctx, w, h, 0.02, false);
      addVignette(ctx, w, h, 'rgba(38, 86, 140, 0.09)');
    } else if (paperId === 'champagne-silk') {
      var shGrad = ctx.createLinearGradient(0, 0, w, 0);
      shGrad.addColorStop(0, '#F7EFE0');
      shGrad.addColorStop(0.5, '#EADBC3');
      shGrad.addColorStop(1, '#F7EFE0');
      ctx.fillStyle = shGrad;
      ctx.fillRect(0, 0, w, h);
      // Seamless sinusoidal silk-sheen bands (wrap cleanly across tile edges)
      var bandCount = 6;
      for (var sb = 0; sb < bandCount; sb++) {
        var baseY = ((sb + 0.5) / bandCount) * h;
        ctx.save();
        ctx.strokeStyle = sb % 2 === 0 ? 'rgba(255, 252, 245, 0.34)' : 'rgba(196, 168, 128, 0.14)';
        ctx.lineWidth = Math.max(24, h * 0.075);
        ctx.beginPath();
        for (var sx2 = -20; sx2 <= w + 20; sx2 += 20) {
          var sy2 = baseY + Math.sin((sx2 / w) * Math.PI * 2 + sb * 1.05) * (h * 0.032);
          if (sx2 === -20) ctx.moveTo(sx2, sy2);
          else ctx.lineTo(sx2, sy2);
        }
        ctx.stroke();
        ctx.restore();
      }
      addNoise(ctx, w, h, 0.022, true);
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
