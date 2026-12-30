# Product

<!-- impeccable:product-schema 1 -->

## Platform

web now; it is going to be a phone app (Android first, then iPhone), so it must work well on a phone and offline

## Users

FaithCom is open to all groups of people who want to hear scripture and speak confessions. Primarily it serves these four:

- Everyday believers: Christians of any age who want scripture and confessions in daily life
- Young adults: students and young workers who live on their phones
- People in a hard season: those facing anxiety, sickness or need who want to speak truth over it
- Churches and groups: pastors or leaders who share it with their members

They use it at every one of these moments:

- Morning devotion, at the start of the day
- Falling asleep, listening in bed
- On the move: commuting, walking or doing chores
- Prayer and meditation, sitting still and repeating the words slowly

## Product Purpose

FaithCom reads scripture and personal confessions aloud in the user's own cloned voice, with optional background sounds and music.

The reading is for meditation, so people need time to take the words in. A flat or rushed reading is a failure even when every word is correct.

## Positioning

"Scripture and Confession, In Your Own Voice." The voice speaking the Word is the listener's own, not a narrator's.

## Operating Context

- The user records a voice sample once, then listens to Bible passages or confessions.
- Confessions can be written by the user, repeated as many times as they want, and mixed with background sounds.
- My turn leaves time after each confession for the listener to say it aloud.
- A sleep timer and an MP3 download cover listening in bed and away from the app.

## Capabilities and Constraints

Working now:

- Voice cloning and speech through Fish Audio. The default model is the free `s3-pro-free`. Do not change to a paid model without asking the owner.
- Three reading styles (Meditative, Natural, Bold), a speed control and pauses.
- Rain, wind, fire and birds, plus three instrumentals.
- The listener's own background sounds, kept in their browser. Voice volume is separate from the background.
- Repeat one verse or the chapter. Confessions can build up, growing more intense with each repeat.
- Three Bibles: BSB (default), KJV and WEB. The chosen one is remembered and used for reading, search and the daily verse.
- Watch: the verse being read is projected over a moving picture that changes every two verses. A background sound keeps its own scene (rain, wind, fire, birdsong) and only the landscape changes; without one, all the scenes take turns. Scenes are drawn in the app, with no video files.
- A reading starts by saying where it is from ("Romans chapter 6", "Psalm 23"), once, in the listener's voice. Tapping a later verse goes straight to it.
- Stress a word: up to three words in a verse can be marked for the voice to lean on; remembered per verse.
- Voice recordings are cleaned before cloning: knocks in the pauses, low rumble and room noise. Knocks on top of a word cannot be removed.
- Search by remembered words or by place (John 3:16). The last 20 searches are kept in the browser and can be deleted one at a time or all at once in Settings.
- Offline: every verse or confession heard is kept on the device, and Save for offline keeps a whole chapter in the chosen voice style. Opened chapters are kept too, and the whole Bible after its first search. Settings shows the space used and can delete the recordings. Making a new recording needs the internet.
- MP3 download at the chosen speed.
- Confessions: write, edit, delete, favourite, filter, repeat and count for today.
- Real day streak, confessions said and verses heard, counted in the browser from the day the counter was added.

Constraints:

- Functionality first, with a simple interface that leaves little to adjust.
- API keys stay in `.env`, never in code or logs.
- Accounts are optional and use Google sign-in through Supabase (`src/lib/account.ts`, `supabase/setup.sql`). An account keeps the name, confessions, notes, bookmarks, counts, settings and voice link. Recordings, own sounds and searches stay on the device. Without an account everything does.
- Making new recordings needs an account. The voice server is a Supabase function (`supabase/functions/voice`), with daily limits for each person and for everyone together in `supabase/voice.sql`. No computer has to be running.

Terminology: "confession" means a faith declaration spoken aloud, not an admission of sin.

Undecided:

- Price. A paid plan is shown in the app, but the $9.99 a month is a placeholder and will change. The payment button does nothing yet.
- What the paid plan includes. The features on the subscription screen are not confirmed.

## Brand Commitments

- Name: FaithCom in writing; the app currently displays "Faithcom".
- Tagline in use: "Scripture and Confession, In Your Own Voice."

- Look: keep the current calm look. The owner decided on 27 December 2026 that FaithCom is functional and meditative, not colourful, and turned down a more colourful redesign for now. Functions come first; a new look may be suggested later.

## Evidence on Hand

- Background audio and its licences: `ASSETS_LICENSES.md`, `public/ambience/`, `public/instrumentals/`
- Built-in confessions: `src/lib/confessionsStore.ts`

There are no testimonials, user numbers, reviews or press. Do not invent them.

Placeholder content still in the app, not real data:

- Subscription: the $9.99 price

## Product Principles

1. The words and the user's own voice come first; controls stay out of the way.
2. Give people time to take the words in.
3. Get the function working before adding decoration.
4. Show only real progress, counts and claims.
5. Someone half asleep, walking or new to apps should be able to use it.

## Accessibility & Inclusion

No formal standard has been chosen. Because the app is for all groups of people, assume a wide range of ages, eyesight and comfort with technology (inferred, not yet confirmed by the owner).

Known gap: `index.html` turns off pinch-to-zoom, which makes the text harder to read for people with low vision.
