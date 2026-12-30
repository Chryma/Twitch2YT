// Runs inside our Kick player at document_start (page world). Kick's embed limits itself to 720p unless it's on one
// partner site, though the stream itself is sent at the streamer's full quality. The limit is one message to Kick's
// video worker (setAutoMaxQuality); send "use the best quality" instead. If Kick renames it, the embed is just 720p again.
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
    }
    return post.call(this, msg, ...rest);
  };
}
