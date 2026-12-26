import { Route, Routes } from 'react-router-dom';
import { ThemeProvider } from 'styled-components';

import { GlobalStyle } from '@/styles/GlobalStyle';
import { theme } from '@/styles/theme';
import LibraryPage from '@/pages/LibraryPage/LibraryPage';
import MoviePage from '@/pages/MoviePage/MoviePage';
import SeriesPage from '@/pages/SeriesPage/SeriesPage';
import SeasonPage from '@/pages/SeasonPage/SeasonPage';
import PlaylistPage from '@/pages/PlaylistPage/PlaylistPage';
import PlayerPage from '@/pages/PlayerPage/PlayerPage';
import AddMoviePage from '@/pages/AddMoviePage/AddMoviePage';
import GenrePage from '@/pages/GenrePage/GenrePage';
import SettingsPage from '@/pages/SettingsPage/SettingsPage';
import CodecsPage from '@/pages/CodecsPage/CodecsPage';
import LibraryFoldersPage from '@/pages/LibraryFoldersPage/LibraryFoldersPage';
import ManageLibraryPage from '@/pages/ManageLibraryPage/ManageLibraryPage';
import ImportPage from '@/pages/ImportPage/ImportPage';
import EnrichmentPage from '@/pages/EnrichmentPage/EnrichmentPage';
import SyncPage from '@/pages/SyncPage/SyncPage';
import { SnackbarProvider } from '@/App/SnackbarProvider/SnackbarProvider';
import { DisplayPreferenceProvider } from '@/App/DisplayPreferenceProvider/DisplayPreferenceProvider';
import { SyncProvider } from '@/App/SyncProvider/SyncProvider';
import { ContentFrame } from '@/App/ContentFrame/ContentFrame';
import { WelcomeProvider } from '@/App/WelcomeProvider/WelcomeProvider';
import { SoftwareUpdateNotice } from '@/features/software-update/SoftwareUpdateNotice/SoftwareUpdateNotice';

/**
 * The app root: the theme and global reset every screen renders under, plus the
 * route table. The router itself lives outside (`main.tsx` supplies a
 * `BrowserRouter`, tests a `MemoryRouter`), so the app can be mounted at any
 * entry URL. The **Snackbar stack** sits here too, above the route table, so a
 * notice raised on one screen is still in the corner on the next. The
 * headless `SoftwareUpdateNotice` is mounted inside it, once, for the offer and
 * the congratulation. The `WelcomeProvider` wraps the route table inside it:
 * on a **Cold start** it draws the **Welcome splash** over the routes, already
 * mounted beneath in the **Home layer**, and ends on the home's header.
 *
 * Every route a real screen: the browse home at `/`, the movie page at
 * `/movie/:id` and the genre page at `/genre/:name` (the home's two
 * destinations), the player at `/movie/:id/play` (and on an episode at
 * `/episode/:id/play`), the movie form at `/add` (with `?movie=<id>` to edit),
 * the series page at `/series/:id` and the season page at
 * `/series/:id/season/:n`, the **Playlist page** at `/playlist/:id`, the
 * Settings hub at `/settings` and the **Codecs page** at `/settings/codecs`,
 * the **Library folders page** at `/settings/folders`, the **Manage library
 * page** at `/settings/library`, the bulk importer at `/import` and the TMDB
 * **Sync** at `/enrich`, and the **Library sync**'s run at `/sync`, whose
 * `SyncProvider` sits above the routes so a run outlives its screen. The URLs
 * were the stable part all along: each screen landed behind the link already
 * pointed at it, without any link changing, which is how every link in the app
 * could be honest before the screen behind it existed.
 *
 * Every route but the player's two is a child of one layout route whose
 * element is the **Content frame**, so **Ultrawide margins** — held by the
 * `DisplayPreferenceProvider` outside the Snackbar stack — centres them all at
 * once and the player alone stays edge to edge.
 */
export default function App() {
  return (
    <ThemeProvider theme={theme}>
      <GlobalStyle />
      <DisplayPreferenceProvider>
        <SnackbarProvider>
          <SoftwareUpdateNotice />
          <SyncProvider>
            <WelcomeProvider>
              <Routes>
                <Route path="/movie/:id/play" element={<PlayerPage />} />
                <Route
                  path="/episode/:id/play"
                  element={<PlayerPage kind="episode" />}
                />
                <Route element={<ContentFrame />}>
                  <Route path="/" element={<LibraryPage />} />
                  <Route path="/movie/:id" element={<MoviePage />} />
                  <Route path="/series/:id" element={<SeriesPage />} />
                  <Route
                    path="/series/:id/season/:n"
                    element={<SeasonPage />}
                  />
                  <Route path="/playlist/:id" element={<PlaylistPage />} />
                  <Route path="/add" element={<AddMoviePage />} />
                  <Route path="/genre/:name" element={<GenrePage />} />
                  <Route
                    path="/genre-less"
                    element={<GenrePage mode="other" />}
                  />
                  <Route path="/settings" element={<SettingsPage />} />
                  <Route path="/settings/codecs" element={<CodecsPage />} />
                  <Route
                    path="/settings/folders"
                    element={<LibraryFoldersPage />}
                  />
                  <Route
                    path="/settings/library"
                    element={<ManageLibraryPage />}
                  />
                  <Route path="/import" element={<ImportPage />} />
                  <Route path="/enrich" element={<EnrichmentPage />} />
                  <Route path="/sync" element={<SyncPage />} />
                </Route>
              </Routes>
            </WelcomeProvider>
          </SyncProvider>
        </SnackbarProvider>
      </DisplayPreferenceProvider>
    </ThemeProvider>
  );
}
