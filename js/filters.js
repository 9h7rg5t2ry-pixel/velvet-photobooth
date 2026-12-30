/* Velvet Booth — Cross-Browser Pixel LUT Film Stocks & Real Studio Portrait Loader */
(function () {
  window.VB = window.VB || {};

  var girlImgCache = {};
  var preloadDone = false;

  function clamp(v) {
    return v < 0 ? 0 : v > 255 ? 255 : v;
  }

  var lpSmall = document.createElement('canvas');
  var lpFull = document.createElement('canvas');

  /* Fast hardware-smoothed low-pass reference for bilateral skin smoothing */
  function buildLowPassData(srcCanvas, w, h) {
    var sw = Math.max(16, Math.round(w / 5));
    var sh = Math.max(16, Math.round(h / 5));
    if (lpSmall.width !== sw || lpSmall.height !== sh) {
      lpSmall.width = sw;
      lpSmall.height = sh;
    }
    if (lpFull.width !== w || lpFull.height !== h) {
      lpFull.width = w;
      lpFull.height = h;
    }
    var sctx = lpSmall.getContext('2d');
    sctx.imageSmoothingEnabled = true;
    sctx.imageSmoothingQuality = 'high';
    sctx.drawImage(srcCanvas, 0, 0, sw, sh);

    var fctx = lpFull.getContext('2d');
    fctx.imageSmoothingEnabled = true;
    fctx.imageSmoothingQuality = 'high';
    fctx.drawImage(lpSmall, 0, 0, w, h);
    return fctx.getImageData(0, 0, w, h).data;
  }

  /* Single-pass pixel processor: skin-aware bilateral beauty + film LUT + optional grain */
  function processPixelsInPlace(d, lpData, filterId, beautyOpts, grainAmt) {
    var smoothRatio = Math.max(0, Math.min(100, (beautyOpts && beautyOpts.smooth) || 0)) / 100;
    var toneRatio = Math.max(0, Math.min(100, (beautyOpts && beautyOpts.tone) || 0)) / 100;
    var useSmooth = smoothRatio > 0 && lpData && lpData.length === d.length;
    var thresh = 34 + smoothRatio * 56;
    var gAmt = grainAmt || 0;

    for (var i = 0; i < d.length; i += 4) {
      var r = d[i];
      var g = d[i + 1];
      var b = d[i + 2];

      var sr = r, sg = g, sb = b;
      var lr = r, lg = g, lb = b;
      if (useSmooth) {
        lr = lpData[i];
        lg = lpData[i + 1];
        lb = lpData[i + 2];
        sr = lr; sg = lg; sb = lb;
      }

      var skinW = 0;
      if (useSmooth || toneRatio > 0) {
        var cr = 128 + 0.5 * sr - 0.4187 * sg - 0.0813 * sb;
        var cb = 128 - 0.1687 * sr - 0.3313 * sg + 0.5 * sb;
        var dCr = (cr - 152) / 26;
        var dCb = (cb - 108) / 28;
        var distSq = dCr * dCr + dCb * dCb;
        skinW = distSq < 1.6 ? 1 - distSq / 1.6 : 0;
      }

      if (useSmooth) {
        var diff = Math.abs(r - lr) + Math.abs(g - lg) + Math.abs(b - lb);
        if (diff < thresh) {
          var ew = 1 - diff / thresh;
          var alpha = smoothRatio * 0.86 * (0.22 + 0.78 * skinW) * ew * ew;
          r += (lr - r) * alpha;
          g += (lg - g) * alpha;
          b += (lb - b) * alpha;
        } else if (skinW < 0.35) {
          // Subtle micro-clarity on eyes, lashes, brows & hair edges
          var sharp = 0.05 * smoothRatio;
          r += (r - lr) * sharp;
          g += (g - lg) * sharp;
          b += (b - lb) * sharp;
        }
      }

      if (toneRatio > 0) {
        var lumN = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        var midCurve = lumN * (1 - lumN * 0.82) * 2.6;
        var lift = toneRatio * (0.30 + 0.70 * skinW) * midCurve;
        r += lift * 18;
        g += lift * 13.5;
        b += lift * 16.5;
      }

      if (filterId === 'ilford-bw') {
        var lum = 0.299 * r + 0.587 * g + 0.114 * b;
        lum = (lum - 128) * 1.18 + 132;
        lum = lum * 0.96 + 8;
        r = g = b = lum;
      } else if (filterId === 'seoul-soft') {
        r = r * 1.04 + 10;
        g = g * 1.03 + 9;
        b = b * 1.02 + 11;
        r = (r - 128) * 0.95 + 131;
        g = (g - 128) * 0.95 + 131;
        b = (b - 128) * 0.94 + 132;
      } else if (filterId === 'fuji-airy') {
        r = r * 0.96 + 8;
        g = g * 1.05 + 10;
        b = b * 1.06 + 14;
        r = (r - 128) * 0.96 + 130;
        g = (g - 128) * 0.98 + 130;
        b = (b - 128) * 0.97 + 132;
      } else if (filterId === 'kodak-gold') {
        r = r * 1.10 + 12;
        g = g * 1.02 + 5;
        b = b * 0.86 + 2;
        r = (r - 128) * 1.08 + 130;
        g = (g - 128) * 1.05 + 128;
        b = (b - 128) * 1.02 + 124;
      } else if (filterId === 'y2k-ccd') {
        r = (r - 128) * 1.14 + 134;
        g = (g - 128) * 1.12 + 132;
        b = (b - 128) * 1.22 + 142;
      } else if (filterId === 'velvet-warm') {
        r = r * 1.12 + 12;
        g = g * 0.94 + 6;
        b = b * 0.98 + 10;
        r = (r - 128) * 1.06 + 129;
        g = (g - 128) * 1.02 + 125;
        b = (b - 128) * 1.02 + 126;
      }

      if (gAmt > 0) {
        var n = (Math.random() - 0.5) * gAmt;
        r += n;
        g += n;
        b += n;
      }

      d[i] = clamp(r);
      d[i + 1] = clamp(g);
      d[i + 2] = clamp(b);
    }
  }

  /* Apply pixel-accurate beauty retouch + film grading without relying on ctx.filter */
  function applyFilter(sourceCanvas, filterId, grainAmount, bloomAmount, beautyOpts) {
    var w = sourceCanvas.width;
    var h = sourceCanvas.height;
    var out = document.createElement('canvas');
    out.width = w;
    out.height = h;
    var ctx = out.getContext('2d');
    ctx.drawImage(sourceCanvas, 0, 0, w, h);

    var smoothAmt = (beautyOpts && beautyOpts.smooth) || 0;
    var lpData = smoothAmt > 0 ? buildLowPassData(sourceCanvas, w, h) : null;
    var img = ctx.getImageData(0, 0, w, h);
    var gAmt = Math.max(0, Math.min(100, grainAmount || 0)) * 0.42;
    processPixelsInPlace(img.data, lpData, filterId, beautyOpts, gAmt);
    ctx.putImageData(img, 0, 0);

    if (bloomAmount && bloomAmount > 0) {
      var glow = document.createElement('canvas');
      glow.width = Math.max(16, Math.round(w / 6));
      glow.height = Math.max(16, Math.round(h / 6));
      var gctx = glow.getContext('2d');
      gctx.drawImage(out, 0, 0, glow.width, glow.height);
      ctx.save();
      ctx.globalAlpha = Math.min(0.45, (bloomAmount / 100) * 0.36);
      ctx.globalCompositeOperation = 'screen';
      ctx.drawImage(glow, 0, 0, w, h);
      ctx.restore();
    }

    var vig = ctx.createRadialGradient(w * 0.5, h * 0.5, w * 0.25, w * 0.5, h * 0.5, w * 0.78);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, filterId === 'ilford-bw' ? 'rgba(0,0,0,0.22)' : 'rgba(20,12,10,0.14)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);

    return out;
  }

  /* Loads real human studio photographs (local assets first, remote Unsplash CORS fallback) */
  function loadSingleImage(spec, onDone) {
    var img = new Image();
    img.crossOrigin = 'anonymous';
    var triedFallback = false;
    img.onload = function () { onDone(img); };
    img.onerror = function () {
      if (!triedFallback && spec.fallbackUrl) {
        triedFallback = true;
        img.src = spec.fallbackUrl;
      } else {
        onDone(null);
      }
    };
    img.src = spec.src;
  }

  function preloadRealPhotos(onReady) {
    var girls = window.VB.FEMALE_PHOTOS || [];
    var total = girls.length;
    if (!total) {
      preloadDone = true;
      if (onReady) onReady();
      return;
    }
    var finished = 0;
    girls.forEach(function (spec, idx) {
      loadSingleImage(spec, function (img) {
        if (img) girlImgCache[idx] = img;
        finished++;
        if (finished >= total) {
          preloadDone = true;
          if (onReady) onReady();
        }
      });
    });
  }

  function getSlotSpec(slotIdx) {
    var specs = window.VB.SLOT_SPECS || [
      { girlIdx: 0, zoom: 1.0, flip: false },
    ];
    var safeIdx = ((slotIdx || 0) % specs.length + specs.length) % specs.length;
    return specs[safeIdx];
  }

  /* Upper-biased aspect-preserving cover draw with optional flip */
  function drawRealCover(ctx, img, dx, dy, dw, dh, zoom, panX, flipX) {
    var isVideo = typeof img.videoWidth === 'number' && img.videoWidth > 0;
    var iw = (isVideo ? img.videoWidth : 0) || img.naturalWidth || img.width || 0;
    var ih = (isVideo ? img.videoHeight : 0) || img.naturalHeight || img.height || 0;
    if (!iw || !ih) return false;
    var z = zoom || 1;
    var ir = iw / ih;
    var dr = dw / dh;
    var sw = iw, sh = ih;
    if (ir > dr) {
      sw = ih * dr;
    } else {
      sh = iw / dr;
    }
    sw = sw / z;
    sh = sh / z;
    var yBias = isVideo ? 0.5 : 0.22;
    var sx = Math.max(0, Math.min(iw - sw, (iw - sw) * 0.5 + (panX || 0)));
    var sy = Math.max(0, Math.min(ih - sh, (ih - sh) * yBias));
    if (flipX) {
      ctx.save();
      ctx.translate(dx + dw, dy);
      ctx.scale(-1, 1);
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, dw, dh);
      ctx.restore();
    } else {
      ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
    }
    return true;
  }

  /* Renders strictly consistent real human studio portraits */
  function renderDemoPortrait(canvas, poseIdx, timeSec, options) {
    var w = canvas.width;
    var h = canvas.height;
    var ctx = canvas.getContext('2d');
    var opts = options || {};
    var t = timeSec || 0;
    var slotIdx = opts.photoIndex !== undefined ? opts.photoIndex : poseIdx;
    var spec = getSlotSpec(slotIdx);
    var breathZoom = 1.02 + Math.sin(t * 1.6 + poseIdx) * 0.018;
    var totalZoom = (spec.zoom || 1) * breathZoom;
    var panX = Math.sin(t * 1.1 + poseIdx * 0.7) * 5;

    var gImg = girlImgCache[spec.girlIdx];
    if (gImg && gImg.complete && gImg.naturalWidth > 0) {
      drawRealCover(ctx, gImg, 0, 0, w, h, totalZoom, panX, spec.flip);
      return;
    }

    // Minimal darkroom warm film loading placeholder while JPEGs finish decoding
    var bg = ctx.createRadialGradient(w * 0.5, h * 0.35, w * 0.08, w * 0.5, h * 0.5, w * 0.85);
    bg.addColorStop(0, '#ECE5DA');
    bg.addColorStop(1, '#CFC4B4');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(72, 58, 46, 0.55)';
    ctx.font = "500 13px 'JetBrains Mono', ui-monospace, monospace";
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(preloadDone ? 'PHOTO READY' : 'LOADING PHOTO...', w / 2, h / 2);
  }

  /* Fast in-place skin-aware beauty + pixel LUT grading for live viewfinder preview */
  function gradeCanvasInPlace(ctx, w, h, filterId, beautyOpts) {
    var smoothAmt = (beautyOpts && beautyOpts.smooth) || 0;
    var lpData = smoothAmt > 0 ? buildLowPassData(ctx.canvas, w, h) : null;
    var img = ctx.getImageData(0, 0, w, h);
    processPixelsInPlace(img.data, lpData, filterId, beautyOpts, 0);
    ctx.putImageData(img, 0, 0);

    var vig = ctx.createRadialGradient(w * 0.5, h * 0.5, w * 0.26, w * 0.5, h * 0.5, w * 0.78);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, filterId === 'ilford-bw' ? 'rgba(0,0,0,0.2)' : 'rgba(20,12,10,0.12)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);
  }

  window.VB.Filters = {
    applyFilter: applyFilter,
    gradeCanvasInPlace: gradeCanvasInPlace,
    renderDemoPortrait: renderDemoPortrait,
    preloadRealPhotos: preloadRealPhotos,
    drawRealCover: drawRealCover,
  };
})();
