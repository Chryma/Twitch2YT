# Twitch to YouTube

A Chrome extension that swaps a Twitch stream for the same streamer's YouTube or Kick live, keeping Twitch chat.

- **YouTube** opens the stream on YouTube's own page, in theater mode, with Twitch chat where YouTube's chat would be. This is the only way to get 1440p: YouTube limits embedded players to 1080p.
- **Kick**, and YouTube if you turn off **Full YouTube page** in the popup, plays right inside the Twitch page, where only the video player changes.

## Install

1. Download this repo (**Code → Download ZIP**) and unzip it, or `git clone` it.
2. Open `chrome://extensions` (or `edge://extensions`, `brave://extensions`).
3. Turn on **Developer mode**.
4. Click **Load unpacked** and pick the unzipped folder.

To update, replace the folder with the new version and click the reload icon on the extension's card.

## Use

- On any Twitch channel, click **Switch to YouTube** in the top nav (next to the ⋮ menu), or open the extension popup and click **Swap this stream**.
- The first time you swap a channel it asks for the streamer's YouTube or Kick channel. It pre-fills one if the Twitch page links to one, or the same name on YouTube. Enter a YouTube URL or `@handle`, or `kick.com/name`.
- A channel can have both a YouTube and a Kick channel saved (add the second one in the popup). The button then plays whichever is live, trying the one you used last first.
- The first time you open a channel you haven't set up, it checks once whether YouTube's `@<same name>` or `kick.com/<same name>` is live, and if so offers to switch in a small box at the top right. Each channel is only checked once, live or not, so after that use the button or the popup.
- Click **Switch to Twitch** to switch back. On the full YouTube page it's in YouTube's top bar.
- Right-click the button to change the channel, or paste a YouTube video link to play that one stream instead (for channels running several lives at once, it picks the one with the most viewers). A video link is for this time only; a channel is saved.
- Twitch stays paused and silent underneath the YouTube player, including when you move between channels. Switching back to Twitch, or moving to a channel without YouTube, brings its sound back.
- If you leave a channel on YouTube, it opens straight into YouTube the next time you visit it. Switching back to Twitch turns that off.
- The popup lists your saved channels. Click a channel to edit it, or click ✕ to remove it. Saved channels sync through your browser account.

YouTube and Kick share one remembered volume. Kick's embed plays at up to 720p, and has no quality menu.

## Extras in the YouTube player

On the full YouTube page only the best quality and "Resume from live" apply; the rest is YouTube's own player.

- Always plays at the best available quality (the embed's "auto" setting tends to stop at 720p).
- The player controls hide after 1 second without mouse movement.
- Scroll over the player to change the volume in 2% steps.
- Pausing and then playing a YouTube live jumps back to live (turn off "Resume from live" in the popup to carry on where you paused). Scrubbing to another spot while paused keeps that spot.

## Also

Twitch category pages open sorted by **highest viewers** instead of "Recommended For You", unless you pick a different sort.

## Permissions

- `twitch.tv`: adds the button and the YouTube player.
- `youtube.com`: checks whether a channel is live (`/live`) controls the player, and puts Twitch chat on the stream's page.
- `kick.com`: checks whether a Kick channel is live.
- `storage`: remembers your channel mappings.
- `contentSettings`: lets Twitch chat use your Twitch login while it's inside a YouTube page, for browsers that block third-party cookies (Brave does by default). It covers only twitch.tv inside youtube.com.

Nothing is sent anywhere except Twitch, YouTube and Kick.
