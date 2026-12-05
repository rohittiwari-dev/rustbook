// The app shell: top bar, lesson sidebar (with search), and the page for the current #route.
import React, { useEffect, useState } from 'react';
import { BY_ID } from '../content/index.js';
import { Wobble } from '../components/Doodles.jsx';
import Home from '../features/home/Home.jsx';
import Lesson from '../features/lessons/Lesson.jsx';
import { useProgress } from '../features/progress/useProgress.js';
import { useSearch } from '../features/search/useSearch.js';
import { useTheme } from '../features/theme/useTheme.js';
import { useReview } from '../features/review/useReview.js';
import { useActiveTrack } from '../features/tracks/useTrack.js';
import { anchorId, readHash, scrollToAnchor, setPendingAnchor } from './navigation.js';
import { matchRoute } from './routes.jsx';
import { TopBar } from './TopBar.jsx';
import { Sidebar } from './Sidebar.jsx';

export default function App() {
  const [route, setRoute] = useState(readHash());
  const [navOpen, setNavOpen] = useState(false);
  const [theme, setTheme] = useTheme();
  const progress = useProgress();
  const { done, got, toggleDone, toggleGot } = progress;
  const review = useReview();
  const [activeTrack, setActiveTrack] = useActiveTrack();

  // Page title follows the route, so history and bookmarks read well.
  useEffect(() => {
    const t = BY_ID[route]?.title || matchRoute(route)?.title;
    document.title = t ? `${t} · Rust, Sketched` : 'Rust, Sketched';
  }, [route]);

  useEffect(() => {
    const on = () => { setRoute(readHash()); setNavOpen(false); window.scrollTo(0, 0); };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);

  // go(id) opens a page; go(id, anchor) also scrolls to a section ('d3') or example ('e1') of a lesson.
  const go = (id, anchor) => {
    const target = anchor ? anchorId(id, anchor) : null;
    if (readHash() === id) {
      setNavOpen(false);
      if (!target || !scrollToAnchor(target)) window.scrollTo(0, 0);
      return;
    }
    setPendingAnchor(target);
    location.hash = id;
    if (!id) setRoute('');
  };
  const openHit = (h) => go(h.entry.id, h.entry.anchor);
  const s = useSearch({ open: openHit, onFocusRequest: () => setNavOpen(true) });

  const ctx = { go, ...progress, review, activeTrack, setActiveTrack };
  const page = matchRoute(route);
  const lesson = BY_ID[route];
  let view;
  if (lesson) view = <Lesson key={lesson.id} lesson={lesson} done={done} toggleDone={toggleDone} got={got} toggleGot={toggleGot} go={go} activeTrack={activeTrack} review={review} />;
  else if (page) view = page.render(ctx);
  else view = <Home done={done} go={go} toggleDone={toggleDone} review={review} activeTrack={activeTrack} />;

  return (
    <div className="shell">
      <Wobble />
      <TopBar route={route} go={go} navOpen={navOpen} setNavOpen={setNavOpen} focusSearch={s.focusSearch} theme={theme} setTheme={setTheme} />
      <div className="body">
        <Sidebar s={s} route={route} done={done} toggleDone={toggleDone} go={go} navOpen={navOpen} openHit={openHit} />
        {navOpen && <div className="scrim" onClick={() => setNavOpen(false)} />}
        <main>{view}</main>
      </div>
    </div>
  );
}
