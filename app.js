(function () {
  'use strict';
  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => Array.from(root.querySelectorAll(s));
  const content = window.FWM_CONTENT;
  const media = window.FWM_MEDIA;
  if (!content || !media) return;
  const methods = Object.keys(content.methods);
  const baselines = methods.filter(id => id !== 'ours');
  const cases = Object.keys(content.cases);
  const clock = seconds => {
    const value = Math.max(0, Math.floor(Number(seconds) || 0));
    return `${String(Math.floor(value / 60)).padStart(2, '0')}:${String(value % 60).padStart(2, '0')}`;
  };
  const mediaBase = 'https://intern-data-wlcb.oss-cn-wulanchabu.aliyuncs.com/jlongzuo/filmworldmodel/project_page_videos/';
  const mediaPath = path => window.FWM_MEDIA_URLS?.[path] || path;
  const mediaTimeout = 30000;
  const metadataLoads = new WeakMap();
  function node(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined) el.textContent = text;
    return el;
  }
  function icon(name) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'icon');
    svg.setAttribute('aria-hidden', 'true');
    const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    use.setAttribute('href', `#i-${name}`);
    svg.append(use);
    return svg;
  }
  function pauseOtherGroups(group) {
    $$('video').forEach(video => { if (video.dataset.group !== group) video.pause(); });
    if (group !== 'world') { worldToken++; worldSeeking = false; }
    if (group !== 'overview') { overviewToken++; overviewSeeking = false; overviewScrubbing = false; overviewResumeAfterScrub = false; }
    if (group !== 'comparison') state.playToken++;
    if (group !== 'dialog') dialogToken++;
  }
  function handleMediaError(video, relativePath) {
    video.dataset.localSrc = relativePath;
    if (video.dataset.errorBound) return;
    video.dataset.errorBound = 'true';
    video.addEventListener('error', () => {
      if (!video.getAttribute('src') || video.nextElementSibling?.classList.contains('media-error')) return;
      const note = node('p', 'media-error', 'This video could not be loaded. ');
      const link = node('a', '', 'Open the video directly');
      link.href = mediaPath(video.dataset.localSrc || relativePath);
      note.append(link, document.createTextNode(' or try reloading the page.'));
      video.insertAdjacentElement('afterend', note);
    });
  }
  function metadata(video) {
    if (video.readyState >= 1) return Promise.resolve();
    const src = video.getAttribute('src');
    const pending = metadataLoads.get(video);
    if (pending?.src === src) return pending.promise;
    const promise = new Promise((resolve, reject) => {
      const finish = error => {
        clearTimeout(timer);
        video.removeEventListener('loadedmetadata', ready);
        video.removeEventListener('error', failed);
        error ? reject(error) : resolve();
      };
      const ready = () => finish();
      const failed = () => finish(new Error('Video unavailable'));
      const timer = setTimeout(() => finish(new Error('Video load timed out')), mediaTimeout);
      video.addEventListener('loadedmetadata', ready, { once: true });
      video.addEventListener('error', failed, { once: true });
      video.preload = 'metadata';
      video.load();
    });
    const record = { src, promise };
    metadataLoads.set(video, record);
    promise.finally(() => { if (metadataLoads.get(video) === record) metadataLoads.delete(video); }).catch(() => {});
    return promise;
  }
  async function seek(video, time) {
    await metadata(video);
    const target = Math.min(Math.max(0, time), Math.max(0, video.duration - 0.06));
    if (Math.abs(video.currentTime - target) < 0.035 && video.readyState >= 2) return;
    await new Promise((resolve, reject) => {
      const finish = error => {
        clearTimeout(timer);
        video.removeEventListener('seeked', ready);
        video.removeEventListener('error', failed);
        error ? reject(error) : resolve();
      };
      const ready = () => finish();
      const failed = () => finish(new Error('Video seek failed'));
      const timer = setTimeout(() => finish(new Error('Video seek timed out')), mediaTimeout);
      video.addEventListener('seeked', ready, { once: true });
      video.addEventListener('error', failed, { once: true });
      video.currentTime = target;
      if (!video.seeking && Math.abs(video.currentTime - target) < 0.035) finish();
    });
  }
  $$('video[src]').forEach(video => {
    const original = video.getAttribute('src');
    if (mediaPath(original) !== original) video.src = mediaPath(original);
    handleMediaError(video, original);
  });
  document.addEventListener('play', event => {
    const video = event.target;
    if (!(video instanceof HTMLVideoElement)) return;
    if (video.dataset.group === 'comparison' && comparisonStartToken !== state.playToken && state.audio !== 'none') {
      state.audio = video.dataset.method;
      applyAudio();
    }
    pauseOtherGroups(video.dataset.group);
  }, true);
  document.addEventListener('volumechange', event => {
    const video = event.target;
    if (!(video instanceof HTMLVideoElement) || video.dataset.group !== 'comparison' || video.muted || video.volume === 0) return;
    state.audio = video.dataset.method;
    applyAudio();
  }, true);

  // The overview is the complete approved film, with its original chapter times.
  const overview = $('#overview-video');
  const chapterButtons = $$('[data-chapter]');
  const chapterStrip = $('#chapters');
  const overviewSeek = $('#overview-seek');
  const chapterTimeline = $('.chapter-timeline');
  const chapterStarts = chapterButtons.map(button => Number(button.dataset.chapter));
  const chapterMarkers = chapterStarts.slice(1).map(time => {
    const marker = node('span', 'chapter-marker');
    marker.dataset.time = time;
    $('#overview-track').append(marker);
    return marker;
  });
  let overviewToken = 0, overviewFrame = 0, overviewSeeking = false;
  let overviewScrubbing = false, overviewResumeAfterScrub = false, overviewChapter = -1, overviewAriaSecond = -1;
  const overviewDuration = () => Number.isFinite(overview.duration) && overview.duration > 0 ? overview.duration : 123;
  function revealChapter(button) {
    if (chapterStrip.scrollWidth <= chapterStrip.clientWidth + 1) return;
    const stripBounds = chapterStrip.getBoundingClientRect(), bounds = button.getBoundingClientRect();
    if (!stripBounds.width || (bounds.left >= stripBounds.left && bounds.right <= stripBounds.right)) return;
    const left = chapterStrip.scrollLeft + bounds.left - stripBounds.left;
    chapterStrip.scrollTo({ left, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  }
  function overviewProgress(time = overview.currentTime) {
    const duration = overviewDuration(), current = Math.max(0, Math.min(duration, time));
    let active = 0;
    chapterStarts.forEach((start, i) => { if (current >= start) active = i; });
    chapterTimeline.style.setProperty('--overview-progress', `${current / duration * 100}%`);
    overviewSeek.value = current;
    if (active !== overviewChapter) {
      chapterButtons.forEach((button, i) => {
        button.classList.toggle('is-active', i === active);
        button.classList.toggle('is-complete', i < active);
        i === active ? button.setAttribute('aria-current', 'true') : button.removeAttribute('aria-current');
      });
      overviewChapter = active;
      revealChapter(chapterButtons[active]);
      overviewAriaSecond = -1;
    }
    const second = Math.floor(current);
    if (second !== overviewAriaSecond) {
      overviewSeek.setAttribute('aria-valuetext', `${clock(current)} of ${clock(duration)}; ${chapterButtons[active].dataset.chapterLabel}`);
      overviewAriaSecond = second;
    }
  }
  function layoutOverviewTimeline() {
    const duration = overviewDuration();
    overviewSeek.max = duration;
    overviewSeek.disabled = overview.readyState < 1;
    chapterStrip.style.gridTemplateColumns = chapterStarts.map((start, i) => `${Math.max(.01, (chapterStarts[i + 1] ?? duration) - start)}fr`).join(' ');
    chapterMarkers.forEach(marker => { marker.style.left = `${Number(marker.dataset.time) / duration * 100}%`; });
    overviewProgress();
  }
  function animateOverview() {
    overviewFrame = 0;
    if (overview.paused || document.hidden) return;
    if (!overviewSeeking && !overviewScrubbing) overviewProgress();
    overviewFrame = requestAnimationFrame(animateOverview);
  }
  function stopOverviewAnimation() {
    cancelAnimationFrame(overviewFrame);
    overviewFrame = 0;
  }
  async function seekOverview(time, resume, unmute = false) {
    const token = ++overviewToken;
    overviewSeeking = true;
    overview.pause();
    overviewProgress(time);
    try {
      await metadata(overview);
      if (token !== overviewToken) return;
      await seek(overview, time);
      if (token !== overviewToken) return;
      overviewSeeking = false;
      overviewProgress();
      if (unmute) overview.muted = false;
      if (resume && !document.hidden && activeView === 'home') await overview.play();
    } catch (_) {
      if (token === overviewToken) { overviewSeeking = false; overview.controls = true; overviewProgress(); }
    }
  }
  chapterButtons.forEach((button, i) => {
    button.setAttribute('aria-label', `${button.dataset.chapterLabel}, ${clock(chapterStarts[i])}`);
    button.addEventListener('click', () => {
      overviewScrubbing = false;
      overviewResumeAfterScrub = false;
      seekOverview(chapterStarts[i], true, true);
    });
    button.addEventListener('keydown', event => {
      let next;
      if (event.key === 'ArrowRight') next = Math.min(chapterButtons.length - 1, i + 1);
      if (event.key === 'ArrowLeft') next = Math.max(0, i - 1);
      if (event.key === 'Home') next = 0;
      if (event.key === 'End') next = chapterButtons.length - 1;
      if (next === undefined) return;
      event.preventDefault();
      chapterButtons[next].focus({ preventScroll: true });
      revealChapter(chapterButtons[next]);
    });
  });
  function beginOverviewScrub() {
    if (overviewScrubbing) return;
    overviewScrubbing = true;
    overviewResumeAfterScrub = !overview.paused;
    overview.pause();
  }
  function finishOverviewScrub() {
    if (!overviewScrubbing) return;
    const resume = overviewResumeAfterScrub;
    overviewScrubbing = false;
    overviewResumeAfterScrub = false;
    seekOverview(Number(overviewSeek.value), resume);
  }
  overviewSeek.addEventListener('pointerdown', beginOverviewScrub);
  overviewSeek.addEventListener('keydown', event => {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown'].includes(event.key)) beginOverviewScrub();
  });
  overviewSeek.addEventListener('input', () => { beginOverviewScrub(); seekOverview(Number(overviewSeek.value), false); });
  ['change', 'pointerup', 'pointercancel', 'keyup', 'blur'].forEach(name => overviewSeek.addEventListener(name, finishOverviewScrub));
  ['loadedmetadata', 'durationchange'].forEach(name => overview.addEventListener(name, layoutOverviewTimeline));
  ['timeupdate', 'seeking', 'seeked', 'ended'].forEach(name => overview.addEventListener(name, () => {
    if (!overviewSeeking && !overviewScrubbing) overviewProgress();
  }));
  overview.addEventListener('play', () => { stopOverviewAnimation(); animateOverview(); });
  overview.addEventListener('pause', stopOverviewAnimation);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { stopOverviewAnimation(); overviewScrubbing = false; overviewResumeAfterScrub = false; overviewSeeking = false; }
    else overviewProgress();
  });
  new ResizeObserver(() => { if (overviewChapter >= 0) revealChapter(chapterButtons[overviewChapter]); }).observe(chapterStrip);
  layoutOverviewTimeline();

  // Original scene executions, each with its own scheduled camera observations.
  const consoleVideo = $('#console-video');
  const worldStage = $('#world-stage');
  const worldCanvas = $('#world-canvas');
  const range = $('#world-range');
  const worldPlay = $('#world-play');
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const worldScenes = window.FWM_SCENES;
  let worldConfig = worldScenes.salon;
  let TAU_START = worldConfig.start, TAU_END = worldConfig.end - 1 / worldConfig.fps;
  let world = null, worldVisible = false, worldFailed = false, worldInitialized = false;
  let worldTime = worldConfig.start, worldSource = 'cinematic', worldView = 'world';
  let worldFrame = 0, pendingRender = 0, worldToken = 0, worldSeeking = false, lastCamera = -1;
  let activeView = 'home';
  const orbit = { yaw: 0, pitch: .6, radius: 22 };
  const initialOrbit = { ...orbit };
  const worldOptions = { cameraColors: [0x76a5fa, 0xb299e6, 0x65bca5, 0xd6b17a, 0xd88eac, 0x71bccf, 0xc1c77d] };
  const selectedCamera = () => {
    const i = worldConfig.cameras.findIndex(camera => worldTime < camera.end - 1e-7);
    return i < 0 ? worldConfig.cameras.length - 1 : i;
  };
  const consoleEntry = () => ({ src: `${mediaBase}${worldConfig.stem}-${worldSource === 'proxy' ? 'proxy' : 'final'}.mp4`, poster: `assets/poster/${worldConfig.stem}-${worldSource === 'proxy' ? 'proxy' : 'final'}-c${selectedCamera() + 1}.jpg` });
  const sceneStops = () => [...worldConfig.cameras.map(camera => camera.start), worldConfig.end];
  // Keep recorded scene times for synchronization; show elapsed excerpt time in the UI.
  const elapsedTime = time => Math.max(0, time - worldConfig.start);
  const elapsedLabel = time => String(Number(elapsedTime(time).toFixed(2)));
  function mapWorldTime(value, from, to) {
    value = clamp(value, from[0], from[from.length - 1]);
    // Media currentTime may round frame timestamps down to whole microseconds.
    const boundary = from.findIndex(stop => Math.abs(value - stop) < 1e-6);
    if (boundary !== -1) return to[boundary];
    let i = 0;
    while (i < from.length - 2 && value >= from[i + 1] - 1e-7) i++;
    return to[i] + (value - from[i]) / (from[i + 1] - from[i]) * (to[i + 1] - to[i]);
  }
  const sceneFromClip = time => worldSource === 'proxy'
    ? (worldConfig.proxyStops ? mapWorldTime(time, worldConfig.proxyStops, sceneStops()) : time + worldConfig.start)
    : mapWorldTime(time, worldConfig.cinematicStops, sceneStops());
  const clipFromScene = time => worldSource === 'proxy'
    ? (worldConfig.proxyStops ? mapWorldTime(time, sceneStops(), worldConfig.proxyStops) : time - worldConfig.start)
    : mapWorldTime(time, sceneStops(), worldConfig.cinematicStops);
  function configureWorldView() {
    const delta = worldConfig.eye.map((v, i) => v - worldConfig.target[i]);
    Object.assign(orbit, { yaw: Math.atan2(delta[1], delta[0]), pitch: Math.atan2(delta[2], Math.hypot(delta[0], delta[1])), radius: Math.hypot(...delta) });
    Object.assign(initialOrbit, orbit);
    Object.assign(worldOptions, { data: worldConfig.data, target: worldConfig.target, fov: worldConfig.fov, cameraScale: worldConfig.cameraScale, trails: worldConfig.trails, outdoor: worldConfig.outdoor || worldConfig.id === 'street', stairs: worldConfig.stairs, apartment: worldConfig.apartment, cameraBaseHeight: worldConfig.cameraBaseHeight, cutaway: worldConfig.cutaway, cameraTrails: worldConfig.cameraTrails, initialTime: worldTime });
  }
  function updateEye() {
    const aspect = worldStage.clientWidth / Math.max(1, worldStage.clientHeight);
    const radius = orbit.radius * Math.max(1, 1.25 / aspect);
    const horizontal = radius * Math.cos(orbit.pitch);
    const target = worldConfig.target;
    worldOptions.eye = [target[0] + horizontal * Math.cos(orbit.yaw), target[1] + horizontal * Math.sin(orbit.yaw), target[2] + radius * Math.sin(orbit.pitch)];
  }
  function renderWorld() {
    pendingRender = 0;
    if (!world || !worldVisible || worldFailed || document.hidden || activeView !== 'console') return;
    try {
      updateEye();
      const result = world.render(worldTime, 0, worldView === 'world' ? 'overview' : selectedCamera());
      const placed = [], stageWidth = worldStage.clientWidth, stageHeight = worldStage.clientHeight;
      const leaders = $$('.camera-leader');
      $$('.camera-pin').forEach((pin, i) => {
        const p = result.projected[i];
        const visible = worldView === 'world' && p.z >= -1 && p.z <= 1 && p.x >= 20 && p.x <= stageWidth - 20 && p.y >= 36 && p.y <= stageHeight - 18;
        pin.hidden = !visible;
        leaders[i].setAttribute('visibility', visible ? 'visible' : 'hidden');
        if (!visible) return;
        // Separate nearby camera labels while retaining a leader to each
        // recorded camera position. The scene geometry stays untouched.
        const candidates = [[0,-27],[-44,-27],[44,-27],[0,-71],[-44,-71],[44,-71],[0,27],[-44,27],[44,27],[-88,-27],[88,-27]];
        let point;
        for (const [dx, dy] of candidates) {
          const candidate = { x: clamp(p.x + dx, 23, stageWidth - 23), y: clamp(p.y + dy, 25, stageHeight - 72) };
          if (placed.every(other => Math.abs(candidate.x - other.x) >= 43 || Math.abs(candidate.y - other.y) >= 43)) { point = candidate; break; }
        }
        point ||= { x: clamp(p.x, 23, stageWidth - 23), y: 25 + i * 44 };
        placed.push(point);
        pin.style.left = `${point.x}px`; pin.style.top = `${point.y}px`;
        const distance = Math.hypot(point.x - p.x, point.y - p.y) || 1;
        const stop = Math.max(0, distance - 18) / distance;
        leaders[i].setAttribute('x1', p.x); leaders[i].setAttribute('y1', p.y);
        leaders[i].setAttribute('x2', p.x + (point.x - p.x) * stop);
        leaders[i].setAttribute('y2', p.y + (point.y - p.y) * stop);
      });
    } catch (_) { failWorld(); }
  }
  function requestWorldRender() {
    if (!pendingRender && worldVisible && !document.hidden && activeView === 'console') pendingRender = requestAnimationFrame(renderWorld);
  }
  function displayWorld(time) {
    worldTime = clamp(time, TAU_START, TAU_END);
    const camera = selectedCamera(), detail = worldConfig.cameras[camera];
    const elapsed = elapsedTime(worldTime);
    range.value = elapsed;
    range.setAttribute('aria-valuetext', `${elapsed.toFixed(2)} seconds; C${camera + 1}; ${detail.action}`);
    $('#world-readout').textContent = `${elapsed.toFixed(2)} s`;
    worldStage.dataset.time = worldTime.toFixed(4);
    if (camera !== lastCamera) {
      $$('[data-camera]').forEach(button => button.setAttribute('aria-pressed', String(Number(button.dataset.camera) === camera)));
      $('#active-camera').textContent = `C${camera + 1} · ${detail.lens} mm`;
      $('#active-camera').className = `camera-badge c${camera + 1}`;
      $('#observation-action').textContent = detail.action;
      lastCamera = camera;
    }
    requestWorldRender();
  }
  function failWorld() {
    worldFailed = true;
    worldStage.classList.remove('is-ready');
    $('#camera-pins').hidden = true;
    $('#world-error').hidden = false;
    $('#orbit-controls').hidden = true;
    $('#orbit-hint').hidden = true;
    $$('[data-world-view]').forEach(button => button.disabled = true);
    cancelAnimationFrame(pendingRender); pendingRender = 0;
  }
  function startWorld() {
    if (world || worldFailed || !worldStage.clientWidth) return;
    try {
      updateEye();
      worldOptions.width = worldStage.clientWidth;
      worldOptions.height = worldStage.clientHeight;
      world = window.FWM.makeWorld(worldCanvas, worldOptions);
      worldStage.classList.add('is-ready');
      $('#camera-pins').hidden = worldView !== 'world';
      displayWorld(worldTime);
    } catch (_) { failWorld(); }
  }
  function worldPlaying(playing) {
    $('use', worldPlay).setAttribute('href', playing ? '#i-pause' : '#i-play');
    $('span', worldPlay).textContent = playing ? 'Pause scene' : 'Play scene';
    worldPlay.setAttribute('aria-pressed', String(playing));
  }
  function stopWorld() {
    worldToken++;
    worldSeeking = false;
    consoleVideo.pause();
    cancelAnimationFrame(worldFrame); worldFrame = 0;
    cancelAnimationFrame(pendingRender); pendingRender = 0;
    worldPlaying(false);
  }
  async function seekWorld(time, resume = false) {
    const token = ++worldToken;
    consoleVideo.pause();
    worldSeeking = true;
    displayWorld(time);
    const target = clipFromScene(worldTime);
    try {
      await metadata(consoleVideo);
      if (token !== worldToken) return;
      await seek(consoleVideo, target);
      if (token !== worldToken) return;
      worldSeeking = false;
      displayWorld(sceneFromClip(consoleVideo.currentTime));
      if (resume && activeView === 'console' && worldVisible && !document.hidden) await consoleVideo.play();
    } catch (_) {
      if (token === worldToken) {
        worldSeeking = false;
        consoleVideo.controls = true;
        $('#route-status').textContent = 'Use the video controls or the video library to inspect this observation.';
      }
    }
  }
  async function toggleWorld() {
    if (!consoleVideo.paused) { stopWorld(); return; }
    await seekWorld(worldTime >= TAU_END - .1 ? TAU_START : worldTime, true);
  }
  function tickWorld() {
    if (consoleVideo.paused || !worldVisible || document.hidden || activeView !== 'console') { worldFrame = 0; return; }
    if (!worldSeeking) displayWorld(sceneFromClip(consoleVideo.currentTime));
    worldFrame = requestAnimationFrame(tickWorld);
  }
  consoleVideo.addEventListener('play', () => {
    if (activeView !== 'console' || document.hidden) { consoleVideo.pause(); return; }
    worldPlaying(true);
    cancelAnimationFrame(worldFrame);
    tickWorld();
  });
  consoleVideo.addEventListener('pause', () => { worldPlaying(false); cancelAnimationFrame(worldFrame); worldFrame = 0; });
  ['seeking', 'seeked', 'timeupdate'].forEach(name => consoleVideo.addEventListener(name, () => {
    if (!worldSeeking && (consoleVideo.paused || !worldFrame)) displayWorld(sceneFromClip(consoleVideo.currentTime));
  }));
  consoleVideo.addEventListener('ended', () => { worldPlaying(false); displayWorld(TAU_END); });
  worldPlay.addEventListener('click', toggleWorld);
  $('#world-restart').addEventListener('click', () => seekWorld(TAU_START));
  range.addEventListener('input', () => seekWorld(Number(range.value) + worldConfig.start));
  $('#world-explorer').addEventListener('click', event => {
    const button = event.target.closest('[data-camera]');
    if (button) seekWorld(worldConfig.cameras[Number(button.dataset.camera)].time);
  });
  $$('[data-frame]').forEach(button => button.addEventListener('click', () => {
    const next = Math.max(0, clipFromScene(worldTime) + Number(button.dataset.frame) / worldConfig.fps);
    seekWorld(sceneFromClip(next));
  }));
  function updateObservationSource() {
    const entry = consoleEntry();
    consoleVideo.poster = mediaPath(entry.poster);
    consoleVideo.dataset.localSrc = entry.src;
    const resolved = mediaPath(entry.src);
    if (consoleVideo.getAttribute('src') !== resolved) { consoleVideo.src = resolved; consoleVideo.load(); }
    const fallback = $('a', consoleVideo);
    if (fallback) fallback.href = resolved;
    consoleVideo.setAttribute('aria-label', `${worldConfig.name}: ${worldSource === 'proxy' ? 'original geometric camera proxy, synchronized to scene time' : 'cinematic observation, aligned to the scene by shot'}`);
    $$('.camera-thumb').forEach((item, i) => $('img', item).src = mediaPath(`assets/poster/${worldConfig.stem}-${worldSource === 'proxy' ? 'proxy' : 'final'}-c${i + 1}.jpg`));
    $$('[data-source]').forEach(item => item.setAttribute('aria-pressed', String(item.dataset.source === worldSource)));
    $('#timing-mode').textContent = worldSource === 'proxy' ? 'Scene synchronized' : 'Shot aligned';
  }
  $$('[data-source]').forEach(button => button.addEventListener('click', async () => {
    if (button.dataset.source === worldSource) return;
    const time = worldTime;
    stopWorld();
    worldSource = button.dataset.source;
    updateObservationSource();
    await seekWorld(time);
  }));
  function updateWorldInterface() {
    const thumbs = $('.camera-thumbnails'), pins = $('#camera-pins'), lanes = $('#camera-lanes');
    thumbs.replaceChildren(); pins.replaceChildren(); lanes.replaceChildren();
    const leaders = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    leaders.setAttribute('class', 'camera-leaders'); leaders.setAttribute('aria-hidden', 'true');
    pins.append(leaders);
    thumbs.style.setProperty('--camera-count', worldConfig.cameras.length);
    thumbs.classList.toggle('many-cameras', worldConfig.cameras.length > 5);
    worldConfig.cameras.forEach((camera, i) => {
      const label = `C${i + 1}`, colorClass = `c${i + 1}`;
      const accessible = `${label}, ${camera.action}, scene time ${elapsedLabel(camera.start)} to ${elapsedLabel(camera.end)} seconds`;
      const thumb = node('button', `camera-thumb ${colorClass}`);
      thumb.type = 'button'; thumb.dataset.camera = i; thumb.setAttribute('aria-label', accessible);
      const picture = node('img'); picture.width = 320; picture.height = 180; picture.alt = camera.alt;
      const caption = node('span'); caption.append(node('strong', '', label)); thumb.append(picture, caption); thumbs.append(thumb);
      const pin = node('button', `camera-pin ${colorClass}`, label);
      pin.type = 'button'; pin.dataset.camera = i; pin.setAttribute('aria-label', accessible); pins.append(pin);
      const leader = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      leader.setAttribute('class', `camera-leader ${colorClass}`); leaders.append(leader);
      const laneLabel = node('span', `timeline-label ${colorClass}`); laneLabel.append(node('i', 'lane-dot'), document.createTextNode(label));
      const lane = node('div', 'camera-lane'), button = node('button', `lane-window ${colorClass}`);
      button.type = 'button'; button.dataset.camera = i; button.setAttribute('aria-label', accessible); button.title = accessible;
      button.style.setProperty('--start', `${(camera.start - worldConfig.start) / (worldConfig.end - worldConfig.start) * 100}%`);
      button.style.setProperty('--length', `${(camera.end - camera.start) / (worldConfig.end - worldConfig.start) * 100}%`);
      button.append(node('span', '', camera.action)); lane.append(button); lanes.append(laneLabel, lane);
    });
    const ruler = $('.timeline-ruler'); ruler.replaceChildren();
    worldConfig.ticks.forEach(time => { const tick = node('span', '', `${elapsedLabel(time)} s`); tick.style.left = `${(time - worldConfig.start) / (worldConfig.end - worldConfig.start) * 100}%`; ruler.append(tick); });
    range.min = 0; range.max = elapsedTime(TAU_END); range.step = 1 / worldConfig.fps;
    $('#world-description').textContent = worldConfig.description;
    $('#world-fallback').src = mediaPath(worldConfig.fallback);
    $('#world-fallback').alt = worldConfig.fallbackAlt;
    const legend = $('.world-legend'); legend.replaceChildren();
    worldConfig.legend.forEach(([name, color]) => { const label = node('span'), dot = node('i', `legend-dot${name === 'Camera path' ? ' camera-path-dot' : ''}`); dot.style.setProperty('--legend-color', color); dot.style.background = color; label.append(dot, document.createTextNode(name)); legend.append(label); });
    $$('[data-world-scene]').forEach(button => { const active = button.dataset.worldScene === worldConfig.id; button.setAttribute('aria-selected', String(active)); button.tabIndex = active ? 0 : -1; });
    $('#world-explorer').setAttribute('aria-labelledby', `world-tab-${worldConfig.id}`);
    $('#world-explorer').dataset.scene = worldConfig.id;
    worldStage.dataset.scene = worldConfig.id;
    updateObservationSource();
  }
  function selectWorldScene(id, initial = false) {
    if (!worldScenes[id] || (!initial && id === worldConfig.id)) return;
    stopWorld();
    world?.dispose(); world = null;
    worldFailed = false; worldInitialized = false;
    pointers.clear(); pinchDistance = 0;
    worldStage.classList.remove('is-ready');
    $('#world-error').hidden = true;
    $$('[data-world-view]').forEach(button => button.disabled = false);
    worldConfig = worldScenes[id];
    TAU_START = worldConfig.start; TAU_END = worldConfig.end - 1 / worldConfig.fps;
    worldTime = worldConfig.start; lastCamera = -1;
    configureWorldView(); updateWorldInterface(); setWorldView('world');
    if (worldVisible && activeView === 'console') { startWorld(); worldInitialized = true; seekWorld(worldTime); }
  }
  const worldSceneButtons = $$('[data-world-scene]');
  worldSceneButtons.forEach((button, i) => {
    button.addEventListener('click', () => selectWorldScene(button.dataset.worldScene));
    button.addEventListener('keydown', event => {
      let next;
      if (event.key === 'ArrowRight') next = (i + 1) % worldSceneButtons.length;
      if (event.key === 'ArrowLeft') next = (i + worldSceneButtons.length - 1) % worldSceneButtons.length;
      if (event.key === 'Home') next = 0;
      if (event.key === 'End') next = worldSceneButtons.length - 1;
      if (next === undefined) return;
      event.preventDefault(); worldSceneButtons[next].focus(); selectWorldScene(worldSceneButtons[next].dataset.worldScene);
    });
  });
  function setWorldView(view) {
    worldView = view;
    worldStage.classList.toggle('is-camera', view === 'camera');
    worldStage.dataset.view = view;
    $$('[data-world-view]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.worldView === view)));
    $('#camera-pins').hidden = view !== 'world' || worldFailed;
    $('#orbit-controls').hidden = view !== 'world' || worldFailed;
    $('#orbit-hint').hidden = view !== 'world' || worldFailed;
    displayWorld(worldTime);
  }
  $$('[data-world-view]').forEach(button => button.addEventListener('click', () => setWorldView(button.dataset.worldView)));
  function orbitAction(action) {
    if (worldView !== 'world') return;
    if (action === 'left') orbit.yaw -= .18;
    if (action === 'right') orbit.yaw += .18;
    if (action === 'in') orbit.radius = clamp(orbit.radius / 1.12, ...worldConfig.zoom);
    if (action === 'out') orbit.radius = clamp(orbit.radius * 1.12, ...worldConfig.zoom);
    if (action === 'reset') Object.assign(orbit, initialOrbit);
    requestWorldRender();
  }
  $$('[data-orbit]').forEach(button => button.addEventListener('click', () => orbitAction(button.dataset.orbit)));
  const pointers = new Map();
  let pinchDistance = 0;
  worldCanvas.addEventListener('pointerdown', event => {
    if (worldView !== 'world' || worldFailed || (event.pointerType === 'mouse' && event.button !== 0)) return;
    event.preventDefault();
    worldCanvas.focus({ preventScroll: true });
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    worldCanvas.setPointerCapture(event.pointerId);
    if (pointers.size === 2) { const [a, b] = [...pointers.values()]; pinchDistance = Math.hypot(a.x - b.x, a.y - b.y); }
  });
  worldCanvas.addEventListener('pointermove', event => {
    if (!pointers.has(event.pointerId) || worldView !== 'world') return;
    const previous = pointers.get(event.pointerId);
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()], distance = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinchDistance > 0 && distance > 0) orbit.radius = clamp(orbit.radius * pinchDistance / distance, ...worldConfig.zoom);
      pinchDistance = distance;
    } else {
      orbit.yaw -= (event.clientX - previous.x) * .006;
      orbit.pitch = clamp(orbit.pitch + (event.clientY - previous.y) * .005, .18, 1.36);
    }
    requestWorldRender();
  });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(name => worldCanvas.addEventListener(name, event => {
    pointers.delete(event.pointerId); pinchDistance = 0;
  }));
  worldCanvas.addEventListener('wheel', event => {
    if (worldView !== 'world' || worldFailed) return;
    event.preventDefault();
    orbit.radius = clamp(orbit.radius * Math.exp(event.deltaY * .001), ...worldConfig.zoom);
    requestWorldRender();
  }, { passive: false });
  worldCanvas.addEventListener('dblclick', () => orbitAction('reset'));
  worldCanvas.addEventListener('keydown', event => {
    if (event.key === ' ') { event.preventDefault(); toggleWorld(); return; }
    if (worldView !== 'world') return;
    const actions = { ArrowLeft: 'left', ArrowRight: 'right', '+': 'in', '=': 'in', '-': 'out', '0': 'reset', Home: 'reset' };
    if (actions[event.key]) { event.preventDefault(); orbitAction(actions[event.key]); }
    else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault();
      orbit.pitch = clamp(orbit.pitch + (event.key === 'ArrowUp' ? .09 : -.09), .18, 1.36);
      requestWorldRender();
    }
  });
  worldCanvas.addEventListener('webglcontextlost', event => { event.preventDefault(); failWorld(); });
  worldCanvas.addEventListener('webglcontextrestored', () => {
    worldFailed = false;
    worldStage.classList.add('is-ready');
    $('#world-error').hidden = true;
    $$('[data-world-view]').forEach(button => button.disabled = false);
    if (world) world.resize(worldStage.clientWidth, worldStage.clientHeight);
    setWorldView(worldView);
  });
  const worldObserver = new IntersectionObserver(entries => {
    worldVisible = entries[0].isIntersecting && activeView === 'console';
    if (worldVisible) {
      startWorld();
      if (!worldInitialized) { worldInitialized = true; seekWorld(worldTime); }
      requestWorldRender();
    } else stopWorld();
  }, { threshold: .03 });
  worldObserver.observe($('#world-explorer'));
  new ResizeObserver(() => {
    if (world && !worldFailed && worldStage.clientWidth && worldStage.clientHeight) {
      world.resize(worldStage.clientWidth, worldStage.clientHeight);
      requestWorldRender();
    }
  }).observe(worldStage);
  selectWorldScene('salon', true);

  // All comparison players preserve their own source clocks and play at 1x.
  const state = { scene: cases[0], baseline: 'codex', mode: 'pair', audio: 'ours', playToken: 0, dialogScene: null };
  let comparisonStartToken = null;
  const comparisonGrid = $('#comparison-grid');
  const status = $('#comparison-status');
  function comparisonStatus(message, visible = false) {
    status.textContent = message;
    status.classList.toggle('sr-only', !visible);
  }
  const audioSelect = $('#audio-method');
  const currentVideos = () => $$('video', comparisonGrid);
  const visibleMethods = () => state.mode === 'all' ? methods : ['ours', state.baseline];
  function updatePause() {
    $('#pause-comparison').disabled = !currentVideos().some(video => !video.paused);
  }
  function pauseComparison() {
    state.playToken++;
    currentVideos().forEach(video => video.pause());
    updatePause();
  }
  function applyAudio() {
    currentVideos().forEach(video => { video.muted = video.dataset.method !== state.audio; });
    audioSelect.value = state.audio;
  }
  function updateAudioOptions() {
    if (state.audio !== 'none' && !visibleMethods().includes(state.audio)) state.audio = 'ours';
    audioSelect.replaceChildren(new Option('Muted', 'none'));
    visibleMethods().forEach(id => audioSelect.add(new Option(content.methods[id], id)));
    applyAudio();
  }
  function comparisonCard(id) {
    const entry = media[state.scene][id];
    const card = node('article', `comparison-card${id === 'ours' ? ' ours' : ''}`);
    card.dataset.method = id;
    const header = node('div', 'comparison-card-header');
    const title = node('h4', '', content.methods[id]);
    if (id === 'ours') title.append(node('span', 'ours-tag', 'Ours'));
    const expand = node('button', 'icon-button');
    expand.type = 'button';
    expand.setAttribute('aria-label', `Enlarge ${content.methods[id]} video`);
    expand.append(icon('expand'));
    const video = node('video');
    video.controls = true;
    video.playsInline = true;
    video.muted = id !== state.audio;
    video.preload = 'none';
    video.poster = entry.poster;
    video.src = mediaPath(entry.src);
    video.dataset.group = 'comparison';
    video.dataset.method = id;
    video.setAttribute('aria-label', `${content.cases[state.scene].title} — ${content.methods[id]}`);
    const fallbackLink = node('a', '', `Open ${content.methods[id]} video`);
    fallbackLink.href = mediaPath(entry.src);
    video.append(fallbackLink);
    handleMediaError(video, entry.src);
    const meta = node('div', 'clip-meta');
    const key = node('span', '', 'Key moment ');
    key.append(node('span', 'mono', `${clock(entry.key[0])}–${clock(entry.key[1])}`));
    meta.append(key);
    video.addEventListener('timeupdate', () => {
      if (video.dataset.end && !video.paused && video.currentTime >= Number(video.dataset.end)) {
        delete video.dataset.end;
        video.pause();
        if (currentVideos().every(other => other.paused)) comparisonStatus('Key moments finished.');
      }
    });
    video.addEventListener('seeking', () => {
      if (video.dataset.end && (video.currentTime < entry.key[0] - 0.5 || video.currentTime > entry.key[1] + 0.5)) delete video.dataset.end;
    });
    video.addEventListener('play', updatePause);
    video.addEventListener('pause', updatePause);
    video.addEventListener('ended', updatePause);
    video.addEventListener('volumechange', () => {
      if (video.muted && state.audio === id) {
        state.audio = 'none';
        audioSelect.value = 'none';
      }
    });
    expand.addEventListener('click', () => openDialog(entry, `${content.cases[state.scene].title} · ${content.methods[id]}`, state.scene, video.currentTime));
    header.append(title, expand);
    card.append(header, video, meta);
    return card;
  }
  function renderComparison() {
    pauseComparison();
    currentVideos().forEach(video => { video.removeAttribute('src'); video.load(); });
    comparisonGrid.replaceChildren(...visibleMethods().map(comparisonCard));
    comparisonGrid.classList.toggle('all-methods', state.mode === 'all');
    $('#baseline-picker').hidden = state.mode === 'all';
    $$('[data-mode]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.mode === state.mode)));
    $$('[data-baseline]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.baseline === state.baseline)));
    updateAudioOptions();
    comparisonStatus(state.mode === 'all' ? 'Showing all eight methods.' : 'Showing a side-by-side comparison.');
  }
  function setCaseSourceExpanded(expanded) {
    $('#case-source').hidden = !expanded;
    $('#case-source-toggle').setAttribute('aria-expanded', String(expanded));
  }
  $('#case-source-toggle').addEventListener('click', () => setCaseSourceExpanded($('#case-source').hidden));
  function selectScene(scene, scroll = false) {
    if (!content.cases[scene]) return;
    state.scene = scene;
    const data = content.cases[scene];
    $$('[data-case]').forEach(button => {
      const active = button.dataset.case === scene;
      button.setAttribute('aria-selected', String(active));
      button.tabIndex = active ? 0 : -1;
    });
    $('#comparison-panel').setAttribute('aria-labelledby', `tab-${scene}`);
    $('#case-title').textContent = data.title;
    setCaseSourceExpanded(false);
    ['zh', 'en'].forEach(language => {
      $(`#case-text-${language}`).replaceChildren(...data.source[language].map(text => node('p', '', text)));
    });
    renderComparison();
    if (scroll) showView('home', { anchor: 'comparisons' });
  }
  baselines.forEach(id => {
    const button = node('button', '', content.methods[id]);
    button.type = 'button';
    button.dataset.baseline = id;
    button.setAttribute('aria-pressed', String(id === state.baseline));
    button.addEventListener('click', () => { state.baseline = id; renderComparison(); });
    $('#method-options').append(button);
  });
  $$('[data-case]').forEach((button, i) => {
    button.addEventListener('click', () => selectScene(button.dataset.case));
    button.addEventListener('keydown', event => {
      let next;
      if (event.key === 'ArrowRight') next = (i + 1) % cases.length;
      if (event.key === 'ArrowLeft') next = (i + cases.length - 1) % cases.length;
      if (event.key === 'Home') next = 0;
      if (event.key === 'End') next = cases.length - 1;
      if (next === undefined) return;
      event.preventDefault();
      selectScene(cases[next]);
      $(`#tab-${cases[next]}`).focus();
    });
  });
  $$('[data-mode]').forEach(button => button.addEventListener('click', () => { state.mode = button.dataset.mode; renderComparison(); }));
  audioSelect.addEventListener('change', () => { state.audio = audioSelect.value; applyAudio(); });
  $('#pause-comparison').addEventListener('click', () => { pauseComparison(); comparisonStatus('Paused.'); });
  async function playComparison(keyOnly) {
    pauseComparison();
    const token = ++state.playToken;
    const scene = state.scene;
    const videos = currentVideos();
    comparisonStatus('Loading videos…', true);
    const loaded = await Promise.allSettled(videos.map(async video => {
      const entry = media[scene][video.dataset.method];
      delete video.dataset.end;
      await seek(video, keyOnly ? entry.key[0] : 0);
      if (keyOnly) video.dataset.end = entry.key[1];
    }));
    if (token !== state.playToken) return;
    applyAudio();
    const playable = videos.filter((_, i) => loaded[i].status === 'fulfilled');
    comparisonStartToken = token;
    const played = await Promise.allSettled(playable.map(video => video.play()));
    if (comparisonStartToken === token) comparisonStartToken = null;
    if (token !== state.playToken) return;
    const failures = loaded.some(result => result.status === 'rejected') || played.some(result => result.status === 'rejected');
    comparisonStatus(failures ? 'Some videos could not start. Use their controls or the video index.' : keyOnly ? 'Playing key moments.' : 'Playing complete scenes.', failures);
    updatePause();
  }
  $('#play-key').addEventListener('click', () => playComparison(true));
  $('#play-start').addEventListener('click', () => playComparison(false));

  // A native dialog keeps full-scene viewing and keyboard dismissal simple.
  const dialog = $('#video-dialog');
  const dialogVideo = $('#dialog-video');
  let dialogToken = 0;
  async function openDialog(entry, title, scene = null, time = 0) {
    pauseComparison();
    pauseOtherGroups('dialog');
    state.dialogScene = scene;
    const token = ++dialogToken;
    $('#dialog-title').textContent = title;
    $('#dialog-note').hidden = true;
    $('#dialog-note').textContent = '';
    $('#dialog-compare').hidden = !scene;
    $('#dialog-direct').href = mediaPath(entry.src);
    dialogVideo.poster = entry.poster;
    dialogVideo.src = mediaPath(entry.src);
    dialogVideo.muted = false;
    if (!dialog.open) dialog.showModal();
    document.body.classList.add('dialog-open');
    try {
      await seek(dialogVideo, time);
      if (token === dialogToken && dialog.open) await dialogVideo.play();
    } catch (_) { $('#dialog-note').hidden = false; $('#dialog-note').textContent = 'Use the player controls or “Open video” to view the local file.'; }
  }
  function closeDialog() {
    dialogToken++;
    dialogVideo.pause();
    dialog.close();
  }
  $('#dialog-close').addEventListener('click', closeDialog);
  dialog.addEventListener('cancel', () => {
    dialogToken++;
    dialogVideo.pause();
  });
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const bounds = dialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) closeDialog();
  });
  dialog.addEventListener('close', () => {
    dialogToken++;
    dialogVideo.pause();
    dialogVideo.removeAttribute('src');
    dialogVideo.load();
    document.body.classList.remove('dialog-open');
    applyAudio();
  });
  $('#dialog-compare').addEventListener('click', event => {
    event.preventDefault();
    const scene = state.dialogScene;
    closeDialog();
    if (scene) { selectScene(scene, true); $(`#tab-${scene}`).focus({ preventScroll: true }); }
  });
  const codeDialog = $('#code-dialog');
  $('#code-button').addEventListener('click', () => {
    codeDialog.showModal();
    document.body.classList.add('dialog-open');
  });
  $('#code-dialog-close').addEventListener('click', () => codeDialog.close());
  codeDialog.addEventListener('close', () => {
    document.body.classList.toggle('dialog-open', dialog.open);
  });
  codeDialog.addEventListener('click', event => {
    if (event.target !== codeDialog) return;
    const bounds = codeDialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) codeDialog.close();
  });
  $('#console-enlarge').addEventListener('click', () => openDialog(consoleEntry(), `${worldConfig.name} · ${worldSource === 'proxy' ? 'Proxy' : 'Cinematic'}`, null, consoleVideo.currentTime));
  selectScene(cases[0]);

  // Routing is state driven so navigation also works inside an opaque preview.
  const hero = $('#hero-video');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let heroWanted = !reducedMotion.matches, heroVisible = false;
  function heroLabel() {
    const paused = hero.paused;
    $('#hero-motion').setAttribute('aria-label', paused ? 'Play background video' : 'Pause background video');
    $('#hero-motion').title = paused ? 'Play background video' : 'Pause background video';
    $('use', $('#hero-motion')).setAttribute('href', paused ? '#i-play' : '#i-pause');
    $('span', $('#hero-motion')).textContent = paused ? 'Play background' : 'Pause background';
  }
  function maybePlayHero() {
    if (activeView === 'home' && heroVisible && heroWanted && !document.hidden && !$$('video').some(video => video !== hero && !video.paused)) {
      hero.muted = true;
      hero.play().catch(heroLabel);
    }
  }
  ['play', 'pause'].forEach(name => hero.addEventListener(name, heroLabel));
  $('#hero-motion').addEventListener('click', () => {
    heroWanted = hero.paused;
    if (heroWanted) maybePlayHero(); else hero.pause();
    heroLabel();
  });
  new IntersectionObserver(entries => {
    heroVisible = entries[0].isIntersecting;
    if (heroVisible) maybePlayHero(); else hero.pause();
  }, { threshold: .2 }).observe($('.hero'));
  reducedMotion.addEventListener('change', event => {
    if (event.matches) { heroWanted = false; hero.pause(); }
  });
  function showView(view, options = {}) {
    const next = ['home', 'console', 'technical'].includes(view) ? view : 'home';
    if (next !== activeView) {
      overviewToken++; state.playToken++; dialogToken++;
      overviewSeeking = false; overviewScrubbing = false; overviewResumeAfterScrub = false;
      stopWorld();
      $$('video').forEach(video => video.pause());
    }
    activeView = next;
    document.body.dataset.view = next;
    $$('[data-view-panel]').forEach(panel => panel.hidden = panel.dataset.viewPanel !== next);
    $$('.site-header nav [data-route]').forEach(link => {
      if (link.dataset.route === next) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
    if (options.history !== false) {
      try { history.pushState({ view: next }, '', `#${options.anchor || next}`); } catch (_) { /* The local view is already committed. */ }
    }
    document.title = { home: 'Film World Model: Films as Observations of Executable Worlds', console: 'Interactive Console · Film World Model', technical: 'Technical Details · Film World Model' }[next];
    requestAnimationFrame(() => {
      if (options.anchor) {
        const anchor = document.getElementById(options.anchor);
        const target = next === 'technical' ? anchor?.querySelector('.section-heading') || anchor : anchor;
        target?.scrollIntoView({ behavior: 'instant', block: 'start' });
      } else window.scrollTo({ top: 0, behavior: 'instant' });
      if (options.focus) $(`#${next}-title`).focus({ preventScroll: true });
      if (next === 'console') {
        const rect = $('#world-explorer').getBoundingClientRect();
        worldVisible = rect.bottom > 0 && rect.top < innerHeight && rect.width > 0;
        if (worldVisible) {
          startWorld();
          if (!worldInitialized) { worldInitialized = true; seekWorld(worldTime); }
          requestWorldRender();
        }
      } else maybePlayHero();
    });
    $('#route-status').textContent = { home: 'Home. Film overview and comparisons with all methods.', console: 'Interactive console. Five 3D scenes from The Necklace.', technical: 'Technical details. Abstract, method, experimental setup, quantitative results, qualitative comparisons, and citation.' }[next];
  }
  $$('[data-route]').forEach(link => link.addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    showView(link.dataset.route, { anchor: link.dataset.anchor, focus: !link.dataset.anchor });
  }));
  $('[data-watch-overview]').addEventListener('click', event => {
    event.preventDefault();
    hero.pause();
    showView('home', { anchor: 'overview' });
    chapterButtons[0].click();
  });
  function readRoute() {
    const hash = location.hash;
    if (hash === '#console') showView('console', { history: false });
    else if (hash === '#technical') showView('technical', { history: false });
    else if (hash === '#analysis') showView('technical', { history: false, anchor: 'benchmark' });
    else if (['#abstract', '#method', '#setup', '#benchmark', '#qualitative', '#citation'].includes(hash)) showView('technical', { history: false, anchor: hash.slice(1) });
    else if (['#overview', '#comparisons', '#results'].includes(hash)) showView('home', { history: false, anchor: hash === '#results' ? 'comparisons' : hash.slice(1) });
    else showView('home', { history: false });
  }
  window.addEventListener('hashchange', readRoute);
  window.addEventListener('popstate', readRoute);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      overviewToken++; state.playToken++; dialogToken++;
      stopWorld();
      $$('video').forEach(video => video.pause());
    } else { requestWorldRender(); maybePlayHero(); }
  });
  window.addEventListener('pagehide', () => {
    stopWorld();
    $$('video').forEach(video => video.pause());
  });
  const copyCitation = $('#copy-citation');
  copyCitation.hidden = false;
  copyCitation.addEventListener('click', async () => {
    const citation = $('#bibtex').textContent.trim();
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard unavailable');
      await navigator.clipboard.writeText(citation);
      $('#citation-status').textContent = 'Citation copied.';
    } catch (_) {
      const range = document.createRange();
      range.selectNodeContents($('#bibtex'));
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      $('#citation-status').textContent = 'Citation selected. Press Ctrl+C or ⌘C to copy, or download the .bib file.';
    }
  });
  readRoute();
  heroLabel();
})();
