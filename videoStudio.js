import { initHubScene } from './scene3d/hubScene.js';
import { extractBase64Image } from './lib/videoValidation.js';

function initStageAndVideoStudio() {
  const stageRoot = document.getElementById('scene-3d-root');
  const sceneCtrl = initHubScene(stageRoot);

  // ── Dock & Mode Controls ──────────────────────────────────
  const dock = document.getElementById('stage-dock');
  const dockToggleBtn = document.getElementById('dock-collapse-btn');
  const dockExpandBtn = document.getElementById('dock-expand-btn');
  const modeBtns = document.querySelectorAll('[data-view-mode]');
  const presetBtns = document.querySelectorAll('[data-cam-preset]');
  const moodBtns = document.querySelectorAll('[data-mood]');
  const explodeSlider = document.getElementById('slider-explode');
  const explodeVal = document.getElementById('val-explode');
  const speedSlider = document.getElementById('slider-speed');
  const speedVal = document.getElementById('val-speed');
  const pauseBtn = document.getElementById('btn-pause-3d');
  const stageBackBtn = document.getElementById('stage-back-hub-btn');

  let isDockCollapsed = false;
  let isPaused = false;

  function setDockCollapsed(collapsed) {
    isDockCollapsed = Boolean(collapsed);
    if (dock) {
      dock.classList.toggle('is-collapsed', isDockCollapsed);
      dock.setAttribute('aria-hidden', String(isDockCollapsed));
    }
    if (dockExpandBtn) {
      dockExpandBtn.hidden = !isDockCollapsed;
    }
  }

  function applyViewMode(mode) {
    const resolved = mode === 'stage' ? 'stage' : 'hub';
    sceneCtrl?.setViewMode(resolved);
    modeBtns.forEach((btn) => {
      const active = btn.dataset.viewMode === resolved;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
    if (stageBackBtn) {
      stageBackBtn.hidden = resolved !== 'stage';
    }
    if (resolved === 'stage' && isDockCollapsed) {
      setDockCollapsed(false);
    }
  }

  // Keep mobile Hub viewport clean by starting dock collapsed on narrow viewports
  if (window.innerWidth < 768) {
    setDockCollapsed(true);
  }

  function applyCameraPreset(presetId) {
    sceneCtrl?.setCameraPreset(presetId);
    presetBtns.forEach((btn) => {
      const active = btn.dataset.camPreset === presetId;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
  }

  function applyMood(moodId) {
    sceneCtrl?.setMood(moodId);
    moodBtns.forEach((btn) => {
      const active = btn.dataset.mood === moodId;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
  }

  modeBtns.forEach((btn) => {
    btn.addEventListener('click', () => applyViewMode(btn.dataset.viewMode));
  });

  stageBackBtn?.addEventListener('click', () => applyViewMode('hub'));

  presetBtns.forEach((btn) => {
    btn.addEventListener('click', () => applyCameraPreset(btn.dataset.camPreset));
  });

  moodBtns.forEach((btn) => {
    btn.addEventListener('click', () => applyMood(btn.dataset.mood));
  });

  explodeSlider?.addEventListener('input', (e) => {
    const pct = Number(e.target.value) || 0;
    sceneCtrl?.setExplode(pct / 100);
    if (explodeVal) explodeVal.textContent = `${pct}%`;
  });

  speedSlider?.addEventListener('input', (e) => {
    const mult = Number(e.target.value);
    const safeMult = Number.isFinite(mult) ? mult : 1;
    sceneCtrl?.setSpeed(safeMult);
    if (speedVal) speedVal.textContent = `${safeMult.toFixed(1)}x`;
  });

  pauseBtn?.addEventListener('click', () => {
    isPaused = !isPaused;
    sceneCtrl?.setPaused(isPaused);
    pauseBtn.textContent = isPaused ? 'Resume' : 'Pause';
    pauseBtn.setAttribute('aria-pressed', String(isPaused));
    pauseBtn.classList.toggle('active', isPaused);
  });

  dockToggleBtn?.addEventListener('click', () => setDockCollapsed(true));
  dockExpandBtn?.addEventListener('click', () => setDockCollapsed(false));

  // Keyboard shortcut: 'H' toggles 3D dock visibility when not typing in an input
  window.addEventListener('keydown', (e) => {
    const tag = (e.target?.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.metaKey || e.ctrlKey || e.altKey) {
      return;
    }
    if (e.key === 'h' || e.key === 'H') {
      if (videoModal && !videoModal.hidden) return;
      setDockCollapsed(!isDockCollapsed);
    } else if (e.key === 'Escape' && videoModal && !videoModal.hidden) {
      closeVideoModal();
    }
  });

  // ── Photo-to-Video Animation Studio Modal ─────────────────
  const videoModal = document.getElementById('video-studio-modal');
  const openModalBtns = document.querySelectorAll('[data-open-video-studio]');
  const closeModalBtn = document.getElementById('video-modal-close');
  const fileInput = document.getElementById('video-photo-input');
  const dropzone = document.getElementById('video-dropzone');
  const choosePhotoBtn = document.getElementById('btn-choose-photo');
  const capture3dBtn = document.getElementById('btn-capture-3d');
  const clearPhotoBtn = document.getElementById('btn-clear-photo');
  const previewImg = document.getElementById('video-source-preview');
  const previewWrap = document.getElementById('video-source-preview-wrap');
  const previewMeta = document.getElementById('video-source-meta');
  const promptInput = document.getElementById('video-motion-prompt');
  const promptChips = document.querySelectorAll('[data-motion-prompt]');
  const aspectBtns = document.querySelectorAll('[data-aspect-ratio]');
  const generateBtn = document.getElementById('btn-generate-video');
  const statusBox = document.getElementById('video-status-box');
  const errorBox = document.getElementById('video-error-box');
  const resultWrap = document.getElementById('video-result-wrap');
  const resultPlayer = document.getElementById('video-result-player');
  const downloadLink = document.getElementById('video-download-link');

  const studioState = {
    imageDataUrl: '',
    mimeType: '',
    fileName: '',
    aspectRatio: '16:9',
    isGenerating: false,
    objectUrl: null,
  };

  function showError(message) {
    if (!errorBox) return;
    if (!message) {
      errorBox.hidden = true;
      errorBox.textContent = '';
      return;
    }
    errorBox.textContent = message;
    errorBox.hidden = false;
  }

  function setStatus(message, visible = true) {
    if (!statusBox) return;
    statusBox.textContent = message;
    statusBox.hidden = !visible;
  }

  function updateGenerateAvailability() {
    if (!generateBtn) return;
    generateBtn.disabled = studioState.isGenerating || !studioState.imageDataUrl;
    generateBtn.textContent = studioState.isGenerating
      ? 'Animating Video…'
      : `Generate ${studioState.aspectRatio} Video`;
  }

  function setSourceImage(dataUrl, mimeType, label) {
    const check = extractBase64Image(dataUrl, mimeType);
    if (!check.ok) {
      showError(check.error);
      return;
    }
    showError('');
    studioState.imageDataUrl = `data:${check.mimeType};base64,${check.data}`;
    studioState.mimeType = check.mimeType;
    studioState.fileName = label || 'photo';

    if (previewImg) {
      previewImg.src = studioState.imageDataUrl;
    }
    if (previewWrap) {
      previewWrap.hidden = false;
    }
    if (dropzone) {
      dropzone.classList.add('has-image');
    }
    if (previewMeta) {
      const kb = Math.max(1, Math.round(check.byteLength / 1024));
      previewMeta.textContent = `${studioState.fileName} · ${check.mimeType.replace('image/', '').toUpperCase()} · ${kb} KB`;
    }
    updateGenerateAvailability();
  }

  function clearSourceImage() {
    studioState.imageDataUrl = '';
    studioState.mimeType = '';
    studioState.fileName = '';
    if (previewImg) previewImg.removeAttribute('src');
    if (previewWrap) previewWrap.hidden = true;
    if (dropzone) dropzone.classList.remove('has-image');
    if (fileInput) fileInput.value = '';
    showError('');
    updateGenerateAvailability();
  }

  function handleFile(file) {
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      showError('Unsupported image format. Please choose a PNG, JPEG, or WebP photo.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      showError('Photo exceeds the 10 MB limit. Please select a smaller image.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setSourceImage(reader.result, file.type, file.name);
      }
    };
    reader.onerror = () => {
      showError('Could not read the selected image file.');
    };
    reader.readAsDataURL(file);
  }

  function openVideoModal() {
    if (!videoModal) return;
    videoModal.hidden = false;
    document.body.classList.add('modal-open');
    closeModalBtn?.focus();
  }

  function closeVideoModal() {
    if (!videoModal) return;
    videoModal.hidden = true;
    document.body.classList.remove('modal-open');
  }

  openModalBtns.forEach((btn) => {
    btn.addEventListener('click', openVideoModal);
  });

  closeModalBtn?.addEventListener('click', closeVideoModal);
  videoModal?.addEventListener('click', (e) => {
    if (e.target === videoModal) closeVideoModal();
  });

  choosePhotoBtn?.addEventListener('click', () => fileInput?.click());

  fileInput?.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
  });

  dropzone?.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropzone.classList.add('is-dragover');
  });

  dropzone?.addEventListener('dragleave', () => {
    dropzone.classList.remove('is-dragover');
  });

  dropzone?.addEventListener('drop', (e) => {
    e.preventDefault();
    dropzone.classList.remove('is-dragover');
    const file = e.dataTransfer?.files?.[0];
    if (file) handleFile(file);
  });

  capture3dBtn?.addEventListener('click', () => {
    if (!sceneCtrl) {
      showError('3D WebGL canvas is not available in this browser.');
      return;
    }
    try {
      const dataUrl = sceneCtrl.captureFrameDataUrl();
      setSourceImage(dataUrl, 'image/png', '3d-stage-capture.png');
    } catch {
      showError('Could not capture frame from the 3D scene.');
    }
  });

  clearPhotoBtn?.addEventListener('click', clearSourceImage);

  promptChips.forEach((chip) => {
    chip.addEventListener('click', () => {
      if (promptInput) {
        promptInput.value = chip.dataset.motionPrompt || '';
        promptInput.focus();
      }
    });
  });

  aspectBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const ratio = btn.dataset.aspectRatio === '9:16' ? '9:16' : '16:9';
      studioState.aspectRatio = ratio;
      aspectBtns.forEach((b) => {
        const active = b.dataset.aspectRatio === ratio;
        b.classList.toggle('active', active);
        b.setAttribute('aria-pressed', String(active));
      });
      if (resultPlayer) {
        resultPlayer.dataset.aspectRatio = ratio;
      }
      updateGenerateAvailability();
    });
  });

  function revokePreviousVideoUrl() {
    if (studioState.objectUrl) {
      URL.revokeObjectURL(studioState.objectUrl);
      studioState.objectUrl = null;
    }
  }

  function base64ToBlobUrl(base64, mimeType) {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const blob = new Blob([bytes], { type: mimeType || 'video/mp4' });
    return URL.createObjectURL(blob);
  }

  generateBtn?.addEventListener('click', async () => {
    if (studioState.isGenerating || !studioState.imageDataUrl) return;

    showError('');
    studioState.isGenerating = true;
    updateGenerateAvailability();
    if (resultWrap) resultWrap.hidden = true;

    const startTime = Date.now();
    setStatus(
      `Generating ${studioState.aspectRatio} video via Gemini Omni… This may take 30–90 seconds.`,
      true
    );
    const timer = setInterval(() => {
      const sec = Math.floor((Date.now() - startTime) / 1000);
      setStatus(
        `Generating ${studioState.aspectRatio} video via Gemini Omni… (${sec}s elapsed)`,
        true
      );
    }, 1000);

    try {
      const response = await fetch('/api/animate-video', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageData: studioState.imageDataUrl,
          mimeType: studioState.mimeType,
          aspectRatio: studioState.aspectRatio,
          prompt: promptInput?.value?.trim() || '',
        }),
      });

      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(
          payload.error || `Video generation failed with status ${response.status}.`
        );
      }

      revokePreviousVideoUrl();
      let videoSrc = '';
      if (payload.videoData) {
        videoSrc = base64ToBlobUrl(payload.videoData, payload.mimeType || 'video/mp4');
        studioState.objectUrl = videoSrc;
      } else if (payload.videoUri) {
        videoSrc = payload.videoUri;
      } else {
        throw new Error('Server returned an empty video response.');
      }

      if (resultPlayer) {
        resultPlayer.src = videoSrc;
        resultPlayer.dataset.aspectRatio = studioState.aspectRatio;
        resultPlayer.load();
      }
      if (downloadLink) {
        downloadLink.href = videoSrc;
        downloadLink.download = `animated-${studioState.aspectRatio.replace(':', 'x')}.mp4`;
      }
      if (resultWrap) {
        resultWrap.hidden = false;
      }
      setStatus('', false);
    } catch (err) {
      setStatus('', false);
      showError(err?.message || 'Unable to generate video.');
    } finally {
      clearInterval(timer);
      studioState.isGenerating = false;
      updateGenerateAvailability();
    }
  });

  updateGenerateAvailability();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initStageAndVideoStudio);
} else {
  initStageAndVideoStudio();
}
