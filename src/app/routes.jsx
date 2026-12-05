// Route table: #<key> → page. Lesson ids (#ownership …) are handled separately in App.
// To add a page: create it under features/<name>/, then add one line here (and a link in TopBar, Sidebar or Home).
// ctx = { go, done, got, toggleDone, toggleGot, review, activeTrack, setActiveTrack }
import React from 'react';
import ReminderCards from '../features/reminders/ReminderCards.jsx';
import FreePlay from '../features/playground/FreePlay.jsx';
import FixGame from '../features/fix-game/FixGame.jsx';
import CheatSheet from '../features/cheatsheet/CheatSheet.jsx';
import GlossaryPage from '../features/glossary/GlossaryPage.jsx';
import TracksPage from '../features/tracks/TracksPage.jsx';
import TrackPage from '../features/tracks/TrackPage.jsx';
import TrackSummary from '../features/tracks/TrackSummary.jsx';
import ReviewPage from '../features/review/ReviewPage.jsx';
import { TRACK_BY_ID } from '../features/tracks/useTrack.js';

export const ROUTES = {
  cheatsheet: { title: 'Reminder cards', render: (ctx) => <ReminderCards go={ctx.go} got={ctx.got} toggleGot={ctx.toggleGot} /> },
  scratch: { title: 'Playground', render: () => <FreePlay /> },
  fix: { title: 'Fix the error', render: (ctx) => <FixGame go={ctx.go} /> },
  'cheat-sheet': { title: 'Cheat sheet', render: (ctx) => <CheatSheet go={ctx.go} /> },
  glossary: { title: 'Glossary', render: (ctx) => <GlossaryPage go={ctx.go} /> },
  tracks: { title: 'Guided tracks', render: (ctx) => <TracksPage go={ctx.go} done={ctx.done} activeTrack={ctx.activeTrack} /> },
  review: { title: 'Daily review', render: (ctx) => <ReviewPage go={ctx.go} review={ctx.review} /> },
};

// Pattern routes: #track-<id> and #track-<id>-summary.
export function matchRoute(route) {
  if (ROUTES[route]) return ROUTES[route];
  const m = /^track-([a-z]+)(-summary)?$/.exec(route);
  const track = m && TRACK_BY_ID[m[1]];
  if (!track) return null;
  return m[2]
    ? { title: track.title + ' summary', render: (ctx) => <TrackSummary key={route} track={track} go={ctx.go} done={ctx.done} /> }
    : { title: track.title, render: (ctx) => <TrackPage key={route} track={track} go={ctx.go} done={ctx.done} toggleDone={ctx.toggleDone} activeTrack={ctx.activeTrack} setActiveTrack={ctx.setActiveTrack} /> };
}
