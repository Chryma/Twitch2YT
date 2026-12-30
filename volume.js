// Runs inside our YouTube or Kick player at document_start (page world, for the player API).
// The YouTube embed autoplays at 100% until YouTube or Enhancer for YouTube applies a saved level a moment later,
// and Kick's always starts at 60%. Both share one saved volume.
// content.js passes your last Twitch2YT volume in the URL and the frame's name (vol=); until you touch the player nothing can go
// louder than that, and once you do, whatever you set is sent back up to be saved.
// Also loads on ordinary YouTube watch pages, so nothing here may be a top-level const: that would be a page global there.
if ((location.search + window.name).includes('&t2y')) {
  const q = new URLSearchParams(location.search.includes('&t2y') ? location.search : window.name);
  window.t2yOptions = q; // for embed.js
  // YouTube: hide the whole player behind a spinner from the very start, until embed.js has it at live. embed.js
  // runs later (document_idle), by which time the player had already shown the stream's start for a moment.
  if (location.hostname === 'www.youtube.com') {
    // Inside Twitch, YouTube's theme cookie can't be saved (third-party), so the server renders the light theme;
    // then the page sees a dark device theme and reloads itself to switch (onDarkModeToggledAction), loading the
    // stream twice. Report a light device theme so it never reloads. The page is hidden anyway; the player's
    // controls look the same in either theme.
    const mm = matchMedia;
    window.matchMedia = function (query) {
      return mm.call(this, String(query).replace(/prefers-color-scheme:\s*dark/, 'prefers-color-scheme: light-never'));
    };
    document.documentElement.classList.add('t2y-wait');
    document.documentElement.appendChild(document.createElement('style')).textContent =
      '#movie_player{transition:opacity .4s}html.t2y-wait #movie_player{opacity:0!important;transition:none}' +
      'html.t2y-wait{background:#000!important}' +
      'html.t2y-wait::after{content:"";position:fixed;top:50%;left:50%;width:40px;height:40px;margin:-20px 0 0 -20px;' +
      'border:3px solid rgba(255,255,255,.2);border-top-color:#fff;border-radius:50%;animation:t2y-spin .8s linear infinite;' +
      'z-index:2147483647}@keyframes t2y-spin{to{transform:rotate(360deg)}}';
  }
  // Tell content.js once this page has painted (black, with our spinner on YouTube), so it can show the frame.
  requestAnimationFrame(() => requestAnimationFrame(() => parent.postMessage('t2y:painted', 'https://www.twitch.tv')));
  // The "Volume 34%" label while scrolling, for embed.js and kick.js.
  const osd = document.createElement('div');
  osd.style.cssText = 'position:fixed;top:16px;left:50%;transform:translateX(-50%);z-index:2147483647;' +
    'padding:6px 14px;border-radius:6px;background:rgba(0,0,0,.7);color:#fff;font:600 18px sans-serif;' +
    'pointer-events:none;opacity:0;transition:opacity .3s';
  let osdTimer;
  window.t2yShowVolume = (player, vol) => {
    if (!osd.isConnected) player.appendChild(osd);
    osd.textContent = `Volume ${vol}%`;
    osd.style.opacity = 1;
    clearTimeout(osdTimer);
    osdTimer = setTimeout(() => { osd.style.opacity = 0; }, 1000);
  };

  const saved = +(q.get('vol') ?? 10);
  let touched = false;
  for (const t of ['wheel', 'mousedown', 'keydown']) addEventListener(t, () => { touched = true; }, true);

  // Clamp at the element itself: an event handler runs a few ms after the volume changed, long enough to hear.
  const vol = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'volume');
  Object.defineProperty(HTMLMediaElement.prototype, 'volume', {
    // Silent while the YouTube player is still hidden and settling at live (t2y-wait, see below and embed.js): muting
    // through the player API came too late (embed.js runs at document_idle) and let bits of the start's sound through.
    ...vol, set(v) {
      vol.set.call(this, document.documentElement.classList.contains('t2y-wait') ? 0 : touched ? v : Math.min(v, saved / 100));
    },
  });

  for (const t of ['loadstart', 'play', 'volumechange']) addEventListener(t, e => {
    if (!(e.target instanceof HTMLMediaElement)) return;
    const p = document.getElementById('movie_player'); // YouTube's player; Kick has none, its <video> is the volume
    if (touched) {
      // Kick sets the <video> to 0 while muted: that's not a level to come back to next time.
      if (t === 'volumechange' && (p || !e.target.muted)) parent.postMessage({ t2yVol: p?.getVolume ? p.getVolume() : Math.round(e.target.volume * 100) }, 'https://www.twitch.tv');
      return;
    }
    e.target.volume = e.target.volume; // a new <video> starts at 1.0 without going through the setter
    if (p?.setVolume && p.getVolume() !== saved) p.setVolume(saved); // keep the player's own slider in step
  }, true);
}
