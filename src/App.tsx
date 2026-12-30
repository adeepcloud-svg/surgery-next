import Plan from './pages/Plan';
import { RouterProvider, stripBase, useRouter } from './lib/router';
import { bodyById, regionBySlug } from './lib/data';
import Home from './pages/Home';
import BodyPage from './pages/BodyPage';
import RegionPage from './pages/RegionPage';
import RegionsIndex from './pages/RegionsIndex';
import EvidencePage from './pages/EvidencePage';
import FacilityPage from './pages/FacilityPage';
import QuestionPage from './pages/QuestionPage';
import { questionBySlug } from './lib/crossmatch';
import NotFound from './pages/NotFound';

function Routes() {
  const { path } = useRouter();
  if (path === '/') return <Home />;
  if (path === '/evidence') return <EvidencePage />;
  if (path === '/plan') return <Plan />;
  if (path === '/regions') return <RegionsIndex />;
  if (path === '/facilities') return <FacilityPage />;
  let m = path.match(/^\/body\/([a-z]+)$/);
  if (m) {
    const part = bodyById(m[1]);
    if (part) return <BodyPage part={part} />;
  }
  m = path.match(/^\/regions\/([a-z0-9-]+)$/);
  if (m) {
    const region = regionBySlug(m[1]);
    if (region) return <RegionPage region={region} />;
  }
  m = path.match(/^\/q\/([a-z0-9-]+)$/);
  if (m) {
    const question = questionBySlug(m[1]);
    if (question) return <QuestionPage q={question} />;
  }
  return <NotFound />;
}

export default function App({ base, initialPath, fromWindow = false }: { base: string; initialPath: string; fromWindow?: boolean }) {
  const path = fromWindow ? stripBase(initialPath, base) : initialPath;
  return (
    <RouterProvider base={base} initialPath={path}>
      <Routes />
    </RouterProvider>
  );
}
