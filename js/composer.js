/* Velvet Booth — High-DPI Strip & Social Card Compositor + PNG / Motion Video Exporter */
(function () {
  window.VB = window.VB || {};

  function getFrameSpec(frameId) {
    var list = window.VB.STRIP_FRAMES;
    for (var i = 0; i < list.length; i++) if (list[i].id === frameId) return list[i];
    return list[0];
  }

  function getFontSpec(fontId) {
    var list = window.VB.FONTS;
    for (var i = 0; i < list.length; i++) if (list[i].id === fontId) return list[i];
    return list[0];
  }

  function clampVal(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  function clampTransform(img, cellAspect, tf, lockZoom) {
    var iw = (img && (img.videoWidth || img.naturalWidth || img.width)) || 1;
    var ih = (img && (img.videoHeight || img.naturalHeight || img.height)) || 1;
    var dw = cellAspect || (4 / 3);
    var dh = 1;
    var baseScale = Math.max(dw / iw, dh / ih);

    var rawX = (tf && typeof tf.x === 'number') ? tf.x : 0;
    var rawY = (tf && typeof tf.y === 'number') ? tf.y : 0;
    var rawZ = (tf && typeof tf.zoom === 'number') ? tf.zoom : 1;
    var flipX = !!(tf && tf.flipX);
    var rotDeg = clampVal((tf && typeof tf.rotDeg === 'number') ? tf.rotDeg : 0, -15, 15);
    var rad = Math.abs((rotDeg * Math.PI) / 180);
    var rotScale = Math.cos(rad) + Math.sin(rad) * Math.max(dw / dh, dh / dw);

    if (lockZoom) {
      var z = clampVal(rawZ, 1, 2.5);
      var effZLock = z * rotScale;
      var maxFreeX = Math.max(0, (iw * baseScale * effZLock - dw * rotScale) / (2 * dw));
      var maxFreeY = Math.max(0, (ih * baseScale * effZLock - dh * rotScale) / (2 * dh));
      return {
        x: clampVal(rawX, -maxFreeX, maxFreeX),
        y: clampVal(rawY, -maxFreeY, maxFreeY),
        zoom: z,
        flipX: flipX,
        rotDeg: rotDeg,
      };
    }

    var maxFreeXAtMax = Math.max(0, (iw * baseScale * 2.5 - dw) / (2 * dw));
    var maxFreeYAtMax = Math.max(0, (ih * baseScale * 2.5 - dh) / (2 * dh));
    var x = clampVal(rawX, -Math.min(0.65, maxFreeXAtMax), Math.min(0.65, maxFreeXAtMax));
    var y = clampVal(rawY, -Math.min(0.65, maxFreeYAtMax), Math.min(0.65, maxFreeYAtMax));
    var minZoomX = (dw * (1 + 2 * Math.abs(x))) / (iw * baseScale);
    var minZoomY = (dh * (1 + 2 * Math.abs(y))) / (ih * baseScale);
    var effZ = Math.min(2.5, Math.max(1, rawZ, minZoomX, minZoomY));
    return { x: x, y: y, zoom: effZ, flipX: flipX, rotDeg: rotDeg };
  }

  function drawCoverImage(ctx, img, dx, dy, dw, dh, transform) {
    var iw = img.videoWidth || img.naturalWidth || img.width || 1;
    var ih = img.videoHeight || img.naturalHeight || img.height || 1;
    var baseScale = Math.max(dw / iw, dh / ih);
    var tx = clampVal((transform && typeof transform.x === 'number') ? transform.x : 0, -0.65, 0.65);
    var ty = clampVal((transform && typeof transform.y === 'number') ? transform.y : 0, -0.65, 0.65);
    var tz = clampVal((transform && typeof transform.zoom === 'number') ? transform.zoom : 1, 1, 2.5);
    var flipX = !!(transform && transform.flipX);
    var rotDeg = clampVal((transform && typeof transform.rotDeg === 'number') ? transform.rotDeg : 0, -15, 15);
    var rad = (rotDeg * Math.PI) / 180;
    var absRad = Math.abs(rad);
    var rotScale = Math.cos(absRad) + Math.sin(absRad) * Math.max(dw / dh, dh / dw);

    var minZoomX = (dw * (1 + 2 * Math.abs(tx))) / (iw * baseScale);
    var minZoomY = (dh * (1 + 2 * Math.abs(ty))) / (ih * baseScale);
    var effZ = Math.max(tz, minZoomX, minZoomY) * rotScale;
    var rw = iw * baseScale * effZ;
    var rh = ih * baseScale * effZ;

    if (!flipX && Math.abs(rotDeg) < 0.05) {
      var drawX = dx + (dw - rw) / 2 + tx * dw;
      var drawY = dy + (dh - rh) / 2 + ty * dh;
      ctx.drawImage(img, 0, 0, iw, ih, drawX, drawY, rw, rh);
      return;
    }

    ctx.save();
    ctx.translate(dx + dw / 2, dy + dh / 2);
    if (Math.abs(rotDeg) >= 0.05) ctx.rotate(rad);
    if (flipX) ctx.scale(-1, 1);
    var ox = -rw / 2 + (flipX ? -tx : tx) * dw;
    var oy = -rh / 2 + ty * dh;
    ctx.drawImage(img, 0, 0, iw, ih, ox, oy, rw, rh);
    ctx.restore();
  }

  function drawRoundRect(ctx, x, y, w, h, r) {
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

  function drawSprockets(ctx, w, h) {
    ctx.save();
    ctx.fillStyle = 'rgba(245, 240, 230, 0.22)';
    var sw = 9;
    var sh = 14;
    var gap = 36;
    for (var y = 18; y < h - 22; y += gap) {
      drawRoundRect(ctx, 8, y, sw, sh, 2);
      ctx.fill();
      drawRoundRect(ctx, w - 8 - sw, y, sw, sh, 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /* Renders a single strip (1x4 vertical) or 2x2 grid canvas */
  function renderStripCanvas(photoCanvases, opts) {
    var frame = getFrameSpec(opts.frameId);
    var font = getFontSpec(opts.fontId);
    var isGrid = opts.layoutMode === 'grid4';
    var padX = frame.sprockets ? 26 : 22;
    var padTop = 24;
    var gap = 14;
    var footerH = opts.note ? 114 : 84;

    var cols = isGrid ? 2 : 1;
    var rows = isGrid ? 2 : photoCanvases.length || 4;
    var cellW = isGrid ? 260 : 320;
    var cellH = isGrid ? 260 : 240;

    var w = padX * 2 + cols * cellW + (cols - 1) * gap;
    var h = padTop + rows * cellH + (rows - 1) * gap + footerH;

    var c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    var ctx = c.getContext('2d');

    // Strip paper base
    ctx.fillStyle = frame.bg;
    drawRoundRect(ctx, 0, 0, w, h, 3);
    ctx.fill();

    // Subtle paper grain border
    ctx.strokeStyle = 'rgba(0,0,0,0.08)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(0.75, 0.75, w - 1.5, h - 1.5);

    if (frame.sprockets) {
      drawSprockets(ctx, w, h);
    }

    // Subtle gold inner hairline for gold-foil frames
    if (frame.id === 'midnight-gold' || frame.goldHairline) {
      ctx.strokeStyle = 'rgba(230,194,122,0.34)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(8, 8, w - 16, h - 16);
    }

    // Draw each photo slot
    var total = cols * rows;
    for (var i = 0; i < total; i++) {
      var col = i % cols;
      var row = Math.floor(i / cols);
      var x = padX + col * (cellW + gap);
      var y = padTop + row * (cellH + gap);

      ctx.save();
      drawRoundRect(ctx, x, y, cellW, cellH, 2);
      ctx.clip();

      var src = photoCanvases[i];
      if (src) {
        var tf = (opts.transforms && opts.transforms[i]) || null;
        drawCoverImage(ctx, src, x, y, cellW, cellH, tf);
      } else {
        ctx.fillStyle = '#E5DFD6';
        ctx.fillRect(x, y, cellW, cellH);
      }

      // Optional vintage orange LED timestamp on bottom-right corner
      if (opts.timestamp && src) {
        var stamp = opts.timestampText || "'27 01 01";
        ctx.font = "600 13px 'JetBrains Mono', ui-monospace, monospace";
        ctx.textAlign = 'right';
        ctx.fillStyle = 'rgba(255, 134, 48, 0.9)';
        ctx.shadowColor = 'rgba(255, 92, 0, 0.65)';
        ctx.shadowBlur = 4;
        ctx.fillText(stamp, x + cellW - 10, y + cellH - 10);
        ctx.shadowBlur = 0;
      }

      ctx.restore();

      // Inner crisp frame
      ctx.strokeStyle = frame.innerBorder;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x + 0.5, y + 0.5, cellW - 1, cellH - 1);

      // Tiny film frame number on sprocket film
      if (frame.sprockets) {
        ctx.fillStyle = 'rgba(232,188,108,0.72)';
        ctx.font = "500 9px 'JetBrains Mono', monospace";
        ctx.textAlign = 'left';
        ctx.fillText('0' + ((opts.stripOffset || 0) + i + 1) + 'A', x + 4, y - 3);
      }
    }

    // Footer title
    var titleY = h - (opts.note ? 62 : 36);
    ctx.fillStyle = frame.ink;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    var titleText = (opts.title || 'Happy New Year 2027').trim();
    var fontSize = opts.fontId === 'cursive' ? 36 : opts.fontId === 'mono' ? 19 : 26;
    if (titleText.length > 20) fontSize = Math.round(fontSize * 0.8);
    ctx.font = (opts.fontId === 'cursive' ? '400 ' : '600 ') + fontSize + 'px ' + font.css;
    ctx.fillText(titleText, w / 2, titleY, w - 36);

    // Optional date / note line
    if (opts.note && opts.note.trim()) {
      ctx.fillStyle = frame.muted;
      ctx.font = "500 11.5px 'Noto Sans TC', 'JetBrains Mono', sans-serif";
      ctx.fillText(opts.note.trim(), w / 2, h - 22, w - 36);
    }

    return c;
  }

  /* Full Card Compositor (9:16 Story, 4:5 Post, or pure strip) */
  function renderCard(targetCanvas, processedPhotos, opts) {
    var ratio = opts.aspect || '9:16';
    var w = 1080;
    var h = ratio === '9:16' ? 1920 : ratio === '4:5' ? 1350 : 1220;

    var isGrid = opts.layoutMode === 'grid4';
    var useBoth = !isGrid && opts.layoutMode === 'dual8' && opts.stripSelection === 'both';
    var allTf = opts.slotTransforms || [];

    if (ratio === 'strip') {
      var singleIdx = opts.stripSelection === 'strip2' ? processedPhotos.slice(4, 8) : processedPhotos.slice(0, 4);
      var singleTf = opts.stripSelection === 'strip2' ? allTf.slice(4, 8) : allTf.slice(0, 4);
      var soloStrip = renderStripCanvas(singleIdx, {
        frameId: opts.frameId,
        fontId: opts.fontId,
        layoutMode: isGrid ? 'grid4' : 'single4',
        title: opts.title,
        note: opts.note,
        timestamp: opts.timestamp,
        timestampText: opts.timestampText,
        stripOffset: opts.stripSelection === 'strip2' ? 4 : 0,
        transforms: singleTf,
      });
      targetCanvas.width = soloStrip.width * 2;
      targetCanvas.height = soloStrip.height * 2;
      var sctx = targetCanvas.getContext('2d');
      sctx.drawImage(soloStrip, 0, 0, targetCanvas.width, targetCanvas.height);
      if (window.VB.Stickers) {
        if (opts.stickers && opts.stickers.length) {
          window.VB.Stickers.drawCardStickers(sctx, targetCanvas.width, targetCanvas.height, opts.stickers, [{
            cx: targetCanvas.width / 2,
            cy: targetCanvas.height / 2,
            top: 0,
            bottom: targetCanvas.height,
            left: 0,
            right: targetCanvas.width,
            width: targetCanvas.width,
            height: targetCanvas.height,
            rot: 0,
          }]);
        }
        if (opts.doodleStrokes && opts.doodleStrokes.length) {
          window.VB.Stickers.drawDoodleStrokes(sctx, targetCanvas.width, targetCanvas.height, opts.doodleStrokes);
        }
        if (opts.placedStickers && opts.placedStickers.length) {
          window.VB.Stickers.drawPlacedStickers(sctx, targetCanvas.width, targetCanvas.height, opts.placedStickers, opts.selectedStickerUid);
        }
      }
      return targetCanvas;
    }

    targetCanvas.width = w;
    targetCanvas.height = h;
    var ctx = targetCanvas.getContext('2d');

    // Textured paper background
    var bgCanvas = window.VB.Textures.generatePaper(opts.paperId || 'fair-isle-midnight', w, h);
    ctx.drawImage(bgCanvas, 0, 0, w, h);

    var stripBounds = [];

    if (useBoth) {
      var s1 = renderStripCanvas(processedPhotos.slice(0, 4), {
        frameId: opts.frameId,
        fontId: opts.fontId,
        layoutMode: 'single4',
        title: opts.title,
        note: opts.note,
        timestamp: opts.timestamp,
        timestampText: opts.timestampText,
        stripOffset: 0,
        transforms: allTf.slice(0, 4),
      });
      var s2 = renderStripCanvas(processedPhotos.slice(4, 8), {
        frameId: opts.frameId,
        fontId: opts.fontId,
        layoutMode: 'single4',
        title: opts.title,
        note: opts.note,
        timestamp: opts.timestamp,
        timestampText: opts.timestampText,
        stripOffset: 4,
        transforms: allTf.slice(4, 8),
      });

      var maxStripW = ratio === '9:16' ? 426 : 396;
      var maxStripH = ratio === '9:16' ? 1360 : 1120;
      var scale = Math.min(maxStripW / s1.width, maxStripH / s1.height);
      var dw = s1.width * scale;
      var dh = s1.height * scale;
      var gapX = ratio === '9:16' ? 44 : 42;
      var totalW = dw * 2 + gapX;
      var cx1 = (w - totalW) / 2 + dw / 2;
      var cx2 = (w - totalW) / 2 + dw + gapX + dw / 2;
      var cy = h * 0.5;
      var tilt = opts.tilted !== false;

      [
        { canvas: s1, cx: cx1, cy: tilt ? cy - 22 : cy, rot: tilt ? -0.032 : 0 },
        { canvas: s2, cx: cx2, cy: tilt ? cy + 20 : cy, rot: tilt ? 0.036 : 0 },
      ].forEach(function (item) {
        ctx.save();
        ctx.translate(item.cx, item.cy);
        ctx.rotate(item.rot);
        ctx.shadowColor = 'rgba(0, 0, 0, 0.36)';
        ctx.shadowBlur = 34;
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = 18;
        ctx.drawImage(item.canvas, -dw / 2, -dh / 2, dw, dh);
        ctx.restore();
        stripBounds.push({
          cx: item.cx,
          cy: item.cy,
          top: item.cy - dh / 2,
          bottom: item.cy + dh / 2,
          left: item.cx - dw / 2,
          right: item.cx + dw / 2,
          width: dw,
          height: dh,
          rot: item.rot,
        });
      });
    } else {
      var slice = !isGrid && opts.stripSelection === 'strip2'
        ? processedPhotos.slice(4, 8)
        : processedPhotos.slice(0, 4);
      var sliceTf = !isGrid && opts.stripSelection === 'strip2'
        ? allTf.slice(4, 8)
        : allTf.slice(0, 4);
      var stCanvas = renderStripCanvas(slice, {
        frameId: opts.frameId,
        fontId: opts.fontId,
        layoutMode: isGrid ? 'grid4' : 'single4',
        title: opts.title,
        note: opts.note,
        timestamp: opts.timestamp,
        timestampText: opts.timestampText,
        stripOffset: opts.stripSelection === 'strip2' ? 4 : 0,
        transforms: sliceTf,
      });

      var maxW = isGrid ? (ratio === '9:16' ? 840 : 800) : (ratio === '9:16' ? 540 : 480);
      var maxH = ratio === '9:16' ? 1480 : 1140;
      var sc = Math.min(maxW / stCanvas.width, maxH / stCanvas.height);
      var sdw = stCanvas.width * sc;
      var sdh = stCanvas.height * sc;
      ctx.save();
      ctx.translate(w / 2, h / 2);
      if (opts.tilted !== false) ctx.rotate(-0.02);
      ctx.shadowColor = 'rgba(0,0,0,0.38)';
      ctx.shadowBlur = 40;
      ctx.shadowOffsetY = 20;
      ctx.drawImage(stCanvas, -sdw / 2, -sdh / 2, sdw, sdh);
      ctx.restore();
      stripBounds.push({
        cx: w / 2,
        cy: h / 2,
        top: h / 2 - sdh / 2,
        bottom: h / 2 + sdh / 2,
        left: w / 2 - sdw / 2,
        right: w / 2 + sdw / 2,
        width: sdw,
        height: sdh,
        rot: opts.tilted !== false ? -0.02 : 0,
      });
    }

    if (window.VB.Stickers) {
      window.VB.Stickers.drawCardStickers(ctx, w, h, opts.stickers, stripBounds);
      if (opts.doodleStrokes && opts.doodleStrokes.length) {
        window.VB.Stickers.drawDoodleStrokes(ctx, w, h, opts.doodleStrokes);
      }
      if (opts.placedStickers && opts.placedStickers.length) {
        window.VB.Stickers.drawPlacedStickers(ctx, w, h, opts.placedStickers, opts.selectedStickerUid);
      }
    }
    return targetCanvas;
  }

  /* 4x6" Photo Lab Print Sheet (1200×1800 px @ 300 DPI): two 2×6" strips side-by-side with cut line */
  function renderPrintSheet4x6(processedPhotos, opts) {
    var sheet = document.createElement('canvas');
    sheet.width = 1200;
    sheet.height = 1800;
    var ctx = sheet.getContext('2d');
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, 1200, 1800);

    var isDual = opts.layoutMode === 'dual8' && processedPhotos.length >= 8;
    var allTf = opts.slotTransforms || [];

    var s1 = renderStripCanvas(processedPhotos.slice(0, 4), {
      frameId: opts.frameId,
      fontId: opts.fontId,
      layoutMode: 'single4',
      title: opts.title,
      note: opts.note,
      timestamp: opts.timestamp,
      timestampText: opts.timestampText,
      stripOffset: 0,
      transforms: allTf.slice(0, 4),
    });
    var s2 = isDual
      ? renderStripCanvas(processedPhotos.slice(4, 8), {
        frameId: opts.frameId,
        fontId: opts.fontId,
        layoutMode: 'single4',
        title: opts.title,
        note: opts.note,
        timestamp: opts.timestamp,
        timestampText: opts.timestampText,
        stripOffset: 4,
        transforms: allTf.slice(4, 8),
      })
      : s1;

    var maxW = 540;
    var maxH = 1680;
    var sc = Math.min(maxW / s1.width, maxH / s1.height);
    var dw = s1.width * sc;
    var dh = s1.height * sc;
    var dy = (1800 - dh) / 2;

    ctx.drawImage(s1, (600 - dw) / 2, dy, dw, dh);
    ctx.drawImage(s2, 600 + (600 - dw) / 2, dy, dw, dh);

    // Subtle center cut guide for trimming into two 2x6 strips
    ctx.save();
    ctx.strokeStyle = 'rgba(130, 130, 130, 0.45)';
    ctx.lineWidth = 2;
    ctx.setLineDash([12, 12]);
    ctx.beginPath();
    ctx.moveTo(600, 24);
    ctx.lineTo(600, 1776);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = 'rgba(120, 120, 120, 0.55)';
    ctx.font = "500 18px 'JetBrains Mono', ui-monospace, monospace";
    ctx.textAlign = 'center';
    ctx.fillText('4×6" PRINT SHEET · CUT ALONG CENTER LINE', 600, 1772);
    return sheet;
  }

  function exportPrint4x6(processedPhotos, opts) {
    return new Promise(function (resolve, reject) {
      var sheet = renderPrintSheet4x6(processedPhotos, opts);
      var stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
      var filename = 'velvet-booth-4x6-' + stamp + '.png';
      function finish(blob) {
        if (!blob) { reject(new Error('無法產生沖印檔')); return; }
        downloadBlob(blob, filename);
        resolve({ blob: blob, filename: filename });
      }
      if (sheet.toBlob) {
        sheet.toBlob(function (b) {
          if (b) finish(b);
          else { try { finish(dataUrlToBlob(sheet.toDataURL('image/png'))); } catch (err) { reject(err); } }
        }, 'image/png');
      } else {
        try { finish(dataUrlToBlob(sheet.toDataURL('image/png'))); } catch (err) { reject(err); }
      }
    });
  }

  function downloadBlob(blob, filename) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      a.remove();
      URL.revokeObjectURL(url);
    }, 30000);
  }

  function dataUrlToBlob(dataUrl) {
    var parts = dataUrl.split(',');
    var mime = (parts[0].match(/:(.*?);/) || [])[1] || 'image/png';
    var bin = atob(parts[1]);
    var len = bin.length;
    var bytes = new Uint8Array(len);
    for (var i = 0; i < len; i++) bytes[i] = bin.charCodeAt(i);
    return new Blob([bytes], { type: mime });
  }

  function renderCardBlob(processedPhotos, opts) {
    return new Promise(function (resolve, reject) {
      var out = document.createElement('canvas');
      renderCard(out, processedPhotos, opts);
      var stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
      var filename = 'velvet-booth-' + stamp + '.png';

      function finish(blob) {
        if (!blob) {
          reject(new Error('無法產生圖片檔案'));
          return;
        }
        var file = null;
        try {
          file = new File([blob], filename, { type: 'image/png' });
        } catch (e) {
          file = null;
        }
        resolve({
          blob: blob,
          url: URL.createObjectURL(blob),
          filename: filename,
          file: file,
        });
      }

      if (out.toBlob) {
        out.toBlob(function (blob) {
          if (blob) {
            finish(blob);
          } else {
            try { finish(dataUrlToBlob(out.toDataURL('image/png'))); } catch (err) { reject(err); }
          }
        }, 'image/png');
      } else {
        try { finish(dataUrlToBlob(out.toDataURL('image/png'))); } catch (err) { reject(err); }
      }
    });
  }

  function canShareFile(file) {
    try {
      return !!(file && navigator.share && navigator.canShare && navigator.canShare({ files: [file] }));
    } catch (e) {
      return false;
    }
  }

  function shareFile(file, title) {
    if (!canShareFile(file)) {
      return Promise.reject(new Error('UNSUPPORTED'));
    }
    return navigator.share({
      files: [file],
      title: title || 'Velvet Booth 相卡',
    });
  }

  function exportPNG(processedPhotos, opts) {
    return renderCardBlob(processedPhotos, opts).then(function (asset) {
      downloadBlob(asset.blob, asset.filename);
      setTimeout(function () { URL.revokeObjectURL(asset.url); }, 30000);
      return asset;
    });
  }

  /* Exports a looping motion video (.mp4 / .webm) from buffered slot frames */
  function exportMotionVideo(slots, opts, onProgress) {
    return new Promise(function (resolve, reject) {
      if (typeof MediaRecorder === 'undefined') {
        reject(new Error('此瀏覽器暫不支援影片匯出'));
        return;
      }
      var recCanvas = document.createElement('canvas');
      var aspect = opts.aspect === 'strip' ? '4:5' : opts.aspect;
      var renderOpts = Object.assign({}, opts, { aspect: aspect });

      // Pre-size
      recCanvas.width = 1080;
      recCanvas.height = aspect === '9:16' ? 1920 : 1350;

      var candidates = [
        'video/mp4;codecs=avc1.42E01E',
        'video/mp4',
        'video/webm;codecs=vp9',
        'video/webm;codecs=vp8',
        'video/webm',
      ];
      var mime = '';
      for (var c = 0; c < candidates.length; c++) {
        if (MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(candidates[c])) {
          mime = candidates[c];
          break;
        }
      }

      var stream = recCanvas.captureStream(20);
      var recorder;
      try {
        recorder = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
      } catch (e) {
        reject(e);
        return;
      }
      var chunks = [];
      recorder.ondataavailable = function (ev) { if (ev.data && ev.data.size > 0) chunks.push(ev.data); };
      recorder.onstop = function () {
        var finalMime = mime || recorder.mimeType || 'video/webm';
        var ext = finalMime.indexOf('mp4') !== -1 ? 'mp4' : 'webm';
        var blob = new Blob(chunks, { type: finalMime });
        var stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
        var filename = 'velvet-booth-live-' + stamp + '.' + ext;
        var file = null;
        try {
          file = new File([blob], filename, { type: finalMime });
        } catch (e) {
          file = null;
        }
        if (!opts.deferDownload) {
          downloadBlob(blob, filename);
        }
        resolve({ blob: blob, file: file, filename: filename, ext: ext });
      };

      // Pre-cache graded static & motion frames so boomerang export is ~3x faster
      var staticGradedCache = {};
      var motionGradedCache = {};
      slots.forEach(function (slot, sIdx) {
        if (!slot) return;
        if (!slot.motionFrames || slot.motionFrames.length === 0) {
          staticGradedCache[sIdx] = window.VB.Filters.applyFilter(slot.canvas, opts.filterId, opts.grain, opts.bloom, opts.beauty);
        }
      });

      recorder.start();
      var totalFrames = 48; // ~2.4s boomerang loop
      var idx = 0;

      function drawNext() {
        var t = idx / totalFrames;
        var wave = t < 0.5 ? t * 2 : (1 - t) * 2;
        var graded = slots.map(function (slot, sIdx) {
          if (!slot) return null;
          if (slot.motionFrames && slot.motionFrames.length > 0) {
            var fi = Math.min(slot.motionFrames.length - 1, Math.floor(wave * (slot.motionFrames.length - 1)));
            var mKey = sIdx + '_' + fi;
            if (!motionGradedCache[mKey]) {
              motionGradedCache[mKey] = window.VB.Filters.applyFilter(slot.motionFrames[fi], opts.filterId, opts.grain, opts.bloom, opts.beauty);
            }
            return motionGradedCache[mKey];
          }
          return staticGradedCache[sIdx] || slot.canvas;
        });
        var baseTransforms = opts.slotTransforms || slots.map(function (s) { return (s && s.transform) || { x: 0, y: 0, zoom: 1 }; });
        var frameTransforms = slots.map(function (slot, sIdx) {
          var base = baseTransforms[sIdx] || { x: 0, y: 0, zoom: 1 };
          if (slot && slot.motionFrames && slot.motionFrames.length > 0) return base;
          return {
            x: base.x || 0,
            y: base.y || 0,
            zoom: Math.min(2.5, (base.zoom || 1) * (1 + wave * 0.04)),
            flipX: !!base.flipX,
            rotDeg: base.rotDeg || 0,
          };
        });
        renderCard(recCanvas, graded, Object.assign({}, renderOpts, {
          slotTransforms: frameTransforms,
          selectedStickerUid: null,
        }));
        if (onProgress) onProgress(Math.round(((idx + 1) / totalFrames) * 100));
        idx++;
        if (idx < totalFrames) {
          setTimeout(drawNext, 40);
        } else {
          setTimeout(function () { recorder.stop(); }, 180);
        }
      }
      drawNext();
    });
  }

  window.VB.Composer = {
    drawCoverImage: drawCoverImage,
    clampTransform: clampTransform,
    renderStripCanvas: renderStripCanvas,
    renderCard: renderCard,
    renderPrintSheet4x6: renderPrintSheet4x6,
    renderCardBlob: renderCardBlob,
    downloadBlob: downloadBlob,
    canShareFile: canShareFile,
    shareFile: shareFile,
    exportPNG: exportPNG,
    exportPrint4x6: exportPrint4x6,
    exportMotionVideo: exportMotionVideo,
  };
})();
