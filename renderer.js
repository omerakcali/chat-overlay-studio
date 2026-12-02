(function (global) {
  'use strict';

  function clamp(v, min, max) {
    return v < min ? min : (v > max ? max : v);
  }

  function easeOutCubic(x) {
    var t = clamp(x, 0, 1);
    return 1 - Math.pow(1 - t, 3);
  }

  /**
   * iMessage-style spring pop scaling cleanly from 0.78 -> ~1.035 -> 1.0.
   */
  function springPop(x) {
    var t = clamp(x, 0, 1);
    if (t === 0) return 0.78;
    if (t === 1) return 1.0;
    // Damped overshoot curve normalized to hit 1.0 at t=1
    var overshoot = 1 - Math.exp(-6.2 * t) * Math.cos(t * Math.PI * 1.45);
    var endFix = 1 - Math.exp(-6.2) * Math.cos(Math.PI * 1.45);
    var norm = overshoot / endFix;
    return 0.78 + 0.22 * norm;
  }

  function compileTimeline(items, tailHoldSec) {
    var entries = [];
    var inputSegments = [];
    var draftBuffer = '';
    var cursor = 0;
    var groupId = 0;
    var list = Array.isArray(items) ? items : [];

    for (var i = 0; i < list.length; i++) {
      var item = list[i];
      var delayBefore = Math.max(0, Number(item.delayBefore) || 0);

      if (item.type === 'message') {
        var tStart = cursor + delayBefore;
        var typingBefore = Math.max(0, Number(item.typingBefore) || 0);
        var typingStart = null;
        var typingEnd = null;
        var appearAt = tStart;

        if (typingBefore > 0) {
          typingStart = tStart;
          typingEnd = tStart + typingBefore;
          appearAt = typingEnd;
        }

        entries.push({
          id: item.id,
          type: 'message',
          side: item.side === 'outgoing' ? 'outgoing' : 'incoming',
          text: String(item.text != null ? item.text : ''),
          status: String(item.status || ''),
          delayBefore: delayBefore,
          typingBefore: typingBefore,
          groupId: groupId,
          typingStart: typingStart,
          typingEnd: typingEnd,
          appearAt: appearAt,
          clearedAt: null
        });

        cursor = appearAt;
      } else if (item.type === 'typing') {
        var typStart = cursor + delayBefore;
        var dur = Math.max(0.2, Number(item.duration) || 1.5);
        var typEnd = typStart + dur;

        entries.push({
          id: item.id,
          type: 'typing',
          side: item.side === 'outgoing' ? 'outgoing' : 'incoming',
          delayBefore: delayBefore,
          duration: dur,
          groupId: groupId,
          typingStart: typStart,
          typingEnd: typEnd,
          exitEnd: typEnd + 0.22,
          appearAt: typStart,
          clearedAt: null
        });

        cursor = typEnd;
      } else if (item.type === 'clear') {
        var tClear = cursor + delayBefore;
        for (var j = 0; j < entries.length; j++) {
          if (entries[j].groupId === groupId && entries[j].clearedAt === null) {
            entries[j].clearedAt = tClear;
          }
        }
        entries.push({
          id: item.id,
          type: 'clear',
          delayBefore: delayBefore,
          groupId: groupId,
          appearAt: tClear
        });
        groupId += 1;
        cursor = tClear + 0.35;
      } else if (item.type === 'input') {
        var inStart = cursor + delayBefore;
        var action = item.action || 'type';

        if (action === 'type') {
          var textToAdd = String(item.text != null ? item.text : '');
          var inDur = Math.max(0.05, Number(item.duration) || 1.2);
          var inEnd = inStart + inDur;
          var beforeText = draftBuffer;
          var afterText = draftBuffer + textToAdd;

          inputSegments.push({
            id: item.id,
            kind: 'type',
            startAt: inStart,
            endAt: inEnd,
            beforeText: beforeText,
            afterText: afterText,
            deltaText: textToAdd
          });
          draftBuffer = afterText;

          entries.push({
            id: item.id,
            type: 'input',
            action: 'type',
            appearAt: inStart,
            endAt: inEnd,
            groupId: groupId
          });

          if (item.sendAfter && draftBuffer.length > 0) {
            var sendDelay = Math.max(0, Number(item.sendDelay != null ? item.sendDelay : 0.15));
            var tSendAfter = inEnd + sendDelay;
            inputSegments.push({
              id: item.id + '_send',
              kind: 'send',
              startAt: tSendAfter,
              endAt: tSendAfter + 0.18,
              beforeText: draftBuffer,
              afterText: ''
            });
            entries.push({
              id: item.id + '_msg',
              sourceId: item.id,
              type: 'message',
              side: 'outgoing',
              text: draftBuffer,
              status: String(item.status || ''),
              delayBefore: 0,
              typingBefore: 0,
              groupId: groupId,
              typingStart: null,
              typingEnd: null,
              appearAt: tSendAfter,
              clearedAt: null,
              fromInput: true
            });
            draftBuffer = '';
            cursor = tSendAfter;
          } else {
            cursor = inEnd;
          }
        } else if (action === 'delete_all' || action === 'delete_chars') {
          var delDur = Math.max(0.05, Number(item.duration) || 0.8);
          var delEnd = inStart + delDur;
          var delBefore = draftBuffer;
          var beforeChars = Array.from(delBefore);
          var count = action === 'delete_all'
            ? beforeChars.length
            : Math.min(beforeChars.length, Math.max(1, parseInt(item.deleteChars, 10) || 1));
          var delAfter = beforeChars.slice(0, Math.max(0, beforeChars.length - count)).join('');

          inputSegments.push({
            id: item.id,
            kind: 'delete',
            startAt: inStart,
            endAt: delEnd,
            beforeText: delBefore,
            afterText: delAfter,
            deleteCount: count
          });
          draftBuffer = delAfter;

          entries.push({
            id: item.id,
            type: 'input',
            action: action,
            appearAt: inStart,
            endAt: delEnd,
            groupId: groupId
          });
          cursor = delEnd;
        } else if (action === 'send') {
          var tSend = inStart;
          entries.push({
            id: item.id,
            type: 'input',
            action: 'send',
            appearAt: tSend,
            endAt: tSend,
            groupId: groupId
          });
          if (draftBuffer.length > 0) {
            inputSegments.push({
              id: item.id + '_send',
              kind: 'send',
              startAt: tSend,
              endAt: tSend + 0.18,
              beforeText: draftBuffer,
              afterText: ''
            });
            entries.push({
              id: item.id + '_msg',
              sourceId: item.id,
              type: 'message',
              side: 'outgoing',
              text: draftBuffer,
              status: String(item.status || ''),
              delayBefore: 0,
              typingBefore: 0,
              groupId: groupId,
              typingStart: null,
              typingEnd: null,
              appearAt: tSend,
              clearedAt: null,
              fromInput: true
            });
            draftBuffer = '';
          }
          cursor = tSend;
        }
      }
    }

    var hold = Math.max(0.5, Number(tailHoldSec) || 2.0);
    var totalDuration = Math.max(1, cursor + hold);

    return {
      entries: entries,
      inputSegments: inputSegments,
      totalDuration: totalDuration
    };
  }

  function evaluateInputState(compiled, time, config) {
    var mode = (config && config.inputFieldMode) || 'always';
    var segments = (compiled && compiled.inputSegments) ? compiled.inputSegments : [];
    var text = '';
    var isActiveTyping = false;
    var sendPulse = 0;

    for (var i = 0; i < segments.length; i++) {
      var seg = segments[i];
      if (time < seg.startAt) {
        break;
      }

      if (seg.kind === 'type') {
        if (time < seg.endAt) {
          var tp = clamp((time - seg.startAt) / Math.max(0.001, seg.endAt - seg.startAt), 0, 1);
          var chars = Array.from(seg.deltaText);
          var n = Math.min(chars.length, Math.ceil(tp * chars.length));
          text = seg.beforeText + chars.slice(0, n).join('');
          isActiveTyping = true;
          break;
        }
        text = seg.afterText;
      } else if (seg.kind === 'delete') {
        if (time < seg.endAt) {
          var dp = clamp((time - seg.startAt) / Math.max(0.001, seg.endAt - seg.startAt), 0, 1);
          var beforeChars = Array.from(seg.beforeText);
          var removed = Math.min(seg.deleteCount, Math.ceil(dp * seg.deleteCount));
          text = beforeChars.slice(0, Math.max(0, beforeChars.length - removed)).join('');
          isActiveTyping = true;
          break;
        }
        text = seg.afterText;
      } else if (seg.kind === 'send') {
        text = '';
        if (time < seg.endAt) {
          sendPulse = 1 - clamp((time - seg.startAt) / Math.max(0.001, seg.endAt - seg.startAt), 0, 1);
        }
      }
    }

    var barAlpha = 0;
    if (mode === 'hidden') {
      barAlpha = 0;
    } else if (mode === 'always') {
      barAlpha = 1;
    } else if (segments.length > 0) {
      // Auto mode: build visible spans including hesitations and brief post-send hold
      var spans = [];
      for (var s = 0; s < segments.length; s++) {
        var cur = segments[s];
        var next = s + 1 < segments.length ? segments[s + 1] : null;
        var spanStart = Math.max(0, cur.startAt - 0.25);
        var spanEnd = cur.endAt;

        if (cur.kind === 'send') {
          spanEnd = cur.endAt + 0.45;
        } else if (next && (cur.afterText.length > 0 || cur.kind === 'delete')) {
          // Keep compose bar visible while waiting with draft or right after clearing to rewrite
          spanEnd = Math.max(spanEnd, next.startAt);
        } else {
          spanEnd = cur.endAt + 0.6;
        }

        if (spans.length > 0 && spanStart <= spans[spans.length - 1].end + 0.35) {
          spans[spans.length - 1].end = Math.max(spans[spans.length - 1].end, spanEnd);
        } else {
          spans.push({ start: spanStart, end: spanEnd });
        }
      }

      for (var k = 0; k < spans.length; k++) {
        var sp = spans[k];
        var fadeOutEnd = sp.end + 0.25;
        if (time >= sp.start && time <= fadeOutEnd) {
          if (time < sp.start + 0.25) {
            barAlpha = Math.max(barAlpha, easeOutCubic((time - sp.start) / 0.25));
          } else if (time > sp.end) {
            barAlpha = Math.max(barAlpha, 1 - easeOutCubic((time - sp.end) / 0.25));
          } else {
            barAlpha = 1;
          }
        }
      }
    }

    return {
      text: text,
      isActiveTyping: isActiveTyping,
      sendPulse: sendPulse,
      barAlpha: barAlpha
    };
  }

  function resolveThemeColors(config) {
    if (config.theme === 'dark') {
      return {
        outgoingBg: '#0A84FF',
        incomingBg: '#2C2C2E',
        outgoingText: '#FFFFFF',
        incomingText: '#F5F5F7',
        dotColor: '#AEAEB2',
        statusColor: 'rgba(235, 235, 245, 0.85)'
      };
    }
    if (config.theme === 'custom') {
      return {
        outgoingBg: config.outgoingColor || '#007AFF',
        incomingBg: config.incomingColor || '#E9E9EB',
        outgoingText: config.outgoingTextColor || '#FFFFFF',
        incomingText: config.incomingTextColor || '#111111',
        dotColor: '#8E8E93',
        statusColor: 'rgba(255, 255, 255, 0.88)'
      };
    }
    // Default iMessage Light
    return {
      outgoingBg: '#007AFF',
      incomingBg: '#E9E9EB',
      outgoingText: '#FFFFFF',
      incomingText: '#111111',
      dotColor: '#8E8E93',
      statusColor: 'rgba(255, 255, 255, 0.88)'
    };
  }

  function wrapTextLines(ctx, text, maxWidth, preserveTrailingSpaces) {
    var rawParagraphs = String(text || '').split(/\r?\n/);
    var lines = [];

    for (var p = 0; p < rawParagraphs.length; p++) {
      var para = rawParagraphs[p];
      if (para.length === 0) {
        lines.push('');
        continue;
      }
      var words = para.split(/(\s+)/);
      var current = '';

      for (var w = 0; w < words.length; w++) {
        var token = words[w];
        var candidate = current + token;
        if (ctx.measureText(candidate).width <= maxWidth) {
          current = candidate;
        } else if (current.trim().length > 0) {
          lines.push(current.trimEnd());
          var trimmedToken = token.trimStart();
          if (ctx.measureText(trimmedToken).width <= maxWidth) {
            current = trimmedToken;
          } else {
            // Break long single word by characters
            var chunk = '';
            for (var c = 0; c < trimmedToken.length; c++) {
              var ch = trimmedToken[c];
              if (ctx.measureText(chunk + ch).width > maxWidth && chunk.length > 0) {
                lines.push(chunk);
                chunk = ch;
              } else {
                chunk += ch;
              }
            }
            current = chunk;
          }
        } else {
          // Single token wider than maxWidth at start of line
          var chars = '';
          for (var ci = 0; ci < token.length; ci++) {
            var ch2 = token[ci];
            if (ctx.measureText(chars + ch2).width > maxWidth && chars.length > 0) {
              lines.push(chars);
              chars = ch2;
            } else {
              chars += ch2;
            }
          }
          current = chars;
        }
      }
      if (current.length > 0) {
        lines.push(preserveTrailingSpaces ? current : current.trimEnd());
      }
    }

    if (lines.length === 0) {
      lines.push('');
    }
    return lines;
  }

  function drawRoundedRectPath(ctx, x, y, w, h, r) {
    var rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  }

  /**
   * Draws an authentic iMessage bubble path with optional curved bottom corner tail.
   */
  function drawMessageBubblePath(ctx, x, y, w, h, radius, side, hasTail) {
    var r = Math.min(radius, w / 2, h / 2);
    if (!hasTail) {
      drawRoundedRectPath(ctx, x, y, w, h, r);
      return;
    }

    var tailW = Math.min(9 * (r / 18), w * 0.25);
    var tailH = Math.min(11 * (r / 18), h * 0.45);

    ctx.beginPath();
    if (side === 'outgoing') {
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - tailH);
      ctx.bezierCurveTo(
        x + w, y + h - tailH * 0.2,
        x + w + tailW * 0.45, y + h + 1,
        x + w + tailW, y + h
      );
      ctx.bezierCurveTo(
        x + w + tailW * 0.15, y + h + 1.5,
        x + w - tailW * 0.7, y + h - 1,
        x + w - r * 0.8, y + h
      );
      ctx.lineTo(x + r, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
    } else {
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r);
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r * 0.8, y + h);
      ctx.bezierCurveTo(
        x + tailW * 0.7, y + h - 1,
        x - tailW * 0.15, y + h + 1.5,
        x - tailW, y + h
      );
      ctx.bezierCurveTo(
        x - tailW * 0.45, y + h + 1,
        x, y + h - tailH * 0.2,
        x, y + h - tailH
      );
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
    }
    ctx.closePath();
  }

  function drawAspectFitVideo(ctx, videoEl, canvasW, canvasH) {
    if (!videoEl || videoEl.readyState < 2 || !videoEl.videoWidth || !videoEl.videoHeight) {
      return;
    }
    var vw = videoEl.videoWidth;
    var vh = videoEl.videoHeight;
    var scale = Math.min(canvasW / vw, canvasH / vh);
    var dw = vw * scale;
    var dh = vh * scale;
    var dx = (canvasW - dw) / 2;
    var dy = (canvasH - dh) / 2;
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, canvasW, canvasH);
    ctx.drawImage(videoEl, dx, dy, dw, dh);
  }

  function renderFrame(ctx, layerCtx, time, config, compiled, refVideoEl) {
    var w = config.width;
    var h = config.height;
    var uiScale = clamp(Number(config.uiScale) || 1.15, 0.4, 3.0);
    var boxWidth = clamp(Number(config.boxWidth) || 460, 220, w);
    var boxMaxHeight = clamp(Number(config.boxMaxHeight) || 720, 120, h);
    var topFadePx = clamp(Number(config.topFadePx) || 90, 0, boxMaxHeight);
    var animDuration = Math.max(0.08, Number(config.animDuration) || 0.26);
    var bubbleOpacity = clamp(Number(config.bubbleOpacity != null ? config.bubbleOpacity : 0.96), 0.1, 1.0);
    var showTails = config.showTails !== false;
    var shadowEnabled = config.shadowEnabled !== false;
    var colors = resolveThemeColors(config);

    // 1. Clear and fill main canvas background
    ctx.clearRect(0, 0, w, h);
    if (config.bgMode === 'green') {
      ctx.fillStyle = '#00FF00';
      ctx.fillRect(0, 0, w, h);
    } else if (config.bgMode === 'blue') {
      ctx.fillStyle = '#0000FF';
      ctx.fillRect(0, 0, w, h);
    } else if (config.bgMode === 'black') {
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, w, h);
    } else if (config.bgMode === 'video') {
      drawAspectFitVideo(ctx, refVideoEl, w, h);
    }

    // 2. Clear offscreen layer canvas
    layerCtx.clearRect(0, 0, w, h);

    var fontSize = 18 * uiScale;
    var lineHeight = 23 * uiScale;
    var padX = 16 * uiScale;
    var padY = 10 * uiScale;
    var radius = 19 * uiScale;
    var fontStack = '400 ' + fontSize + 'px -apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
    var statusFont = '500 ' + (12 * uiScale) + 'px -apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", Roboto, Helvetica, Arial, sans-serif';

    layerCtx.font = fontStack;
    var maxBubbleWidth = Math.max(120, Math.min(boxWidth * 0.78, boxWidth - 34 * uiScale));
    var maxTextWidth = Math.max(60, maxBubbleWidth - padX * 2);

    var typW = 68 * uiScale;
    var typH = 38 * uiScale;

    // 3. Gather active entries at current time
    var active = [];
    var entries = (compiled && compiled.entries) ? compiled.entries : [];
    for (var i = 0; i < entries.length; i++) {
      var entry = entries[i];
      if (entry.type === 'clear' || entry.type === 'input') continue;
      if (entry.clearedAt !== null && time > entry.clearedAt + 0.35) continue;

      if (entry.type === 'message') {
        var visibleFromTyping = entry.typingStart !== null && time >= entry.typingStart;
        var visibleFromMsg = time >= entry.appearAt;
        if (!visibleFromTyping && !visibleFromMsg) continue;

        var isTypingPhase = entry.typingStart !== null && time >= entry.typingStart && time < entry.appearAt;
        active.push({
          entry: entry,
          phase: isTypingPhase ? 'typing' : 'message'
        });
      } else if (entry.type === 'typing') {
        if (time >= entry.typingStart && time <= entry.exitEnd) {
          active.push({
            entry: entry,
            phase: 'standalone-typing'
          });
        }
      }
    }

    // 4. Measure each active bubble
    var measured = [];
    var lastOutgoingIdx = -1;

    for (var a = 0; a < active.length; a++) {
      var item = active[a];
      var ent = item.entry;
      var clearFade = 1;
      var clearDriftY = 0;
      if (ent.clearedAt !== null && time >= ent.clearedAt) {
        var cp = clamp((time - ent.clearedAt) / 0.35, 0, 1);
        clearFade = 1 - easeOutCubic(cp);
        clearDriftY = -14 * uiScale * easeOutCubic(cp);
      }

      if (item.phase === 'typing' || item.phase === 'standalone-typing') {
        var enterP = clamp((time - ent.typingStart) / animDuration, 0, 1);
        var scaleVal = springPop(enterP);
        var slotFactor = easeOutCubic(enterP);
        var alphaVal = easeOutCubic(clamp((time - ent.typingStart) / (animDuration * 0.55), 0, 1));

        if (item.phase === 'standalone-typing' && time > ent.typingEnd) {
          var exitP = clamp((time - ent.typingEnd) / 0.22, 0, 1);
          var exitEase = 1 - easeOutCubic(exitP);
          alphaVal *= exitEase;
          slotFactor *= exitEase;
          scaleVal *= (0.88 + 0.12 * exitEase);
        }

        measured.push({
          entry: ent,
          kind: 'typing',
          side: ent.side,
          w: typW,
          h: typH,
          slotH: typH * slotFactor,
          scale: scaleVal,
          alpha: alphaVal * clearFade,
          driftY: clearDriftY,
          lines: null,
          hasTail: showTails
        });
      } else {
        layerCtx.font = fontStack;
        var lines = wrapTextLines(layerCtx, ent.text, maxTextWidth);
        var widest = 0;
        for (var l = 0; l < lines.length; l++) {
          var lw = layerCtx.measureText(lines[l]).width;
          if (lw > widest) widest = lw;
        }
        var msgW = Math.max(44 * uiScale, widest + padX * 2);
        var msgH = Math.max(38 * uiScale, lines.length * lineHeight + padY * 2);

        var msgP = clamp((time - ent.appearAt) / animDuration, 0, 1);
        var popScale = springPop(msgP);
        var msgAlpha = easeOutCubic(clamp((time - ent.appearAt) / (animDuration * 0.5), 0, 1));

        var slotH;
        if (ent.typingBefore > 0) {
          // Smoothly morph slot height from typing indicator height to full message height
          slotH = typH + (msgH - typH) * easeOutCubic(msgP);
        } else {
          slotH = msgH * easeOutCubic(msgP);
        }

        var idx = measured.length;
        if (ent.side === 'outgoing' && ent.clearedAt === null) {
          lastOutgoingIdx = idx;
        }

        measured.push({
          entry: ent,
          kind: 'message',
          side: ent.side,
          w: msgW,
          h: msgH,
          slotH: slotH,
          scale: popScale,
          alpha: msgAlpha * clearFade,
          driftY: clearDriftY,
          lines: lines,
          hasTail: false
        });
      }
    }

    // 5. Assign grouping tails
    for (var m = 0; m < measured.length; m++) {
      if (measured[m].kind === 'message') {
        var nextSameSide = (m + 1 < measured.length) &&
          measured[m + 1].kind === 'message' &&
          measured[m + 1].side === measured[m].side;
        measured[m].hasTail = showTails && !nextSameSide;
      }
    }

    // 6. Measure input field & position bubbles bottom-up from anchor
    var colLeft = clamp(Number(config.boxX != null ? config.boxX : 0.72), 0, 1) * w - boxWidth / 2;
    var anchorBottomY = clamp(Number(config.boxY != null ? config.boxY : 0.85), 0, 1) * h;
    var topY = anchorBottomY - boxMaxHeight;

    var inputState = evaluateInputState(compiled, time, config);
    var inputFontSize = 16.5 * uiScale;
    var inputLineH = 21 * uiScale;
    var inputPadL = 16 * uiScale;
    var inputPadR = 44 * uiScale;
    var inputPadY = 9 * uiScale;
    var inputFont = '400 ' + inputFontSize + 'px -apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", Roboto, Helvetica, Arial, sans-serif';

    var draftLines = [''];
    var barH = 40 * uiScale;
    if (inputState.barAlpha > 0.005) {
      layerCtx.font = inputFont;
      var maxInputTextW = Math.max(80, boxWidth - inputPadL - inputPadR);
      if (inputState.text.length > 0) {
        draftLines = wrapTextLines(layerCtx, inputState.text, maxInputTextW, true);
        if (draftLines.length > 4) {
          draftLines = draftLines.slice(draftLines.length - 4);
        }
      }
      barH = Math.max(40 * uiScale, draftLines.length * inputLineH + inputPadY * 2);
    }

    var bubbleAnchorY = anchorBottomY - (inputState.barAlpha > 0.005 ? (barH + 12 * uiScale) * inputState.barAlpha : 0);

    var statusPad = 0;
    if (lastOutgoingIdx >= 0 && measured[lastOutgoingIdx].entry.status) {
      statusPad = 18 * uiScale;
    }

    var cursorY = bubbleAnchorY - statusPad;

    for (var b = measured.length - 1; b >= 0; b--) {
      var cur = measured[b];
      var gap = 0;
      if (b < measured.length - 1) {
        var below = measured[b + 1];
        gap = (below.side === cur.side && below.kind === cur.kind) ? (4 * uiScale) : (12 * uiScale);
      }

      cursorY -= gap;
      var bottomEdge = cursorY;
      var drawY = bottomEdge - cur.h + cur.driftY;
      var drawX = cur.side === 'outgoing' ? (colLeft + boxWidth - cur.w) : colLeft;

      cur.x = drawX;
      cur.y = drawY;
      cur.bottomEdge = bottomEdge;

      cursorY -= cur.slotH;
    }

    // 7. Draw bubbles onto layerCtx
    for (var d = 0; d < measured.length; d++) {
      var bub = measured[d];
      if (bub.alpha <= 0.005) continue;
      if (bub.y + bub.h < topY - 40 || bub.y > h + 40) continue;

      layerCtx.save();
      layerCtx.globalAlpha = bub.alpha * bubbleOpacity;

      var pivotX = bub.side === 'outgoing' ? (bub.x + bub.w) : bub.x;
      var pivotY = bub.y + bub.h;
      layerCtx.translate(pivotX, pivotY);
      layerCtx.scale(bub.scale, bub.scale);
      layerCtx.translate(-pivotX, -pivotY);

      if (shadowEnabled) {
        layerCtx.shadowColor = 'rgba(0, 0, 0, 0.28)';
        layerCtx.shadowBlur = 16 * uiScale;
        layerCtx.shadowOffsetX = 0;
        layerCtx.shadowOffsetY = 4 * uiScale;
      }

      var fill = bub.side === 'outgoing' ? colors.outgoingBg : colors.incomingBg;
      layerCtx.fillStyle = fill;

      if (bub.kind === 'typing') {
        drawRoundedRectPath(layerCtx, bub.x, bub.y, bub.w, bub.h, bub.h / 2);
        layerCtx.fill();

        // Two small iMessage typing indicator circles on the corner
        if (bub.hasTail) {
          var dir = bub.side === 'outgoing' ? 1 : -1;
          var baseCornerX = bub.side === 'outgoing' ? (bub.x + bub.w - 6 * uiScale) : (bub.x + 6 * uiScale);
          var baseCornerY = bub.y + bub.h - 2 * uiScale;

          layerCtx.beginPath();
          layerCtx.arc(baseCornerX + dir * 2 * uiScale, baseCornerY + 1 * uiScale, 5.2 * uiScale, 0, Math.PI * 2);
          layerCtx.fill();

          layerCtx.beginPath();
          layerCtx.arc(baseCornerX + dir * 7.5 * uiScale, baseCornerY + 5.5 * uiScale, 2.7 * uiScale, 0, Math.PI * 2);
          layerCtx.fill();
        }

        // Disable shadow for crisp inner dots
        layerCtx.shadowColor = 'transparent';
        layerCtx.shadowBlur = 0;
        layerCtx.shadowOffsetY = 0;

        var dotColor = bub.side === 'outgoing' ? 'rgba(255, 255, 255, 0.92)' : colors.dotColor;
        var dotR = 4.4 * uiScale;
        var spacing = 13.5 * uiScale;
        var centerX = bub.x + bub.w / 2;
        var centerY = bub.y + bub.h / 2;

        for (var k = -1; k <= 1; k++) {
          var wave = 0.5 + 0.5 * Math.sin(time * 7.0 - (k + 1) * 1.1);
          layerCtx.save();
          layerCtx.globalAlpha = bub.alpha * bubbleOpacity * (0.35 + 0.65 * wave);
          layerCtx.fillStyle = dotColor;
          layerCtx.beginPath();
          layerCtx.arc(centerX + k * spacing, centerY - 1.5 * uiScale * wave, dotR, 0, Math.PI * 2);
          layerCtx.fill();
          layerCtx.restore();
        }
      } else {
        drawMessageBubblePath(layerCtx, bub.x, bub.y, bub.w, bub.h, radius, bub.side, bub.hasTail);
        layerCtx.fill();

        // Disable shadow for crisp text
        layerCtx.shadowColor = 'transparent';
        layerCtx.shadowBlur = 0;
        layerCtx.shadowOffsetY = 0;

        layerCtx.font = fontStack;
        layerCtx.fillStyle = bub.side === 'outgoing' ? colors.outgoingText : colors.incomingText;
        layerCtx.textBaseline = 'top';
        layerCtx.textAlign = 'left';

        var textX = bub.x + padX;
        var textY = bub.y + padY + 1 * uiScale;
        for (var ln = 0; ln < bub.lines.length; ln++) {
          layerCtx.fillText(bub.lines[ln], textX, textY + ln * lineHeight);
        }
      }

      layerCtx.restore();

      // Status text below latest outgoing message
      if (d === lastOutgoingIdx && bub.entry.status && bub.alpha > 0.2) {
        layerCtx.save();
        layerCtx.globalAlpha = bub.alpha;
        layerCtx.font = statusFont;
        layerCtx.fillStyle = colors.statusColor;
        layerCtx.textAlign = 'right';
        layerCtx.textBaseline = 'top';
        if (shadowEnabled) {
          layerCtx.shadowColor = 'rgba(0, 0, 0, 0.55)';
          layerCtx.shadowBlur = 6 * uiScale;
          layerCtx.shadowOffsetY = 1 * uiScale;
        }
        layerCtx.fillText(bub.entry.status, colLeft + boxWidth - 2 * uiScale, bub.bottomEdge + 4 * uiScale);
        layerCtx.restore();
      }
    }

    // 8. Apply top-fade alpha mask ONLY to offscreen layerCtx (single draw call for destination-in)
    if (topFadePx > 0 || topY > 0) {
      layerCtx.save();
      layerCtx.globalCompositeOperation = 'destination-in';
      var maskTop = clamp(topY, 0, h);
      var maskFadeEnd = clamp(Math.min(anchorBottomY, topY + topFadePx), maskTop, h);
      var grad = layerCtx.createLinearGradient(0, 0, 0, h);
      var stopTop = clamp(maskTop / h, 0, 1);
      var stopEnd = clamp(maskFadeEnd / h, stopTop, 1);

      grad.addColorStop(0, 'rgba(0, 0, 0, 0)');
      grad.addColorStop(stopTop, 'rgba(0, 0, 0, 0)');
      grad.addColorStop(stopEnd, 'rgba(0, 0, 0, 1)');
      grad.addColorStop(1, 'rgba(0, 0, 0, 1)');

      layerCtx.fillStyle = grad;
      layerCtx.fillRect(0, 0, w, h);
      layerCtx.restore();
    }

    // 8b. Draw iMessage Compose / Input Field Bar cleanly below bubbles
    if (inputState.barAlpha > 0.005) {
      var barX = colLeft;
      var barY = anchorBottomY - barH;
      var barRadius = Math.min(20 * uiScale, barH / 2);
      var isDark = config.theme === 'dark';

      layerCtx.save();
      layerCtx.globalAlpha = inputState.barAlpha * bubbleOpacity;

      if (shadowEnabled) {
        layerCtx.shadowColor = 'rgba(0, 0, 0, 0.28)';
        layerCtx.shadowBlur = 16 * uiScale;
        layerCtx.shadowOffsetX = 0;
        layerCtx.shadowOffsetY = 4 * uiScale;
      }

      drawRoundedRectPath(layerCtx, barX, barY, boxWidth, barH, barRadius);
      layerCtx.fillStyle = isDark ? 'rgba(28, 28, 30, 0.94)' : 'rgba(255, 255, 255, 0.94)';
      layerCtx.fill();

      // Clear shadow before crisp border, text, caret, and send button
      layerCtx.shadowColor = 'transparent';
      layerCtx.shadowBlur = 0;
      layerCtx.shadowOffsetY = 0;

      layerCtx.lineWidth = Math.max(1, 1.5 * uiScale);
      layerCtx.strokeStyle = isDark ? 'rgba(72, 72, 74, 0.95)' : 'rgba(198, 198, 200, 0.95)';
      layerCtx.stroke();

      layerCtx.font = inputFont;
      layerCtx.textBaseline = 'top';
      layerCtx.textAlign = 'left';

      var draftTextX = barX + inputPadL;
      var draftTextY = barY + (barH - draftLines.length * inputLineH) / 2 + 1 * uiScale;

      if (inputState.text.length === 0) {
        layerCtx.fillStyle = isDark ? 'rgba(142, 142, 147, 0.85)' : 'rgba(142, 142, 147, 0.95)';
        var placeholder = (config.inputPlaceholder != null && config.inputPlaceholder !== '')
          ? String(config.inputPlaceholder)
          : 'iMessage';
        layerCtx.fillText(placeholder, draftTextX, draftTextY);
      } else {
        layerCtx.fillStyle = isDark ? '#F5F5F7' : '#111111';
        for (var dl = 0; dl < draftLines.length; dl++) {
          layerCtx.fillText(draftLines[dl], draftTextX, draftTextY + dl * inputLineH);
        }
      }

      // Blinking iOS text caret
      var showCaret = inputState.isActiveTyping ||
        ((inputState.text.length > 0 || inputState.barAlpha > 0.5) && (Math.floor(time / 0.53) % 2 === 0));
      if (showCaret) {
        var lastDraftLine = inputState.text.length === 0 ? '' : draftLines[draftLines.length - 1];
        var caretX = draftTextX + layerCtx.measureText(lastDraftLine).width + 1 * uiScale;
        var caretY = draftTextY + (draftLines.length - 1) * inputLineH;
        var caretW = Math.max(1.5, 2 * uiScale);
        var caretH = inputLineH * 0.92;
        layerCtx.fillStyle = colors.outgoingBg;
        layerCtx.fillRect(caretX, caretY, caretW, caretH);
      }

      // Circular Send Button (↑) at bottom-right inside the pill
      var btnR = 13.5 * uiScale;
      var btnCx = barX + boxWidth - 6 * uiScale - btnR;
      var btnCy = barY + barH - 6.5 * uiScale - btnR;
      var hasDraft = inputState.text.length > 0 || inputState.sendPulse > 0;
      var pressScale = inputState.sendPulse > 0 ? (1 - 0.16 * Math.sin(inputState.sendPulse * Math.PI)) : 1;

      layerCtx.save();
      layerCtx.translate(btnCx, btnCy);
      layerCtx.scale(pressScale, pressScale);

      layerCtx.beginPath();
      layerCtx.arc(0, 0, btnR, 0, Math.PI * 2);
      layerCtx.fillStyle = hasDraft
        ? colors.outgoingBg
        : (isDark ? 'rgba(99, 99, 102, 0.45)' : 'rgba(199, 199, 204, 0.72)');
      layerCtx.fill();

      // Upward arrow glyph
      var arrowHalf = 4.6 * uiScale;
      var arrowTop = -5.2 * uiScale;
      var arrowBot = 5.4 * uiScale;
      layerCtx.strokeStyle = '#FFFFFF';
      layerCtx.lineWidth = Math.max(1.5, 2.2 * uiScale);
      layerCtx.lineCap = 'round';
      layerCtx.lineJoin = 'round';
      layerCtx.beginPath();
      layerCtx.moveTo(0, arrowBot);
      layerCtx.lineTo(0, arrowTop);
      layerCtx.moveTo(-arrowHalf, arrowTop + arrowHalf);
      layerCtx.lineTo(0, arrowTop);
      layerCtx.lineTo(arrowHalf, arrowTop + arrowHalf);
      layerCtx.stroke();

      layerCtx.restore();
      layerCtx.restore();
    }

    // 9. Composite layerCanvas onto main ctx
    ctx.drawImage(layerCtx.canvas, 0, 0);

    // 10. Optional preview-only guide box
    if (config.showGuides) {
      ctx.save();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.78)';
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 6]);
      ctx.strokeRect(colLeft, topY, boxWidth, boxMaxHeight);

      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      var labelW = 148;
      var labelH = 26;
      var labelX = clamp(colLeft, 8, w - labelW - 8);
      var labelY = Math.max(8, topY - labelH - 6);
      drawRoundedRectPath(ctx, labelX, labelY, labelW, labelH, 6);
      ctx.fill();

      ctx.font = '600 12px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      ctx.fillStyle = '#7DD3FC';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Drag chat to move', labelX + labelW / 2, labelY + labelH / 2);
      ctx.restore();
    }
  }

  global.MessageRenderer = {
    clamp: clamp,
    easeOutCubic: easeOutCubic,
    springPop: springPop,
    compileTimeline: compileTimeline,
    evaluateInputState: evaluateInputState,
    renderFrame: renderFrame
  };
})(typeof window !== 'undefined' ? window : globalThis);
