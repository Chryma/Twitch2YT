// Runs inside our YouTube or Kick player at document_start (page world, for the player API).
// The YouTube embed autoplays at 100% until YouTube or Enhancer for YouTube applies a saved level a moment later,
// and Kick's always starts at 60%. Both share one saved volume.
// content.js passes your last Twitch2YT volume in the URL and the frame's name (vol=); until you touch the player nothing can go
// louder than that, and once you do, whatever you set is sent back up to be saved.
// Also loads on ordinary YouTube watch pages, so nothing here may be a top-level const: that would be a page global there.
if ((location.search + window.name).includes('&t2y')) {
  const q = new URLSearchParams(location.search.includes('&t2y') ? location.search : window.name);
  window.t2yOptions = q; // for embed.js
  const saved = +(q.get('vol') ?? 10);
  let touched = false;
  for (const t of ['wheel', 'mousedown', 'keydown']) addEventListener(t, () => { touched = true; }, true);

  // Clamp at the element itself: an event handler runs a few ms after the volume changed, long enough to hear.
  const vol = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'volume');
  Object.defineProperty(HTMLMediaElement.prototype, 'volume', {
    ...vol, set(v) { vol.set.call(this, touched ? v : Math.min(v, saved / 100)); },
  });

  for (const t of ['loadstart', 'play', 'volumechange']) addEventListener(t, e => {
    if (!(e.target instanceof HTMLMediaElement)) return;
    const p = document.getElementById('movie_player'); // YouTube's player; Kick has none, its <video> is the volume
    if (touched) {
      if (t === 'volumechange') parent.postMessage({ t2yVol: p?.getVolume ? p.getVolume() : Math.round(e.target.volume * 100) }, 'https://www.twitch.tv');
      return;
    }
    e.target.volume = e.target.volume; // a new <video> starts at 1.0 without going through the setter
    if (p?.setVolume && p.getVolume() !== saved) p.setVolume(saved); // keep the player's own slider in step
  }, true);
}
