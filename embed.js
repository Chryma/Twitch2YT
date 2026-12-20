// Runs inside our YouTube player, full or embed (page world, so it can call the player API):
// hide the controls after HIDE_MS without mouse movement (YouTube waits ~3s+), and force the best quality.

// Set by volume.js, which runs first. No top-level consts here either (see there).
if (window.t2yOptions) {
  const q = window.t2yOptions, HIDE_MS = 1000;
  const goLive = p => {
    // Already live: a jump would only reload the player. YouTube pauses and replays the <video> itself (after the
    // startup jump, on quality switches), which "Resume from live" read as your pause and answered with a jump,
    // reloading a live stream over and over.
    console.log('[t2y] resume jump, at live head:', p.isAtLiveHead?.());
    if (p.isAtLiveHead?.()) return;
    // seekToLiveHead is what YouTube's own Live button does. getDuration() goes stale while paused (it stays
    // near where you paused), so seekTo(getDuration()) landed ~where you already were.
    p.seekToLiveHead ? p.seekToLiveHead() : p.seekTo(p.getDuration(), true);
    // If that didn't take, press the player's own Live badge.
    setTimeout(() => {
      const atHead = p.isAtLiveHead?.();
      console.log('[t2y] at live head after jump:', atHead);
      if (atHead === false) document.querySelector('.ytp-live-badge')?.click();
    }, 1500);
  };

  // YouTube's full player can open a live at 00:00 (or where you last left it) instead of at the live edge.
  // Press the player's own Live badge (what you'd press by hand) as soon as the stream has loaded; the player can
  // report "not live"/"at head" before then. Until that's settled the picture is hidden and the sound muted, so you
  // never see or hear the start: it just opens at live. Stops once you seek yourself.
  // isLive: a video link pasted into the right-click prompt may not be a live.
  // After the jump the player reloads onto a new <video> timeline whose seekable end is NOT the live edge (seen:
  // at the edge, currentTime 1474 of 3600), so after a jump only the player's own isAtLiveHead() decides, once.
  let until = 0, settle = 0, jumps = 0, done = false, mutedByUs = false, waiting = true;
  document.documentElement.classList.add('t2y-wait');
  const reveal = () => {
    if (!waiting) return;
    waiting = false;
    document.documentElement.classList.remove('t2y-wait');
    if (mutedByUs) document.getElementById('movie_player')?.unMute?.();
    console.log('[t2y] showing the stream');
  };
  setTimeout(reveal, 12000); // whatever happens, never leave it hidden
  addEventListener('keydown', e => { if (/^(Arrow(Left|Right)|Home|End|[jl0-9,.])$/.test(e.key)) { done = true; reveal(); } }, true);
  addEventListener('mousedown', e => { if (e.target.closest('.ytp-progress-bar-container')) { done = true; reveal(); } }, true);
  // The jump reloads the player; it's at live once that reload is playing.
  // Half a second on, so the first frames are drawn before it fades in.
  addEventListener('playing', () => { if (jumps && Date.now() > settle - 7000) setTimeout(reveal, 500); }, true);
  const check = setInterval(() => {
    const p = document.getElementById('movie_player'), v = p?.querySelector('video');
    if (done) { reveal(); return clearInterval(check); }
    if (waiting && !mutedByUs && p?.isMuted && !p.isMuted()) { p.mute(); mutedByUs = true; }
    if (!v?.seekable.length || v.paused || !p.getVideoData || p.classList.contains('ad-showing')) return;
    until ||= Date.now() + 30000;
    if (Date.now() > until || jumps >= 2) { done = true; return; }
    if (Date.now() < settle) return;
    if (!p.getVideoData().isLive) { if (v.currentTime > 2) done = true; return; } // a plain video: nothing to do
    const behind = jumps ? p.isAtLiveHead?.() === false : v.seekable.end(v.seekable.length - 1) - v.currentTime > 60;
    if (!behind) { done = true; return; }
    console.log('[t2y] not at live, jump', ++jumps);
    const badge = document.querySelector('.ytp-live-badge');
    badge ? badge.click() : p.seekToLiveHead?.();
    settle = Date.now() + 8000;
    until += 8000;
  }, 250);

  // Embed "auto" quality settles on 720p even when 1080p is available and the player is big enough.
  // Apply once per new best level, so a quality picked by hand afterwards sticks.
  let applied;
  setInterval(() => {
    const p = document.getElementById('movie_player');
    if (p?.classList.contains('ad-showing')) return; // during an ad the player ignores the setting
    const best = p?.getAvailableQualityLevels?.()[0];
    if (best && best !== 'auto' && best !== applied) { p.setPlaybackQualityRange(best, best); applied = best; }
  }, 2000);

  document.documentElement.appendChild(document.createElement('style')).textContent =
    'html.t2y-idle :is(ytm-custom-control,.ytp-chrome-bottom,.ytp-chrome-top,.ytp-gradient-bottom,.ytp-gradient-top)' +
    '{opacity:0!important;transition:opacity .2s}html.t2y-idle *{cursor:none!important}' +
    // While it settles at live (see above), the whole player is hidden behind a spinner, so the start and the
    // reload never show; then it fades in.
    '#movie_player{transition:opacity .4s}html.t2y-wait #movie_player{opacity:0!important;transition:none}' +
    'html.t2y-wait::after{content:"";position:fixed;top:50%;left:50%;width:40px;height:40px;margin:-20px 0 0 -20px;' +
    'border:3px solid rgba(255,255,255,.2);border-top-color:#fff;border-radius:50%;animation:t2y-spin .8s linear infinite;' +
    'z-index:2147483647}@keyframes t2y-spin{to{transform:rotate(360deg)}}';
  const root = document.documentElement;
  let timer;
  const wake = () => {
    root.classList.remove('t2y-idle');
    clearTimeout(timer);
    timer = setTimeout(() => { if (!document.querySelector('video')?.paused) root.classList.add('t2y-idle'); }, HIDE_MS);
  };
  addEventListener('mousemove', wake, true);
  addEventListener('mousedown', wake, true);
  addEventListener('pause', wake, true);
  root.addEventListener('mouseleave', () => { clearTimeout(timer); root.classList.add('t2y-idle'); });

  // With "Resume from live" on (the popup; content.js passes it as ?live=1), pause then play on a live stream jumps
  // back to live. Only if you resume where you paused: scrubbing to another spot (while paused) keeps that spot.
  // Not a 'seeked' check: YouTube re-seeks to the paused spot itself when resuming after a long pause.
  // This player only ever shows a live (background.js resolves /live), so no isLive check.
  console.log('[t2y] resume from live:', q.get('live') === '1');
  if (q.get('live') === '1') {
    // Only a real pause counts. Seeking back while playing makes YouTube pause/play the <video> itself for a
    // moment, which looked like "paused and resumed in place" and yanked you back to live. So skip pauses that
    // come with a seek, and pauses held under a second.
    let pausedAt = null, pausedTime = 0, seekTime = 0;
    addEventListener('seeking', () => { seekTime = Date.now(); }, true);
    addEventListener('pause', e => {
      const fromSeek = e.target.seeking || Date.now() - seekTime < 1000;
      console.log('[t2y] paused at', e.target.currentTime, fromSeek ? '(from a seek, ignored)' : '');
      if (fromSeek) return; // ignore, don't clear: YouTube's own re-seek on a long-pause resume lands here too
      // While the startup jump above is still working, the player reloading at the live edge pauses and replays the
      // <video> near the start, which looked like "paused and resumed in place" and fired a second and third jump.
      if (!done) return;
      pausedAt = e.target.currentTime;
      pausedTime = Date.now();
    }, true);
    addEventListener('playing', e => { // not 'play': YouTube ignores a seek that early
      if (pausedAt === null) return;
      const p = document.getElementById('movie_player');
      const resumedInPlace = Math.abs(e.target.currentTime - pausedAt) < 3;
      const held = Date.now() - pausedTime;
      console.log('[t2y] resumed', { pausedAt, now: e.target.currentTime, resumedInPlace, held });
      pausedAt = null;
      if (!resumedInPlace || held < 1000) return;
      goLive(p);
    }, true);
  }

  // Scroll over the player to change volume, like the Twitch scroll-volume extension (it can't see into our frame).
  const osd = document.createElement('div');
  osd.style.cssText = 'position:fixed;top:16px;left:50%;transform:translateX(-50%);z-index:2147483647;' +
    'padding:6px 14px;border-radius:6px;background:rgba(0,0,0,.7);color:#fff;font:600 18px sans-serif;' +
    'pointer-events:none;opacity:0;transition:opacity .3s';
  let osdTimer;
  addEventListener('wheel', e => {
    const p = document.getElementById('movie_player');
    if (!p?.setVolume) return;
    e.preventDefault();
    const vol = Math.max(0, Math.min(100, p.getVolume() + (e.deltaY < 0 ? 2 : -2)));
    p.unMute();
    p.setVolume(vol);
    if (!osd.isConnected) p.appendChild(osd); // in the player: watch.js hides everything outside it
    osd.textContent = `Volume ${vol}%`;
    osd.style.opacity = 1;
    clearTimeout(osdTimer);
    osdTimer = setTimeout(() => { osd.style.opacity = 0; }, 1000);
    wake();
  }, { capture: true, passive: false });
}
