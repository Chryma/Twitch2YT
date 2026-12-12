// Runs inside the YouTube watch page when content.js frames it on Twitch (page world, document_start): strips the page
// down to just the player. The real page plays up to 1440p; YouTube's embed player stops at 1080p.
if (window !== top && location.ancestorOrigins?.[0] === 'https://www.twitch.tv') {
  document.documentElement.appendChild(document.createElement('style')).textContent = `
    html,body{overflow:hidden!important;background:#000!important}
    body{visibility:hidden!important}
    #movie_player{visibility:visible!important;position:fixed!important;inset:0!important;width:100vw!important;height:100vh!important;z-index:9999!important;border-radius:0!important}
    #masthead-container,#guide,ytd-mini-guide-renderer,#secondary,#below,#comments,#chat-container{display:none!important}
    .ytp-size-button,.ytp-miniplayer-button,.ytp-autonav-toggle,.ytp-next-button,.ytp-prev-button{display:none!important}`;

  // When the stream ends the watch page would move on to a suggested video, so it never gets to hear about the end.
  // (Ads end on the same <video>; those it does need to know about.)
  addEventListener('ended', e => {
    if (e.target.closest?.('#movie_player') && !e.target.closest('.ad-showing')) e.stopImmediatePropagation();
  }, true);

  setInterval(() => {
    document.getElementById('chatframe')?.remove(); // YouTube's own live chat: hidden, but it would keep running
    // The player sizes its picture from its box; have it look again when that changes.
    const p = document.getElementById('movie_player'), size = innerWidth + 'x' + innerHeight;
    if (p && p.dataset.t2ySize !== size) { p.dataset.t2ySize = size; dispatchEvent(new Event('resize')); }
  }, 1000);
}
