(function () {
  'use strict';

  var STORAGE_KEY = 'msg_effect_studio_v2';

  function makeId() {
    return 'item_' + Math.random().toString(36).slice(2, 9);
  }

  function createDemoItems() {
    return [
      {
        id: makeId(),
        type: 'message',
        side: 'incoming',
        text: 'Hey, did you make it home?',
        delayBefore: 0.5,
        typingBefore: 1.4,
        duration: 1.5,
        status: ''
      },
      {
        id: makeId(),
        type: 'input',
        action: 'type',
        text: "I don't think I should go in",
        delayBefore: 0.7,
        duration: 1.6,
        deleteChars: 5,
        sendAfter: false,
        sendDelay: 0.15,
        status: ''
      },
      {
        id: makeId(),
        type: 'input',
        action: 'delete_all',
        text: '',
        delayBefore: 0.9,
        duration: 0.8,
        deleteChars: 5,
        sendAfter: false,
        sendDelay: 0.15,
        status: ''
      },
      {
        id: makeId(),
        type: 'input',
        action: 'type',
        text: 'Yeah, just got here',
        delayBefore: 0.5,
        duration: 1.0,
        deleteChars: 5,
        sendAfter: false,
        sendDelay: 0.15,
        status: ''
      },
      {
        id: makeId(),
        type: 'input',
        action: 'type',
        text: '. Why?',
        delayBefore: 1.1,
        duration: 0.7,
        deleteChars: 5,
        sendAfter: true,
        sendDelay: 0.15,
        status: 'Read'
      },
      {
        id: makeId(),
        type: 'typing',
        side: 'incoming',
        text: '',
        delayBefore: 0.6,
        typingBefore: 0,
        duration: 1.8,
        status: ''
      },
      {
        id: makeId(),
        type: 'message',
        side: 'incoming',
        text: "Don't go inside yet. Call me now.",
        delayBefore: 0.5,
        typingBefore: 1.2,
        duration: 1.5,
        status: ''
      }
    ];
  }

  function createDefaultConfig() {
    return {
      width: 1920,
      height: 1080,
      fps: 30,
      bgMode: 'transparent',
      boxX: 0.72,
      boxY: 0.85,
      boxWidth: 460,
      boxMaxHeight: 720,
      uiScale: 1.15,
      theme: 'light',
      outgoingColor: '#007AFF',
      incomingColor: '#E9E9EB',
      outgoingTextColor: '#FFFFFF',
      incomingTextColor: '#111111',
      bubbleOpacity: 0.96,
      shadowEnabled: true,
      inputFieldMode: 'always',
      inputPlaceholder: 'iMessage',
      topFadePx: 90,
      animDuration: 0.26,
      tailHoldSec: 2.0,
      showTails: true,
      showGuides: true,
      loop: true,
      sfxEnabled: true,
      videoOffset: 0
    };
  }

  function loadSavedState() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.items) && parsed.config) {
        return {
          items: parsed.items,
          config: Object.assign(createDefaultConfig(), parsed.config)
        };
      }
    } catch (err) {
      // Ignore storage errors
    }
    return null;
  }

  var initial = loadSavedState();
  var state = {
    items: initial ? initial.items : createDemoItems(),
    config: initial ? initial.config : createDefaultConfig(),
    compiled: { entries: [], inputSegments: [], totalDuration: 1 },
    currentTime: 0,
    isPlaying: false,
    isExporting: false,
    exportCancelled: false,
    videoUrl: null,
    hasVideo: false,
    lastRafTs: 0,
    firedAudioIds: {},
    lastDraftText: '',
    lastKeyTickMs: 0
  };

  // DOM Elements
  var els = {
    lastUpdatedBadge: document.getElementById('lastUpdatedBadge'),
    resolutionSelect: document.getElementById('resolutionSelect'),
    fpsSelect: document.getElementById('fpsSelect'),
    bgModeGroup: document.getElementById('bgModeGroup'),
    videoFileInput: document.getElementById('videoFileInput'),
    loadVideoBtn: document.getElementById('loadVideoBtn'),
    clearVideoBtn: document.getElementById('clearVideoBtn'),
    videoOffsetInput: document.getElementById('videoOffsetInput'),
    saveJsonBtn: document.getElementById('saveJsonBtn'),
    loadJsonInput: document.getElementById('loadJsonInput'),
    loadJsonBtn: document.getElementById('loadJsonBtn'),
    resetDemoBtn: document.getElementById('resetDemoBtn'),

    totalDurationBadge: document.getElementById('totalDurationBadge'),
    addIncomingBtn: document.getElementById('addIncomingBtn'),
    addOutgoingBtn: document.getElementById('addOutgoingBtn'),
    addTypingBtn: document.getElementById('addTypingBtn'),
    addClearBtn: document.getElementById('addClearBtn'),
    addInputBtn: document.getElementById('addInputBtn'),
    scriptList: document.getElementById('scriptList'),

    stageContainer: document.getElementById('stageContainer'),
    stageViewport: document.getElementById('stageViewport'),
    refVideo: document.getElementById('refVideo'),
    previewCanvas: document.getElementById('previewCanvas'),

    playPauseBtn: document.getElementById('playPauseBtn'),
    restartBtn: document.getElementById('restartBtn'),
    scrubSlider: document.getElementById('scrubSlider'),
    timecodeDisplay: document.getElementById('timecodeDisplay'),
    loopToggle: document.getElementById('loopToggle'),
    sfxToggle: document.getElementById('sfxToggle'),
    guideToggle: document.getElementById('guideToggle'),

    themeSelect: document.getElementById('themeSelect'),
    customColorsRow: document.getElementById('customColorsRow'),
    outgoingColorInput: document.getElementById('outgoingColorInput'),
    incomingColorInput: document.getElementById('incomingColorInput'),
    outgoingTextColorInput: document.getElementById('outgoingTextColorInput'),
    incomingTextColorInput: document.getElementById('incomingTextColorInput'),
    opacitySlider: document.getElementById('opacitySlider'),
    opacityVal: document.getElementById('opacityVal'),
    shadowToggle: document.getElementById('shadowToggle'),
    tailsToggle: document.getElementById('tailsToggle'),
    inputFieldModeSelect: document.getElementById('inputFieldModeSelect'),
    inputPlaceholderInput: document.getElementById('inputPlaceholderInput'),

    scaleSlider: document.getElementById('scaleSlider'),
    scaleVal: document.getElementById('scaleVal'),
    boxWidthSlider: document.getElementById('boxWidthSlider'),
    boxWidthVal: document.getElementById('boxWidthVal'),
    boxHeightSlider: document.getElementById('boxHeightSlider'),
    boxHeightVal: document.getElementById('boxHeightVal'),
    topFadeSlider: document.getElementById('topFadeSlider'),
    topFadeVal: document.getElementById('topFadeVal'),
    animDurSlider: document.getElementById('animDurSlider'),
    animDurVal: document.getElementById('animDurVal'),
    tailHoldSlider: document.getElementById('tailHoldSlider'),
    tailHoldVal: document.getElementById('tailHoldVal'),
    posReadout: document.getElementById('posReadout'),
    resetPosBtn: document.getElementById('resetPosBtn'),

    burnVideoToggle: document.getElementById('burnVideoToggle'),
    exportPngBtn: document.getElementById('exportPngBtn'),
    frameEstimateText: document.getElementById('frameEstimateText'),
    exportWebmBtn: document.getElementById('exportWebmBtn'),
    exportProgressBox: document.getElementById('exportProgressBox'),
    exportProgressFill: document.getElementById('exportProgressFill'),
    exportStatusText: document.getElementById('exportStatusText'),
    cancelExportBtn: document.getElementById('cancelExportBtn')
  };

  var ctx = els.previewCanvas.getContext('2d');
  var layerCanvas = document.createElement('canvas');
  var layerCtx = layerCanvas.getContext('2d');
  var audioCtx = null;
  var refVideoAudioSource = null;
  var activeWebmExport = null;

  function ensureAudioContext() {
    var AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return null;
    if (!audioCtx) {
      try {
        audioCtx = new AudioCtor({ sampleRate: 48000 });
      } catch (err) {
        audioCtx = new AudioCtor();
      }
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(function () {});
    }
    return audioCtx;
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        items: state.items,
        config: state.config
      }));
    } catch (err) {
      // Ignore quota errors
    }
  }

  function formatTime(sec) {
    var s = Math.max(0, Number(sec) || 0);
    var mins = Math.floor(s / 60);
    var rem = s - mins * 60;
    var whole = Math.floor(rem);
    var tenths = Math.floor((rem - whole) * 10);
    return String(mins).padStart(2, '0') + ':' + String(whole).padStart(2, '0') + '.' + tenths;
  }

  function playPopSound(side, targetNode) {
    if (!targetNode && (!state.config.sfxEnabled || state.isExporting)) return;
    try {
      var ac = ensureAudioContext();
      if (!ac) return;

      var now = ac.currentTime;
      var osc = ac.createOscillator();
      var gain = ac.createGain();

      osc.type = 'sine';
      if (side === 'outgoing') {
        osc.frequency.setValueAtTime(420, now);
        osc.frequency.exponentialRampToValueAtTime(680, now + 0.045);
      } else {
        osc.frequency.setValueAtTime(340, now);
        osc.frequency.exponentialRampToValueAtTime(520, now + 0.045);
      }

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.08, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);

      osc.connect(gain);
      gain.connect(targetNode || ac.destination);
      osc.start(now);
      osc.stop(now + 0.065);
    } catch (err) {
      // Ignore audio failures
    }
  }

  function playKeyTick(isDelete, targetNode) {
    if (!targetNode && (!state.config.sfxEnabled || state.isExporting)) return;
    var nowMs = performance.now();
    if (nowMs - state.lastKeyTickMs < 35) return;
    state.lastKeyTickMs = nowMs;
    try {
      var ac = ensureAudioContext();
      if (!ac) return;

      var now = ac.currentTime;
      var osc = ac.createOscillator();
      var gain = ac.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(isDelete ? 480 : 720, now);
      osc.frequency.exponentialRampToValueAtTime(isDelete ? 300 : 520, now + 0.012);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.028, now + 0.003);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.014);

      osc.connect(gain);
      gain.connect(targetNode || ac.destination);
      osc.start(now);
      osc.stop(now + 0.016);
    } catch (err) {
      // Ignore audio failures
    }
  }

  function resizeCanvasAndStage() {
    var w = state.config.width;
    var h = state.config.height;

    if (els.previewCanvas.width !== w || els.previewCanvas.height !== h) {
      els.previewCanvas.width = w;
      els.previewCanvas.height = h;
      layerCanvas.width = w;
      layerCanvas.height = h;
    }

    var rect = els.stageContainer.getBoundingClientRect();
    var padW = Math.max(100, rect.width - 36);
    var padH = Math.max(100, rect.height - 36);
    var aspect = w / h;

    var dispW = padW;
    var dispH = dispW / aspect;
    if (dispH > padH) {
      dispH = padH;
      dispW = dispH * aspect;
    }

    els.stageViewport.style.width = Math.round(dispW) + 'px';
    els.stageViewport.style.height = Math.round(dispH) + 'px';
  }

  function recompileTimeline() {
    state.compiled = window.MessageRenderer.compileTimeline(state.items, state.config.tailHoldSec);
    var dur = state.compiled.totalDuration;
    if (state.currentTime > dur) {
      state.currentTime = dur;
    }
    els.scrubSlider.max = dur.toFixed(2);
    els.totalDurationBadge.textContent = formatTime(dur);
    var totalFrames = Math.ceil(dur * state.config.fps);
    els.frameEstimateText.textContent = '~' + totalFrames + ' frames • Lossless alpha';
    updateTimecodeUI();
  }

  function updateTimecodeUI() {
    els.scrubSlider.value = state.currentTime;
    els.timecodeDisplay.textContent = formatTime(state.currentTime) + ' / ' + formatTime(state.compiled.totalDuration);
  }

  function drawCurrentFrame(overrideConfig) {
    var cfg = overrideConfig || state.config;
    window.MessageRenderer.renderFrame(ctx, layerCtx, state.currentTime, cfg, state.compiled, els.refVideo);
  }

  function syncVideoToTime(t, autoPlay) {
    if (!state.hasVideo) return;
    var target = Math.max(0, t + (Number(state.config.videoOffset) || 0));
    if (isFinite(els.refVideo.duration) && els.refVideo.duration > 0) {
      target = Math.min(target, els.refVideo.duration);
    }
    try {
      if (Math.abs(els.refVideo.currentTime - target) > 0.04) {
        els.refVideo.currentTime = target;
      }
      if (autoPlay && els.refVideo.paused) {
        els.refVideo.play().catch(function () {});
      }
    } catch (err) {
      // Ignore video seek errors
    }
  }

  function resetAudioFiredForTime(t) {
    state.firedAudioIds = {};
    var entries = state.compiled.entries;
    for (var i = 0; i < entries.length; i++) {
      if (entries[i].type === 'message' && entries[i].appearAt <= t) {
        state.firedAudioIds[entries[i].id] = true;
      }
    }
    var curInput = window.MessageRenderer.evaluateInputState(state.compiled, t, state.config);
    state.lastDraftText = curInput.text;
  }

  function setPlaying(playing) {
    if (state.isExporting) return;
    state.isPlaying = playing;
    els.playPauseBtn.textContent = playing ? 'Pause' : 'Play';

    if (playing) {
      if (state.currentTime >= state.compiled.totalDuration - 0.02) {
        state.currentTime = 0;
      }
      resetAudioFiredForTime(state.currentTime);
      syncVideoToTime(state.currentTime, true);
      state.lastRafTs = performance.now();
      requestAnimationFrame(playbackTick);
    } else if (state.hasVideo && !els.refVideo.paused) {
      els.refVideo.pause();
    }
  }

  function playbackTick(ts) {
    if (!state.isPlaying || state.isExporting) return;
    var dt = Math.min(0.1, (ts - state.lastRafTs) / 1000);
    state.lastRafTs = ts;

    var prevTime = state.currentTime;
    var nextTime = prevTime + dt;
    var dur = state.compiled.totalDuration;

    // Trigger pop SFX when passing message appearAt
    var entries = state.compiled.entries;
    for (var i = 0; i < entries.length; i++) {
      var ent = entries[i];
      if (ent.type === 'message' && !state.firedAudioIds[ent.id]) {
        if (nextTime >= ent.appearAt && prevTime <= ent.appearAt + 0.15) {
          state.firedAudioIds[ent.id] = true;
          playPopSound(ent.side);
        }
      }
    }

    // Trigger subtle key tick when draft length changes during active typing/deleting
    var inState = window.MessageRenderer.evaluateInputState(state.compiled, nextTime, state.config);
    if (inState.isActiveTyping && inState.text !== state.lastDraftText) {
      playKeyTick(inState.text.length < state.lastDraftText.length);
    }
    state.lastDraftText = inState.text;

    if (nextTime >= dur) {
      if (state.config.loop) {
        state.currentTime = 0;
        state.firedAudioIds = {};
        state.lastDraftText = '';
        syncVideoToTime(0, true);
      } else {
        state.currentTime = dur;
        setPlaying(false);
      }
    } else {
      state.currentTime = nextTime;
    }

    updateTimecodeUI();
    drawCurrentFrame();

    if (state.isPlaying) {
      requestAnimationFrame(playbackTick);
    }
  }

  function renderScriptList() {
    els.scriptList.innerHTML = '';

    // Map entry id -> compiled entry for timestamp badges
    var compiledMap = {};
    for (var c = 0; c < state.compiled.entries.length; c++) {
      compiledMap[state.compiled.entries[c].id] = state.compiled.entries[c];
    }

    state.items.forEach(function (item, idx) {
      var comp = compiledMap[item.id];
      var card = document.createElement('div');
      card.className = 'script-card type-' + item.type + (item.side === 'outgoing' ? ' side-outgoing' : '');

      var header = document.createElement('div');
      header.className = 'card-header';

      var headerLeft = document.createElement('div');
      headerLeft.className = 'card-header-left';

      if (item.type === 'clear') {
        var tag = document.createElement('span');
        tag.className = 'type-tag';
        tag.textContent = 'Clear Chat';
        headerLeft.appendChild(tag);
      } else if (item.type === 'input') {
        var inTag = document.createElement('span');
        inTag.className = 'type-tag';
        inTag.style.color = '#d8b4fe';
        inTag.textContent = 'Input Field';
        headerLeft.appendChild(inTag);

        var actSel = document.createElement('select');
        actSel.className = 'input-action-select';
        [
          ['type', 'Type text'],
          ['delete_all', 'Delete all'],
          ['delete_chars', 'Delete chars'],
          ['send', 'Send draft']
        ].forEach(function (pair) {
          var opt = document.createElement('option');
          opt.value = pair[0];
          opt.textContent = pair[1];
          actSel.appendChild(opt);
        });
        actSel.value = item.action || 'type';
        actSel.addEventListener('change', function () {
          item.action = actSel.value;
          onScriptChanged(true);
        });
        headerLeft.appendChild(actSel);
      } else {
        var sideBtn = document.createElement('button');
        sideBtn.type = 'button';
        sideBtn.className = 'side-pill ' + item.side;
        sideBtn.textContent = item.side === 'outgoing' ? 'Character (Right)' : 'Other (Left)';
        sideBtn.title = 'Click to switch sender';
        sideBtn.addEventListener('click', function () {
          item.side = item.side === 'outgoing' ? 'incoming' : 'outgoing';
          onScriptChanged(true);
        });
        headerLeft.appendChild(sideBtn);

        if (item.type === 'typing') {
          var typLabel = document.createElement('span');
          typLabel.className = 'type-tag';
          typLabel.style.color = '#34d399';
          typLabel.textContent = 'Writing...';
          headerLeft.appendChild(typLabel);
        }
      }

      var timeBadge = document.createElement('span');
      timeBadge.className = 'time-badge';
      timeBadge.textContent = comp ? formatTime(comp.appearAt) : '00:00.0';
      headerLeft.appendChild(timeBadge);

      var actions = document.createElement('div');
      actions.className = 'card-actions';

      var upBtn = document.createElement('button');
      upBtn.type = 'button';
      upBtn.className = 'icon-btn';
      upBtn.textContent = '↑';
      upBtn.title = 'Move up';
      upBtn.disabled = idx === 0;
      upBtn.addEventListener('click', function () {
        if (idx > 0) {
          var tmp = state.items[idx - 1];
          state.items[idx - 1] = state.items[idx];
          state.items[idx] = tmp;
          onScriptChanged(true);
        }
      });

      var downBtn = document.createElement('button');
      downBtn.type = 'button';
      downBtn.className = 'icon-btn';
      downBtn.textContent = '↓';
      downBtn.title = 'Move down';
      downBtn.disabled = idx === state.items.length - 1;
      downBtn.addEventListener('click', function () {
        if (idx < state.items.length - 1) {
          var tmp = state.items[idx + 1];
          state.items[idx + 1] = state.items[idx];
          state.items[idx] = tmp;
          onScriptChanged(true);
        }
      });

      var dupBtn = document.createElement('button');
      dupBtn.type = 'button';
      dupBtn.className = 'icon-btn';
      dupBtn.textContent = '⧉';
      dupBtn.title = 'Duplicate';
      dupBtn.addEventListener('click', function () {
        var copy = Object.assign({}, item, { id: makeId() });
        state.items.splice(idx + 1, 0, copy);
        onScriptChanged(true);
      });

      var delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'icon-btn delete';
      delBtn.textContent = '✕';
      delBtn.title = 'Delete';
      delBtn.addEventListener('click', function () {
        state.items.splice(idx, 1);
        onScriptChanged(true);
      });

      actions.appendChild(upBtn);
      actions.appendChild(downBtn);
      actions.appendChild(dupBtn);
      actions.appendChild(delBtn);

      header.appendChild(headerLeft);
      header.appendChild(actions);
      card.appendChild(header);

      if (item.type === 'message' || (item.type === 'input' && (item.action || 'type') === 'type')) {
        var ta = document.createElement('textarea');
        ta.className = 'card-textarea';
        ta.rows = 2;
        ta.value = item.text || '';
        ta.placeholder = item.type === 'input' ? 'Text to append into input field...' : 'Type message text...';
        ta.addEventListener('input', function () {
          item.text = ta.value;
          onScriptChanged(false);
        });
        card.appendChild(ta);
      }

      var params = document.createElement('div');
      params.className = 'card-params';

      // Wait (s)
      var waitField = document.createElement('label');
      waitField.className = 'param-field';
      var waitSpan = document.createElement('span');
      waitSpan.textContent = 'Wait (s)';
      var waitInput = document.createElement('input');
      waitInput.type = 'number';
      waitInput.min = '0';
      waitInput.step = '0.1';
      waitInput.value = item.delayBefore;
      waitInput.addEventListener('input', function () {
        item.delayBefore = Math.max(0, parseFloat(waitInput.value) || 0);
        onScriptChanged(false);
        updateTimeBadgesInPlace();
      });
      waitField.appendChild(waitSpan);
      waitField.appendChild(waitInput);
      params.appendChild(waitField);

      if (item.type === 'message') {
        // Writing... (s)
        var typField = document.createElement('label');
        typField.className = 'param-field';
        var typSpan = document.createElement('span');
        typSpan.textContent = 'Writing... (s)';
        var typInput = document.createElement('input');
        typInput.type = 'number';
        typInput.min = '0';
        typInput.step = '0.1';
        typInput.value = item.typingBefore;
        typInput.addEventListener('input', function () {
          item.typingBefore = Math.max(0, parseFloat(typInput.value) || 0);
          onScriptChanged(false);
          updateTimeBadgesInPlace();
        });
        typField.appendChild(typSpan);
        typField.appendChild(typInput);
        params.appendChild(typField);

        // Status
        var stField = document.createElement('label');
        stField.className = 'param-field';
        var stSpan = document.createElement('span');
        stSpan.textContent = 'Status';
        var stSel = document.createElement('select');
        ['', 'Delivered', 'Read'].forEach(function (optVal) {
          var opt = document.createElement('option');
          opt.value = optVal;
          opt.textContent = optVal || 'None';
          stSel.appendChild(opt);
        });
        stSel.value = item.status || '';
        stSel.addEventListener('change', function () {
          item.status = stSel.value;
          onScriptChanged(false);
        });
        stField.appendChild(stSpan);
        stField.appendChild(stSel);
        params.appendChild(stField);
      } else if (item.type === 'typing') {
        var durField = document.createElement('label');
        durField.className = 'param-field';
        var durSpan = document.createElement('span');
        durSpan.textContent = 'Duration (s)';
        var durInput = document.createElement('input');
        durInput.type = 'number';
        durInput.min = '0.2';
        durInput.step = '0.1';
        durInput.value = item.duration;
        durInput.addEventListener('input', function () {
          item.duration = Math.max(0.2, parseFloat(durInput.value) || 0.2);
          onScriptChanged(false);
          updateTimeBadgesInPlace();
        });
        durField.appendChild(durSpan);
        durField.appendChild(durInput);
        params.appendChild(durField);
      } else if (item.type === 'input') {
        var curAction = item.action || 'type';

        if (curAction !== 'send') {
          var inDurField = document.createElement('label');
          inDurField.className = 'param-field';
          var inDurSpan = document.createElement('span');
          inDurSpan.textContent = 'Duration (s)';
          var inDurInput = document.createElement('input');
          inDurInput.type = 'number';
          inDurInput.min = '0.05';
          inDurInput.step = '0.1';
          inDurInput.value = item.duration != null ? item.duration : 1.0;
          inDurInput.addEventListener('input', function () {
            item.duration = Math.max(0.05, parseFloat(inDurInput.value) || 0.05);
            onScriptChanged(false);
            updateTimeBadgesInPlace();
          });
          inDurField.appendChild(inDurSpan);
          inDurField.appendChild(inDurInput);
          params.appendChild(inDurField);
        }

        if (curAction === 'delete_chars') {
          var chField = document.createElement('label');
          chField.className = 'param-field';
          var chSpan = document.createElement('span');
          chSpan.textContent = 'Chars';
          var chInput = document.createElement('input');
          chInput.type = 'number';
          chInput.min = '1';
          chInput.step = '1';
          chInput.value = item.deleteChars != null ? item.deleteChars : 5;
          chInput.addEventListener('input', function () {
            item.deleteChars = Math.max(1, parseInt(chInput.value, 10) || 1);
            onScriptChanged(false);
          });
          chField.appendChild(chSpan);
          chField.appendChild(chInput);
          params.appendChild(chField);
        }

        if (curAction === 'send' || (curAction === 'type' && item.sendAfter)) {
          var inStField = document.createElement('label');
          inStField.className = 'param-field';
          var inStSpan = document.createElement('span');
          inStSpan.textContent = 'Status';
          var inStSel = document.createElement('select');
          ['', 'Delivered', 'Read'].forEach(function (optVal) {
            var opt = document.createElement('option');
            opt.value = optVal;
            opt.textContent = optVal || 'None';
            inStSel.appendChild(opt);
          });
          inStSel.value = item.status || '';
          inStSel.addEventListener('change', function () {
            item.status = inStSel.value;
            onScriptChanged(false);
          });
          inStField.appendChild(inStSpan);
          inStField.appendChild(inStSel);
          params.appendChild(inStField);
        }
      }

      card.appendChild(params);

      if (item.type === 'input' && (item.action || 'type') === 'type') {
        var sendRow = document.createElement('div');
        sendRow.className = 'input-send-row';
        var sendLabel = document.createElement('label');
        sendLabel.className = 'toggle-chip';
        var sendCheck = document.createElement('input');
        sendCheck.type = 'checkbox';
        sendCheck.checked = !!item.sendAfter;
        sendCheck.addEventListener('change', function () {
          item.sendAfter = sendCheck.checked;
          onScriptChanged(true);
        });
        var sendSpan = document.createElement('span');
        sendSpan.textContent = 'Send immediately after typing';
        sendLabel.appendChild(sendCheck);
        sendLabel.appendChild(sendSpan);
        sendRow.appendChild(sendLabel);
        card.appendChild(sendRow);
      }

      els.scriptList.appendChild(card);
    });
  }

  function updateTimeBadgesInPlace() {
    var badges = els.scriptList.querySelectorAll('.time-badge');
    var compiledMap = {};
    for (var c = 0; c < state.compiled.entries.length; c++) {
      compiledMap[state.compiled.entries[c].id] = state.compiled.entries[c];
    }
    for (var i = 0; i < state.items.length; i++) {
      if (badges[i]) {
        var comp = compiledMap[state.items[i].id];
        badges[i].textContent = comp ? formatTime(comp.appearAt) : '00:00.0';
      }
    }
  }

  function onScriptChanged(rebuildList) {
    recompileTimeline();
    saveState();
    if (rebuildList) {
      renderScriptList();
    }
    drawCurrentFrame();
  }

  function syncControlsFromConfig() {
    var cfg = state.config;
    els.resolutionSelect.value = cfg.width + 'x' + cfg.height;
    els.fpsSelect.value = String(cfg.fps);
    els.videoOffsetInput.value = cfg.videoOffset;

    var pills = els.bgModeGroup.querySelectorAll('.pill-btn');
    for (var i = 0; i < pills.length; i++) {
      pills[i].classList.toggle('active', pills[i].dataset.bg === cfg.bgMode);
    }

    els.loopToggle.checked = !!cfg.loop;
    els.sfxToggle.checked = !!cfg.sfxEnabled;
    els.guideToggle.checked = !!cfg.showGuides;

    els.themeSelect.value = cfg.theme;
    els.customColorsRow.classList.toggle('hidden', cfg.theme !== 'custom');
    els.outgoingColorInput.value = cfg.outgoingColor;
    els.incomingColorInput.value = cfg.incomingColor;
    els.outgoingTextColorInput.value = cfg.outgoingTextColor;
    els.incomingTextColorInput.value = cfg.incomingTextColor;

    els.opacitySlider.value = cfg.bubbleOpacity;
    els.opacityVal.textContent = Math.round(cfg.bubbleOpacity * 100) + '%';
    els.shadowToggle.checked = !!cfg.shadowEnabled;
    els.tailsToggle.checked = !!cfg.showTails;
    els.inputFieldModeSelect.value = cfg.inputFieldMode || 'always';
    els.inputPlaceholderInput.value = cfg.inputPlaceholder != null ? cfg.inputPlaceholder : 'iMessage';

    els.scaleSlider.value = cfg.uiScale;
    els.scaleVal.textContent = Number(cfg.uiScale).toFixed(2) + '×';

    els.boxWidthSlider.value = cfg.boxWidth;
    els.boxWidthVal.textContent = cfg.boxWidth + ' px';

    els.boxHeightSlider.value = cfg.boxMaxHeight;
    els.boxHeightVal.textContent = cfg.boxMaxHeight + ' px';

    els.topFadeSlider.value = cfg.topFadePx;
    els.topFadeVal.textContent = cfg.topFadePx + ' px';

    els.animDurSlider.value = cfg.animDuration;
    els.animDurVal.textContent = Number(cfg.animDuration).toFixed(2) + ' s';

    els.tailHoldSlider.value = cfg.tailHoldSec;
    els.tailHoldVal.textContent = Number(cfg.tailHoldSec).toFixed(1) + ' s';

    els.posReadout.textContent = Math.round(cfg.boxX * 100) + '% , ' + Math.round(cfg.boxY * 100) + '%';
  }

  function onConfigChanged(recomp) {
    syncControlsFromConfig();
    if (recomp) {
      recompileTimeline();
      updateTimeBadgesInPlace();
    }
    saveState();
    drawCurrentFrame();
  }

  // Toolbar & Quick Add bindings
  els.resolutionSelect.addEventListener('change', function () {
    var parts = els.resolutionSelect.value.split('x');
    state.config.width = parseInt(parts[0], 10);
    state.config.height = parseInt(parts[1], 10);
    resizeCanvasAndStage();
    onConfigChanged(false);
  });

  els.fpsSelect.addEventListener('change', function () {
    state.config.fps = parseInt(els.fpsSelect.value, 10) || 30;
    onConfigChanged(true);
  });

  els.bgModeGroup.addEventListener('click', function (e) {
    var btn = e.target.closest('.pill-btn');
    if (!btn) return;
    state.config.bgMode = btn.dataset.bg;
    onConfigChanged(false);
  });

  els.videoOffsetInput.addEventListener('input', function () {
    state.config.videoOffset = parseFloat(els.videoOffsetInput.value) || 0;
    saveState();
    syncVideoToTime(state.currentTime, false);
  });

  els.loadVideoBtn.addEventListener('click', function () {
    els.videoFileInput.click();
  });

  els.videoFileInput.addEventListener('change', function () {
    var file = els.videoFileInput.files && els.videoFileInput.files[0];
    if (!file) return;
    if (state.videoUrl) {
      URL.revokeObjectURL(state.videoUrl);
    }
    state.videoUrl = URL.createObjectURL(file);
    state.hasVideo = true;
    els.refVideo.src = state.videoUrl;
    els.refVideo.load();
    els.clearVideoBtn.hidden = false;
    els.burnVideoToggle.disabled = false;
    els.refVideo.addEventListener('loadedmetadata', function onMeta() {
      els.refVideo.removeEventListener('loadedmetadata', onMeta);
      syncVideoToTime(state.currentTime, false);
    });
  });

  els.clearVideoBtn.addEventListener('click', function () {
    if (state.videoUrl) {
      URL.revokeObjectURL(state.videoUrl);
    }
    state.videoUrl = null;
    state.hasVideo = false;
    els.refVideo.removeAttribute('src');
    els.refVideo.load();
    els.clearVideoBtn.hidden = true;
    els.burnVideoToggle.checked = false;
    els.burnVideoToggle.disabled = true;
    els.videoFileInput.value = '';
  });

  els.saveJsonBtn.addEventListener('click', function () {
    var payload = JSON.stringify({ items: state.items, config: state.config }, null, 2);
    var blob = new Blob([payload], { type: 'application/json' });
    triggerDownload(blob, 'imessage-script.json');
  });

  els.loadJsonBtn.addEventListener('click', function () {
    els.loadJsonInput.click();
  });

  els.loadJsonInput.addEventListener('change', function () {
    var file = els.loadJsonInput.files && els.loadJsonInput.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var parsed = JSON.parse(String(reader.result));
        if (parsed && Array.isArray(parsed.items)) {
          state.items = parsed.items;
          if (parsed.config) {
            state.config = Object.assign(createDefaultConfig(), parsed.config);
          }
          resizeCanvasAndStage();
          syncControlsFromConfig();
          onScriptChanged(true);
        }
      } catch (err) {
        alert('Could not parse JSON file.');
      }
    };
    reader.readAsText(file);
    els.loadJsonInput.value = '';
  });

  els.resetDemoBtn.addEventListener('click', function () {
    state.items = createDemoItems();
    state.config = createDefaultConfig();
    state.currentTime = 0;
    resizeCanvasAndStage();
    syncControlsFromConfig();
    onScriptChanged(true);
  });

  // Add item buttons
  els.addIncomingBtn.addEventListener('click', function () {
    state.items.push({
      id: makeId(),
      type: 'message',
      side: 'incoming',
      text: 'New incoming message',
      delayBefore: 0.7,
      typingBefore: 1.2,
      duration: 1.5,
      status: ''
    });
    onScriptChanged(true);
    els.scriptList.scrollTop = els.scriptList.scrollHeight;
  });

  els.addOutgoingBtn.addEventListener('click', function () {
    state.items.push({
      id: makeId(),
      type: 'message',
      side: 'outgoing',
      text: 'New outgoing reply',
      delayBefore: 0.9,
      typingBefore: 0,
      duration: 1.5,
      status: ''
    });
    onScriptChanged(true);
    els.scriptList.scrollTop = els.scriptList.scrollHeight;
  });

  els.addTypingBtn.addEventListener('click', function () {
    state.items.push({
      id: makeId(),
      type: 'typing',
      side: 'incoming',
      text: '',
      delayBefore: 0.6,
      typingBefore: 0,
      duration: 2.0,
      status: ''
    });
    onScriptChanged(true);
    els.scriptList.scrollTop = els.scriptList.scrollHeight;
  });

  els.addClearBtn.addEventListener('click', function () {
    state.items.push({
      id: makeId(),
      type: 'clear',
      side: 'incoming',
      text: '',
      delayBefore: 1.0,
      typingBefore: 0,
      duration: 0,
      status: ''
    });
    onScriptChanged(true);
    els.scriptList.scrollTop = els.scriptList.scrollHeight;
  });

  els.addInputBtn.addEventListener('click', function () {
    state.items.push({
      id: makeId(),
      type: 'input',
      action: 'type',
      text: 'Wait...',
      delayBefore: 0.6,
      duration: 1.2,
      deleteChars: 5,
      sendAfter: false,
      sendDelay: 0.15,
      status: ''
    });
    onScriptChanged(true);
    els.scriptList.scrollTop = els.scriptList.scrollHeight;
  });

  // Transport controls
  els.playPauseBtn.addEventListener('click', function () {
    setPlaying(!state.isPlaying);
  });

  els.restartBtn.addEventListener('click', function () {
    state.currentTime = 0;
    resetAudioFiredForTime(0);
    syncVideoToTime(0, state.isPlaying);
    updateTimecodeUI();
    drawCurrentFrame();
  });

  els.scrubSlider.addEventListener('input', function () {
    if (state.isPlaying) setPlaying(false);
    state.currentTime = parseFloat(els.scrubSlider.value) || 0;
    resetAudioFiredForTime(state.currentTime);
    syncVideoToTime(state.currentTime, false);
    updateTimecodeUI();
    drawCurrentFrame();
  });

  els.loopToggle.addEventListener('change', function () {
    state.config.loop = els.loopToggle.checked;
    saveState();
  });

  els.sfxToggle.addEventListener('change', function () {
    state.config.sfxEnabled = els.sfxToggle.checked;
    saveState();
  });

  els.guideToggle.addEventListener('change', function () {
    state.config.showGuides = els.guideToggle.checked;
    saveState();
    drawCurrentFrame();
  });

  // Spacebar play/pause shortcut when not editing text/inputs
  window.addEventListener('keydown', function (e) {
    if (e.code === 'Space') {
      var tag = document.activeElement ? document.activeElement.tagName : '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'BUTTON') return;
      e.preventDefault();
      setPlaying(!state.isPlaying);
    }
  });

  // Right inspector bindings
  els.themeSelect.addEventListener('change', function () {
    state.config.theme = els.themeSelect.value;
    onConfigChanged(false);
  });

  els.outgoingColorInput.addEventListener('input', function () {
    state.config.outgoingColor = els.outgoingColorInput.value;
    onConfigChanged(false);
  });
  els.incomingColorInput.addEventListener('input', function () {
    state.config.incomingColor = els.incomingColorInput.value;
    onConfigChanged(false);
  });
  els.outgoingTextColorInput.addEventListener('input', function () {
    state.config.outgoingTextColor = els.outgoingTextColorInput.value;
    onConfigChanged(false);
  });
  els.incomingTextColorInput.addEventListener('input', function () {
    state.config.incomingTextColor = els.incomingTextColorInput.value;
    onConfigChanged(false);
  });

  els.opacitySlider.addEventListener('input', function () {
    state.config.bubbleOpacity = parseFloat(els.opacitySlider.value);
    onConfigChanged(false);
  });
  els.shadowToggle.addEventListener('change', function () {
    state.config.shadowEnabled = els.shadowToggle.checked;
    onConfigChanged(false);
  });
  els.tailsToggle.addEventListener('change', function () {
    state.config.showTails = els.tailsToggle.checked;
    onConfigChanged(false);
  });
  els.inputFieldModeSelect.addEventListener('change', function () {
    state.config.inputFieldMode = els.inputFieldModeSelect.value;
    onConfigChanged(false);
  });
  els.inputPlaceholderInput.addEventListener('input', function () {
    state.config.inputPlaceholder = els.inputPlaceholderInput.value;
    saveState();
    drawCurrentFrame();
  });

  els.scaleSlider.addEventListener('input', function () {
    state.config.uiScale = parseFloat(els.scaleSlider.value);
    onConfigChanged(false);
  });
  els.boxWidthSlider.addEventListener('input', function () {
    state.config.boxWidth = parseInt(els.boxWidthSlider.value, 10);
    onConfigChanged(false);
  });
  els.boxHeightSlider.addEventListener('input', function () {
    state.config.boxMaxHeight = parseInt(els.boxHeightSlider.value, 10);
    onConfigChanged(false);
  });
  els.topFadeSlider.addEventListener('input', function () {
    state.config.topFadePx = parseInt(els.topFadeSlider.value, 10);
    onConfigChanged(false);
  });
  els.animDurSlider.addEventListener('input', function () {
    state.config.animDuration = parseFloat(els.animDurSlider.value);
    onConfigChanged(false);
  });
  els.tailHoldSlider.addEventListener('input', function () {
    state.config.tailHoldSec = parseFloat(els.tailHoldSlider.value);
    onConfigChanged(true);
  });

  els.resetPosBtn.addEventListener('click', function () {
    state.config.boxX = 0.72;
    state.config.boxY = 0.85;
    onConfigChanged(false);
  });

  // Drag-to-reposition on canvas
  var dragState = null;
  els.previewCanvas.addEventListener('pointerdown', function (e) {
    if (state.isExporting) return;
    els.previewCanvas.setPointerCapture(e.pointerId);
    els.previewCanvas.classList.add('dragging');
    var rect = els.previewCanvas.getBoundingClientRect();
    dragState = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      rectW: rect.width,
      rectH: rect.height,
      origBoxX: state.config.boxX,
      origBoxY: state.config.boxY
    };
  });

  els.previewCanvas.addEventListener('pointermove', function (e) {
    if (!dragState || e.pointerId !== dragState.pointerId) return;
    var dx = (e.clientX - dragState.startX) / dragState.rectW;
    var dy = (e.clientY - dragState.startY) / dragState.rectH;
    state.config.boxX = window.MessageRenderer.clamp(dragState.origBoxX + dx, 0.05, 0.95);
    state.config.boxY = window.MessageRenderer.clamp(dragState.origBoxY + dy, 0.1, 0.98);
    els.posReadout.textContent = Math.round(state.config.boxX * 100) + '% , ' + Math.round(state.config.boxY * 100) + '%';
    drawCurrentFrame();
  });

  function endDrag(e) {
    if (!dragState || e.pointerId !== dragState.pointerId) return;
    els.previewCanvas.classList.remove('dragging');
    dragState = null;
    saveState();
  }
  els.previewCanvas.addEventListener('pointerup', endDrag);
  els.previewCanvas.addEventListener('pointercancel', endDrag);

  // Export helpers
  function triggerDownload(blob, filename) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 4000);
  }

  function setExportUI(active, pct, text) {
    state.isExporting = active;
    els.exportPngBtn.disabled = active;
    els.exportWebmBtn.disabled = active;
    els.playPauseBtn.disabled = active;
    els.exportProgressBox.hidden = !active;
    if (active) {
      els.exportProgressFill.style.width = Math.round(pct) + '%';
      els.exportStatusText.textContent = text;
    }
  }

  function seekVideoAsync(videoEl, targetSec) {
    return new Promise(function (resolve) {
      if (!videoEl || !state.hasVideo) {
        resolve();
        return;
      }
      var clamped = Math.max(0, targetSec);
      if (isFinite(videoEl.duration) && videoEl.duration > 0) {
        clamped = Math.min(clamped, videoEl.duration);
      }
      if (Math.abs(videoEl.currentTime - clamped) < 0.005) {
        resolve();
        return;
      }
      var done = false;
      function finish() {
        if (done) return;
        done = true;
        videoEl.removeEventListener('seeked', finish);
        resolve();
      }
      videoEl.addEventListener('seeked', finish);
      videoEl.currentTime = clamped;
      setTimeout(finish, 300);
    });
  }

  els.cancelExportBtn.addEventListener('click', function () {
    state.exportCancelled = true;
  });

  // Deterministic PNG Sequence ZIP Export
  els.exportPngBtn.addEventListener('click', async function () {
    if (state.isExporting) return;
    setPlaying(false);
    state.exportCancelled = false;

    var fps = state.config.fps;
    var dur = state.compiled.totalDuration;
    var totalFrames = Math.max(1, Math.ceil(dur * fps));
    var burnVideo = state.hasVideo && els.burnVideoToggle.checked;

    var exportCfg = Object.assign({}, state.config, {
      showGuides: false,
      bgMode: burnVideo ? 'video' : state.config.bgMode
    });

    setExportUI(true, 0, 'Rendering 0 / ' + totalFrames + '...');
    var zip = new window.SimpleZip();

    try {
      for (var i = 0; i < totalFrames; i++) {
        if (state.exportCancelled) break;

        var t = i / fps;
        if (burnVideo) {
          await seekVideoAsync(els.refVideo, t + (Number(state.config.videoOffset) || 0));
        }

        window.MessageRenderer.renderFrame(ctx, layerCtx, t, exportCfg, state.compiled, els.refVideo);

        var blob = await new Promise(function (resolve) {
          els.previewCanvas.toBlob(resolve, 'image/png');
        });
        var buf = new Uint8Array(await blob.arrayBuffer());
        var name = 'frame_' + String(i + 1).padStart(5, '0') + '.png';
        zip.addFile(name, buf);

        var pct = ((i + 1) / totalFrames) * 100;
        setExportUI(true, pct, 'Rendering ' + (i + 1) + ' / ' + totalFrames);
        await new Promise(function (r) { setTimeout(r, 0); });
      }

      if (!state.exportCancelled) {
        setExportUI(true, 100, 'Packaging ZIP...');
        await new Promise(function (r) { setTimeout(r, 20); });
        var zipBlob = zip.buildBlob();
        triggerDownload(zipBlob, 'imessage-overlay-png-seq.zip');
      }
    } finally {
      setExportUI(false, 0, '');
      drawCurrentFrame();
    }
  });

  // WebM Video + Audio Export via MediaRecorder
  els.exportWebmBtn.addEventListener('click', async function () {
    if (state.isExporting) return;
    if (typeof MediaRecorder === 'undefined' || typeof els.previewCanvas.captureStream !== 'function') {
      alert('WebM MediaRecorder is not supported in this browser. Please use PNG Sequence (.zip).');
      return;
    }

    setPlaying(false);
    state.exportCancelled = false;

    var fps = state.config.fps;
    var dur = state.compiled.totalDuration;
    var burnVideo = state.hasVideo && els.burnVideoToggle.checked;
    var includeSfx = !!state.config.sfxEnabled;
    var wantAudio = includeSfx || burnVideo;

    // Create/resume AudioContext synchronously inside user gesture before any await
    var ac = null;
    var resumePromise = Promise.resolve();
    if (wantAudio) {
      ac = ensureAudioContext();
      if (ac && ac.state === 'suspended') {
        resumePromise = ac.resume().catch(function () {});
      }
    }
    var includeAudio = !!(wantAudio && ac && typeof ac.createMediaStreamDestination === 'function');

    var candidates = includeAudio
      ? [
          'video/webm;codecs=vp9,opus',
          'video/webm;codecs=vp8,opus',
          'video/webm;codecs=vp9',
          'video/webm;codecs=vp8',
          'video/webm'
        ]
      : [
          'video/webm;codecs=vp9',
          'video/webm;codecs=vp8',
          'video/webm'
        ];
    var mimeType = '';
    for (var m = 0; m < candidates.length; m++) {
      if (MediaRecorder.isTypeSupported(candidates[m])) {
        mimeType = candidates[m];
        break;
      }
    }
    if (!mimeType) {
      alert('No supported WebM codec found in this browser. Please use PNG Sequence (.zip).');
      return;
    }

    var exportCfg = Object.assign({}, state.config, {
      showGuides: false,
      bgMode: burnVideo ? 'video' : state.config.bgMode
    });

    setExportUI(true, 0, 'Preparing WebM...');

    var prevVideoMuted = els.refVideo.muted;
    var exportAudioDest = null;
    var keepAliveOsc = null;
    var keepAliveGain = null;
    var keepAlivePullGain = null;
    var videoAudioConnected = false;
    var canvasStream = null;
    var cleanedUp = false;

    function cleanupExportAudioAndStreams() {
      if (cleanedUp) return;
      cleanedUp = true;
      activeWebmExport = null;
      if (state.hasVideo && !els.refVideo.paused) {
        els.refVideo.pause();
      }
      if (burnVideo) {
        els.refVideo.muted = prevVideoMuted;
      }
      if (videoAudioConnected && refVideoAudioSource && exportAudioDest) {
        try {
          refVideoAudioSource.disconnect(exportAudioDest);
        } catch (err) {
          // Ignore disconnect errors
        }
        videoAudioConnected = false;
      }
      if (keepAliveOsc) {
        try {
          keepAliveOsc.stop();
          keepAliveOsc.disconnect();
        } catch (err) {
          // Ignore oscillator cleanup errors
        }
        keepAliveOsc = null;
      }
      if (keepAliveGain) {
        try {
          keepAliveGain.disconnect();
        } catch (err) {
          // Ignore gain cleanup errors
        }
        keepAliveGain = null;
      }
      if (keepAlivePullGain) {
        try {
          keepAlivePullGain.disconnect();
        } catch (err) {
          // Ignore pull gain cleanup errors
        }
        keepAlivePullGain = null;
      }
      if (exportAudioDest && exportAudioDest.stream) {
        exportAudioDest.stream.getAudioTracks().forEach(function (track) {
          track.stop();
        });
      }
      if (canvasStream) {
        canvasStream.getTracks().forEach(function (track) {
          track.stop();
        });
      }
    }

    try {
      await resumePromise;

      if (includeAudio) {
        exportAudioDest = ac.createMediaStreamDestination();

        // Keep continuous non-zero (-100 dB) audio flowing and pull the graph via ac.destination
        keepAliveOsc = ac.createOscillator();
        keepAliveOsc.frequency.value = 20;
        keepAliveGain = ac.createGain();
        keepAliveGain.gain.value = 0.00001;
        keepAliveOsc.connect(keepAliveGain);
        keepAliveGain.connect(exportAudioDest);

        keepAlivePullGain = ac.createGain();
        keepAlivePullGain.gain.value = 0;
        keepAliveOsc.connect(keepAlivePullGain);
        keepAlivePullGain.connect(ac.destination);

        keepAliveOsc.start();

        if (burnVideo) {
          try {
            if (!refVideoAudioSource) {
              refVideoAudioSource = ac.createMediaElementSource(els.refVideo);
            }
            refVideoAudioSource.connect(exportAudioDest);
            videoAudioConnected = true;
            els.refVideo.muted = false;
          } catch (err) {
            // Video may lack an audio track or block MediaElementSource; continue with SFX/video
          }
        }

        // Allow audio destination stream to produce initial quanta before MediaRecorder starts
        await new Promise(function (r) { setTimeout(r, 60); });
        if (ac.state !== 'running') {
          await ac.resume().catch(function () {});
        }
      }

      var videoOffset = Number(state.config.videoOffset) || 0;
      if (burnVideo) {
        await seekVideoAsync(els.refVideo, Math.max(0, videoOffset));
      }

      if (state.exportCancelled) {
        cleanupExportAudioAndStreams();
        setExportUI(false, 0, '');
        drawCurrentFrame();
        return;
      }

      canvasStream = els.previewCanvas.captureStream(fps);
      var combinedTracks = canvasStream.getVideoTracks();
      if (exportAudioDest && exportAudioDest.stream) {
        combinedTracks = combinedTracks.concat(exportAudioDest.stream.getAudioTracks());
      }
      var stream = new MediaStream(combinedTracks);

      var recorderOpts = {
        mimeType: mimeType,
        videoBitsPerSecond: 16000000
      };
      if (includeAudio) {
        recorderOpts.audioBitsPerSecond = 128000;
      }

      var chunks = [];
      var recorder = new MediaRecorder(stream, recorderOpts);

      activeWebmExport = {
        stream: stream,
        canvasStream: canvasStream,
        exportAudioDest: exportAudioDest,
        keepAliveOsc: keepAliveOsc,
        keepAliveGain: keepAliveGain,
        keepAlivePullGain: keepAlivePullGain,
        recorder: recorder
      };

      console.info('[WebM Export]', {
        mimeType: recorder.mimeType || mimeType,
        sampleRate: ac ? ac.sampleRate : null,
        audioState: ac ? ac.state : null,
        audioTracks: stream.getAudioTracks().length,
        videoTracks: stream.getVideoTracks().length
      });

      recorder.ondataavailable = function (ev) {
        if (ev.data && ev.data.size > 0) {
          chunks.push(ev.data);
        }
      };

      recorder.onstop = function () {
        cleanupExportAudioAndStreams();
        if (!state.exportCancelled && chunks.length > 0) {
          var outBlob = new Blob(chunks, { type: recorder.mimeType || mimeType });
          triggerDownload(outBlob, 'imessage-overlay.webm');
        }
        setExportUI(false, 0, '');
        drawCurrentFrame();
      };

      recorder.onerror = function () {
        cleanupExportAudioAndStreams();
        setExportUI(false, 0, '');
        drawCurrentFrame();
      };

      window.MessageRenderer.renderFrame(ctx, layerCtx, 0, exportCfg, state.compiled, els.refVideo);

      var videoStarted = false;
      if (burnVideo && videoOffset >= 0) {
        els.refVideo.play().catch(function () {});
        videoStarted = true;
      }

      var exportFiredAudioIds = {};
      var exportLastDraftText = '';
      state.lastKeyTickMs = 0;

      setExportUI(true, 0, 'Recording WebM...');
      recorder.start(1000);
      var startTs = performance.now();

      function recStep(now) {
        if (state.exportCancelled) {
          if (recorder.state !== 'inactive') recorder.stop();
          return;
        }
        var elapsed = (now - startTs) / 1000;
        var t = Math.min(dur, elapsed);

        if (burnVideo && !videoStarted && t + videoOffset >= 0) {
          els.refVideo.play().catch(function () {});
          videoStarted = true;
        }

        if (includeSfx && exportAudioDest) {
          var entries = state.compiled.entries;
          for (var i = 0; i < entries.length; i++) {
            var ent = entries[i];
            if (ent.type === 'message' && !exportFiredAudioIds[ent.id] && t >= ent.appearAt) {
              exportFiredAudioIds[ent.id] = true;
              playPopSound(ent.side, exportAudioDest);
            }
          }

          var inState = window.MessageRenderer.evaluateInputState(state.compiled, t, exportCfg);
          if (inState.isActiveTyping && inState.text !== exportLastDraftText) {
            playKeyTick(inState.text.length < exportLastDraftText.length, exportAudioDest);
          }
          exportLastDraftText = inState.text;
        }

        window.MessageRenderer.renderFrame(ctx, layerCtx, t, exportCfg, state.compiled, els.refVideo);
        setExportUI(true, (t / dur) * 100, 'Recording ' + formatTime(t) + ' / ' + formatTime(dur));

        if (elapsed >= dur) {
          if (recorder.state !== 'inactive') recorder.stop();
        } else {
          requestAnimationFrame(recStep);
        }
      }

      requestAnimationFrame(recStep);
    } catch (err) {
      cleanupExportAudioAndStreams();
      setExportUI(false, 0, '');
      drawCurrentFrame();
      alert('WebM export failed: ' + (err && err.message ? err.message : err));
    }
  });

  function updateLastModifiedBadge() {
    if (!els.lastUpdatedBadge) return;
    var parsed = document.lastModified ? new Date(document.lastModified) : null;
    if (parsed && !isNaN(parsed.getTime())) {
      var formatted = parsed.toLocaleString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
      els.lastUpdatedBadge.textContent = 'Updated ' + formatted;
      els.lastUpdatedBadge.title = 'Last updated: ' + parsed.toLocaleString();
    } else {
      els.lastUpdatedBadge.textContent = 'Updated Dec 2, 2026';
    }
  }

  // Init
  window.addEventListener('resize', function () {
    resizeCanvasAndStage();
    drawCurrentFrame();
  });

  updateLastModifiedBadge();
  resizeCanvasAndStage();
  syncControlsFromConfig();
  recompileTimeline();
  renderScriptList();
  drawCurrentFrame();
})();
