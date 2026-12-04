# Shuffl features in detail

[Español](FUNCIONES.md) · [Back to the README](../README.en.md)

The screenshots on this page come from the tests (simulated Spotify). The README ones come from the demo mode (`npm run media`).

The app interface is available in Spanish and English; the screenshots are in Spanish.

### Home and look

![Home](capturas/08-inicio.png)

- Four tabs: **Home · Shuffle · Discover · More**. More is in three groups, by use: **Tools** (Sort, Duplicates, Split, "Your top as a playlist", Liked without playlist and Backup), **About Shuffl** ("Is it really random?", a featured row with a tiny chart instead of an icon) and **Account and app** ("Find your playlist in Spotify", "Undo last change", Settings and "If something fails"). Rows have an arrow (they open another screen); tiles are tapped whole.
- Home shows a card with your last shuffle (cover, name and date) "Shuffle again" and "Pick other playlists"; the first time, "Get started". On phones, below it, a row with two shortcuts ("By time" and "Is it random?"; on a computer they sit in the right column) and then "Recent" and your saved mixes.
- Black and lime green. Dark theme by default, light (white with dark green) or like the system, in Settings. The background takes a subtle gradient from the selected cover's colour.
- Instant screen changes with a short fade and no jumps (each tab remembers where you left it), a "Shuffling…" screen with cards shuffling and the real step, results with the covers dealt like cards and a discreet celebration, loading skeletons, swipe sideways to change tab and pull down to refresh. With "reduce motion" there are no animations.
- **Shake to shuffle**: on Home, shaking the phone reshuffles the last mix, always after confirming. On iPhone it has to be turned on with a tap (motion sensor permission); it can be switched off in Settings.

![Light theme](capturas/09-tema-claro.png)

![More](capturas/22-mas.png)

### Shuffle

![Shuffle](capturas/02-barajar.png)

- At the top, before the list, you pick **Whole playlist** or **By time**. By time has quick picks (🚗 Commute 20 min, 🏋️ Gym 45, 🏃 Run 30, ✈️ Trip 90, 😴 Sleep 30) and "Custom", with a 5-180 min slider; on phones they sit in a single row you can swipe, so your playlists stay in view once one is picked. It shuffles uniformly and fills the time within ±2 min (next to "How much?", "Approximate length, ±2 min"): "Gym 45 min · Shuffl" or, custom, "Rock · 45 min · Shuffl". Saved mixes and Siri shortcuts remember the time.
- The list shows your first 8 playlists and "Show all (N)", with no scrolling of its own; searching shows every match. If nothing matches, it says so under the search box ("No playlists match “…”"), recalls what is still selected ("Still selected: Rock" or "3 still selected · Show", which opens the list of your picks) and offers "Clear search". "Pick for me" sits next to the search box. The "Source" row holds "My whole library" and, once something is picked, "N selected": it is always visible (also while a search hides your picks) and opens to show the total of playlists and songs and remove any of them with its ×.
- Next to the button, one line: with nothing picked, "Pick at least one playlist."; then the destination: "Creates “Rock · Shuffl”" or "Reorders “Rock”, no new playlist". **Change destination** lets you choose between "Create “Rock · Shuffl”" (default, with which previous shuffle it replaces) and "Shuffle my original playlist". Your last choice is remembered.
- The button says what it will do ("Shuffle", "Shuffle 45 min" or, on the original, "Reorder the original") and, on phones, stays fixed above the tabs with that line. On a computer, the same sits in the right column.
- Remove repeats, filters, paste a link and save as mix are under "More options"; it works well without touching them.

![Shuffle by time](capturas/24-shuffle-tiempo.png)

- Pick one or several playlists and Liked Songs: they are combined and shuffled together. By default it removes repeated songs (same URI) when combining. Optional filters (year, date added, length, explicit) are applied first; whatever is left is shuffled uniformly.
- Destination:
  - A new Shuffl playlist (default): "Reggaeton · Shuffl", "Liked Songs · Shuffl", "Mix · Shuffl" (several playlists; the description lists them), "Car · Shuffl" (saved mix) or "All my music · Shuffl". It replaces the previous Shuffl one (see below).
  - Shuffle my original playlist: changes the order of that playlist without creating another, removing songs or deleting anything. It asks the first time and Undo stays available. It works with a single playlist of your own or a collaborative one, whole; otherwise the option is disabled with the reason in one line: Liked Songs (Spotify does not allow reordering it), several playlists at once, by time or with filters.
