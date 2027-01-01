// Runs inside our Kick player at document_start (page world): best quality, scroll volume, click to pause, controls that hide at once.
// Quality: Kick's embed limits itself to 720p unless it's on one partner site, though the stream itself is sent at the
// streamer's full quality. The limit is one message to Kick's video worker (setAutoMaxQuality); send "use the best quality"
// instead. If Kick renames it, the embed is just 720p again.
if ((location.search + window.name).includes('&t2y')) {
  const post = Worker.prototype.postMessage, qualities = new WeakMap(), dropped = new Set();
  Worker.prototype.postMessage = function (msg, ...rest) {
    if (!qualities.has(this)) {
      qualities.set(this, null);
      this.addEventListener('message', e => {
        if (e.data?.arg?.key === 'qualities' && Array.isArray(e.data.arg.value)) qualities.set(this, e.data.arg.value);
      });
    }
    if (msg?.funcName === 'removeQuality') dropped.add(msg.args[0]?.group); // the browser can't play this one
    if (msg?.funcName === 'setAutoMaxQuality') {
      const top = qualities.get(this)?.filter(q => !dropped.has(q.group)).sort((a, b) => b.bitrate - a.bitrate)[0];
      if (top) msg = { ...msg, funcName: 'setQuality', args: [top, false] };
      console.log('[t2y] kick quality:', top?.name);
      setTimeout(syncVolume); // sent once, when the player is ready; before that Kick would put its 60% back
    }
    return post.call(this, msg, ...rest);
  };

  // Set the volume through Kick's own handler (found on its slider's React components), so its slider moves too and its
  // player doesn't put an old level back later. If Kick renames that, set it on the <video>.
  const setVolume = (v, vol) => {
    const slider = document.querySelector('[role="slider"]');
    let node = slider?.[Object.keys(slider).find(k => k.startsWith('__reactFiber$'))];
    while (node && !node.memoizedProps?.onVolumeChange) node = node.return;
    node ? node.memoizedProps.onVolumeChange([vol]) : v.volume = vol / 100;
  };
  // Kick starts at 60% and volume.js holds the sound at your saved level: tell Kick, so its slider shows that level.
  let touched = false;
  for (const t of ['wheel', 'mousedown', 'keydown']) addEventListener(t, () => { touched = true; }, true);
  const syncVolume = () => {
    const v = document.querySelector('video');
    if (v && !touched) setVolume(v, +(window.t2yOptions.get('vol') ?? 10));
  };

  // Scroll over the player to change volume, like the YouTube player (embed.js).
  let level, scrolled = 0, unmuted = 0; // unmuted: the last level heard, as Kick sets the <video> to 0 while muted
  addEventListener('volumechange', e => { if (!e.target.muted && e.target.volume) unmuted = e.target.volume; }, true);
  addEventListener('wheel', e => {
    const v = document.querySelector('video');
    if (!v) return;
    e.preventDefault();
    // Kick applies a change a moment later, so count from our own number during a scroll.
    if (Date.now() - scrolled > 500) level = Math.round((v.muted ? unmuted : v.volume) * 100);
    scrolled = Date.now();
    level = Math.max(0, Math.min(100, level + (e.deltaY < 0 ? 2 : -2)));
    v.muted = false;
    setVolume(v, level);
    window.t2yShowVolume(v.parentElement, level); // the part Kick makes fullscreen
  }, { capture: true, passive: false });

  // Click the picture to pause or play, like YouTube and Twitch: press Kick's own button, so its icon follows.
  const control = e => e.target.closest?.('a, button, [role="slider"]');
  let pressed; // a volume drag let go over the picture is not a click on it
  addEventListener('pointerdown', e => { pressed = control(e); }, true);
  addEventListener('click', e => {
    const v = document.querySelector('video');
    if (!v || pressed || control(e)) return;
    const button = document.querySelector('[data-ds-icon="Pause"], [data-ds-icon="Play"]')?.closest('button');
    button ? button.click() : v.paused ? v.play() : v.pause();
  }, true);

  // Kick keeps its controls up for a second after the mouse leaves, then fades them. Hide them at once.
  const root = document.documentElement;
  root.appendChild(document.createElement('style')).textContent =
    'html.t2y-away .z-controls{opacity:0!important;transition:none!important}';
  root.addEventListener('mouseleave', () => root.classList.add('t2y-away'));
  addEventListener('mousemove', () => root.classList.remove('t2y-away'), true);
}
