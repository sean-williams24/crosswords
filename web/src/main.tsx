import { lazy, StrictMode, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import App from "./App";
import { ScrollToTop } from "./components/ScrollToTop";
import { AuthProvider } from "./features/auth/AuthProvider";
import { AnalyticsProvider, AnalyticsRouteTracker } from "./features/analytics/AnalyticsProvider";
import { ThemeProvider } from "./features/theme/ThemeProvider";
import "./styles.css";
import "./features/midword/midword.css";
import "./features/sixLetter/sixLetter.css";
import "./features/home/homeDesktopGrid.css";

const SixLetterPlaytestPage = import.meta.env.DEV
  ? lazy(() => import("./pages/SixLetterPlaytestPage"))
  : null;

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <ScrollToTop />
      <ThemeProvider>
        <Routes>
          {SixLetterPlaytestPage ? (
            <Route path="/playtest/six-letter" element={
              <Suspense fallback={null}><SixLetterPlaytestPage /></Suspense>
            } />
          ) : null}
          <Route path="*" element={
            <AnalyticsProvider>
              <AnalyticsRouteTracker />
              <AuthProvider>
                <App />
              </AuthProvider>
            </AnalyticsProvider>
          } />
        </Routes>
      </ThemeProvider>
    </BrowserRouter>
  </StrictMode>
);