- The generated playlist's cover shows the Shuffl icon, the source name and the date (can be turned off in Settings).
- The result starts with "‹ Back to your selection" and shows the name, songs and length. Below, "Play now" (Premium, the main one) at full width and, in one row of equal buttons with icon and text, "Shuffle again" (or pull down), Undo when there is one and "More actions", a menu with "Open in Spotify", Share and "How to pin it". The confirmation after playing or copying the link appears in a notice at the bottom, above the tabs, that does not move the list and closes with ×. The list shows the first 12 songs with their covers and "Show N more songs", which shows the rest without asking Spotify for anything (they are already read). To remove songs, the same on phones and computers: "Edit songs", which shows them all with an × on each one (on phones, also swiping it left); on phones, a bar fixed above the tabs tells what you removed ("Editing · 2 removed") with "Undo" and "Finish". When you finish, the list does not jump: focus goes to the first song in view. It is saved to Spotify in one go, a moment after the last change. The save notice, "Retry" and "Undo" appear next to the list. On a computer, the actions stay fixed on the left and the list is on the right. New releases, More from your albums and Forgotten use this same result.
- When it finishes, focus moves to the playlist name and a screen reader hears the name, songs and length.
- "Play now" finds your Spotify, starts the playlist from the first song, turns shuffle off and checks that it really plays that way. If the phone is not active, it asks you to open Spotify for a moment; without Premium, on a device that cannot be controlled or if Spotify ignores the command, it explains and offers to open it in Spotify.
- In the demo nothing plays, and it says so: the button is "Simulate playback" and the confirmation, "Simulated playback". There is no "Open in Spotify" (the playlist is made up): under the name, a discreet line says "Made-up playlist: it is not on Spotify. Connect your Spotify to really play and share.", and edits are not saved anywhere. On phones, the "Demo mode" strip folds away when you scroll down and comes back when you scroll up; while folded, the header carries a "Demo" tag.

![Shuffle result](capturas/03-resultado-barajar.png)

### One Shuffl playlist of each kind in your account

![Removing old ones](capturas/23-borrar-antiguas.png)

- Every time Shuffl is about to create a playlist, it first reads the songs, then removes from your library the one it created before **of the same kind**, and then creates the new one. The kinds are: shuffle (also by time and saved mixes), Explore, New releases, Forgotten, and your saved tops ("Your top as a playlist" and "My top · Shuffl"). So your shuffle and your Explore stay side by side, and another shuffle only replaces the previous shuffle.
- The kind goes in the tag (` · shuffl:cat=<kind> · shuffl:src=<hash>`). Playlists created before v1.5.0 are classified by their source tag (a playlist of yours called "Explore" and shuffled is a shuffle); those without a tag are shuffles, except "📸 …", which are saved tops.
- Shuffl playlists are your own ones with its tag in the description (` · shuffl:src=<hash>`, no ids or names) or, from older versions, with a "… · Shuffle", "📸 …" or first-version name and a description the app used to write. Renamed playlists, other people's, collaborative ones and those without that description are never touched, and they are not offered as a source.
- The first time it shows the list with "Remove and don't ask again"; after that it is automatic, with a notice. It can be turned off in Settings. Removed playlists can be recovered for 90 days on spotify.com → Account → Recover playlists.
- If removing or creating fails, it explains what happened with "Retry" (the songs stay in memory). "Check connection", in More → "If something fails", tests that Shuffl can remove playlists.
- Since every shuffle creates a new playlist, the pin in Your Library is not kept: sort Your Library by "Recents" to keep it at the top, or shuffle your original playlist.

### Discover

Spotify no longer offers recommendations to apps like this one, so Shuffl finds them from what you play and follow. New releases, More from your albums and Forgotten create a Shuffl playlist with a cover and "Play now"; "Your top as an image" creates an image, not a playlist. Each card on the tab says what it creates.

- **New releases**: releases from the last 7, 30 or 90 days.
- **More from your albums**: songs you do not have yet from the albums and artists you play. It creates "Explore · Shuffl".
- In both: about 30 songs and "Add more songs" to add 30 more to the same playlist; under "More options", a number (15-100) or a length (30-90 min). They can be based on your artists, on one of your playlists or on Liked Songs ("Like my playlist…"; from Liked Songs it uses the 200 most recent) or on a genre (if Spotify gives genres for your artists). They never include songs you already have in your playlists or Liked Songs.
- Variety: at most 3 songs by the same artist (1, 2, 3 or 5 under "More options"), taking turns across all of them. If there are not enough different artists, it says so in two lines next to "Add more songs" ("15 songs · at most 3 per artist") instead of filling up with the same one.
- When it finds nothing or runs out, it offers named ways out: "Search the last 90 days" (New releases, if fewer days were set) and "Pick other starting artists".
- **Forgotten**: 100 at random from your Liked Songs from over 1, 2, 3 or 5 years ago.
- **Your top as an image**: your top 5 artists and songs on a "My top" image, vertical for stories (1080×1920) or square (1080×1080). Period as one-line chips (4 weeks · 6 months · All time) and, once the image is made, format (9:16 · 1:1), in a single block; below, the preview (on phones, at most 360 px tall, with "Enlarge" to see it whole) and **Share image** (on phones, fixed above the tabs), and right after it "Create a playlist from my top", which creates "My top · Shuffl"; the lists are folded under "Show as a list". If you change the period, the previous image is dimmed, "Share image" and "Create playlist" are disabled (on phones, Share leaves the bar) and "Update your top" appears in the block: nothing is requested from Spotify until you press it. A period already made during that visit is shown without requesting anything. On a computer, controls and Share on the left and the card on the right. Covers are shown whole with nothing on top, next to the Spotify logo.

