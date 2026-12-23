# Design direction

Danil's brief for how the app should look and feel, recorded on 2026-12-04. He has not settled every detail; task 2.2 is the checkpoint where he approves the actual look. The UNC Charlotte green theme is fixed for now.

Mobile-first, used mostly on phones. Students complete about 18 traditions over their whole college career and log a photo for each.

## Tone

Clean, confident and content-first. Rewarding, not childish. Campus-native, not corporate.

Avoid: mascots and cartoon illustration, exclamation-heavy copy, neon, heavy gradients, glassmorphism or "liquid glass", over-rounded bubbly UI, storefront-style layouts, and anything that looks like a typical AI-generated app.

## Structure (primary reference: Airbnb)

- Bottom tab bar, 4 to 5 items.
- Large photo-led tradition cards with a clear done / not-done state.
- Clear hierarchy, comfortable but not excessive whitespace.
- Student entries read like Strava activity cards: photo, title, date, one or two small details. Do not copy Strava's fitness density or branding.
- Profile as a grid of completed traditions (a Letterboxd-style collection), with quiet stats.

## Progress

- It is long-term, so keep it low-key. One slim progress bar or "x of 18" in a single prominent place (home header or profile), not repeated on every screen.
- Save larger moments for milestones: first tradition, 25 / 50 / 75 %, finishing.

## Celebration

- Duolingo-style timing and satisfaction without the cartoon look: a self-drawing check mark, a subtle count-up, a short card transition, light haptics.
- Copy is short and dry: "Logged." / "Tradition 7 of 18." Not "Hooray!!!"

## Campus feel (the appeal of Fizz, TinyCampus, Yik Yak)

- Real student photos are the main visual.
- One strong school colour (UNC Charlotte green, gold as accent) on a neutral base. Flat colour, no gradients.
- Casual student voice in microcopy.
- Social proof such as "1,204 Niners have done this."
- Minimal onboarding.

## Anti-references

Duolingo and Finch (visuals), Nike Run Club (storefront feel), Apple Fitness (neon, glass), BeReal and Instagram (gradients, over-polished icons), Geocaching (dated visuals).

## Out of scope for now

Maps and calendar or events. Do not design around them.

## What Danil rejects in the old interface

From Danil's look at it on a phone-sized screen, 2026-12-07. The new screens are checked against this list.

- The landing page is not properly sized for a phone.
- On login, the email and password boxes are so narrow that what you type cannot be seen. (Confirmed at 375 px: the card's 60% width and 70 px side padding leave inputs about 60 px wide.)
- The signed-in home page is clunky. It should feel like a mobile app: a bar of icons at the bottom, replacing the top bar with the menu button, avatar and logo.
- White tradition cards on a white page look bad. Cards need to stand apart from the background.

## Chosen direction: "Collection" (B1)

Picked by Danil on 2026-12-22 from three rounds of still mock-ups, after finding the first build "better, but basic". The last round is kept in `docs/design-options.html` until the screens exist. Where this section and the ones above disagree, this one wins.

- **Header.** A flat green block: "Traditions" in a condensed, heavy, upper-case face, "11 to go" under it, and a gold ring holding "7/18". This is the one progress display on the screen.
- **Search** is a white field inside the header, with a filter button at its right end that opens the tags. The sideways-scrolling chip row goes; Danil found it unclear that it scrolled.
- **All / To do / Done** as a three-part switch with counts, under the header.
- **Tiles.** Two columns on a phone, three on a tablet, four in a centred column on a computer. Photo 4:3, the title under it in sentence case at full length, then one small line (first tag, or the date it was done). Not done: the banner in grey. Done: the student's own photo in colour, a green outline and a green badge with a gold check.
- **Bottom bar** with Log in the middle. (Its look changed later; see "Page colour and the bar".)
- **Log** opens a sheet, "Log a tradition / Which one did you do?": a search box and the not-done traditions; choosing one opens the camera (a file picker on a computer). Logging from a tradition's own screen stays.
- **After logging**, about two seconds on a green screen: the photo drops in slightly tilted, a gold check draws itself inside a circle and a short burst of gold dashes flies out around that circle, "Logged.", the count rolls ("Tradition 8 of 18"), one more of 18 dots fills, then a "Done" button. Danil asked for this to feel rewarding and chose this one of four animated mock-ups (2026-12-22), adding the burst from another. People who ask their device for less motion get the end state without the movement.
- **Type.** A condensed heavy face for headings and titles (Archivo in the mock-ups) and Inter for everything else, both served by the app itself, not fetched from a font service.

## Profile

Danil rejected the first build of the profile on 2026-12-22 and chose this from mock-ups. He looked at how Strava, Airbnb, Instagram and the iPhone's own settings do it.

- The profile fits one phone screen and never grows. The photo grid is not on it: "once people complete a lot of traditions, it will take too much space".
- No white box floating on the page colour for options; he finds it unprofessional. Options are flat rows on the page colour with a hairline under each, a small green icon, a grey chevron, and small grey group labels: Your traditions, Account, Help us.
- The numbers are one thin line under the name, not a block: "7 done · 11 to go · started Sep 2026". He chose "started" over "first one", which he found unclear.
- Each row opens its own full screen with a back arrow and a title, not a pop-up: Photos (a grid grouped by month), a photo (large, with replace, note and remove as rows), Edit details, Change password.

The same flat-row style applies to any list of options or actions elsewhere in the app.

## Page colour and the bar

Settled by Danil on 2026-12-22 over three looks at the real app and mock-ups.

- The page is white, not cream: "it looks more clean".
- The bar is the light grey of the All / To do / Done track, with a thin line where it meets the page. No shadow. He first chose a white bar with a shadow, saw it built, and did not like it. The design has no shadows except the faint one on the switch's selected part.
- The current tab has a pale green pill behind its icon.
- Log is an ordinary tab: an outline camera icon and a label, like the other two. The raised green circle from the first mock-ups "sticks out like a sore thumb" once built. He also passed over a flush green pill and a smaller circle.

## Collage

Chosen by Danil on 2026-12-23 after mock-ups of a story, a one-page recap, a yearbook, a scrapbook, an album and a stack of prints. It is a corkboard, "Danil's Collage" (the student's first name), with every photo pinned to it as a tilted white print with a handwritten caption. Three across on a phone; the board gets longer as photos are added and is moved through by scrolling (he chose this over a wall dragged in both directions, "for simplicity"). Empty, it holds one pinned note: "No pictures here yet. Go make some memories!".

This is the one screen that is deliberately physical: texture, shadows, tilt and a handwriting face (Caveat, loaded only here). None of that spreads to other screens.

Dropped: the "wrapped"-style run-through. Students may not log enough in a year to fill one. Not asked for yet: dragging photos to arrange them (it would mean storing positions).

## Screens the design must cover

Traditions list (home), tradition detail, log flow (camera-first, minimal taps), completion moment, profile with progress, and a short token set (colours, type scale, spacing, radii).
