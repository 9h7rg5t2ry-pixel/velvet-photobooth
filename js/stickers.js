/* Velvet Booth — Custom-Designed Die-Cut & Scrapbook Sticker Engine (Zero Emojis) */
(function () {
  window.VB = window.VB || {};

  var stickerCache = {};
  var thumbCache = {};

  function makeCanvas(w, h) {
    var c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }

  function rrect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  /* Builds a die-cut vinyl sticker with a crisp #FFFDF8 border and subtle outer edge */
  function makeDieCutSticker(size, borderPx, drawArtFn) {
    var art = makeCanvas(size, size);
    var actx = art.getContext('2d');
    drawArtFn(actx, size, size);

    var mask = makeCanvas(size, size);
    var mctx = mask.getContext('2d');
    mctx.drawImage(art, 0, 0);
    mctx.globalCompositeOperation = 'source-in';
    mctx.fillStyle = '#FFFDF8';
    mctx.fillRect(0, 0, size, size);

    var edgeMask = makeCanvas(size, size);
    var ectx = edgeMask.getContext('2d');
    ectx.drawImage(art, 0, 0);
    ectx.globalCompositeOperation = 'source-in';
    ectx.fillStyle = '#D5CBC0';
    ectx.fillRect(0, 0, size, size);

    var out = makeCanvas(size, size);
    var ctx = out.getContext('2d');
    var steps = 16;

    // Subtle outer paper cut edge for visibility on white/cream backgrounds
    for (var i = 0; i < steps; i++) {
      var a = (i / steps) * Math.PI * 2;
      ctx.drawImage(edgeMask, Math.cos(a) * (borderPx + 1.5), Math.sin(a) * (borderPx + 1.5));
    }
    // Crisp white vinyl die-cut border
    for (var j = 0; j < steps; j++) {
      var b = (j / steps) * Math.PI * 2;
      ctx.drawImage(mask, Math.cos(b) * borderPx, Math.sin(b) * borderPx);
    }
    ctx.drawImage(mask, 0, 0);
    // Original crisp vector art
    ctx.drawImage(art, 0, 0);
    return out;
  }

  function drawFourPointStar(ctx, cx, cy, outerR, innerR) {
    ctx.beginPath();
    for (var i = 0; i < 8; i++) {
      var r = i % 2 === 0 ? outerR : innerR;
      var a = (i * Math.PI) / 4 - Math.PI / 2;
      var x = cx + Math.cos(a) * r;
      var y = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
  }

  function drawHeartPath(ctx, cx, cy, scale) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);
    ctx.beginPath();
    ctx.moveTo(0, 26);
    ctx.bezierCurveTo(-48, -2, -52, -40, -24, -44);
    ctx.bezierCurveTo(-8, -46, 0, -32, 0, -22);
    ctx.bezierCurveTo(0, -32, 8, -46, 24, -44);
    ctx.bezierCurveTo(52, -40, 48, -2, 0, 26);
    ctx.closePath();
    ctx.restore();
  }

  /* 1. Tartan Washi Masking Tape with serrated torn edges */
  function drawTartanTape(ctx, width, height, variant) {
    var hw = width / 2;
    var hh = height / 2;
    var teeth = 6;
    var toothDepth = Math.min(7, width * 0.055);
    ctx.beginPath();
    ctx.moveTo(-hw + toothDepth, -hh);
    ctx.lineTo(hw - toothDepth, -hh);
    for (var r = 0; r < teeth; r++) {
      var yTop = -hh + (r / teeth) * height;
      var yMid = -hh + ((r + 0.5) / teeth) * height;
      ctx.lineTo(hw, yMid);
      ctx.lineTo(hw - toothDepth, yTop + height / teeth);
    }
    ctx.lineTo(-hw + toothDepth, hh);
    for (var l = teeth; l > 0; l--) {
      var yl = -hh + (l / teeth) * height;
      ctx.lineTo(-hw, yl - height / (teeth * 2));
      ctx.lineTo(-hw + toothDepth, yl - height / teeth);
    }
    ctx.closePath();

    ctx.save();
    ctx.clip();
    // Translucent paper tape body
    if (variant === 'gold') {
      ctx.fillStyle = 'rgba(210, 174, 104, 0.84)';
      ctx.fillRect(-hw, -hh, width, height);
      ctx.fillStyle = 'rgba(255, 248, 224, 0.34)';
      for (var gx = -hw; gx < hw; gx += 18) ctx.fillRect(gx, -hh, 5, height);
      ctx.fillStyle = 'rgba(138, 92, 34, 0.24)';
      ctx.fillRect(-hw, -3, width, 6);
    } else {
      ctx.fillStyle = 'rgba(154, 38, 52, 0.84)';
      ctx.fillRect(-hw, -hh, width, height);
      ctx.fillStyle = 'rgba(245, 224, 186, 0.30)';
      for (var cx = -hw; cx < hw; cx += 20) ctx.fillRect(cx, -hh, 4, height);
      ctx.fillStyle = 'rgba(245, 224, 186, 0.26)';
      ctx.fillRect(-hw, -hh + height * 0.28, width, 3.5);
      ctx.fillRect(-hw, hh - height * 0.28 - 3.5, width, 3.5);
      ctx.fillStyle = 'rgba(54, 10, 18, 0.28)';
      for (var dx = -hw + 10; dx < hw; dx += 20) ctx.fillRect(dx, -hh, 2, height);
    }
    // Delicate paper fiber sheen
    var sheen = ctx.createLinearGradient(0, -hh, 0, hh);
    sheen.addColorStop(0, 'rgba(255,255,255,0.18)');
    sheen.addColorStop(0.5, 'rgba(255,255,255,0)');
    sheen.addColorStop(1, 'rgba(0,0,0,0.12)');
    ctx.fillStyle = sheen;
    ctx.fillRect(-hw, -hh, width, height);
    ctx.restore();
  }

  /* 2. Champagne Toast (Die-Cut) */
  function getChampagneCanvas() {
    if (stickerCache['champagne-toast']) return stickerCache['champagne-toast'];
    var c = makeDieCutSticker(260, 9, function (ctx, s) {
      ctx.translate(s / 2, s / 2 + 8);

      function drawFlute(angle, tx, ty, withRibbon) {
        ctx.save();
        ctx.translate(tx, ty);
        ctx.rotate(angle);

        // Stem & foot
        ctx.strokeStyle = '#6D5D4E';
        ctx.lineWidth = 3.2;
        ctx.fillStyle = 'rgba(240, 245, 250, 0.78)';
        ctx.beginPath();
        ctx.moveTo(0, 16);
        ctx.lineTo(0, 74);
        ctx.stroke();

        ctx.beginPath();
        ctx.ellipse(0, 76, 22, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Outer glass bowl
        var gGlass = ctx.createLinearGradient(-22, -74, 22, 16);
        gGlass.addColorStop(0, 'rgba(255,255,255,0.92)');
        gGlass.addColorStop(0.5, 'rgba(232,240,248,0.68)');
        gGlass.addColorStop(1, 'rgba(205,216,228,0.82)');
        ctx.fillStyle = gGlass;
        ctx.beginPath();
        ctx.moveTo(-18, -74);
        ctx.lineTo(18, -74);
        ctx.lineTo(16, -8);
        ctx.quadraticCurveTo(14, 16, 0, 18);
        ctx.quadraticCurveTo(-14, 16, -16, -8);
        ctx.closePath();
        ctx.fill();

        // Golden champagne liquid
        ctx.save();
        ctx.clip();
        var gLiq = ctx.createLinearGradient(0, -48, 0, 18);
        gLiq.addColorStop(0, '#FBE29D');
        gLiq.addColorStop(0.55, '#E4B558');
        gLiq.addColorStop(1, '#C58A2C');
        ctx.fillStyle = gLiq;
        ctx.beginPath();
        ctx.moveTo(-22, -46);
        ctx.quadraticCurveTo(0, -39, 22, -46);
        ctx.lineTo(22, 24);
        ctx.lineTo(-22, 24);
        ctx.closePath();
        ctx.fill();

        // Meniscus shimmer
        ctx.fillStyle = 'rgba(255, 250, 226, 0.72)';
        ctx.beginPath();
        ctx.ellipse(0, -44, 17, 3.8, 0, 0, Math.PI * 2);
        ctx.fill();

        // Rising bubbles
        ctx.fillStyle = 'rgba(255, 252, 232, 0.88)';
        [[-5, -10, 2.2], [4, -22, 2.6], [-2, -31, 1.8], [7, -4, 1.9], [0, -14, 1.6], [3, -36, 2.1]].forEach(function (b) {
          ctx.beginPath();
          ctx.arc(b[0], b[1], b[2], 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.restore();

        // Crisp rim & glass outline
        ctx.strokeStyle = '#5F5144';
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.moveTo(-18, -74);
        ctx.lineTo(18, -74);
        ctx.lineTo(16, -8);
        ctx.quadraticCurveTo(14, 16, 0, 18);
        ctx.quadraticCurveTo(-14, 16, -16, -8);
        ctx.closePath();
        ctx.stroke();

        // Glass specular vertical highlight
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.lineWidth = 3.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-10, -64);
        ctx.lineTo(-10, -6);
        ctx.stroke();

        if (withRibbon) {
          ctx.fillStyle = '#B52B3C';
          ctx.strokeStyle = '#731522';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.ellipse(-7, 36, 7, 4, -0.3, 0, Math.PI * 2);
          ctx.ellipse(7, 36, 7, 4, 0.3, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(0, 36, 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      drawFlute(-0.24, -20, 8, true);
      drawFlute(0.24, 20, 8, false);

      // Golden starburst clink rays between rims
      ctx.save();
      ctx.translate(0, -76);
      ctx.fillStyle = '#E8B84E';
      drawFourPointStar(ctx, 0, 0, 18, 5);
      ctx.fill();
      ctx.strokeStyle = '#E8B84E';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      [[-20, -14, -30, -24], [20, -14, 30, -24], [0, -22, 0, -34]].forEach(function (ln) {
        ctx.beginPath();
        ctx.moveTo(ln[0], ln[1]);
        ctx.lineTo(ln[2], ln[3]);
        ctx.stroke();
      });
      ctx.restore();
    });
    stickerCache['champagne-toast'] = c;
    return c;
  }

  /* 3. Layered Satin Ribbon Bow (Die-Cut) */
  function getRibbonBowCanvas() {
    if (stickerCache['ribbon-bow']) return stickerCache['ribbon-bow'];
    var c = makeDieCutSticker(260, 9, function (ctx, s) {
      ctx.translate(s / 2, s / 2 - 14);

      function tail(dir) {
        ctx.save();
        ctx.scale(dir, 1);
        var gt = ctx.createLinearGradient(0, 8, 52, 86);
        gt.addColorStop(0, '#7E1526');
        gt.addColorStop(0.45, '#BA3449');
        gt.addColorStop(1, '#8D1B2D');
        ctx.fillStyle = gt;
        ctx.strokeStyle = '#580D19';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(6, 4);
        ctx.quadraticCurveTo(32, 34, 58, 76);
        ctx.lineTo(34, 68);
        ctx.lineTo(24, 86);
        ctx.quadraticCurveTo(10, 42, -2, 8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      tail(-1);
      tail(1);

      function loop(dir) {
        ctx.save();
        ctx.scale(dir, 1);
        // Back fold shadow
        ctx.fillStyle = '#6D1120';
        ctx.beginPath();
        ctx.moveTo(4, 0);
        ctx.bezierCurveTo(36, -42, 84, -36, 84, 4);
        ctx.bezierCurveTo(84, 34, 38, 30, 4, 8);
        ctx.closePath();
        ctx.fill();

        // Main glossy satin loop
        var gl = ctx.createLinearGradient(8, -32, 76, 26);
        gl.addColorStop(0, '#DC5268');
        gl.addColorStop(0.42, '#AD293E');
        gl.addColorStop(1, '#751323');
        ctx.fillStyle = gl;
        ctx.strokeStyle = '#580D19';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(6, -2);
        ctx.bezierCurveTo(36, -46, 92, -38, 86, 2);
        ctx.bezierCurveTo(82, 36, 36, 28, 6, 8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Inner crease shadow
        ctx.strokeStyle = 'rgba(70, 8, 18, 0.55)';
        ctx.lineWidth = 3.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(16, 2);
        ctx.quadraticCurveTo(44, -6, 62, 1);
        ctx.stroke();

        // Satin sheen highlight
        ctx.strokeStyle = 'rgba(255, 224, 230, 0.52)';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(26, -18);
        ctx.quadraticCurveTo(54, -28, 70, -10);
        ctx.stroke();
        ctx.restore();
      }
      loop(-1);
      loop(1);

      // Dimensional center knot
      var gk = ctx.createRadialGradient(-5, -6, 2, 0, 2, 22);
      gk.addColorStop(0, '#EB6D80');
      gk.addColorStop(0.55, '#B22A3F');
      gk.addColorStop(1, '#68101E');
      ctx.fillStyle = gk;
      ctx.strokeStyle = '#580D19';
      ctx.lineWidth = 2.4;
      rrect(ctx, -17, -15, 34, 30, 12);
      ctx.fill();
      ctx.stroke();

      // Tiny center pleat line
      ctx.strokeStyle = 'rgba(255,220,226,0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-7, -9);
      ctx.quadraticCurveTo(0, -11, 7, -9);
      ctx.stroke();
    });
    stickerCache['ribbon-bow'] = c;
    return c;
  }

  /* 4. Vintage Perforated 2027 Commemorative Postage Stamp */
  function getStamp2027Canvas() {
    if (stickerCache['stamp-2027']) return stickerCache['stamp-2027'];
    var c = makeCanvas(250, 210);
    var ctx = c.getContext('2d');
    var sw = 188, sh = 148;
    var ox = 22, oy = 26;

    // Cream stamp paper
    ctx.fillStyle = '#FCF5E8';
    ctx.fillRect(ox, oy, sw, sh);

    // Cut perforated semicircular notches along all 4 sides
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    var pitch = 18, nr = 5.2;
    for (var x = ox; x <= ox + sw; x += pitch) {
      ctx.beginPath(); ctx.arc(x, oy, nr, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(x, oy + sh, nr, 0, Math.PI * 2); ctx.fill();
    }
    for (var y = oy; y <= oy + sh; y += pitch) {
      ctx.beginPath(); ctx.arc(ox, y, nr, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(ox + sw, y, nr, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();

    // Subtle paper edge outline
    ctx.strokeStyle = 'rgba(130, 108, 86, 0.4)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(ox + 7, oy + 7, sw - 14, sh - 14);

    // Inner engraved frame
    ctx.strokeStyle = '#7D1B2A';
    ctx.lineWidth = 3;
    ctx.strokeRect(ox + 15, oy + 15, sw - 30, sh - 30);
    ctx.strokeStyle = '#C69742';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(ox + 20, oy + 20, sw - 40, sh - 40);

    // Mini midnight emblem banner
    ctx.fillStyle = '#182644';
    ctx.fillRect(ox + 24, oy + 24, sw - 48, 30);
    ctx.fillStyle = '#F2CF7E';
    ctx.font = "600 12px 'JetBrains Mono', ui-monospace, monospace";
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('VELVET POST · 01', ox + sw / 2, oy + 39);

    // Star crest
    ctx.fillStyle = '#C69742';
    drawFourPointStar(ctx, ox + sw / 2, oy + 69, 9, 3);
    ctx.fill();

    // Year typography
    ctx.fillStyle = '#7D1B2A';
    ctx.font = "700 44px 'Cormorant Garamond', Georgia, serif";
    ctx.fillText('2027', ox + sw / 2, oy + 100);

    ctx.fillStyle = '#4B3E34';
    ctx.font = "600 10.5px 'JetBrains Mono', ui-monospace, monospace";
    ctx.fillText('FIRST EDITION', ox + sw / 2, oy + 124);

    // Diagonal cancellation postmark ink overlay
    ctx.save();
    ctx.strokeStyle = 'rgba(32, 42, 62, 0.56)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(ox + sw - 18, oy + 36, 26, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(ox + sw - 18, oy + 36, 20, 0, Math.PI * 2);
    ctx.stroke();
    // Wavy cancellation lines
    for (var w = 0; w < 3; w++) {
      ctx.beginPath();
      var wy = oy + 26 + w * 9;
      ctx.moveTo(ox + sw - 64, wy);
      ctx.bezierCurveTo(ox + sw - 46, wy - 5, ox + sw - 34, wy + 5, ox + sw + 24, wy - 2);
      ctx.stroke();
    }
    ctx.restore();

    stickerCache['stamp-2027'] = c;
    return c;
  }

  /* 5. Embossed Melted Wax Seal with Envelope-Heart Relief */
  function getWaxSealCanvas() {
    if (stickerCache['wax-seal']) return stickerCache['wax-seal'];
    var c = makeCanvas(210, 210);
    var ctx = c.getContext('2d');
    ctx.translate(105, 105);

    // Organic irregular wax puddle
    var lobes = [74, 80, 72, 78, 84, 76, 70, 81, 75, 79, 83, 73, 77, 79];
    ctx.beginPath();
    for (var i = 0; i < lobes.length; i++) {
      var a = (i / lobes.length) * Math.PI * 2;
      var na = ((i + 0.5) / lobes.length) * Math.PI * 2;
      var r = lobes[i];
      var nr = (lobes[i] + lobes[(i + 1) % lobes.length]) * 0.5 + (i % 2 === 0 ? 5 : -3);
      var x = Math.cos(a) * r, y = Math.sin(a) * r;
      var cx = Math.cos(na) * nr, cy = Math.sin(na) * nr;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.quadraticCurveTo(cx, cy, x, y);
    }
    ctx.closePath();

    var grad = ctx.createRadialGradient(-24, -24, 12, 0, 0, 86);
    grad.addColorStop(0, '#B93344');
    grad.addColorStop(0.55, '#891826');
    grad.addColorStop(1, '#520B14');
    ctx.fillStyle = grad;
    ctx.fill();

    // Raised outer rim highlight
    ctx.strokeStyle = 'rgba(255, 214, 198, 0.25)';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Recessed stamp dish
    ctx.fillStyle = '#751420';
    ctx.beginPath();
    ctx.arc(0, 0, 56, 0, Math.PI * 2);
    ctx.fill();

    // Antique gold embossed double ring
    ctx.strokeStyle = '#E8BE6E';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(0, 0, 52, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(232, 190, 110, 0.65)';
    ctx.lineWidth = 1.4;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(0, 0, 45, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Embossed mini heart + star crest (no plain letters/emoji)
    ctx.fillStyle = '#F2CE84';
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 3;
    ctx.shadowOffsetY = 2;
    drawHeartPath(ctx, 0, 6, 0.56);
    ctx.fill();
    drawFourPointStar(ctx, 0, -24, 10, 3.2);
    ctx.fill();
    drawFourPointStar(ctx, -26, 2, 5.5, 2);
    ctx.fill();
    drawFourPointStar(ctx, 26, 2, 5.5, 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    stickerCache['wax-seal'] = c;
    return c;
  }

  /* 6. Metallic Gold Celestial Sparkle Sticker Set (Die-Cut) */
  function getGoldSparkleClusterCanvas() {
    if (stickerCache['gold-sparkles']) return stickerCache['gold-sparkles'];
    var c = makeDieCutSticker(240, 8, function (ctx, s) {
      var g = ctx.createLinearGradient(30, 30, 210, 210);
      g.addColorStop(0, '#FFF1BA');
      g.addColorStop(0.45, '#E3B454');
      g.addColorStop(1, '#AE7926');

      // Crescent moon
      ctx.save();
      ctx.translate(92, 122);
      ctx.rotate(-0.35);
      ctx.fillStyle = g;
      ctx.strokeStyle = '#7A5114';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, 52, 0.4, Math.PI * 2 - 0.4, false);
      ctx.quadraticCurveTo(-18, -4, 48, -20);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Ornate 8-point North star
      ctx.save();
      ctx.translate(154, 82);
      ctx.fillStyle = g;
      ctx.strokeStyle = '#7A5114';
      ctx.lineWidth = 2.2;
      drawFourPointStar(ctx, 0, 0, 36, 9);
      ctx.fill();
      ctx.stroke();
      ctx.rotate(Math.PI / 4);
      drawFourPointStar(ctx, 0, 0, 20, 6);
      ctx.fill();
      ctx.restore();

      // Secondary twinkle star
      ctx.fillStyle = g;
      ctx.strokeStyle = '#7A5114';
      ctx.lineWidth = 2;
      drawFourPointStar(ctx, 168, 160, 20, 5.5);
      ctx.fill();
      ctx.stroke();
    });
    stickerCache['gold-sparkles'] = c;
    return c;
  }

  /* 7. Korean Puffy Glossy Hearts + Hand-Lettered Tag (Die-Cut) */
  function getHeartDoodlesCanvas() {
    if (stickerCache['heart-doodles']) return stickerCache['heart-doodles'];
    var c = makeDieCutSticker(250, 9, function (ctx) {
      function puffyHeart(cx, cy, scale, rot, colors, stroke) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(rot);
        var grad = ctx.createRadialGradient(-10 * scale, -22 * scale, 4, 0, 0, 54 * scale);
        grad.addColorStop(0, colors[0]);
        grad.addColorStop(0.55, colors[1]);
        grad.addColorStop(1, colors[2]);
        drawHeartPath(ctx, 0, 0, scale);
        ctx.fillStyle = grad;
        ctx.fill();
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 2.6;
        ctx.stroke();

        // Glossy curved specular highlight bean
        ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
        ctx.beginPath();
        ctx.ellipse(-18 * scale, -22 * scale, 9 * scale, 5 * scale, -0.58, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(-8 * scale, -30 * scale, 3.2 * scale, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      puffyHeart(98, 128, 1.32, -0.18, ['#FF90A2', '#DE3A56', '#9B1A33'], '#5F0E1F');
      puffyHeart(168, 92, 0.78, 0.24, ['#FFE1E6', '#F48DA2', '#CC5670'], '#7C2B3F');

      // Mini hand-drawn starburst accent
      ctx.fillStyle = '#E8BE66';
      ctx.strokeStyle = '#7A5416';
      ctx.lineWidth = 1.6;
      drawFourPointStar(ctx, 166, 164, 15, 4.5);
      ctx.fill();
      ctx.stroke();
    });
    stickerCache['heart-doodles'] = c;
    return c;
  }

  /* 8. Brushed-Brass Bulldog Photo Clip + Corner Tabs */
  function getBrassClipCanvas() {
    if (stickerCache['film-clips']) return stickerCache['film-clips'];
    var c = makeCanvas(200, 200);
    var ctx = c.getContext('2d');
    ctx.translate(100, 108);

    // Chrome wire loop handles at top
    ctx.strokeStyle = '#D9D2C5';
    ctx.lineWidth = 5.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-22, -16);
    ctx.bezierCurveTo(-40, -74, 40, -74, 22, -16);
    ctx.stroke();
    ctx.strokeStyle = '#6E6458';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Brushed brass trapezoid jaw
    var gBrass = ctx.createLinearGradient(-48, -22, 48, 36);
    gBrass.addColorStop(0, '#F3D68C');
    gBrass.addColorStop(0.35, '#C99B44');
    gBrass.addColorStop(0.68, '#F6DDA0');
    gBrass.addColorStop(1, '#8F6722');
    ctx.fillStyle = gBrass;
    ctx.strokeStyle = '#5E4212';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-30, -18);
    ctx.lineTo(30, -18);
    ctx.lineTo(54, 34);
    ctx.lineTo(-54, 34);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Bottom rolled grip lip
    ctx.fillStyle = '#9D7326';
    rrect(ctx, -56, 26, 112, 12, 6);
    ctx.fill();
    ctx.stroke();

    // Top hinge cylinder
    ctx.fillStyle = gBrass;
    rrect(ctx, -34, -26, 68, 16, 8);
    ctx.fill();
    ctx.stroke();

    stickerCache['film-clips'] = c;
    return c;
  }

  function getStickerCanvas(stickerId) {
    switch (stickerId) {
      case 'champagne-toast': return getChampagneCanvas();
      case 'ribbon-bow': return getRibbonBowCanvas();
      case 'stamp-2027': return getStamp2027Canvas();
      case 'wax-seal': return getWaxSealCanvas();
      case 'gold-sparkles': return getGoldSparkleClusterCanvas();
      case 'heart-doodles': return getHeartDoodlesCanvas();
      case 'film-clips': return getBrassClipCanvas();
      case 'lucky-fai-chun': return getFaiChunCanvas();
      case 'hk-neon-sign': return getHkNeonSignCanvas();
      case 'y2k-butterfly': return getY2kButterflyCanvas();
      case 'birthday-cake': return getBirthdayCakeCanvas();
      case 'washi-tape': {
        if (stickerCache['washi-tape']) return stickerCache['washi-tape'];
        var tc = makeCanvas(220, 120);
        var tctx = tc.getContext('2d');
        tctx.save();
        tctx.translate(110, 60);
        tctx.rotate(-0.14);
        drawTartanTape(tctx, 174, 48, 'burgundy');
        tctx.restore();
        stickerCache['washi-tape'] = tc;
        return tc;
      }
      default:
        return null;
    }
  }

  function getThumbnailUrl(stickerId) {
    if (thumbCache[stickerId]) return thumbCache[stickerId];
    var src = getStickerCanvas(stickerId);
    if (!src) return '';
    var t = makeCanvas(112, 112);
    var tctx = t.getContext('2d');
    var scale = Math.min(98 / src.width, 98 / src.height);
    var dw = src.width * scale;
    var dh = src.height * scale;
    tctx.shadowColor = 'rgba(40, 24, 18, 0.22)';
    tctx.shadowBlur = 5;
    tctx.shadowOffsetY = 2;
    tctx.drawImage(src, (112 - dw) / 2, (112 - dh) / 2, dw, dh);
    var url = t.toDataURL('image/png');
    thumbCache[stickerId] = url;
    return url;
  }

  function drawWithShadow(ctx, img, cx, cy, size, rot) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot || 0);
    ctx.shadowColor = 'rgba(0, 0, 0, 0.28)';
    ctx.shadowBlur = 16;
    ctx.shadowOffsetY = 7;
    var ratio = img.width / img.height;
    var dw = ratio >= 1 ? size : size * ratio;
    var dh = ratio >= 1 ? size / ratio : size;
    ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
    ctx.restore();
  }

  function drawCornerTab(ctx, x, y, dx, dy, sz) {
    ctx.save();
    ctx.fillStyle = '#CFA24E';
    ctx.strokeStyle = '#755318';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + dx * sz, y);
    ctx.lineTo(x, y + dy * sz);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  /* 9. Auspicious Vermilion Gold Fai Chun (賀歲金福字) */
  function getFaiChunCanvas() {
    if (stickerCache['lucky-fai-chun']) return stickerCache['lucky-fai-chun'];
    var c = makeDieCutSticker(240, 8, function (ctx, s) {
      ctx.translate(s / 2, s / 2);
      ctx.rotate(Math.PI / 4);
      var sz = 122;
      var g = ctx.createLinearGradient(-sz / 2, -sz / 2, sz / 2, sz / 2);
      g.addColorStop(0, '#C8222A');
      g.addColorStop(0.55, '#9A141B');
      g.addColorStop(1, '#6E0A10');
      ctx.fillStyle = g;
      rrect(ctx, -sz / 2, -sz / 2, sz, sz, 8);
      ctx.fill();
      ctx.strokeStyle = '#E8BE62';
      ctx.lineWidth = 4;
      rrect(ctx, -sz / 2 + 8, -sz / 2 + 8, sz - 16, sz - 16, 4);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(248, 224, 152, 0.55)';
      ctx.lineWidth = 1.4;
      rrect(ctx, -sz / 2 + 14, -sz / 2 + 14, sz - 28, sz - 28, 2);
      ctx.stroke();
      ctx.rotate(-Math.PI / 4);
      ctx.fillStyle = '#F7D782';
      ctx.font = "700 66px 'Noto Serif TC', Georgia, serif";
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(65, 8, 10, 0.55)';
      ctx.shadowBlur = 4;
      ctx.fillText('福', 0, 3);
      ctx.shadowBlur = 0;
    });
    stickerCache['lucky-fai-chun'] = c;
    return c;
  }

  /* 10. Retro Hong Kong Neon Sign (港風霓虹牌) */
  function getHkNeonSignCanvas() {
    if (stickerCache['hk-neon-sign']) return stickerCache['hk-neon-sign'];
    var c = makeDieCutSticker(250, 8, function (ctx, s) {
      ctx.translate(s / 2, s / 2);
      var w = 186, h = 110;
      ctx.fillStyle = '#122220';
      rrect(ctx, -w / 2, -h / 2, w, h, 16);
      ctx.fill();
      ctx.strokeStyle = '#4AF2D0';
      ctx.lineWidth = 4.5;
      ctx.shadowColor = 'rgba(74, 242, 208, 0.8)';
      ctx.shadowBlur = 12;
      rrect(ctx, -w / 2 + 8, -h / 2 + 8, w - 16, h - 16, 11);
      ctx.stroke();
      ctx.shadowColor = 'rgba(255, 88, 158, 0.9)';
      ctx.shadowBlur = 12;
      ctx.fillStyle = '#FF7EB6';
      ctx.font = "700 32px 'Noto Serif TC', sans-serif";
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('港風夜', 0, -10);
      ctx.shadowColor = 'rgba(255, 224, 128, 0.8)';
      ctx.fillStyle = '#FFE496';
      ctx.font = "600 14px 'JetBrains Mono', monospace";
      ctx.fillText('HK NEON · 90s', 0, 25);
      ctx.shadowBlur = 0;
    });
    stickerCache['hk-neon-sign'] = c;
    return c;
  }

  /* 11. Y2K Holographic Iridescent Butterfly (千禧幻彩蝶) */
  function getY2kButterflyCanvas() {
    if (stickerCache['y2k-butterfly']) return stickerCache['y2k-butterfly'];
    var c = makeDieCutSticker(240, 8, function (ctx, s) {
      ctx.translate(s / 2, s / 2 + 4);
      function wing(dir) {
        ctx.save();
        ctx.scale(dir, 1);
        var gw = ctx.createLinearGradient(0, -68, 86, 56);
        gw.addColorStop(0, '#9FA8FF');
        gw.addColorStop(0.45, '#E4C2FF');
        gw.addColorStop(0.75, '#B2EBF8');
        gw.addColorStop(1, '#757EF0');
        ctx.fillStyle = gw;
        ctx.strokeStyle = '#403B8C';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(4, -6);
        ctx.bezierCurveTo(38, -78, 98, -60, 82, -6);
        ctx.bezierCurveTo(72, 18, 28, 16, 4, 4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(4, 4);
        ctx.bezierCurveTo(42, 6, 76, 36, 52, 62);
        ctx.bezierCurveTo(32, 76, 10, 44, 4, 16);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.68)';
        ctx.beginPath();
        ctx.ellipse(46, -24, 16, 8, -0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(36, 34, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      wing(-1);
      wing(1);
      ctx.fillStyle = '#383278';
      rrect(ctx, -5, -24, 10, 52, 5);
      ctx.fill();
      ctx.strokeStyle = '#383278';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-2, -24); ctx.quadraticCurveTo(-18, -54, -26, -50);
      ctx.moveTo(2, -24); ctx.quadraticCurveTo(18, -54, 26, -50);
      ctx.stroke();
    });
    stickerCache['y2k-butterfly'] = c;
    return c;
  }

  /* 12. Vintage Strawberry Cream Birthday Cake (奶油生日蛋糕) */
  function getBirthdayCakeCanvas() {
    if (stickerCache['birthday-cake']) return stickerCache['birthday-cake'];
    var c = makeDieCutSticker(240, 8, function (ctx, s) {
      ctx.translate(s / 2, s / 2 + 18);
      ctx.fillStyle = '#F5E4C8';
      ctx.strokeStyle = '#9C734B';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(0, 48, 76, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      var gb = ctx.createLinearGradient(-56, -8, 56, 44);
      gb.addColorStop(0, '#FFF5DC');
      gb.addColorStop(1, '#F2D6A2');
      ctx.fillStyle = gb;
      ctx.strokeStyle = '#9A6844';
      ctx.lineWidth = 2.5;
      rrect(ctx, -56, -12, 112, 56, 12);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#E56B8B';
      ctx.fillRect(-54, 14, 108, 9);
      ctx.fillStyle = '#FFFBF2';
      ctx.beginPath();
      ctx.moveTo(-58, -10);
      ctx.quadraticCurveTo(-58, -28, 0, -28);
      ctx.quadraticCurveTo(58, -28, 58, -10);
      ctx.quadraticCurveTo(44, 6, 30, -6);
      ctx.quadraticCurveTo(16, 10, 0, -5);
      ctx.quadraticCurveTo(-16, 10, -30, -6);
      ctx.quadraticCurveTo(-44, 6, -58, -10);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#D4B898';
      ctx.lineWidth = 2;
      ctx.stroke();
      [[-30, -24], [30, -24]].forEach(function (pt) {
        ctx.fillStyle = '#D93B54';
        ctx.beginPath();
        ctx.arc(pt[0], pt[1], 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#538D4E';
        ctx.fillRect(pt[0] - 4, pt[1] - 12, 8, 4);
      });
      ctx.fillStyle = '#6FA8DC';
      ctx.strokeStyle = '#3B6E9C';
      ctx.lineWidth = 2;
      rrect(ctx, -7, -64, 14, 40, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFF';
      ctx.fillRect(-6, -54, 12, 6);
      ctx.fillRect(-6, -40, 12, 6);
      ctx.fillStyle = '#FFB732';
      ctx.beginPath();
      ctx.moveTo(0, -88);
      ctx.quadraticCurveTo(12, -74, 0, -66);
      ctx.quadraticCurveTo(-12, -74, 0, -88);
      ctx.fill();
      ctx.fillStyle = '#FFF7C2';
      ctx.beginPath();
      ctx.ellipse(0, -73, 3.5, 6, 0, 0, Math.PI * 2);
      ctx.fill();
    });
    stickerCache['birthday-cake'] = c;
    return c;
  }

  /* Places all selected custom stickers cleanly around strip bounds */
  function drawCardStickers(ctx, w, h, stickerIds, stripBounds) {
    if (!stickerIds || !stickerIds.length) return;
    var primary = stripBounds[0] || { cx: w * 0.5, cy: h * 0.5, top: h * 0.14, bottom: h * 0.86, left: w * 0.2, right: w * 0.8, width: w * 0.6, height: h * 0.72, rot: 0 };
    var last = stripBounds[stripBounds.length - 1] || primary;
    var isSoloStrip = Math.abs(w - primary.width) < 40;
    var s = Math.min(w, h);

    stickerIds.forEach(function (id) {
      if (id === 'washi-tape') {
        stripBounds.forEach(function (b, idx) {
          ctx.save();
          ctx.translate(b.cx, isSoloStrip ? b.top + 16 : b.top + 2);
          ctx.rotate(idx === 0 ? -0.10 : 0.09);
          ctx.shadowColor = 'rgba(0,0,0,0.22)';
          ctx.shadowBlur = 9;
          ctx.shadowOffsetY = 3;
          drawTartanTape(ctx, Math.min(180, b.width * 0.42), 38, idx === 0 ? 'burgundy' : 'gold');
          ctx.restore();
        });
      } else if (id === 'stamp-2027') {
        var isTall = h / w > 1.5;
        var sx = isSoloStrip ? w * 0.78 : isTall ? w * 0.77 : w * 0.86;
        var sy = isSoloStrip ? h * 0.08 : isTall ? Math.max(122, primary.top - 96) : Math.max(106, primary.top + 14);
        drawWithShadow(ctx, getStamp2027Canvas(), sx, sy, s * 0.195, 0.11);
      } else if (id === 'champagne-toast') {
        var isTallC = h / w > 1.5;
        var cx = isSoloStrip ? w * 0.18 : w * 0.18;
        var cy = isSoloStrip ? h * 0.87 : isTallC ? Math.min(h - 140, primary.bottom + 88) : Math.min(h - 102, primary.bottom - 18);
        drawWithShadow(ctx, getChampagneCanvas(), cx, cy, s * 0.185, -0.11);
      } else if (id === 'ribbon-bow') {
        var bx = isSoloStrip ? w * 0.5 : last.cx;
        var by = isSoloStrip ? h * 0.05 : last.top + 2;
        drawWithShadow(ctx, getRibbonBowCanvas(), bx, by, s * 0.17, stripBounds.length > 1 ? 0.06 : -0.04);
      } else if (id === 'wax-seal') {
        var isTallW = h / w > 1.5;
        var wx = isSoloStrip ? w * 0.82 : w * 0.5;
        var wy = isSoloStrip ? h * 0.89 : isTallW ? Math.min(h - 118, h * 0.90) : h - 78;
        drawWithShadow(ctx, getWaxSealCanvas(), wx, wy, s * 0.132, -0.08);
      } else if (id === 'gold-sparkles') {
        var isTallG = h / w > 1.5;
        var gImg = getGoldSparkleClusterCanvas();
        drawWithShadow(ctx, gImg, isSoloStrip ? w * 0.14 : w * 0.17, isSoloStrip ? h * 0.11 : isTallG ? Math.max(128, primary.top - 92) : Math.max(110, primary.top + 4), s * 0.155, -0.14);
        if (!isSoloStrip) {
          drawWithShadow(ctx, gImg, w * 0.49, isTallG ? Math.max(120, primary.top - 90) : 92, s * 0.115, 0.24);
        }
      } else if (id === 'heart-doodles') {
        var isTallH = h / w > 1.5;
        drawWithShadow(
          ctx,
          getHeartDoodlesCanvas(),
          isSoloStrip ? w * 0.18 : w * 0.82,
          isSoloStrip ? h * 0.50 : isTallH ? Math.min(h - 140, last.bottom + 82) : Math.min(h - 102, last.bottom - 14),
          s * 0.155,
          0.16
        );
      } else if (id === 'film-clips') {
        drawWithShadow(ctx, getBrassClipCanvas(), primary.left + 68, primary.top - 12, s * 0.118, primary.rot || -0.04);
        if (!isSoloStrip) {
          stripBounds.forEach(function (b) {
            ctx.save();
            ctx.translate(b.cx, b.cy);
            ctx.rotate(b.rot || 0);
            var hww = b.width / 2;
            var hhh = b.height / 2;
            drawCornerTab(ctx, -hww, hhh, 1, -1, 34);
            drawCornerTab(ctx, hww, hhh, -1, -1, 34);
            ctx.restore();
          });
        }
      } else if (id === 'lucky-fai-chun') {
        var isTallF = h / w > 1.5;
        drawWithShadow(ctx, getFaiChunCanvas(), isSoloStrip ? w * 0.80 : w * 0.82, isSoloStrip ? h * 0.12 : isTallF ? Math.max(126, primary.top - 88) : Math.max(106, primary.top + 10), s * 0.17, -0.08);
      } else if (id === 'hk-neon-sign') {
        var isTallN = h / w > 1.5;
        drawWithShadow(ctx, getHkNeonSignCanvas(), isSoloStrip ? w * 0.22 : w * 0.22, isSoloStrip ? h * 0.10 : isTallN ? Math.max(120, primary.top - 92) : Math.max(98, primary.top + 8), s * 0.20, -0.06);
      } else if (id === 'y2k-butterfly') {
        var isTallB = h / w > 1.5;
        drawWithShadow(ctx, getY2kButterflyCanvas(), isSoloStrip ? w * 0.82 : w * 0.82, isSoloStrip ? h * 0.45 : isTallB ? Math.min(h - 138, last.bottom + 76) : Math.min(h - 98, last.bottom - 14), s * 0.165, 0.18);
      } else if (id === 'birthday-cake') {
        var isTallK = h / w > 1.5;
        drawWithShadow(ctx, getBirthdayCakeCanvas(), isSoloStrip ? w * 0.20 : w * 0.18, isSoloStrip ? h * 0.86 : isTallK ? Math.min(h - 142, primary.bottom + 82) : Math.min(h - 104, primary.bottom - 14), s * 0.18, -0.07);
      }
    });
  }

  /* Draws user-placed draggable/scalable/rotatable stickers */
  function drawPlacedStickers(ctx, w, h, placedStickers, selectedUid) {
    if (!placedStickers || !placedStickers.length) return;
    var s = Math.min(w, h);
    placedStickers.forEach(function (item) {
      var img = getStickerCanvas(item.id);
      if (!img) return;
      var cx = item.x * w;
      var cy = item.y * h;
      var size = s * 0.175 * (item.scale || 1);
      drawWithShadow(ctx, img, cx, cy, size, item.rot || 0);

      if (selectedUid && selectedUid === item.uid) {
        var ratio = img.width / img.height;
        var dw = ratio >= 1 ? size : size * ratio;
        var dh = ratio >= 1 ? size / ratio : size;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(item.rot || 0);
        ctx.strokeStyle = '#FFF8EE';
        ctx.lineWidth = Math.max(3, s * 0.004);
        ctx.setLineDash([12, 8]);
        ctx.strokeRect(-dw / 2 - 8, -dh / 2 - 8, dw + 16, dh + 16);
        ctx.strokeStyle = '#7E1A2B';
        ctx.lineWidth = Math.max(1.5, s * 0.002);
        ctx.strokeRect(-dw / 2 - 8, -dh / 2 - 8, dw + 16, dh + 16);
        ctx.restore();
      }
    });
  }

  /* Hit-test topmost placed sticker at normalized card coordinates (nx, ny) */
  function hitTestPlacedSticker(w, h, placedStickers, nx, ny) {
    if (!placedStickers || !placedStickers.length) return null;
    var s = Math.min(w, h);
    var px = nx * w;
    var py = ny * h;
    for (var i = placedStickers.length - 1; i >= 0; i--) {
      var item = placedStickers[i];
      var img = getStickerCanvas(item.id);
      if (!img) continue;
      var size = s * 0.175 * (item.scale || 1);
      var ratio = img.width / img.height;
      var dw = ratio >= 1 ? size : size * ratio;
      var dh = ratio >= 1 ? size / ratio : size;
      var dx = px - item.x * w;
      var dy = py - item.y * h;
      var cos = Math.cos(-(item.rot || 0));
      var sin = Math.sin(-(item.rot || 0));
      var lx = dx * cos - dy * sin;
      var ly = dx * sin + dy * cos;
      if (Math.abs(lx) <= dw * 0.56 && Math.abs(ly) <= dh * 0.56) {
        return item;
      }
    }
    return null;
  }

  /* Draws smooth freehand doodle / signature strokes in normalized coordinates */
  function drawDoodleStrokes(ctx, w, h, strokes) {
    if (!strokes || !strokes.length) return;
    var s = Math.min(w, h);
    strokes.forEach(function (st) {
      if (!st || !st.points || st.points.length < 1) return;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = st.color || '#FFF8EE';
      ctx.fillStyle = st.color || '#FFF8EE';
      ctx.lineWidth = Math.max(2, (st.size || 6) * (s / 1080));
      if (st.glow) {
        ctx.shadowColor = st.color || '#FFF8EE';
        ctx.shadowBlur = Math.max(8, (st.size || 6) * 2.2 * (s / 1080));
      }
      var pts = st.points;
      if (pts.length === 1) {
        ctx.beginPath();
        ctx.arc(pts[0].x * w, pts[0].y * h, ctx.lineWidth * 0.5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.moveTo(pts[0].x * w, pts[0].y * h);
        for (var i = 1; i < pts.length - 1; i++) {
          var mx = ((pts[i].x + pts[i + 1].x) / 2) * w;
          var my = ((pts[i].y + pts[i + 1].y) / 2) * h;
          ctx.quadraticCurveTo(pts[i].x * w, pts[i].y * h, mx, my);
        }
        var lastPt = pts[pts.length - 1];
        ctx.lineTo(lastPt.x * w, lastPt.y * h);
        ctx.stroke();
      }
      ctx.restore();
    });
  }

  window.VB.Stickers = {
    drawCardStickers: drawCardStickers,
    drawPlacedStickers: drawPlacedStickers,
    hitTestPlacedSticker: hitTestPlacedSticker,
    drawDoodleStrokes: drawDoodleStrokes,
    getThumbnailUrl: getThumbnailUrl,
    getStickerCanvas: getStickerCanvas,
  };
})();