Spotify limits how many requests each app makes, so Shuffl saves them: each search stops after about 30 reads (under "More options" you choose how many artists it looks at each time), "Add more songs" continues where it left off and what is read is kept on the device (IndexedDB): your playlists' songs while they do not change, albums for 30 days, artists and releases for 24 h. To avoid suggesting what is already in your Liked Songs, it only asks about the candidate songs. If Spotify cuts off halfway, what was found is kept.

### If something fails

In More → "If something fails": how many requests the session and the day have used (and each action), "Check connection", a **Full test** that, with your account, checks step by step signing in, reading, creating, overwriting and removing a test playlist, your devices and playback, and the log of the latest errors with "Copy report" (no names or tokens). No error is shown as a code: always a clear message with "Retry", "Connect again" or "Open in Spotify".

![Discover](capturas/21-descubrir.png)

![New releases](capturas/25-novedades.png)

![Your top as an image](capturas/26-tu-resumen.png)

### Pick for me and "Is it really random?"

- **Pick for me**: a roulette picks one of your playlists, all with the same probability (the pick happens before the animation), and shuffles it into a new Shuffl playlist.
- **Is it really random?**: opens with the conclusion, "With Shuffl, every song comes first almost equally often", and its data: "In this simulation, every song came first between 9.6 % and 10.4 % of the time with Shuffl" (the numbers change with every simulation). Before the charts, one line says what is compared: "We compare how often each of 10 songs comes first over 10,000 shuffles", simulated on your device; with the "10% expected" key, two bar charts visible together (side by side on a computer) show how often each song comes first with the Shuffl shuffle (all close to 10%) and, in grey, with a "Simulated biased example" (the classic mistake of swapping each song with any position). They share a scale, with labelled axes and the fair line at 10%, and each one states its "Largest gap" in percentage points. Right below, "Simulate again" and "Show data as a table"; the algorithm (Fisher-Yates), in a folded technical note.

![Randomness check](capturas/19-prueba-aleatorio.png)

### Siri, shortcuts and the car

- Deep links: `?mezcla=<id>&play=1` reshuffles a saved mix and plays it with Spotify shuffle off; `?origen=<playlist id>&play=1` does the same for a playlist. They only run when signed in and if the mix or playlist exists in that browser, they always create a new Shuffl playlist (never write to the source) and they are removed from the address bar once read. Shortcuts carry a key for that browser (`k`); a link without it, for example from another website, asks for confirmation.
- Every saved mix has a "Create Siri shortcut" button with the link to copy and the steps in the Shortcuts app ("Open URLs" action and a name such as "Shuffl car"). On iPhone, Shortcuts opens the link in Safari, which does not share data with the Home Screen app: you need to sign in, have the mix and create the shortcut in Safari too.
- CarPlay does not support web apps. Your Shuffl playlist does show up in Spotify inside CarPlay; the "Find your playlist in Spotify" help explains it.

![Siri shortcut](capturas/18-atajo-siri.png)

### Sort

![Sort](capturas/04-ordenar.png)

- Criteria: release date (ascending and descending), artist, album, title, duration (ascending and descending), date added (ascending and descending), reverse.
- Shortcut to copy Liked Songs into a regular playlist, which can be reordered.
- Filter by date added (from and to, both optional).
- Destination: a new playlist, or overwrite your own (not available with Liked Songs or with the date filter).

### Duplicates

![Duplicates](capturas/05-duplicados.png)

- Exact: same URI.
- Smart: same ISRC, or same title and artist even on another release (remaster, radio edit). Live and Acoustic count as different versions.
- The first occurrence is kept. You choose which repeats to remove, and whether to do it in the original playlist (with Undo) or in a clean copy.

### Backup and restore

![Backup](capturas/06-copia.png)

- Exports the chosen playlists (and Liked Songs) to JSON or CSV. On devices that support it, it uses the share sheet; otherwise it downloads the file.
- Restore reads a Shuffl JSON and creates one new playlist per entry, with the suffix "(restored)".

### Undo

Before overwriting a playlist, Shuffl stores the previous songs and order in the browser. Settings has an Undo button (in More, "Undo last change" goes straight to it), and each result offers it for its playlist. Only one copy is kept: the latest operation that overwrites.

![Settings](capturas/07-ajustes.png)
