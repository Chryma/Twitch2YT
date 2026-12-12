// Runs on YouTube's own watch page (page world) when content.js sent us there with #t2y=<twitch channel>&live=<0|1>:
// puts the channel's Twitch chat where YouTube's chat is, and a "Switch to Twitch" button in the top bar.
// The embed stops at 1080p H.264; the real page also gets 1440p.
(() => {
  const RE = /^#t2y=(\w+)&live=([01])$/;
  const video = () => location.pathname === '/watch' && new URLSearchParams(location.search).get('v');
  const vid = video(), key = 't2y:' + vid;
  if (RE.test(location.hash)) sessionStorage.setItem(key, location.hash); // YouTube may drop the hash; a reload keeps the chat
  const [, ch, live] = (sessionStorage.getItem(key) || '').match(RE) || [];
  if (!vid || !ch) return;

  // YouTube swaps videos without a page load, so everything here stops once you move on to another one.
  const on = () => video() === vid;
  window.t2yWatch = { on, live: live === '1' }; // for embed.js

  document.documentElement.appendChild(document.createElement('style')).textContent = `
    ytd-live-chat-frame:has(>#t2y-chat)>:not(#t2y-chat){display:none!important}
    #t2y-chat{display:block;width:100%;height:100%;border:0}
    ytd-live-chat-frame[collapsed]>#t2y-chat{display:none}
    ytd-live-chat-frame[collapsed]:has(>#t2y-chat)>:not(#t2y-chat,iframe){display:revert!important}
    #secondary-inner>#t2y-chat{height:calc(100vh - 100px);margin-bottom:16px;border-radius:12px}
    #t2y-back{height:36px;margin-right:8px;padding:0 16px;border:0;border-radius:18px;background:#9146ff;color:#fff;
      font:500 14px Roboto,Arial,sans-serif;white-space:nowrap;cursor:pointer}
    #t2y-back:hover{background:#772ce8}`;

  const chat = document.createElement('iframe');
  chat.id = 't2y-chat';
  chat.title = `Twitch chat for ${ch}`;
  const back = document.createElement('button');
  back.id = 't2y-back';
  back.textContent = 'Switch to Twitch';
  // content.js sees #t2y-off and forgets that this channel was left on YouTube, or it would send you straight back.
  back.onclick = () => location.replace(`https://www.twitch.tv/${ch}#t2y-off`);

  // Theater mode is the Twitch-like layout: wide player, full-height chat on the right. YouTube saves it in the
  // "wide" cookie for every video, so put your own setting back.
  let theaterDone = false;
  function theater() {
    const button = document.querySelector('#movie_player .ytp-size-button');
    if (theaterDone || !button) return;
    theaterDone = true;
    if (document.querySelector('ytd-watch-flexy').hasAttribute('theater')) return;
    const wide = document.cookie.match(/(?:^|; )wide=(\d)/)?.[1] || '0';
    button.click();
    setTimeout(() => { document.cookie = `wide=${wide}; domain=.youtube.com; path=/; secure`; }, 1000);
  }

  setInterval(() => {
    if (!on()) return chat.remove(), back.remove();
    const yt = document.querySelector('ytd-watch-flexy #chat');
    const box = yt || document.querySelector('ytd-watch-flexy #secondary-inner'); // streamer turned YouTube chat off
    if (box && chat.parentElement !== box) {
      chat.src ||= `https://www.twitch.tv/embed/${ch}/chat?parent=www.youtube.com` +
        (document.documentElement.hasAttribute('dark') ? '&darkpopout' : '');
      box.prepend(chat);
    }
    if (yt) theater();
    const bar = document.querySelector('ytd-masthead #end');
    if (bar && back.parentElement !== bar) bar.prepend(back);
  }, 500);
})();
