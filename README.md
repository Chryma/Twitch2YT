# Twitch to YouTube

A Chrome extension that swaps a Twitch stream for the same streamer's YouTube or Kick live, right inside the Twitch page. Twitch chat, the sidebar and everything else stay where they are, and only the video player changes.

## Install

Needs Chrome, Edge or Brave 145 or newer.

1. Download this repo (**Code → Download ZIP**) and unzip it, or `git clone` it.
2. Open `chrome://extensions` (or `edge://extensions`, `brave://extensions`).
3. Turn on **Developer mode**.
4. Click **Load unpacked** and pick the unzipped folder.

To update, replace the folder with the new version and click the reload icon on the extension's card.

## Use

- On any Twitch channel, click the **cog** in the top nav (next to the ⋮ menu). It searches YouTube and Kick for streams that are live right now and match the streamer's Twitch name. Click one to save that channel and switch to it.
- If they stream under a different name, type that name, or a word from the stream title, in the search box. Kick's search only matches channel names.
- Or fill in the streamer's YouTube URL, Kick URL, or both yourself, below the search. A YouTube `@handle` or a plain Kick name works too. If the Twitch page links to one, it's filled in for you.
- You get a button for each one you saved: **YouTube**, **Kick**, or both. Click one to switch to it. Clear a box to remove its button.
- The extension popup's **Swap this stream** plays whichever is live, trying the one you used last first. If the saved channels aren't live, the search opens instead.
- The first time you open a channel you haven't set up, it checks once whether YouTube's `@<same name>` or `kick.com/<same name>` is live, and if so offers to switch in a small box at the top right. Each channel is only checked once, live or not, so after that use the cog or the popup.
- While you're switched, a **Twitch** button takes you back, and the other site's button goes straight there.
- Put a YouTube video link in the cog's YouTube box to play just that stream, this time only (for channels running several lives at once; normally it picks the one with the most viewers). Your saved YouTube channel stays.
- Twitch stays paused and silent underneath the YouTube player, including when you move between channels. Switching back to Twitch, or moving to a channel without YouTube, brings its sound back.
- If you leave a channel on YouTube, it opens straight into YouTube the next time you visit it. Switching back to Twitch turns that off.
- The popup lists your saved channels. Click a channel to edit it, or click ✕ to remove it. Saved channels sync through your browser account.

YouTube and Kick share one remembered volume. Kick plays at the streamer's full quality (usually 1080p60). Kick's embed normally stops at 720p; the extension lifts that. It has no quality menu, so on a slow connection it buffers rather than dropping quality. Its controls hide as soon as the mouse leaves the player.

## Extras in the YouTube player

- Plays at the best available quality, up to 1440p. That takes YouTube's full player, because its embed player stops at 1080p; turn off "Full YouTube player" in the popup to use the lighter embed instead.
- The player controls hide after 1 second without mouse movement.
- Scroll over the player to change the volume in 2% steps (Kick too).
- Click the picture to pause or play (Kick too).
- Pausing and then playing a YouTube live jumps back to live (turn off "Resume from live" in the popup to carry on where you paused). Scrubbing to another spot while paused keeps that spot.

## Also

Twitch category pages open sorted by **highest viewers** instead of "Recommended For You", unless you pick a different sort.

## Permissions

- `twitch.tv`: adds the button and the YouTube player.
- `youtube.com`: checks whether a channel is live (`/live`), searches for live streams, and controls the embedded player.
- `kick.com`: checks whether a Kick channel is live, and searches for channels.
- `declarativeNetRequest`: lets a YouTube watch page load inside Twitch, which YouTube normally refuses. It applies only to youtube.com/watch inside twitch.tv.
- `storage`: remembers your channel mappings.

Nothing is sent anywhere except Twitch, YouTube and Kick. Opening the cog's box sends the Twitch channel's name to YouTube and Kick as a search.
