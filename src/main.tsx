import { lazy, StrictMode, Suspense, useLayoutEffect } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Route, Routes, useLocation, useNavigationType } from "react-router";
import { Announcer } from "@/ui/components/Announcer";
import { IllustrationDialogProvider } from "@/ui/components/IllustrationDialog";
import { KEEP_SCROLL, Page } from "@/components/Chrome";
import { Loading, NotFound } from "@/components/LoadState";
import { SecondaryScreen } from "@/components/SecondaryScreen";
import { LandingScreen } from "@/screens/LandingScreen";
import { learnerId, loadProgressFile } from "@/store/store";
import { boardApi } from "@/store/leaderboard";
import { startBoardSync } from "@/store/leaderboardSync";
import { identifyWith } from "@/analytics";
import { illustrationDialogLabels } from "@/strings";
import "./index.css";

const CatalogScreen = lazy(() => import("@/screens/CatalogScreen"));
const CourseScreen = lazy(() => import("@/screens/CourseScreen"));
const LessonScreen = lazy(() => import("@/screens/LessonScreen"));
const EventsScreen = lazy(() => import("@/screens/EventsScreen"));
const LeaderboardScreen = lazy(() => import("@/screens/LeaderboardScreen"));
const ProfileScreen = lazy(() => import("@/screens/ProfileScreen"));
const AboutScreen = lazy(() => import("@/screens/AboutScreen"));
const ProgramScreen = lazy(() => import("@/screens/ProgramScreen"));
const ProgramsScreen = lazy(() => import("@/screens/ProgramsScreen"));

// The homestead's scene and drawings are loaded when it is first opened.
const HomesteadScreen = lazy(() => import("@/screens/HomesteadScreen"));

function NavigationScroll() {
  const { key, hash, state } = useLocation();
  const navigation = useNavigationType();
  const keep = (state as Partial<typeof KEEP_SCROLL> | null)?.keepScroll === true;
  useLayoutEffect(() => {
    if (navigation !== "POP" && !hash && !keep) window.scrollTo(0, 0);
  }, [key, hash, navigation, keep]);
  return null;
}

// Routes are plain paths under the site's base path. The host serves the
// same page for every one of them (scripts/route-pages.mjs writes the copies).
const app = (
  <StrictMode>
    <Announcer />
    <IllustrationDialogProvider labels={illustrationDialogLabels}>
      <BrowserRouter basename={import.meta.env.BASE_URL}>
        <NavigationScroll />
        <Routes>
          <Route path="/" element={<LandingScreen />} />
          <Route element={<SecondaryScreen />}>
            <Route path="/courses" element={<CatalogScreen />} />
            <Route path="/course/:slug" element={<CourseScreen />} />
            <Route path="/course/:slug/lesson/:lesson" element={<LessonScreen />} />
            <Route path="/programs" element={<ProgramsScreen />} />
            <Route path="/program/:slug" element={<ProgramScreen />} />
            <Route path="/events" element={<EventsScreen />} />
            {boardApi && <Route path="/leaderboard" element={<LeaderboardScreen />} />}
            <Route path="/profile" element={<ProfileScreen />} />
            <Route path="/about" element={<AboutScreen />} />
          </Route>
          <Route
            path="/homestead"
            element={
              <Suspense
                fallback={
                  <Page focusKey="homestead-loading" busy>
                    <Loading />
                  </Page>
                }
              >
                <HomesteadScreen />
              </Suspense>
            }
          />
          <Route
            path="*"
            element={
              <Page focusKey="not-found">
                <NotFound />
              </Page>
            }
          />
        </Routes>
      </BrowserRouter>
    </IllustrationDialogProvider>
  </StrictMode>
);

if (boardApi) startBoardSync();
if (__ANALYTICS__) identifyWith(learnerId);

const render = () => createRoot(document.getElementById("root")!).render(app);
if (__PROGRESS_URL__) void loadProgressFile().then(render);
else render();
