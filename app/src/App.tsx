import { Suspense, lazy, useEffect } from 'react';
import { useGame } from './state/game.ts';
import { Home } from './ui/home/Home.tsx';
import { useCustomSetup } from './ui/setup/customSetupStore.ts';
import { FEATURES } from './features.ts';
import { SaveImageModal } from './ui/shared/SaveImageModal.tsx';

// Home stays eager for instant first paint; every other screen loads on demand.
const Setup = lazy(() => import('./ui/setup/Setup.tsx').then((m) => ({ default: m.Setup })));
const StudySetup = lazy(() => import('./ui/setup/StudySetup.tsx').then((m) => ({ default: m.StudySetup })));
const HousingSetup = lazy(() => import('./ui/setup/HousingSetup.tsx').then((m) => ({ default: m.HousingSetup })));
const CustomSetup = lazy(() => import('./ui/setup/CustomSetup.tsx').then((m) => ({ default: m.CustomSetup })));
const Play = lazy(() => import('./ui/play/Play.tsx').then((m) => ({ default: m.Play })));
const Results = lazy(() => import('./ui/results/Results.tsx').then((m) => ({ default: m.Results })));
const Album = lazy(() => import('./ui/album/Album.tsx').then((m) => ({ default: m.Album })));
const Shop = lazy(() => import('./ui/shop/Shop.tsx').then((m) => ({ default: m.Shop })));
const KeepsakeBook = lazy(() => import('./ui/shop/KeepsakeBook.tsx').then((m) => ({ default: m.KeepsakeBook })));
const PaywallSheet = lazy(() => import('./ui/shop/PaywallSheet.tsx').then((m) => ({ default: m.PaywallSheet })));

const FALLBACK = <div className="center loading"><div className="spinner" aria-hidden="true" />加载中…</div>;

export default function App() {
  // The one paywall pop-up (D56): opened only by a tap on a lock badge, never on the play screen.
  return (
    <>
      <Suspense fallback={FALLBACK}><Screen /></Suspense>
      {FEATURES.shop && <Suspense fallback={null}><PaywallSheet /></Suspense>}
      <SaveImageModal />
    </>
  );
}

function Screen() {
  const screen = useGame((s) => s.screen);
  const custom = useCustomSetup((s) => s.active); // the custom builder shares the 'setup' screen
  // Keep custom submode strictly synced with 'setup' screen (covers browser Back, start(), go('home')).
  useEffect(() => {
    if (screen !== 'setup' && custom) useCustomSetup.getState().close();
  }, [screen, custom]);
  switch (screen) {
    case 'home': return <Home />;
    case 'setup': return custom ? <CustomSetup /> : <Setup />;
    case 'studySetup': return <StudySetup />;
    case 'setup_housing': return <HousingSetup />;
    case 'loading': return <div className="center loading"><div className="spinner" aria-hidden="true" />正在推演 500 个平行人生…</div>;
    case 'play': return <Play />;
    case 'results': return <Results />;
    case 'album': return <Album />;
    // the shop and its keepsakes exist only with features.shop on (manual 15, D55)
    case 'shop': return FEATURES.shop ? <Shop /> : <Home />;
    case 'keepsake': return FEATURES.shop ? <KeepsakeBook /> : <Home />;
  }
}
