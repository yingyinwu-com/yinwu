import React, { useEffect } from 'react';
import { Layout } from './components/Layout';
import { DiscoverPage } from './pages/DiscoverPage';
import { LibraryPage } from './pages/LibraryPage';
import { LocalMusicPage } from './pages/LocalMusicPage';
import { PlazaPage } from './pages/PlazaPage';
import { RadioPage } from './pages/RadioPage';
import { SearchPage } from './pages/SearchPage';
import { SettingsPage } from './pages/SettingsPage';
import { SourcesPage } from './pages/SourcesPage';
import { usePlayerStore } from './store/usePlayerStore';

export const App: React.FC = () => {
  const activePage = usePlayerStore((s) => s.activePage);
  const initApp = usePlayerStore((s) => s.initApp);

  useEffect(() => {
    void initApp();
  }, [initApp]);

  const renderPage = () => {
    switch (activePage) {
      case 'discover':
        return <DiscoverPage />;
      case 'search':
        return <SearchPage />;
      case 'local':
        return <LocalMusicPage />;
      case 'radio':
        return <RadioPage />;
      case 'plaza':
        return <PlazaPage />;
      case 'sources':
        return <SourcesPage />;
      case 'library':
        return <LibraryPage />;
      case 'settings':
        return <SettingsPage />;
      default:
        return <DiscoverPage />;
    }
  };

  return <Layout>{renderPage()}</Layout>;
};

export default App;
