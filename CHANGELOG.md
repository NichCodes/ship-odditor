# Changelog

All notable changes to Ship Odditor (called Ship Odditer until 1.5.0). Dates are UTC.

## 1.6.0 (2026-12-08)

- On phones, the settings now start open in the page, as a card, and fold into a bar stuck to the top once you scroll
  past them, sliding in smoothly from the top edge, and unfold where they were on the way back. The bar has a settings
  icon and an arrow button, so it reads as something to tap.
- Under the mission card, the three mission lengths side by side: the minimum time to your next star and to the top
  star (a launch counts as it takes off), and how often each brings a legendary, an epic, and your target. A green check
  marks the best of each row, and a tap on a length picks it.
- Item tooltips share one compact layout for artifacts, stones, fragments, and ingredients, with the tier (in its rarity's
  color) and quality as small tags and the ship's icon in the chance line, and every tooltip sits closer to the pointer.
- On phones, the settings drawer now lies over the page instead of pushing it down: the page behind it dims and stays
  where it was, and a tap on it, the new Done button, or Escape closes the drawer.
- The installed app updates itself more reliably: it checks at every launch and whenever it comes back to the screen,
  and tries again when a check or download fails, instead of waiting until it's restarted. A download that stalls (an
  iPhone puts away the whole app, network and all) now gives up after 45 seconds and starts over, keeping what it already
  has, instead of holding up every later update until the app was force-quit.
- A more compact top of the page: a one-sentence intro, an "Install the app" button, and a smaller install card with
  numbered steps. The privacy note moved to a new Privacy column in the footer.
- A new footer: the name with a GitHub badge showing the version, a byline with the date of the drop data, the sources
  in labeled columns, and a closing line.
- The simulator's Share (or Save picture) and Relaunch buttons now match, share the full width on phones, and float
  together once you scroll past them.
- Installing is confirmed: the installed app says it's ready to work offline on its first launch, and the top of the
  page shows an Installed badge.
- The settings' Items dropdown shows an icon for Artifacts, Stones, and Ingredients.
- Switching ships, the new ship now arrives only after the old one has flown off, instead of while it is still leaving.
- Fixed on phones: changing the ship, mission length, stars, target, or filters no longer makes the tables flash or
  moves you on the page, including when you scroll back up afterward. Rows that stay keep their icons and slide to
  their new places.
- Fixed on iPhone: a solid band under Safari's address bar as you scrolled, or after the phone switched between light
  and dark mode.
- Fixed on iPhone: the first tap on the simulator's Share button did nothing, and only a second tap opened the share
  sheet.
- Fixed on iPhone (iOS 26): a hazy blur over the toolbar at the top of the screen.
- Fixed: scrolling a table sideways stuttered, and the column labels pinned above it could lag or come apart at the
  ends. They now move with the table, divider included.
- Fixed: a thin strip of the page showed between the toolbar and the headers stuck under it.
- Fixed: scrolling past the end of a settings dropdown list no longer scrolls the page under it.
- Fixed on iPhone: link underlines in the footer and Nerd Stuff ran through the letters below the line, and past the
  ends of the words.

## 1.5.1 (2026-12-08)

- The page no longer jumps while it loads: the mission card keeps its size until the drop data arrives, and the install
  panel no longer appears late and pushes everything down.
- Dragging Zero-G, FTL, or Odds with the tables or the simulator on screen is about twice as smooth on phones.
- A relaunch keeps the tiles that come back, so their icons don't reload and their shine carries on, and changing a
  filter leaves the simulator as it is.
- Picking a target downloads less: targeted drop data comes one mission length at a time (the largest download is
  100 KB, down from 212 KB).
- The drop data starts downloading sooner, and a chosen light or dark theme shows from the first moment instead of
  flashing.
- Less work for Safari on every tap and relaunch, and the simulator's shine is lighter on the graphics chip, with the
  same look.
- Fixed: a tier with no rows didn't update its "target in" line when a slider moved.

## 1.5.0 (2026-12-07)

- Renamed to **Ship Odditor**.
- Anonymous visit counts and page-speed measurements (Vercel Web Analytics and Speed Insights), on the live site only:
  no cookies and no ids, and each address is sent without its share code.
- On phones, the settings fit without cutting anything off, even at 320 px: Length and Stars share a row, and Stars is
  a − / + stepper (tap the number to jump to any level).
- An × clears the target.
- The folded settings bar stays on one line, with full labels wherever there's room (on a phone held sideways, for
  one).
- Tables that scroll sideways fade at the edge while there's more to see.
- Settings and Relaunch give a light haptic tap on iPhone and Android.
- The floating Relaunch moves as one button between the page and the corner, and no longer flickers if you scroll
  while it moves.
- The credits at the foot of the page have their own box, and dates read month first.
- Fixed on iPhone: icons blinking when a setting changed or after a relaunch, dropdowns shorter than the buttons beside
  them, and the double capacity tooltip closing as soon as it opened.
- Fixed: the desktop toolbar wrapping onto a second line when a target was set.

## 1.4.2 (2026-11-06)

- Opening the site in Chrome or Edge after installing the app says it's installed, instead of offering to install it
  again.
- After an update, the note says what changed (a new version, new drop data, or both) and stays for 4 seconds of time
  on screen, so switching away doesn't make you miss it.
- The intro says everything runs locally and nothing leaves your device, and "Installed to your device." now lines up
  with the text around it.

## 1.4.1 (2026-11-02)

- Sharing the simulated haul from a phone also sends a link to the same view, so whoever sees the picture can open
  that mission.

## 1.4.0 (2026-11-02)

