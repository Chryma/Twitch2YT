// Runs inside our YouTube player, full or embed (page world, so it can call the player API):
// hide the controls after HIDE_MS without mouse movement (YouTube waits ~3s+), and force the best quality.

// Set by volume.js, which runs first. No top-level consts here either (see there).
if (window.t2yOptions) {
  const q = window.t2yOptions, HIDE_MS = 1000;
  const goLive = p => {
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
  // For the first 30s after the stream loads, send it to live whenever it's well behind. The old version gave up for
  // good on the first "not live"/"at head" reading, which the player can report before it has loaded the stream.
  // Stops early once you seek yourself (seek bar or seek keys): then the spot is your choice.
  // isLive: a video link pasted into the right-click prompt may not be a live.
  let until = 0, settle = 0, done = false;
  // Trace of what the <video> does at startup, for the console (filter "[t2y]").
  for (const t of ['loadstart', 'emptied', 'seeking', 'playing']) addEventListener(t, e => {
    const v = e.target;
    if (!done && v instanceof HTMLVideoElement) console.log('[t2y]', t, Math.round(v.currentTime), 'edge', v.seekable.length ? Math.round(v.seekable.end(v.seekable.length - 1)) : '-');
  }, true);
  addEventListener('keydown', e => { if (/^(Arrow(Left|Right)|Home|End|[jl0-9,.])$/.test(e.key)) done = true; }, true);
  addEventListener('mousedown', e => { if (e.target.closest('.ytp-progress-bar-container')) done = true; }, true);
  setInterval(() => {
    const p = document.getElementById('movie_player'), v = p?.querySelector('video');
    if (done || !v?.seekable.length || v.paused || !p.getVideoData || p.classList.contains('ad-showing')) return;
    until ||= Date.now() + 30000;
    if (Date.now() > until) { done = true; return; }
    if (Date.now() < settle) return;
    const behind = v.seekable.end(v.seekable.length - 1) - v.currentTime;
    if (behind <= 60 || !p.getVideoData().isLive) return;
    // One jump, then give the player time to reload at the edge. goLive's seek plus its follow-up badge click, every
    // 2s, made the player reload two or three times (still at the start in between) before it caught up.
    // The Live badge is what you'd press by hand, and it works first time here.
    const badge = document.querySelector('.ytp-live-badge');
    console.log('[t2y] start is', Math.round(behind), 's behind live, jumping');
    badge ? badge.click() : p.seekToLiveHead?.();
    settle = Date.now() + 8000;
    until += 8000;
  }, 2000);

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
    '{opacity:0!important;transition:opacity .2s}html.t2y-idle *{cursor:none!important}';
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
