/* Velvet Booth — Main Application State Machine & Interactive Controller */
(function () {
  var VB = window.VB;
  var $ = function (id) { return document.getElementById(id); };

  var state = {
    screen: 'lobby', // lobby | booth | printing | studio
    themeId: 'midnight-2027',
    layoutMode: 'dual8', // dual8 | single4 | grid4
    posePackId: 'nye-2027',
    filterId: 'seoul-soft',
    beautyPreset: 'natural',
    beautySmooth: 48,
    beautyTone: 36,
    timerSec: 3, // 3 | 5 | 0 (manual)
    mirror: true,
    ringLight: false,
    showGuide: true,
    usingDemoCam: false,
    stream: null,

    // Booth phase (40s pre-shoot filter selection -> guided shoot)
    boothPhase: 'filter-select', // filter-select | shoot
    filterTimerDuration: 40,
    filterTimerDeadline: 0,
    filterTimerInterval: null,
    filterLastTickSec: null,
    autoShootTimer: null,

    // Capture data
    slots: [], // Array of { canvas, motionFrames, rev }
    activeSlot: 0,
    capturing: false,
    retakeSingleSlot: null, // number | null
    swapSourceIdx: null,
    selectedPopoverSlot: null,
    ringBuffer: [], // rolling live motion frames

    // Studio customization
    cardPaperId: 'fair-isle-midnight',
    aspect: '9:16', // 9:16 | 4:5 | strip
    stripSelection: 'both', // strip1 | strip2 | both
    tilted: true,
    frameId: 'cream-classic',
    grain: 18,
    bloom: 15,
    timestamp: true,
    title: 'Happy New Year 2027',
    fontId: 'cursive',
    note: '2026.12.31 → 2027.01.01 · 第一張合照',
    stickers: ['washi-tape', 'stamp-2027', 'gold-sparkles'],
    previewMode: 'static', // static | live

    // Caching
    processedCache: {},
    printTimer: null,
    liveAnimRaf: null,
    boothRaf: null,
    studioLiveRaf: null,
    demoStartTime: performance.now(),
  };

  var toastTimer = null;
  function toast(msg) {
    var el = $('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 2400);
  }

  function requiredSlots() {
    return state.layoutMode === 'dual8' ? 8 : 4;
  }

  function ensureSlotArray() {
    var need = requiredSlots();
    if (state.slots.length !== need) {
      var next = new Array(need).fill(null);
      for (var i = 0; i < Math.min(state.slots.length, need); i++) next[i] = state.slots[i];
      state.slots = next;
    }
    if (state.activeSlot >= need) state.activeSlot = need - 1;
  }

  function applyBackdrop(paperId) {
    var url = VB.Textures.getBackgroundUrl(paperId);
    $('app-backdrop').style.backgroundImage = 'url("' + url + '")';
  }

  function applyTheme(themeId, syncStudioPaper) {
    var theme = VB.THEMES[themeId] || VB.THEMES['midnight-2027'];
    state.themeId = theme.id;
    var root = document.documentElement;
    Object.keys(theme.css).forEach(function (k) {
      root.style.setProperty(k, theme.css[k]);
    });
    state.posePackId = theme.defaultPosePack;
    $('lobby-theme-badge').textContent = theme.badge + ' · ' + theme.shortLabel;

    if (syncStudioPaper !== false) {
      state.cardPaperId = theme.defaultCardPaper;
      state.frameId = theme.defaultFrame;
      state.filterId = theme.defaultFilter;
      state.title = theme.defaultTitle;
      state.note = theme.defaultNote;
      $('input-strip-title').value = state.title;
      $('input-strip-note').value = state.note;
    }

    // Update topbar theme pills
    document.querySelectorAll('.theme-pill-btn').forEach(function (btn) {
      btn.classList.toggle('active', btn.dataset.theme === theme.id);
    });

    if (state.screen === 'lobby') applyBackdrop(theme.lobbyPaper);
    else if (state.screen === 'booth') applyBackdrop(theme.boothPaper);
    else if (state.screen === 'printing') applyBackdrop(theme.lobbyPaper);
    else applyBackdrop(theme.studioBgPaper);

    renderPosePackSelect();
    updatePoseUI();
    renderLobbySampleStrip();
    if (state.screen === 'studio') {
      syncStudioControlsUI();
      renderStudioPreview();
    }
  }

  function setScreen(name) {
    state.screen = name;
    ['lobby', 'booth', 'printing', 'studio'].forEach(function (s) {
      $('screen-' + s).classList.toggle('active', s === name);
    });
    var theme = VB.THEMES[state.themeId];
    if (name === 'lobby') {
      stopFilterSelectionTimer();
      state.capturing = false;
      applyBackdrop(theme.lobbyPaper);
      $('booth-doorway').classList.remove('opening');
      stopCamera();
      stopStudioLiveLoop();
      renderLobbySampleStrip();
    } else if (name === 'booth') {
      applyBackdrop(theme.boothPaper);
      stopStudioLiveLoop();
      ensureSlotArray();
      startCamera();
      renderFilmstripSlots();
      if (!state.slots.some(Boolean)) {
        startFilterSelectionPhase(40);
      } else {
        stopFilterSelectionTimer();
        state.boothPhase = 'shoot';
        updatePoseUI();
        syncBoothControls();
      }
    } else if (name === 'printing') {
      stopFilterSelectionTimer();
      state.capturing = false;
      applyBackdrop(theme.lobbyPaper);
      stopCamera();
      stopStudioLiveLoop();
      startPrintingSequence();
    } else if (name === 'studio') {
      stopFilterSelectionTimer();
      state.capturing = false;
      applyBackdrop(theme.studioBgPaper);
      stopCamera();
      syncStudioControlsUI();
      renderStudioPreview();
      if (state.previewMode === 'live') startStudioLiveLoop();
    }
  }

  /* ==================== LOBBY ==================== */
  function buildTopbarThemes() {
    var wrap = $('theme-pills');
    wrap.innerHTML = '';
    Object.keys(VB.THEMES).forEach(function (key) {
      var t = VB.THEMES[key];
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'theme-pill-btn' + (t.id === state.themeId ? ' active' : '');
      b.dataset.theme = t.id;
      b.textContent = t.shortLabel;
      b.addEventListener('click', function () {
        VB.Audio.playClick();
        applyTheme(t.id, true);
      });
      wrap.appendChild(b);
    });
  }

  function buildMarqueeBulbs() {
    var wrap = $('marquee-bulbs');
    wrap.innerHTML = '';
    for (var i = 0; i < 11; i++) {
      var s = document.createElement('span');
      s.className = 'bulb';
      wrap.appendChild(s);
    }
  }

  function renderLobbySampleStrip() {
    var theme = VB.THEMES[state.themeId];
    var samples = [];
    var indices = VB.LOBBY_SAMPLE_INDICES || [0, 1, 2, 3];
    for (var i = 0; i < 4; i++) {
      var c = document.createElement('canvas');
      c.width = 240; c.height = 180;
      VB.Filters.renderDemoPortrait(c, i, 0, {
        photoIndex: indices[i % indices.length],
      });
      samples.push(VB.Filters.applyFilter(c, theme.defaultFilter, 12, 10, { smooth: 42, tone: 32 }));
    }
    var strip = VB.Composer.renderStripCanvas(samples, {
      frameId: theme.defaultFrame,
      fontId: 'cursive',
      layoutMode: state.layoutMode === 'grid4' ? 'grid4' : 'single4',
      title: theme.defaultTitle,
      note: '',
      timestamp: true,
    });
    var dest = $('lobby-sample-strip');
    dest.width = strip.width;
    dest.height = strip.height;
    dest.getContext('2d').drawImage(strip, 0, 0);

    var modeLabel = state.layoutMode === 'dual8'
      ? '8 poses · 雙條 1~4 格範例'
      : state.layoutMode === 'grid4'
        ? '4 poses · 2×2 田字拍立得'
        : '4 poses · 單條人生四格';
    $('lobby-strip-label').textContent = modeLabel;
  }

  function enterBoothWithCurtain() {
    var door = $('booth-doorway');
    if (door.classList.contains('opening')) return;
    VB.Audio.playCurtain();
    door.classList.add('opening');
    setTimeout(function () {
      setScreen('booth');
    }, 680);
  }

  /* ==================== CAMERA & BOOTH ==================== */
  function startCamera() {
    stopCamera();
    var video = $('webcam-video');
    var statusEl = $('camera-status-pill');

    if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
      statusEl.textContent = '正在啟動相機…';
      navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 960 }, height: { ideal: 720 } },
        audio: false,
      }).then(function (stream) {
        if (state.screen !== 'booth') {
          stream.getTracks().forEach(function (t) { t.stop(); });
          return;
        }
        state.stream = stream;
        state.usingDemoCam = false;
        video.muted = true;
        video.playsInline = true;
        video.setAttribute('playsinline', '');
        video.setAttribute('webkit-playsinline', '');
        video.onloadedmetadata = function () {
          video.play().catch(function () {});
        };
        video.srcObject = stream;
        video.play().catch(function () {});
        statusEl.textContent = '● 鏡頭已連線';
        $('bezel-rec-led').classList.add('live');
        startBoothRenderLoop();
      }).catch(function () {
        activateDemoCamera('模擬攝影棚模式（無相機）');
      });
    } else {
      activateDemoCamera('模擬攝影棚模式');
    }
  }

  function activateDemoCamera(label) {
    state.usingDemoCam = true;
    $('camera-status-pill').textContent = '✦ ' + label;
    $('bezel-rec-led').classList.add('live');
    startBoothRenderLoop();
  }

  function stopCamera() {
    if (state.boothRaf) {
      cancelAnimationFrame(state.boothRaf);
      state.boothRaf = null;
    }
    if (state.stream) {
      state.stream.getTracks().forEach(function (t) { t.stop(); });
      state.stream = null;
    }
    var v = $('webcam-video');
    if (v) {
      v.onloadedmetadata = null;
      v.srcObject = null;
    }
    $('bezel-rec-led').classList.remove('live');
  }

  var rawFrameCanvas = document.createElement('canvas');
  rawFrameCanvas.width = 480;
  rawFrameCanvas.height = 360;
  var lastBufferPush = 0;

  function drawCurrentRawFrame(targetCanvas, timeSec) {
    var w = targetCanvas.width;
    var h = targetCanvas.height;
    var ctx = targetCanvas.getContext('2d');
    var video = $('webcam-video');

    if (!state.usingDemoCam) {
      if (video.readyState >= 2 && video.videoWidth > 0 && video.videoHeight > 0) {
        VB.Filters.drawRealCover(ctx, video, 0, 0, w, h, 1, 0, state.mirror);
      } else {
        ctx.fillStyle = '#1A1716';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = 'rgba(245, 239, 228, 0.72)';
        ctx.font = "500 14px 'Noto Sans TC', -apple-system, sans-serif";
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('正在連接鏡頭畫面…', w / 2, h / 2);
      }
    } else {
      VB.Filters.renderDemoPortrait(targetCanvas, state.activeSlot, timeSec);
    }
  }

  function startBoothRenderLoop() {
    if (state.boothRaf) cancelAnimationFrame(state.boothRaf);
    var live = $('live-canvas');
    var lctx = live.getContext('2d');

    function tick(now) {
      if (state.screen !== 'booth') return;
      var t = (now - state.demoStartTime) / 1000;
      drawCurrentRawFrame(rawFrameCanvas, t);

      // Draw raw frame then apply skin-aware beauty retouch + pixel LUT grading in place
      lctx.drawImage(rawFrameCanvas, 0, 0, live.width, live.height);
      VB.Filters.gradeCanvasInPlace(lctx, live.width, live.height, state.filterId, currentBeautyOpts());

      // Pre-shutter ring buffer (~10fps, keep last 14 frames for Korean Live Motion)
      if (now - lastBufferPush > 95) {
        lastBufferPush = now;
        var snap = document.createElement('canvas');
        snap.width = 320; snap.height = 240;
        snap.getContext('2d').drawImage(rawFrameCanvas, 0, 0, 320, 240);
        state.ringBuffer.push(snap);
        if (state.ringBuffer.length > 14) state.ringBuffer.shift();
      }

      state.boothRaf = requestAnimationFrame(tick);
    }
    state.boothRaf = requestAnimationFrame(tick);
  }

  function renderPosePackSelect() {
    var sel = $('pose-pack-select');
    sel.innerHTML = '';
    Object.keys(VB.POSE_PACKS).forEach(function (k) {
      var p = VB.POSE_PACKS[k];
      var opt = document.createElement('option');
      opt.value = p.id;
      opt.textContent = p.label;
      if (p.id === state.posePackId) opt.selected = true;
      sel.appendChild(opt);
    });
  }

  function getFilterObj(filterId) {
    return VB.FILTERS.find(function (f) { return f.id === filterId; }) || VB.FILTERS[0];
  }

  function currentBeautyOpts() {
    return { smooth: state.beautySmooth, tone: state.beautyTone };
  }

  function detectBeautyPreset(smooth, tone) {
    var list = VB.BEAUTY_PRESETS || [];
    for (var i = 0; i < list.length; i++) {
      if (list[i].smooth === smooth && list[i].tone === tone) return list[i].id;
    }
    return 'custom';
  }

  function getBeautyLabel() {
    var list = VB.BEAUTY_PRESETS || [];
    var found = list.find(function (p) { return p.id === state.beautyPreset; });
    if (found) return found.label;
    return state.beautySmooth > 0 || state.beautyTone > 0 ? '自訂' : '原圖';
  }

  var beautyThumbRefreshTimer = null;
  function refreshFilmstripThumbnails() {
    if (!state.slots.some(Boolean)) return;
    clearTimeout(beautyThumbRefreshTimer);
    beautyThumbRefreshTimer = setTimeout(function () {
      var beauty = currentBeautyOpts();
      state.slots.forEach(function (slot) {
        if (!slot) return;
        var tc = document.createElement('canvas');
        tc.width = 160; tc.height = 120;
        var tctx = tc.getContext('2d');
        tctx.drawImage(slot.canvas, 0, 0, 160, 120);
        VB.Filters.gradeCanvasInPlace(tctx, 160, 120, state.filterId, beauty);
        slot.thumbUrl = tc.toDataURL('image/jpeg', 0.82);
      });
      if (state.screen === 'booth') renderFilmstripSlots();
    }, 90);
  }

  function setBeauty(smooth, tone, presetId) {
    state.beautySmooth = Math.max(0, Math.min(100, Number(smooth) || 0));
    state.beautyTone = Math.max(0, Math.min(100, Number(tone) || 0));
    state.beautyPreset = presetId || detectBeautyPreset(state.beautySmooth, state.beautyTone);
    invalidateCache();
    syncBoothControls();
    syncStudioControlsUI();
    refreshFilmstripThumbnails();
    if (state.screen === 'studio') renderStudioPreview();
  }

  function setActiveFilter(filterId) {
    state.filterId = filterId;
    invalidateCache();
    syncBoothControls();
    refreshFilmstripThumbnails();
    if (state.screen === 'studio') {
      syncStudioControlsUI();
      renderStudioPreview();
    }
  }

  function buildBoothFilterUI() {
    var tray = $('pre-shoot-filter-grid');
    tray.innerHTML = '';
    VB.FILTERS.forEach(function (fl) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'filter-card-btn';
      btn.dataset.filter = fl.id;
      btn.innerHTML =
        '<div class="filter-card-top">' +
          '<span class="filter-swatch-dot" style="background:' + fl.swatch + '"></span>' +
          '<span class="filter-check-badge">✓</span>' +
        '</div>' +
        '<span class="filter-card-name">' + fl.label + '</span>' +
        '<span class="filter-card-desc">' + fl.desc + '</span>';
      btn.addEventListener('click', function () {
        VB.Audio.playClick();
        setActiveFilter(fl.id);
      });
      tray.appendChild(btn);
    });

    var trayBeauty = $('tray-beauty-presets');
    if (trayBeauty) {
      trayBeauty.innerHTML = '';
      (VB.BEAUTY_PRESETS || []).forEach(function (bp) {
        var pb = document.createElement('button');
        pb.type = 'button';
        pb.className = 'beauty-mini-pill';
        pb.dataset.beauty = bp.id;
        pb.textContent = bp.label;
        pb.addEventListener('click', function () {
          VB.Audio.playClick();
          setBeauty(bp.smooth, bp.tone, bp.id);
        });
        trayBeauty.appendChild(pb);
      });
    }

    var quick = $('booth-filter-quick');
    quick.innerHTML = '';
    VB.FILTERS.forEach(function (fl) {
      var b = document.createElement('button');
      b.type = 'button';
      b.dataset.filter = fl.id;
      b.textContent = fl.short;
      b.addEventListener('click', function () {
        VB.Audio.playClick();
        setActiveFilter(fl.id);
      });
      quick.appendChild(b);
    });
  }

  function updateFilterTimerDisplay(remainSec) {
    var s = Math.max(0, Math.ceil(remainSec));
    var urgent = s <= 10;
    var pPill = $('filter-timer-pill');
    var vPill = $('viewport-filter-timer');
    var tNum = $('tray-timer-num');

    pPill.textContent = '⏱ 試鏡揀濾鏡 · ' + s + 's';
    vPill.textContent = '⏱ ' + s + 's';
    tNum.textContent = s + 's';

    pPill.classList.toggle('urgent', urgent);
    vPill.classList.toggle('urgent', urgent);
    tNum.classList.toggle('urgent', urgent);

    var pct = state.filterTimerDuration > 0
      ? Math.max(0, Math.min(100, (remainSec / state.filterTimerDuration) * 100))
      : 0;
    $('countdown-progress-bar').style.width = pct + '%';
  }

  function stopFilterSelectionTimer() {
    if (state.filterTimerInterval) {
      clearInterval(state.filterTimerInterval);
      state.filterTimerInterval = null;
    }
    if (state.autoShootTimer) {
      clearTimeout(state.autoShootTimer);
      state.autoShootTimer = null;
    }
    var bar = $('countdown-progress-bar');
    if (bar && !state.capturing) bar.style.width = '0%';
  }

  function startFilterSelectionPhase(seconds) {
    stopFilterSelectionTimer();
    state.capturing = false;
    state.retakeSingleSlot = null;
    state.boothPhase = 'filter-select';
    var dur = seconds || 40;
    state.filterTimerDuration = dur;
    state.filterTimerDeadline = performance.now() + dur * 1000;
    state.filterLastTickSec = null;

    updatePoseUI();
    syncBoothControls();
    updateFilterTimerDisplay(dur);

    state.filterTimerInterval = setInterval(function () {
      if (state.screen !== 'booth' || state.boothPhase !== 'filter-select') {
        stopFilterSelectionTimer();
        return;
      }
      var remainMs = state.filterTimerDeadline - performance.now();
      var remainSec = remainMs / 1000;
      var secCeil = Math.ceil(remainSec);

      if (secCeil <= 5 && secCeil >= 1 && secCeil !== state.filterLastTickSec) {
        state.filterLastTickSec = secCeil;
        VB.Audio.playTick(secCeil === 1);
      }

      if (remainMs <= 0) {
        confirmFilterAndStartShoot(true);
        return;
      }
      updateFilterTimerDisplay(remainSec);
    }, 100);
  }

  function extendFilterSelectionTime(addSec) {
    if (state.boothPhase !== 'filter-select') return;
    VB.Audio.playClick();
    var now = performance.now();
    var currentRemain = Math.max(0, state.filterTimerDeadline - now);
    var nextRemain = Math.min(90000, currentRemain + (addSec || 15) * 1000);
    state.filterTimerDeadline = now + nextRemain;
    state.filterTimerDuration = Math.max(state.filterTimerDuration, Math.ceil(nextRemain / 1000));
    updateFilterTimerDisplay(nextRemain / 1000);
    toast('已延長試鏡時間 +' + (addSec || 15) + ' 秒');
  }

  function confirmFilterAndStartShoot(autoTriggered) {
    stopFilterSelectionTimer();
    state.boothPhase = 'shoot';
    updatePoseUI();
    syncBoothControls();
    var fl = getFilterObj(state.filterId);
    toast(
      (autoTriggered ? '試鏡時間到！' : '') +
      '已選定「' + fl.label + '」，' +
      (state.timerSec > 0 ? '開始拍攝 ✨' : '請按快門拍攝 ✨')
    );
    if (state.timerSec > 0) {
      state.autoShootTimer = setTimeout(function () {
        if (state.screen === 'booth' && state.boothPhase === 'shoot' && !state.capturing) {
          startCaptureSequence();
        }
      }, 350);
    }
  }

  function updatePoseUI() {
    if (state.boothPhase === 'filter-select') {
      $('pose-title-en').textContent = 'Choose Your Film';
      $('pose-quote').textContent = '"40 seconds to find your best light & tone"';
      $('pose-zh').textContent = '影相前有 40 秒試鏡時間：點選右側 6 款底片即時預覽，倒數結束或撳「確認濾鏡」即開始拍攝 ✨';
      $('retake-banner').classList.add('hidden');
      return;
    }

    var pack = VB.POSE_PACKS[state.posePackId] || VB.POSE_PACKS['nye-2027'];
    var total = requiredSlots();
    var idx = state.retakeSingleSlot !== null ? state.retakeSingleSlot : state.activeSlot;
    var pose = pack.poses[idx % pack.poses.length];
    var nextPose = pack.poses[(idx + 1) % pack.poses.length];

    var pad = function (n) { return (n < 10 ? '0' : '') + n; };
    $('pose-index-pill').textContent = 'POSE ' + pad(idx + 1) + ' / ' + pad(total);
    $('pose-title-en').textContent = pose.title;
    $('pose-quote').textContent = pose.quote;
    $('pose-zh').textContent = pose.zh;

    $('current-pose-svg').innerHTML =
      '<img class="pose-ref-photo" src="' + pose.photo + '" alt="' + pose.title + '" />';
    $('polaroid-pose-title').textContent = pose.title;
    $('polaroid-pose-zh').textContent = pose.zh;

    $('next-pose-svg').innerHTML =
      '<img class="pose-ref-photo" src="' + nextPose.photo + '" alt="' + nextPose.title + '" />';
    $('next-pose-title').textContent = nextPose.title;
    $('next-pose-sub').textContent = nextPose.zh.slice(0, 14) + (nextPose.zh.length > 14 ? '…' : '');

    $('retake-banner').classList.toggle('hidden', state.retakeSingleSlot === null);
    if (state.retakeSingleSlot !== null) $('retake-slot-label').textContent = state.retakeSingleSlot + 1;
  }

  function syncBoothControls() {
    var inFilter = state.boothPhase === 'filter-select';
    var fl = getFilterObj(state.filterId);

    $('filter-timer-pill').classList.toggle('hidden', !inFilter);
    $('btn-extend-filter-time').classList.toggle('hidden', !inFilter);
    $('viewport-filter-timer').classList.toggle('hidden', !inFilter);
    $('pose-index-pill').classList.toggle('hidden', inFilter);
    $('pose-pack-select').classList.toggle('hidden', inFilter);
    $('filter-picker-column').classList.toggle('hidden', !inFilter);
    $('pose-guide-column').classList.toggle('hidden', inFilter);
    $('btn-reopen-filter-phase').classList.toggle('hidden', inFilter);
    $('btn-toggle-guide').classList.toggle('hidden', inFilter);
    var beautyTag = state.beautySmooth > 0 ? ' · 美顏 ' + state.beautySmooth + '%' : ' · 原圖';
    $('live-filter-badge').textContent = '🎞️ ' + fl.label + beautyTag;

    var traySmooth = $('tray-slider-smooth');
    if (traySmooth) {
      traySmooth.value = state.beautySmooth;
      $('tray-val-smooth').textContent = state.beautySmooth + '%';
    }
    var trayTone = $('tray-slider-tone');
    if (trayTone) {
      trayTone.value = state.beautyTone;
      $('tray-val-tone').textContent = state.beautyTone + '%';
    }
    document.querySelectorAll('#tray-beauty-presets .beauty-mini-pill').forEach(function (b) {
      b.classList.toggle('active', b.dataset.beauty === state.beautyPreset);
    });
    var cycleBtn = $('btn-cycle-beauty');
    if (cycleBtn) {
      cycleBtn.textContent = '美顏：' + getBeautyLabel();
      cycleBtn.classList.toggle('on', state.beautySmooth > 0 || state.beautyTone > 0);
    }

    $('btn-toggle-ring').classList.toggle('on', state.ringLight);
    $('btn-tray-ring').classList.toggle('on', state.ringLight);
    $('ring-light-overlay').classList.toggle('on', state.ringLight);
    $('btn-toggle-mirror').classList.toggle('on', state.mirror);
    $('btn-tray-mirror').classList.toggle('on', state.mirror);
    $('btn-cycle-timer').textContent = state.timerSec === 0 ? '⏱ 手動快門' : '⏱ ' + state.timerSec + ' 秒';
    $('booth-workspace').classList.toggle('guide-hidden', !inFilter && !state.showGuide);
    $('btn-toggle-guide').textContent = state.showGuide ? '🙈 隱藏姿勢範例' : '👁 顯示姿勢範例';

    document.querySelectorAll('#booth-filter-quick button').forEach(function (b) {
      b.classList.toggle('active', b.dataset.filter === state.filterId);
    });
    document.querySelectorAll('#pre-shoot-filter-grid .filter-card-btn').forEach(function (b) {
      b.classList.toggle('active', b.dataset.filter === state.filterId);
    });

    var filledCount = state.slots.filter(Boolean).length;
    $('shutter-label').textContent = inFilter
      ? '確認濾鏡，立即開拍'
      : state.capturing
        ? '拍攝倒數中…'
        : state.retakeSingleSlot !== null
          ? '重拍第 ' + (state.retakeSingleSlot + 1) + ' 格'
          : filledCount >= requiredSlots()
            ? '已拍完 · 立即重拍'
            : state.timerSec === 0 ? '按下快門' : '開始連拍';
  }

  function renderFilmstripSlots() {
    ensureSlotArray();
    var wrap = $('filmstrip-slots');
    wrap.innerHTML = '';
    var focusIdx = state.retakeSingleSlot !== null ? state.retakeSingleSlot : state.activeSlot;

    state.slots.forEach(function (slot, i) {
      var el = document.createElement('button');
      el.type = 'button';
      el.className = 'slot-thumb'
        + (i === focusIdx ? ' active' : '')
        + (slot ? ' filled' : '')
        + (state.swapSourceIdx === i ? ' swap-source' : '');
      if (slot) {
        var img = document.createElement('img');
        img.src = slot.thumbUrl;
        img.alt = '第 ' + (i + 1) + ' 格';
        el.appendChild(img);
        var b = document.createElement('span');
        b.className = 'slot-badge';
        b.textContent = i + 1;
        el.appendChild(b);
      } else {
        el.textContent = i + 1;
      }
      el.addEventListener('click', function () { onSlotClick(i); });
      wrap.appendChild(el);
    });
  }

  function onSlotClick(i) {
    VB.Audio.playClick();
    if (state.swapSourceIdx !== null && state.swapSourceIdx !== i) {
      var a = state.swapSourceIdx;
      var tmp = state.slots[a];
      state.slots[a] = state.slots[i];
      state.slots[i] = tmp;
      invalidateCache();
      state.swapSourceIdx = null;
      $('slot-popover').classList.add('hidden');
      renderFilmstripSlots();
      toast('已交換第 ' + (a + 1) + ' 格與第 ' + (i + 1) + ' 格 ✨');
      return;
    }

    if (!state.slots[i]) {
      state.activeSlot = i;
      state.retakeSingleSlot = i;
      updatePoseUI();
      renderFilmstripSlots();
      syncBoothControls();
      return;
    }

    state.selectedPopoverSlot = i;
    $('slot-pop-title').textContent = '第 ' + (i + 1) + ' 格';
    $('slot-popover').classList.remove('hidden');
  }

  function invalidateCache() {
    state.processedCache = {};
  }

  function captureIntoSlot(idx, customCanvas, customMotion) {
    var src = customCanvas || (function () {
      var c = document.createElement('canvas');
      c.width = 720; c.height = 540;
      drawCurrentRawFrame(c, (performance.now() - state.demoStartTime) / 1000);
      return c;
    })();

    var motion = customMotion || (state.ringBuffer.length >= 4
      ? state.ringBuffer.slice(-10).map(function (f) {
        var copy = document.createElement('canvas');
        copy.width = f.width; copy.height = f.height;
        copy.getContext('2d').drawImage(f, 0, 0);
        return copy;
      })
      : null);

    var rev = Date.now() + Math.random();
    var thumb = document.createElement('canvas');
    thumb.width = 160; thumb.height = 120;
    var tctx = thumb.getContext('2d');
    tctx.drawImage(src, 0, 0, 160, 120);
    VB.Filters.gradeCanvasInPlace(tctx, 160, 120, state.filterId, currentBeautyOpts());

    state.slots[idx] = {
      canvas: src,
      motionFrames: motion,
      thumbUrl: thumb.toDataURL('image/jpeg', 0.8),
      rev: rev,
    };
    invalidateCache();

    // Flash + sound
    var flash = $('shutter-flash');
    flash.classList.remove('fire');
    void flash.offsetWidth;
    flash.classList.add('fire');
    VB.Audio.playShutter();
  }

  function sleep(ms) {
    return new Promise(function (r) { setTimeout(r, ms); });
  }

  async function runCountdown(seconds) {
    var numEl = $('countdown-numeral');
    var bar = $('countdown-progress-bar');
    if (seconds <= 0) {
      bar.style.width = '100%';
      return;
    }
    var start = performance.now();
    var dur = seconds * 1000;
    var lastSec = seconds + 1;

    while (state.capturing && state.screen === 'booth') {
      var elapsed = performance.now() - start;
      var remain = Math.max(0, dur - elapsed);
      var sec = Math.ceil(remain / 1000);
      if (sec !== lastSec && sec >= 1) {
        lastSec = sec;
        numEl.textContent = sec;
        VB.Audio.playTick(sec === 1);
      }
      bar.style.width = Math.min(100, (elapsed / dur) * 100) + '%';
      if (elapsed >= dur) break;
      await sleep(50);
    }
    numEl.textContent = '';
    bar.style.width = '0%';
  }

  async function startCaptureSequence() {
    if (state.capturing) return;
    ensureSlotArray();
    state.capturing = true;
    $('slot-popover').classList.add('hidden');
    syncBoothControls();

    if (state.retakeSingleSlot !== null) {
      var target = state.retakeSingleSlot;
      updatePoseUI();
      await runCountdown(state.timerSec);
      if (state.screen === 'booth') {
        captureIntoSlot(target);
        state.retakeSingleSlot = null;
        renderFilmstripSlots();
        updatePoseUI();
        toast('第 ' + (target + 1) + ' 格已更新！');
      }
      state.capturing = false;
      syncBoothControls();
      return;
    }

    var total = requiredSlots();
    var startIdx = state.slots.findIndex(function (s) { return !s; });
    if (startIdx === -1) startIdx = 0;

    for (var i = startIdx; i < total; i++) {
      if (!state.capturing || state.screen !== 'booth') break;
      state.activeSlot = i;
      updatePoseUI();
      renderFilmstripSlots();
      await runCountdown(state.timerSec);
      if (!state.capturing || state.screen !== 'booth') break;
      captureIntoSlot(i);
      renderFilmstripSlots();

      if (state.timerSec === 0) {
        // Manual mode shoots one frame per tap
        state.activeSlot = Math.min(total - 1, i + 1);
        updatePoseUI();
        renderFilmstripSlots();
        break;
      }
      await sleep(520);
    }

    state.capturing = false;
    syncBoothControls();

    if (state.slots.every(Boolean) && state.screen === 'booth') {
      toast('拍攝完成！即將為您沖印專屬拍貼 ✨');
      await sleep(650);
      if (state.screen === 'booth') setScreen('printing');
    }
  }

  function fillWithDemoPhotos() {
    VB.Audio.playClick();
    stopFilterSelectionTimer();
    state.boothPhase = 'shoot';
    ensureSlotArray();
    var total = requiredSlots();
    for (var i = 0; i < total; i++) {
      var c = document.createElement('canvas');
      c.width = 480; c.height = 360;
      VB.Filters.renderDemoPortrait(c, i, i * 0.4);
      var frames = [];
      for (var f = 0; f < 8; f++) {
        var fc = document.createElement('canvas');
        fc.width = 320; fc.height = 240;
        VB.Filters.renderDemoPortrait(fc, i, i * 0.4 + f * 0.18);
        frames.push(fc);
      }
      captureIntoSlot(i, c, frames);
    }
    updatePoseUI();
    renderFilmstripSlots();
    syncBoothControls();
    toast('已載入 ' + total + ' 張示範攝影棚美照！');
  }

  function handleMultiUpload(files) {
    if (!files || !files.length) return;
    ensureSlotArray();
    var list = Array.from(files).slice(0, 8);
    if (list.length <= 4 && state.layoutMode === 'dual8') {
      state.layoutMode = 'single4';
      ensureSlotArray();
    } else if (list.length > 4) {
      state.layoutMode = 'dual8';
      ensureSlotArray();
    }
    var loaded = 0;
    list.forEach(function (file, i) {
      var reader = new FileReader();
      reader.onload = function (ev) {
        var img = new Image();
        img.onload = function () {
          var c = document.createElement('canvas');
          c.width = 640; c.height = 480;
          var ctx = c.getContext('2d');
          var ir = img.width / img.height;
          var dr = 4 / 3;
          var sx = 0, sy = 0, sw = img.width, sh = img.height;
          if (ir > dr) { sw = img.height * dr; sx = (img.width - sw) / 2; }
          else { sh = img.width / dr; sy = (img.height - sh) / 2; }
          ctx.drawImage(img, sx, sy, sw, sh, 0, 0, 640, 480);
          captureIntoSlot(i, c, null);
          loaded++;
          if (loaded === list.length) {
            // Fill remaining slots if fewer than needed
            var need = requiredSlots();
            for (var k = list.length; k < need; k++) {
              captureIntoSlot(k, state.slots[k % list.length].canvas, null);
            }
            toast('已匯入 ' + list.length + ' 張相片，正在沖印 ✨');
            setScreen('printing');
          }
        };
        img.src = ev.target.result;
      };
      reader.readAsDataURL(file);
    });
  }

  /* ==================== PRINTING SLOT ==================== */
  function getProcessedSlots() {
    var beauty = currentBeautyOpts();
    return state.slots.map(function (slot, idx) {
      if (!slot) return null;
      var key = idx + '_' + slot.rev + '_' + state.filterId + '_' + state.grain + '_' + state.bloom + '_' + state.beautySmooth + '_' + state.beautyTone;
      if (!state.processedCache[key]) {
        state.processedCache[key] = VB.Filters.applyFilter(slot.canvas, state.filterId, state.grain, state.bloom, beauty);
      }
      return state.processedCache[key];
    });
  }

  function startPrintingSequence() {
    var graded = getProcessedSlots();
    var isGrid = state.layoutMode === 'grid4';
    var isDual = state.layoutMode === 'dual8';
    var s1 = VB.Composer.renderStripCanvas(graded.slice(0, 4), {
      frameId: state.frameId,
      fontId: state.fontId,
      layoutMode: isGrid ? 'grid4' : 'single4',
      title: state.title,
      note: '',
      timestamp: state.timestamp,
      stripOffset: 0,
    });
    var p1 = $('print-strip-1');
    p1.width = s1.width; p1.height = s1.height;
    p1.getContext('2d').drawImage(s1, 0, 0);

    var p2 = $('print-strip-2');
    if (isDual) {
      p2.style.display = 'block';
      var s2 = VB.Composer.renderStripCanvas(graded.slice(4, 8), {
        frameId: state.frameId,
        fontId: state.fontId,
        layoutMode: 'single4',
        title: state.title,
        note: '',
        timestamp: state.timestamp,
        stripOffset: 4,
      });
      p2.width = s2.width; p2.height = s2.height;
      p2.getContext('2d').drawImage(s2, 0, 0);
      $('printer-status-text').textContent = '2 條專屬拍貼正在緩慢印出中…';
    } else {
      p2.style.display = 'none';
      $('printer-status-text').textContent = '您的專屬拍貼正在緩慢印出中…';
    }

    var track = $('printer-strips-track');
    track.classList.remove('printing');
    void track.offsetWidth;
    track.classList.add('printing');
    VB.Audio.playPrinter(2900);

    clearTimeout(state.printTimer);
    state.printTimer = setTimeout(function () {
      if (state.screen === 'printing') setScreen('studio');
    }, 3150);
  }

  /* ==================== STUDIO CUSTOMIZER ==================== */
  function buildStudioControlsOnce() {
    // 12 Paper swatches
    var pGrid = $('paper-swatch-grid');
    pGrid.innerHTML = '';
    VB.PAPERS.forEach(function (p) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'paper-swatch';
      b.dataset.paper = p.id;
      b.style.backgroundImage = 'url("' + VB.Textures.getSwatchUrl(p.id) + '")';
      b.innerHTML = '<span class="swatch-check">✓</span><span class="swatch-name">' + p.label + '</span>';
      b.addEventListener('click', function () {
        VB.Audio.playClick();
        state.cardPaperId = p.id;
        syncStudioControlsUI();
        renderStudioPreview();
      });
      pGrid.appendChild(b);
    });

    // 6 Frame styles
    var fRow = $('frame-swatch-row');
    fRow.innerHTML = '';
    VB.STRIP_FRAMES.forEach(function (f) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'frame-btn';
      b.dataset.frame = f.id;
      b.innerHTML = '<span class="frame-dot" style="background:' + f.bg + '"></span><span>' + f.label + '</span>';
      b.addEventListener('click', function () {
        VB.Audio.playClick();
        state.frameId = f.id;
        syncStudioControlsUI();
        renderStudioPreview();
      });
      fRow.appendChild(b);
    });

    // 6 Film stocks
    var flRow = $('studio-filter-row');
    flRow.innerHTML = '';
    VB.FILTERS.forEach(function (fl) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'studio-chip';
      b.dataset.filter = fl.id;
      b.textContent = fl.label;
      b.addEventListener('click', function () {
        VB.Audio.playClick();
        state.filterId = fl.id;
        invalidateCache();
        syncStudioControlsUI();
        renderStudioPreview();
      });
      flRow.appendChild(b);
    });

    // Studio Beauty Presets
    var sbRow = $('studio-beauty-presets');
    if (sbRow) {
      sbRow.innerHTML = '';
      (VB.BEAUTY_PRESETS || []).forEach(function (bp) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'studio-chip';
        b.dataset.beauty = bp.id;
        b.textContent = bp.id === 'off' ? bp.label : '美顏·' + bp.label;
        b.addEventListener('click', function () {
          VB.Audio.playClick();
          setBeauty(bp.smooth, bp.tone, bp.id);
        });
        sbRow.appendChild(b);
      });
    }

    // Title presets
    var prWrap = $('title-preset-chips');
    prWrap.innerHTML = '';
    VB.TITLE_PRESETS.forEach(function (txt) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'preset-chip';
      b.textContent = txt;
      b.addEventListener('click', function () {
        VB.Audio.playClick();
        state.title = txt;
        $('input-strip-title').value = txt;
        renderStudioPreview();
      });
      prWrap.appendChild(b);
    });

    // Fonts
    var fontRow = $('font-row');
    fontRow.innerHTML = '';
    VB.FONTS.forEach(function (fn) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'studio-chip';
      b.dataset.font = fn.id;
      b.textContent = fn.label;
      b.addEventListener('click', function () {
        VB.Audio.playClick();
        state.fontId = fn.id;
        syncStudioControlsUI();
        renderStudioPreview();
      });
      fontRow.appendChild(b);
    });

    // Stickers (custom die-cut illustrated thumbnails, zero emojis)
    var sRow = $('sticker-row');
    sRow.innerHTML = '';
    VB.STICKERS.forEach(function (st) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'sticker-btn';
      b.dataset.sticker = st.id;
      var thumbUrl = VB.Stickers ? VB.Stickers.getThumbnailUrl(st.id) : '';
      b.innerHTML =
        '<span class="sticker-thumb-wrap">' +
          '<img class="sticker-thumb" src="' + thumbUrl + '" alt="' + st.label + '" />' +
        '</span>' +
        '<span class="sticker-name">' + st.label + '</span>' +
        '<span class="sticker-check" aria-hidden="true">✓</span>';
      b.addEventListener('click', function () {
        VB.Audio.playClick();
        var i = state.stickers.indexOf(st.id);
        if (i >= 0) state.stickers.splice(i, 1);
        else state.stickers.push(st.id);
        syncStudioControlsUI();
        renderStudioPreview();
      });
      sRow.appendChild(b);
    });
  }

  function syncStudioControlsUI() {
    var activePaper = VB.PAPERS.find(function (p) { return p.id === state.cardPaperId; });
    $('active-paper-name').textContent = activePaper ? activePaper.label : '';

    document.querySelectorAll('.paper-swatch').forEach(function (el) {
      el.classList.toggle('active', el.dataset.paper === state.cardPaperId);
    });
    document.querySelectorAll('#aspect-row .studio-chip').forEach(function (el) {
      el.classList.toggle('active', el.dataset.aspect === state.aspect);
    });
    document.querySelectorAll('#strip-sel-row [data-sel]').forEach(function (el) {
      el.classList.toggle('active', el.dataset.sel === state.stripSelection);
      if (state.layoutMode !== 'dual8' && el.dataset.sel !== 'strip1') {
        el.disabled = true; el.style.opacity = '0.4';
      } else {
        el.disabled = false; el.style.opacity = '1';
      }
    });
    $('btn-toggle-tilt').classList.toggle('active', state.tilted);
    document.querySelectorAll('.frame-btn').forEach(function (el) {
      el.classList.toggle('active', el.dataset.frame === state.frameId);
    });
    document.querySelectorAll('#studio-filter-row .studio-chip').forEach(function (el) {
      el.classList.toggle('active', el.dataset.filter === state.filterId);
    });
    document.querySelectorAll('#studio-beauty-presets .studio-chip').forEach(function (el) {
      el.classList.toggle('active', el.dataset.beauty === state.beautyPreset);
    });
    var sSmooth = $('slider-smooth');
    if (sSmooth) {
      sSmooth.value = state.beautySmooth;
      $('val-smooth').textContent = state.beautySmooth + '%';
    }
    var sTone = $('slider-tone');
    if (sTone) {
      sTone.value = state.beautyTone;
      $('val-tone').textContent = state.beautyTone + '%';
    }
    document.querySelectorAll('#font-row .studio-chip').forEach(function (el) {
      el.classList.toggle('active', el.dataset.font === state.fontId);
    });
    document.querySelectorAll('.sticker-btn').forEach(function (el) {
      el.classList.toggle('active', state.stickers.indexOf(el.dataset.sticker) >= 0);
    });
    $('btn-toggle-timestamp').classList.toggle('active', state.timestamp);
    $('slider-grain').value = state.grain;
    $('val-grain').textContent = state.grain + '%';
    $('slider-bloom').value = state.bloom;
    $('val-bloom').textContent = state.bloom + '%';

    var dimText = state.aspect === '9:16'
      ? '1080 × 1920 px · IG 限時動態比例 · 無浮水印'
      : state.aspect === '4:5'
        ? '1080 × 1350 px · IG 貼文比例 · 無浮水印'
        : '高清純拍貼相紙條 · 無浮水印';
    $('studio-dim-hint').textContent = dimText;
  }

  function currentCardOpts() {
    return {
      paperId: state.cardPaperId,
      aspect: state.aspect,
      layoutMode: state.layoutMode,
      stripSelection: state.layoutMode === 'dual8' ? state.stripSelection : 'strip1',
      tilted: state.tilted,
      frameId: state.frameId,
      fontId: state.fontId,
      title: state.title,
      note: state.note,
      timestamp: state.timestamp,
      timestampText: "'27 01 01",
      stickers: state.stickers,
      filterId: state.filterId,
      grain: state.grain,
      bloom: state.bloom,
      beauty: currentBeautyOpts(),
    };
  }

  function renderStudioPreview() {
    var canvas = $('studio-preview-canvas');
    VB.Composer.renderCard(canvas, getProcessedSlots(), currentCardOpts());
  }

  function stopStudioLiveLoop() {
    if (state.studioLiveRaf) {
      cancelAnimationFrame(state.studioLiveRaf);
      state.studioLiveRaf = null;
    }
  }

  function startStudioLiveLoop() {
    stopStudioLiveLoop();
    var lastFrame = 0;
    function step(now) {
      if (state.screen !== 'studio' || state.previewMode !== 'live') return;
      if (now - lastFrame > 110) {
        lastFrame = now;
        var phase = ((now % 2200) / 2200);
        var wave = phase < 0.5 ? phase * 2 : (1 - phase) * 2;
        var frames = state.slots.map(function (slot, i) {
          if (!slot) return null;
          if (slot.motionFrames && slot.motionFrames.length > 1) {
            var fi = Math.min(slot.motionFrames.length - 1, Math.floor(wave * (slot.motionFrames.length - 1)));
            return VB.Filters.applyFilter(slot.motionFrames[fi], state.filterId, Math.round(state.grain * 0.5), state.bloom, currentBeautyOpts());
          }
          // Subtle Ken Burns breathing fallback for static uploads
          var kc = document.createElement('canvas');
          kc.width = 320; kc.height = 240;
          var kctx = kc.getContext('2d');
          var zoom = 1 + wave * 0.045;
          var dw = 320 * zoom, dh = 240 * zoom;
          kctx.drawImage(slot.canvas, (320 - dw) / 2, (240 - dh) / 2, dw, dh);
          return VB.Filters.applyFilter(kc, state.filterId, Math.round(state.grain * 0.4), state.bloom, currentBeautyOpts());
        });
        VB.Composer.renderCard($('studio-preview-canvas'), frames, currentCardOpts());
      }
      state.studioLiveRaf = requestAnimationFrame(step);
    }
    state.studioLiveRaf = requestAnimationFrame(step);
  }

  /* ==================== GIFT ENVELOPE & LINK GENERATOR ==================== */
  function encodeGift(obj) {
    var json = JSON.stringify(obj);
    var bytes = new TextEncoder().encode(json);
    var bin = '';
    bytes.forEach(function (b) { bin += String.fromCharCode(b); });
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function decodeGift(hashStr) {
    try {
      var b64 = hashStr.replace(/-/g, '+').replace(/_/g, '/');
      while (b64.length % 4) b64 += '=';
      var bin = atob(b64);
      var bytes = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return JSON.parse(new TextDecoder().decode(bytes));
    } catch (e) {
      return null;
    }
  }

  function buildGiftUrl() {
    var payload = {
      to: $('gc-to').value.trim() || '親愛的妳',
      from: $('gc-from').value.trim() || '專屬攝影師',
      subject: $('gc-subject').value.trim() || '2027 第一張合照 先預約給妳',
      body: $('gc-body').value.trim(),
      theme: state.themeId,
    };
    var base = window.location.href.split('#')[0];
    var url = base + '#gift=' + encodeGift(payload);
    $('gc-url-output').value = url;
    return { url: url, payload: payload };
  }

  function showGiftReveal(payload) {
    $('gift-display-to').textContent = payload.to || '親愛的妳';
    $('gift-display-from').textContent = payload.from || '你的專屬攝影師';
    $('gift-display-subject').textContent = payload.subject || '2027 第一張合照 先預約給妳';
    $('gift-display-body').textContent = payload.body || '在家倒數完就能一起拍，想重拍幾次都可以 ✨';
    if (payload.theme && VB.THEMES[payload.theme]) applyTheme(payload.theme, true);
    $('envelope-card').classList.remove('opened');
    var modal = $('gift-reveal-modal');
    modal.classList.remove('hidden');
    modal.setAttribute('aria-hidden', 'false');
  }

  /* ==================== EVENT BINDINGS ==================== */
  function bindEvents() {
    $('btn-home-brand').addEventListener('click', function () {
      VB.Audio.playClick();
      setScreen('lobby');
    });

    $('btn-toggle-audio').addEventListener('click', function () {
      var m = VB.Audio.toggleMute();
      this.innerHTML = m
        ? '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor"></polygon><line x1="23" y1="9" x2="17" y2="15"></line><line x1="17" y1="9" x2="23" y2="15"></line></svg>'
        : '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor"></polygon><path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path><path d="M19.07 4.93a10 10 0 0 1 0 14.14"></path></svg>';
      toast(m ? '已靜音' : '已開啟快門與列印音效');
    });

    // Lobby controls
    $('booth-doorway').addEventListener('click', enterBoothWithCurtain);
    $('btn-enter-booth').addEventListener('click', function (e) {
      e.stopPropagation();
      enterBoothWithCurtain();
    });

    document.querySelectorAll('#lobby-mode-group .mode-chip').forEach(function (chip) {
      chip.addEventListener('click', function () {
        VB.Audio.playClick();
        state.layoutMode = chip.dataset.mode;
        state.stripSelection = state.layoutMode === 'dual8' ? 'both' : 'strip1';
        document.querySelectorAll('#lobby-mode-group .mode-chip').forEach(function (c) {
          c.classList.toggle('active', c === chip);
        });
        ensureSlotArray();
        renderLobbySampleStrip();
      });
    });

    $('btn-lobby-upload').addEventListener('click', function () {
      VB.Audio.playClick();
      $('multi-upload-input').click();
    });
    $('multi-upload-input').addEventListener('change', function (e) {
      handleMultiUpload(e.target.files);
      e.target.value = '';
    });

    // Booth controls
    $('pose-pack-select').addEventListener('change', function () {
      state.posePackId = this.value;
      updatePoseUI();
    });
    $('btn-manual-shutter').addEventListener('click', function () {
      if (state.boothPhase === 'filter-select') {
        confirmFilterAndStartShoot(false);
      } else {
        startCaptureSequence();
      }
    });
    $('btn-confirm-filter').addEventListener('click', function () {
      confirmFilterAndStartShoot(false);
    });
    $('btn-extend-filter-time').addEventListener('click', function () {
      extendFilterSelectionTime(15);
    });
    $('btn-reopen-filter-phase').addEventListener('click', function () {
      VB.Audio.playClick();
      startFilterSelectionPhase(40);
    });
    $('btn-tray-ring').addEventListener('click', function () {
      VB.Audio.playClick();
      state.ringLight = !state.ringLight;
      syncBoothControls();
    });
    $('btn-tray-mirror').addEventListener('click', function () {
      VB.Audio.playClick();
      state.mirror = !state.mirror;
      syncBoothControls();
    });
    $('btn-demo-fill').addEventListener('click', fillWithDemoPhotos);
    $('btn-exit-booth').addEventListener('click', function () {
      stopFilterSelectionTimer();
      state.capturing = false;
      VB.Audio.playClick();
      setScreen('lobby');
    });
    $('btn-go-print').addEventListener('click', function () {
      stopFilterSelectionTimer();
      if (!state.slots.some(Boolean)) {
        fillWithDemoPhotos();
      } else {
        var last = state.slots.find(Boolean);
        for (var i = 0; i < state.slots.length; i++) if (!state.slots[i]) state.slots[i] = last;
      }
      setScreen('printing');
    });

    $('btn-toggle-ring').addEventListener('click', function () {
      VB.Audio.playClick();
      state.ringLight = !state.ringLight;
      syncBoothControls();
    });
    $('btn-toggle-mirror').addEventListener('click', function () {
      VB.Audio.playClick();
      state.mirror = !state.mirror;
      syncBoothControls();
    });
    if ($('tray-slider-smooth')) {
      $('tray-slider-smooth').addEventListener('input', function () {
        setBeauty(Number(this.value), state.beautyTone, null);
      });
    }
    if ($('tray-slider-tone')) {
      $('tray-slider-tone').addEventListener('input', function () {
        setBeauty(state.beautySmooth, Number(this.value), null);
      });
    }
    if ($('btn-cycle-beauty')) {
      $('btn-cycle-beauty').addEventListener('click', function () {
        VB.Audio.playClick();
        var presets = VB.BEAUTY_PRESETS || [];
        var idx = presets.findIndex(function (p) { return p.id === state.beautyPreset; });
        var next = presets[(idx + 1) % presets.length] || presets[0];
        setBeauty(next.smooth, next.tone, next.id);
        toast('美顏模式：' + next.label + (next.smooth > 0 ? '（磨皮 ' + next.smooth + '% · 氣色 ' + next.tone + '%）' : ''));
      });
    }
    $('btn-cycle-timer').addEventListener('click', function () {
      VB.Audio.playClick();
      state.timerSec = state.timerSec === 3 ? 5 : state.timerSec === 5 ? 0 : 3;
      syncBoothControls();
    });
    $('btn-toggle-guide').addEventListener('click', function () {
      VB.Audio.playClick();
      state.showGuide = !state.showGuide;
      syncBoothControls();
    });
    $('btn-retake-all').addEventListener('click', function () {
      VB.Audio.playClick();
      state.capturing = false;
      state.slots = new Array(requiredSlots()).fill(null);
      state.activeSlot = 0;
      state.retakeSingleSlot = null;
      invalidateCache();
      renderFilmstripSlots();
      startFilterSelectionPhase(40);
      toast('已清空，重新享有 40 秒試鏡揀濾鏡時間 ✨');
    });

    // Slot Popover
    $('btn-slot-close').addEventListener('click', function () {
      $('slot-popover').classList.add('hidden');
      state.swapSourceIdx = null;
      renderFilmstripSlots();
    });
    $('btn-slot-retake').addEventListener('click', function () {
      if (state.selectedPopoverSlot === null) return;
      state.retakeSingleSlot = state.selectedPopoverSlot;
      $('slot-popover').classList.add('hidden');
      updatePoseUI();
      renderFilmstripSlots();
      syncBoothControls();
      toast('請按快門重拍第 ' + (state.retakeSingleSlot + 1) + ' 格');
    });
    $('btn-slot-replace').addEventListener('click', function () {
      $('single-upload-input').click();
    });
    $('single-upload-input').addEventListener('change', function (e) {
      var f = e.target.files[0];
      if (!f || state.selectedPopoverSlot === null) return;
      var reader = new FileReader();
      reader.onload = function (ev) {
        var img = new Image();
        img.onload = function () {
          var c = document.createElement('canvas');
          c.width = 640; c.height = 480;
          c.getContext('2d').drawImage(img, 0, 0, 640, 480);
          captureIntoSlot(state.selectedPopoverSlot, c, null);
          renderFilmstripSlots();
          $('slot-popover').classList.add('hidden');
          toast('已替換第 ' + (state.selectedPopoverSlot + 1) + ' 格相片');
        };
        img.src = ev.target.result;
      };
      reader.readAsDataURL(f);
      e.target.value = '';
    });
    $('btn-slot-swap').addEventListener('click', function () {
      if (state.selectedPopoverSlot === null) return;
      state.swapSourceIdx = state.selectedPopoverSlot;
      $('slot-popover').classList.add('hidden');
      renderFilmstripSlots();
      toast('請點選另一格以交換順序');
    });

    // Printing skip
    $('btn-skip-print').addEventListener('click', function () {
      clearTimeout(state.printTimer);
      setScreen('studio');
    });

    // Studio controls
    document.querySelectorAll('.prev-mode-btn').forEach(function (b) {
      b.addEventListener('click', function () {
        VB.Audio.playClick();
        state.previewMode = b.dataset.prevmode;
        document.querySelectorAll('.prev-mode-btn').forEach(function (x) {
          x.classList.toggle('active', x === b);
        });
        if (state.previewMode === 'live') startStudioLiveLoop();
        else { stopStudioLiveLoop(); renderStudioPreview(); }
      });
    });

    document.querySelectorAll('#aspect-row .studio-chip').forEach(function (el) {
      el.addEventListener('click', function () {
        VB.Audio.playClick();
        state.aspect = el.dataset.aspect;
        syncStudioControlsUI();
        renderStudioPreview();
      });
    });
    document.querySelectorAll('#strip-sel-row [data-sel]').forEach(function (el) {
      el.addEventListener('click', function () {
        if (el.disabled) return;
        VB.Audio.playClick();
        state.stripSelection = el.dataset.sel;
        syncStudioControlsUI();
        renderStudioPreview();
      });
    });
    $('btn-toggle-tilt').addEventListener('click', function () {
      VB.Audio.playClick();
      state.tilted = !state.tilted;
      syncStudioControlsUI();
      renderStudioPreview();
    });
    if ($('slider-smooth')) {
      $('slider-smooth').addEventListener('input', function () {
        setBeauty(Number(this.value), state.beautyTone, null);
      });
    }
    if ($('slider-tone')) {
      $('slider-tone').addEventListener('input', function () {
        setBeauty(state.beautySmooth, Number(this.value), null);
      });
    }
    $('slider-grain').addEventListener('input', function () {
      state.grain = Number(this.value);
      $('val-grain').textContent = state.grain + '%';
      invalidateCache();
      renderStudioPreview();
    });
    $('slider-bloom').addEventListener('input', function () {
      state.bloom = Number(this.value);
      $('val-bloom').textContent = state.bloom + '%';
      invalidateCache();
      renderStudioPreview();
    });
    $('btn-toggle-timestamp').addEventListener('click', function () {
      VB.Audio.playClick();
      state.timestamp = !state.timestamp;
      syncStudioControlsUI();
      renderStudioPreview();
    });
    $('input-strip-title').addEventListener('input', function () {
      state.title = this.value;
      renderStudioPreview();
    });
    $('input-strip-note').addEventListener('input', function () {
      state.note = this.value;
      renderStudioPreview();
    });

    // Exports
    var currentSaveAsset = null;
    function closeSavePhotoModal() {
      var m = $('save-photo-modal');
      m.classList.add('hidden');
      m.setAttribute('aria-hidden', 'true');
      if (currentSaveAsset && currentSaveAsset.url) {
        URL.revokeObjectURL(currentSaveAsset.url);
      }
      currentSaveAsset = null;
      $('save-photo-img').removeAttribute('src');
    }

    function openSavePhotoModal(asset) {
      if (currentSaveAsset && currentSaveAsset.url) {
        URL.revokeObjectURL(currentSaveAsset.url);
      }
      currentSaveAsset = asset;
      $('save-photo-img').src = asset.url;
      var shareBtn = $('btn-modal-share-photo');
      if (VB.Composer.canShareFile(asset.file)) {
        shareBtn.classList.remove('hidden');
      } else {
        shareBtn.classList.add('hidden');
      }
      var m = $('save-photo-modal');
      m.classList.remove('hidden');
      m.setAttribute('aria-hidden', 'false');
    }

    $('btn-save-album').addEventListener('click', function () {
      var btn = this;
      VB.Audio.playShutter();
      btn.disabled = true;
      VB.Composer.renderCardBlob(getProcessedSlots(), currentCardOpts()).then(function (asset) {
        var isTouch = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
        if (isTouch && VB.Composer.canShareFile(asset.file)) {
          VB.Composer.shareFile(asset.file, 'Velvet Booth 相卡').then(function () {
            toast('已開啟系統分享，揀「儲存影像」即可存落相簿！');
            setTimeout(function () { URL.revokeObjectURL(asset.url); }, 10000);
          }).catch(function (err) {
            if (err && err.name === 'AbortError') {
              openSavePhotoModal(asset);
            } else {
              openSavePhotoModal(asset);
            }
          });
        } else {
          openSavePhotoModal(asset);
        }
      }).catch(function () {
        toast('產生圖片失敗，請再試一次');
      }).finally(function () {
        btn.disabled = false;
      });
    });

    $('btn-modal-share-photo').addEventListener('click', function () {
      if (!currentSaveAsset || !currentSaveAsset.file) return;
      VB.Composer.shareFile(currentSaveAsset.file, 'Velvet Booth 相卡').then(function () {
        toast('已開啟系統分享，揀「儲存影像」即可存落相簿！');
      }).catch(function (err) {
        if (!err || err.name !== 'AbortError') {
          toast('可直接長按上方相片儲存落相簿');
        }
      });
    });

    $('btn-modal-download-photo').addEventListener('click', function () {
      if (!currentSaveAsset) return;
      VB.Composer.downloadBlob(currentSaveAsset.blob, currentSaveAsset.filename);
      toast('已開始下載高清無浮水印 PNG！');
    });

    $('btn-close-save-modal').addEventListener('click', closeSavePhotoModal);
    $('save-photo-modal').addEventListener('click', function (ev) {
      if (ev.target === this) closeSavePhotoModal();
    });

    $('btn-export-png').addEventListener('click', function () {
      var btn = this;
      VB.Audio.playShutter();
      btn.disabled = true;
      VB.Composer.exportPNG(getProcessedSlots(), currentCardOpts()).then(function () {
        toast('已下載高清無浮水印相卡 PNG！');
      }).catch(function () {
        toast('下載失敗，請撳「存落相簿 / 儲存高清原圖」長按儲存');
      }).finally(function () {
        btn.disabled = false;
      });
    });
    $('btn-export-video').addEventListener('click', function () {
      var btn = this;
      btn.disabled = true;
      btn.textContent = '⏳ 正在錄製動態 Live 短片 0%';
      VB.Composer.exportMotionVideo(state.slots, currentCardOpts(), function (pct) {
        btn.textContent = '⏳ 正在錄製動態 Live 短片 ' + pct + '%';
      }).then(function (res) {
        toast('動態 Live 短片（.' + (res && res.ext ? res.ext : 'webm') + '）已下載！');
      }).catch(function () {
        toast('目前瀏覽器不支援影片匯出，請改用 PNG 儲存');
      }).finally(function () {
        btn.disabled = false;
        btn.textContent = '🎞️ 匯出動態 Live 短片（MP4 / WebM）';
      });
    });
    $('btn-studio-back-booth').addEventListener('click', function () {
      VB.Audio.playClick();
      setScreen('booth');
    });

    // Gift modals
    var openComposer = function () {
      VB.Audio.playClick();
      buildGiftUrl();
      var m = $('gift-composer-modal');
      m.classList.remove('hidden');
      m.setAttribute('aria-hidden', 'false');
    };
    $('btn-open-gift-composer').addEventListener('click', openComposer);
    $('btn-studio-gift').addEventListener('click', openComposer);
    $('btn-close-composer').addEventListener('click', function () {
      var m = $('gift-composer-modal');
      m.classList.add('hidden');
      m.setAttribute('aria-hidden', 'true');
    });
    ['gc-to', 'gc-from', 'gc-subject', 'gc-body'].forEach(function (id) {
      $(id).addEventListener('input', buildGiftUrl);
    });
    $('btn-copy-gift-link').addEventListener('click', function () {
      var data = buildGiftUrl();
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(data.url).then(function () {
          toast('已複製專屬驚喜邀請連結！');
        }).catch(function () {
          $('gc-url-output').select();
          toast('請手動複製連結');
        });
      } else {
        $('gc-url-output').select();
        toast('請手動複製連結');
      }
    });
    $('btn-preview-gift').addEventListener('click', function () {
      var data = buildGiftUrl();
      var m = $('gift-composer-modal');
      m.classList.add('hidden');
      m.setAttribute('aria-hidden', 'true');
      showGiftReveal(data.payload);
    });
    $('btn-break-seal').addEventListener('click', function () {
      VB.Audio.playEnvelopeOpen();
      $('envelope-card').classList.add('opened');
    });
    $('btn-open-gift-booth').addEventListener('click', function () {
      VB.Audio.playClick();
      var r = $('gift-reveal-modal');
      r.classList.add('hidden');
      r.setAttribute('aria-hidden', 'true');
      enterBoothWithCurtain();
    });
  }

  function init() {
    ensureSlotArray();
    buildTopbarThemes();
    buildMarqueeBulbs();
    buildBoothFilterUI();
    buildStudioControlsOnce();
    applyTheme(state.themeId, true);
    bindEvents();

    // Preload real human studio portraits and refresh lobby sample strip once decoded
    if (VB.Filters.preloadRealPhotos) {
      VB.Filters.preloadRealPhotos(function () {
        renderLobbySampleStrip();
        if (state.screen === 'studio') renderStudioPreview();
      });
    }

    // Check URL hash for shared gift envelope
    if (window.location.hash && window.location.hash.indexOf('#gift=') === 0) {
      var payload = decodeGift(window.location.hash.slice(6));
      if (payload) showGiftReveal(payload);
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
