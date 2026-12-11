// Runs inside our YouTube embed (page world, so it can call the player API):
// hide the controls after HIDE_MS without mouse movement (YouTube waits ~3s+), and force the best quality.
const HIDE_MS = 1000;

// Inside the if: volume.js runs in this same page world and already has a top-level `q`, and a second
// top-level const of the same name throws and kills this whole script.
if (new URLSearchParams(location.search).has('t2y')) {
  const q = new URLSearchParams(location.search);
  // YouTube gives this embed H.264, which tops out at 1080p, even when the live also has 1440p in VP9.
  // With "Allow 1440p" on (the popup; content.js passes ?vp9=1), hide H.264 so the player takes VP9 and its
  // higher levels. Has to run at document_start, before the player checks what the browser can play.
  if (q.get('vp9') === '1') {
    const isType = MediaSource.isTypeSupported;
    MediaSource.isTypeSupported = t => !/avc1/.test(t) && isType.call(MediaSource, t);
    const mc = navigator.mediaCapabilities, info = mc.decodingInfo.bind(mc);
    mc.decodingInfo = c => /avc1/.test(c?.video?.contentType)
      ? Promise.resolve({ supported: false, smooth: false, powerEfficient: false }) : info(c);
  }
  // Embed "auto" quality settles on 720p even when 1080p is available and the player is big enough.
  // Apply once per new best level, so a quality picked by hand afterwards sticks.
  let applied;
  setInterval(() => {
    const p = document.getElementById('movie_player');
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
  // This embed only ever shows a live (background.js resolves /live), so no isLive check.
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
      // seekToLiveHead is what YouTube's own Live button does. getDuration() goes stale while paused (it stays
      // near where you paused), so seekTo(getDuration()) landed ~where you already were.
      p.seekToLiveHead ? p.seekToLiveHead() : p.seekTo(p.getDuration(), true);
      // If that didn't take, press the player's own Live badge.
      setTimeout(() => {
        const atHead = p.isAtLiveHead?.();
        console.log('[t2y] at live head after jump:', atHead);
        if (atHead === false) document.querySelector('.ytp-live-badge')?.click();
      }, 1500);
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
    if (!osd.isConnected) document.body.appendChild(osd);
    osd.textContent = `Volume ${vol}%`;
    osd.style.opacity = 1;
    clearTimeout(osdTimer);
    osdTimer = setTimeout(() => { osd.style.opacity = 0; }, 1000);
    wake();
  }, { capture: true, passive: false });
}
