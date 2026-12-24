'use strict';

(() => {
  const byId = id => document.getElementById(id);
  const pageData = byId('page-data');
  if (!pageData) return;

  const { ui, films } = JSON.parse(pageData.textContent);
  const notice = byId('notices');
  const shells = byId('shells');
  const plank = byId('plank');
  const counter = byId('counter');
  const progress = document.querySelector('.sample progress');
  const songs = Array.from(document.querySelectorAll('.song'), button => ({
    button,
    label: button.querySelector('span'),
    top: Boolean(button.closest('.top-actions'))
  }));
  let noticeTimer;
  let sound = null;

  function inform(message) {
    clearTimeout(noticeTimer);
    notice.textContent = message;
    notice.hidden = false;
    noticeTimer = setTimeout(() => { notice.hidden = true; }, 3500);
  }

  function clock(seconds) {
    const whole = Math.max(0, Math.floor(seconds));
    const minutes = String(Math.floor(whole / 60)).padStart(2, '0');
    return minutes + ':' + String(whole % 60).padStart(2, '0');
  }

  function syncMusic() {
    const on = sound?.audio === shells;
    const seconds = Math.min(progress.max, shells.currentTime);
    progress.value = seconds;
    counter.textContent = clock(seconds) + ' / ' + clock(progress.max);
    for (const { button, label, top } of songs) {
      const action = on ? ui.pause : shells.ended ? ui.replay : seconds > 0.05 ? ui.resume : ui.listen;
      button.setAttribute('aria-pressed', String(on));
      button.setAttribute('aria-label', action + ' · ' + ui.songTitle);
      label.textContent = top ? (on ? ui.navPause : ui.navPlay) : action;
    }
  }

  function stopSound() {
    if (!sound) return;
    const { audio } = sound;
    sound = null;
    audio.pause();
    syncMusic();
  }

  function soundFailed(request) {
    if (sound !== request) return;
    stopSound();
    inform(request.message);
  }

  async function playSound(audio, message, rewind = false) {
    stopSound();
    const request = { audio, message };
    sound = request;
    try {
      if (audio.error) audio.load();
      if (rewind || audio.ended) audio.currentTime = 0;
      syncMusic();
      await audio.play();
    } catch {
      soundFailed(request);
    }
  }

  for (const audio of [shells, plank]) {
    // A headset key or system media control can also pause the element.
    audio.addEventListener('pause', () => {
      if (audio.paused && sound?.audio === audio && !audio.error) stopSound();
    });
    audio.addEventListener('ended', () => {
      if (sound?.audio === audio && audio.ended) stopSound();
    });
    audio.addEventListener('error', () => {
      if (sound?.audio === audio && audio.error) soundFailed(sound);
    });
  }

  shells.addEventListener('timeupdate', syncMusic);
  for (const { button } of songs) {
    button.addEventListener('click', () => {
      if (sound?.audio === shells) stopSound();
      else void playSound(shells, ui.soundError);
    });
  }
  syncMusic();

  const tap = byId('tap');
  const tapLabel = tap.querySelector('span');
  const knock = tap.closest('.knock');
  const outside = knock.querySelector('.outside');
  const inside = knock.querySelector('.inside');
  const word = byId('word');
  const sentence = word.querySelector('span');
  const call = word.querySelector('strong');
  let knockTimer;

  function setKnockText(text, number = '') {
    sentence.textContent = text;
    call.textContent = number;
  }

  function setKnockSide(answered) {
    knock.classList.toggle('answered', answered);
    outside.setAttribute('aria-hidden', String(answered));
    inside.setAttribute('aria-hidden', String(!answered));
  }

  function setTapLabel(text, pending = false) {
    tap.setAttribute('aria-disabled', String(pending));
    tap.setAttribute('aria-label', text);
    tapLabel.textContent = text;
  }

  setKnockText(ui.knockGuide);
  setKnockSide(false);
  setTapLabel(ui.knockStart);
  tap.addEventListener('click', () => {
    if (tap.getAttribute('aria-disabled') === 'true') return;
    setKnockSide(false);
    setKnockText(ui.knockAsk);
    setTapLabel(ui.knockWait, true);
    void playSound(plank, ui.tapError, true);
    knockTimer = setTimeout(() => {
      setKnockSide(true);
      setKnockText(ui.knockReply);
      knockTimer = setTimeout(finishKnock, 950);
    }, 970);
  });

  function finishKnock() {
    if (tap.getAttribute('aria-disabled') !== 'true') return;
    clearTimeout(knockTimer);
    setKnockSide(true);
    setKnockText(ui.knockCall, ui.knockNumber);
    setTapLabel(ui.knockAgain);
  }

  const cinema = byId('cinema');
  const player = cinema.querySelector('video');
  const title = byId('filmname');
  const dismiss = byId('stop');
  const captionToggle = byId('cc');
  const subtitle = byId('subtitle');
  const transcript = byId('transcript');
  const lines = byId('lines');
  const edition = cinema.querySelector('.tech');
  const replay = byId('tide-replay');
  const fallback = cinema.querySelector('.vid-error');
  const direct = byId('altvideo');
  const retry = byId('retry');
  const waiting = byId('waiting');

  let current = null;
  let waitingTimer;
  let textTrack;
  let pointerStartedOnBackdrop = false;
  let webkitFullscreen = false;

  function waitingNow() {
    clearTimeout(waitingTimer);
    if (!current?.playBlocked) waiting.hidden = true;
  }

  function scheduleWaiting() {
    clearTimeout(waitingTimer);
    if (!current || !fallback.hidden || !waiting.hidden) return;
    waitingTimer = setTimeout(() => {
      if (!current || !fallback.hidden) return;
      waiting.textContent = ui.waiting;
      waiting.hidden = false;
    }, 650);
  }

  function updateCaption() {
    if (!current) return;
    const position = current.seek ?? player.currentTime;
    // A quantized clock can report a timestamp just short of the requested cue.
    const cues = current.film.cues;
    let text = '';
    for (let i = cues.length - 1; i >= 0; --i) {
      if (cues[i][0] <= position + 0.002) {
        text = cues[i][1];
        if (current.cue !== i) {
          lines.querySelector('[aria-current]')?.removeAttribute('aria-current');
          lines.children[i]?.firstElementChild.setAttribute('aria-current', 'time');
          current.cue = i;
        }
        break;
      }
    }
    if (subtitle.textContent !== text) subtitle.textContent = text;
  }

  function toggleCaptionMode() {
    const on = captionToggle.getAttribute('aria-pressed') === 'true';
    const fullElement = document.fullscreenElement ?? document.webkitFullscreenElement;
    const fullscreen = fullElement === player || webkitFullscreen || player.webkitPresentationMode === 'fullscreen';
    const nativeCaptions = fullscreen && Boolean(textTrack?.cues?.length);
    subtitle.style.visibility = on && !nativeCaptions ? 'visible' : 'hidden';
    subtitle.setAttribute('aria-hidden', String(!on || nativeCaptions));
    if (textTrack) textTrack.mode = on && nativeCaptions ? 'showing' : 'hidden';
  }

  function setNativeCues(film) {
    const Cue = window.VTTCue ?? window.WebKitVTTCue;
    if (!Cue || typeof player.addTextTrack !== 'function') return;

    // Reuse the track so switching films never leaves empty tracks in the native menu.
    try {
      textTrack ??= player.addTextTrack('captions', ui.cc, document.documentElement.lang);
      textTrack.mode = 'hidden';
      const previous = Array.from(textTrack.cues ?? []);
      for (const cue of previous) textTrack.removeCue(cue);

      film?.cues.forEach(([start, text], index) => {
        const end = film.cues[index + 1]?.[0] ?? film.duration;
        textTrack.addCue(new Cue(start, end, text));
      });
    } catch {
      if (textTrack) textTrack.mode = 'disabled';
      textTrack = undefined;
    }
  }

  function applySeek() {
    if (!current || current.seek === null || player.readyState < 1) return;
    player.currentTime = current.seek;
    current.seek = null;
  }

  function fillTranscript(film) {
    const items = film.cues.map(([time, text]) => {
      const item = document.createElement('li');
      const button = document.createElement('button');
      const mark = document.createElement('time');
      const words = document.createElement('span');
      mark.dateTime = 'PT' + time + 'S';
      mark.textContent = clock(time);
      words.textContent = text;
      button.type = 'button';
      button.append(mark, words);
      button.addEventListener('click', () => {
        if (current?.film !== film) return;
        // A different shot must not retain the opener's color, even on retry.
        if (current.frame !== null) {
          current.frame = time;
          title.textContent = film.name + ' · ' + film.title;
        }
        current.seek = time;
        applySeek();
        updateCaption();
        // When a long transcript hides the picture, take the viewer to the frame
        // they picked. Do not force playback or close the transcript.
        if (fallback.hidden && player.readyState > 0) {
          const target = player.controls ? player : replay.querySelector('button');
          target.focus({ preventScroll: true });
          cinema.scrollTop = 0;
        }
      });
      item.append(button);
      return item;
    });
    lines.replaceChildren(...items);
  }

  function filmFailed() {
    current.playBlocked = false;
    replay.hidden = true;
    waitingNow();
    fallback.hidden = false;
  }

  async function openSource() {
    const attempt = {};
    current.playAttempt = attempt;
    current.playBlocked = false;
    waitingNow();
    fallback.hidden = true;
    const freeze = current.frame !== null;
    // On a slow network a user can request playback before a frame is available.
    replay.hidden = current.film !== films.tide;
    current.seek = current.frame;
    player.preload = freeze ? 'auto' : 'metadata';
    player.src = current.url;
    player.load();
    scheduleWaiting();
    if (freeze) return;
    await playCurrent(attempt);
  }

  async function playCurrent(attempt) {
    try {
      await player.play();
    } catch (error) {
      if (current?.playAttempt !== attempt || error.name === 'AbortError') return;
      if (error.name === 'NotAllowedError') {
        waitingNow();
        current.playBlocked = true;
        waiting.textContent = ui.loadingDenied;
        waiting.hidden = false;
      } else {
        filmFailed();
      }
    }
  }

  function clearCinema() {
    if (!current) return;
    const opener = current.opener;
    current = null;
    webkitFullscreen = false;
    waitingNow();
    player.pause();
    player.playbackRate = 1;
    player.controls = true;
    replay.hidden = true;
    player.removeAttribute('src');
    player.removeAttribute('poster');
    player.preload = 'none';
    player.load();
    setNativeCues(null);
    subtitle.textContent = '';
    lines.replaceChildren();
    fallback.hidden = true;
    if (cinema.open) cinema.close();
    opener.focus({ preventScroll: true });
  }

  for (const button of replay.querySelectorAll('button')) {
    button.addEventListener('click', () => {
      if (!current || replay.hidden) return;
      const attempt = {};
      current.playAttempt = attempt;
      current.playBlocked = false;
      current.frame = null;
      title.textContent = current.film.name + ' · ' + current.film.title;
      player.controls = true;
      current.seek = 0;
      player.playbackRate = Number(button.dataset.tideSpeed);
      applySeek();
      updateCaption();
      cinema.scrollTop = 0;
      void playCurrent(attempt);
    });
  }

  function isBackdrop(event) {
    if (event.target !== cinema) return false;
    const box = cinema.getBoundingClientRect();
    return event.clientX < box.left || event.clientX > box.right ||
      event.clientY < box.top || event.clientY > box.bottom;
  }

  captionToggle.addEventListener('click', () => {
    const on = captionToggle.getAttribute('aria-pressed') !== 'true';
    captionToggle.setAttribute('aria-pressed', String(on));
    toggleCaptionMode();
  });

  for (const event of ['timeupdate', 'seeking', 'seeked', 'ended']) {
    player.addEventListener(event, updateCaption);
  }
  player.addEventListener('loadedmetadata', () => {
    waitingNow();
    applySeek();
    updateCaption();
    if (current?.frame != null && player.readyState < 2) scheduleWaiting();
  });
  for (const event of ['loadeddata', 'playing', 'canplay', 'seeked']) {
    player.addEventListener(event, waitingNow);
  }
  for (const event of ['loadstart', 'waiting', 'stalled']) {
    player.addEventListener(event, scheduleWaiting);
  }
  player.addEventListener('play', () => {
    if (!current || player.paused) return;
    if (current.frame !== null) {
      title.textContent = current.film.name + ' · ' + current.film.title;
      player.controls = true;
    }
    current.frame = null;
    current.playBlocked = false;
    waitingNow();
  });
  player.addEventListener('error', () => {
    if (current && player.error) filmFailed();
  });

  document.addEventListener('fullscreenchange', toggleCaptionMode);
  document.addEventListener('webkitfullscreenchange', toggleCaptionMode);
  player.addEventListener('webkitpresentationmodechanged', toggleCaptionMode);
  player.addEventListener('webkitbeginfullscreen', () => {
    webkitFullscreen = true;
    toggleCaptionMode();
  });
  player.addEventListener('webkitendfullscreen', () => {
    webkitFullscreen = false;
    toggleCaptionMode();
  });

  retry.addEventListener('click', () => {
    if (!current) return;
    player.focus({ preventScroll: true });
    void openSource();
  });

  for (const link of document.querySelectorAll('a[data-movie]')) {
    link.addEventListener('click', event => {
      const id = link.dataset.movie;
      const film = films[id];
      if (!film || !link.hasAttribute('href') || typeof cinema.showModal !== 'function' ||
          event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.shiftKey ||
          event.metaKey || event.altKey || cinema.open) return;

      // Seek to the middle of a real 60 Hz frame. No new file or autoplay.
      const frame = id === 'tide' && link.hasAttribute('data-tide-frame')
        ? (Number(link.dataset.tideFrame) + .5) / 60 : null;
      current = { film, url: link.href, opener: link, frame, seek:frame };
      player.controls = frame === null;
      title.textContent = film.name + ' · ' + (frame === null ? film.title : link.textContent.trim());
      player.setAttribute('aria-label', film.name);
      edition.textContent = id === 'tide' ? ui.tideRecording :
        id === 'upstream' ? ui.conceptRecording : ui.recording;
      replay.hidden = true;
      transcript.open = false;
      fillTranscript(film);
      try {
        cinema.showModal();
      } catch {
        player.controls = true;
        current = null;
        return;
      }

      event.preventDefault();
      stopSound();
      finishKnock();
      if (frame === null) player.poster = new URL(film.poster + '.webp', link.href).href;
      else player.removeAttribute('poster');
      direct.href = link.href;
      setNativeCues(film);
      toggleCaptionMode();
      updateCaption();
      void openSource();
      cinema.scrollTop = 0;
      dismiss.focus({ preventScroll: true });
    });
  }

  dismiss.addEventListener('click', clearCinema);
  cinema.addEventListener('pointerdown', event => { pointerStartedOnBackdrop = isBackdrop(event); });
  cinema.addEventListener('click', event => {
    if (pointerStartedOnBackdrop && isBackdrop(event)) clearCinema();
    pointerStartedOnBackdrop = false;
  });
  cinema.addEventListener('cancel', event => {
    event.preventDefault();
    clearCinema();
  });
  cinema.addEventListener('close', () => {
    if (!cinema.open) clearCinema();
  });

  function suspendMedia() {
    stopSound();
    finishKnock();
    if (current) current.playAttempt = null;
    player.pause();
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) suspendMedia();
  });
  window.addEventListener('pagehide', suspendMedia);
})();
