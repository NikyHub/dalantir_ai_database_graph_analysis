import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import { useLayoutEffect } from "react";
import Editor from "./pages/Editor";
import BugReport from "./pages/BugReport";
import NewLandingPage from "./pages/NewLandingPage";
import UserDashboard from "./pages/UserDashboard";
import SettingsContextProvider from "./context/SettingsContext";
import { AuthProvider } from "./context/AuthContext";
import NotFound from "./pages/NotFound";

export default function App() {
  return (
    <AuthProvider>
      <SettingsContextProvider>
        <BrowserRouter
          future={{
            v7_startTransition: true,
            v7_relativeSplatPath: true
          }}
        >
          <RestoreScroll />
          <Routes>
            <Route path="/" element={<NewLandingPage />} />
            <Route path="/editor" element={<Editor />} />
            <Route path="/dashboard" element={<UserDashboard />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </SettingsContextProvider>
    </AuthProvider>
  );
}

function RestoreScroll() {
  const location = useLocation();
  useLayoutEffect(() => {
    window.scroll(0, 0);
  }, [location.pathname]);
  return null;
}