- Share what you're looking at: the button on the mission card opens the share sheet on phones and copies a link on
  computers. The short link opens exactly the same view: ship, length, stars, target, table options, research, odds,
  and capacity event. Opening one saves it as your settings and leaves the address bar clean.
- Share your simulated haul as a picture (or save it, on computers).
- Installed, long-press the app icon (or right-click it on a computer) for shortcuts to the three newest ships'
  extended missions and the simulator. They keep your star level, target, and research.
- Chrome and Edge show screenshots in the install dialog, and iPhones and iPads show the app's eggs instead of a
  white screen while the installed app starts.
- Switching themes spreads the new one from the button; switching ships flies the old one out and the new one in.
- Android phones buzz when a relaunch brings a legendary.
- Installed copies ask the browser to keep their offline data even when the device is low on space.

## 1.3.0 (2026-11-02)

- A capacity event toggle beside Target: click once for double capacity, twice for triple (the rare 3× events), and a
  third time to turn it off. Capacity, the odds, and the simulator follow, and the mission card says which event is on.
- Tier tables keep their column labels in view while you scroll through them, and the toolbar casts a soft shadow
  once it sticks, so it's clearly separate from what scrolls beneath it.
- Shorter tier summaries ("All in one launch" · "At 50% odds: all in 412 launches, ⌖ target in 12"), and the
  single-rarity share column is now headed "% legendary" (or whichever rarity is chosen).
- The simulator shows stone fragments in their own group at the end, in both the tiles and the list, and each group's
  header stays in view while you scroll through it. Tier 1 in the Stones tables is now called "stone fragments".
- For development: `npm run dev` serves the site locally and rebuilds and reloads it on every save.

## 1.2.0 (2026-11-01)

- Updates apply by themselves: the app reloads into a new version at the first quiet moment, keeps your place,
  and briefly says it was updated (no more tapping Reload).
- The toolbar stops following you at Nerd Stuff, where it isn't needed, and comes back when you scroll up.
- Fixed: tier tables in Chrome showed a vertical scrollbar that moved a pixel or two.

## 1.1.0 (2026-11-01)

A better fit on phones, and consistent text everywhere.

### Text

- One consistent set of text sizes across the page, and no text enlarged by iPhone Safari in landscape.
- Numbers within sentences are sized to sit evenly with the text around them; ship and item names with icons,
  rarity words, and Nerd Stuff terms match the case, size, and weight of their sentence; the "·" separators are evenly spaced.
- Where the target can't drop, its tier now says so plainly: "TARGET never drops from this mission".
- ★, →, ≥, ≈, and ᴇ come from a small font of our own, so they look the same on every device.

### Phones and small screens

- Tier tables show just the item icons, leaving the width for the numbers. Tap a row for its name and details.
- The whole toolbar folds behind one summary button that shows every setting as a small pill (just the icon,
  where there is one, on phones). Stars, Items, and Rarity are dropdowns there, so nothing scrolls sideways.
- Each slider gets its own full-width row in the open toolbar, so they're easy to drag. The open toolbar is a
  drawer hanging from its button.
- When a table scrolls sideways, a divider marks the edge of the pinned item column.
- The target's row in the icon-only column keeps its green highlight, without the crosshair.
- Dropdown lists stay on screen: they line up with the right edge when they'd run off it, and stop at the
  bottom of the window.

## 1.0.0 (2026-11-01)

First public release.

### Drop odds

- Per-launch drop odds for every ship, mission length, star level, and rarity, from player-logged missions
  (Menno's drop data tool, via carpetsage/egg). Uses the exact fixed-capacity model, 1 − (1 − share)^capacity.
- Tier tables with expected copies per launch, the chance of at least one, launches for your chosen odds (1–99%),
  and a heat strip across star levels. Columns line up across tiers, and nothing scrolls sideways on desktop.
- Tier summaries: the odds of getting everything in one launch, and the launches to see it all, with times.
- Live Zero-G and FTL research sliders; every number rolls smoothly to its new value.
- Low-confidence values (fewer than 5 sightings) are marked, and small or missing samples get a warning.

### Mission targets

- Target dropdown for FTL ships (Quintillion Chicken and up), using each target's own logged drops (no
  estimated multipliers). Shows how much data backs each target, in yellow when small and red when missing.
- The target is marked with a green crosshair in the tables, tooltips, reward list, and on the mission card, and
  each tier shows the launches to get it, or that it's unobtainable.
- Stone fragments are hidden from the list: targeting them is almost never worthwhile.

### Mission card and simulator

- Mission card with capacity, duration, and quality range (with explainers), plus runs and minimum time to reach
  a star level.
- Mission Reward Simulator: a simulated return grouped like the game, with rarity and tier counts. The Relaunch
  button floats in the corner once you scroll past it.

### App

- Installs as an app on iPhone, iPad, Mac, Android, Chrome, and Edge, with steps for your browser, and works
  fully offline.
- No third-party requests: fonts, data, and icons are served with the app, and nothing leaves your device.
  Content Security Policy on every page.
- Light and dark themes (or follow the system), phone layout, keyboard and screen-reader support (axe-core clean
  for ARIA and structure), and reduced-motion support.
- Rich link previews when shared, and search-engine metadata.
- Light on data: the first visit downloads about 1.5 MB (everything needed to work offline), and drop data is
  stored as exact counts.
- Always current: the site rebuilds from the latest drop data daily (GitHub Actions), and installed copies check
  for updates, download only the files that changed (about 1.1 MB for a day's new data, each file checked against
  its hash), and switch over the next time the app is in the background, while the current version keeps working
  offline.
