import { useState, useEffect } from 'react';
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import Navigation from "./components/Navigation";
import PreLoginNavigation from "./components/PreLoginNavigation";
import FloatingChatBot from "./components/FloatingChatBot";
import Landing from "./pages/Landing";
import PreLoginLanding from "./pages/PreLoginLanding";
import SignIn from "./pages/SignIn";
import SignUp from "./pages/SignUp";
import DailyLog from "./pages/DailyLog";
import Dashboard from "./pages/Dashboard";
import PeriodTracker from "./pages/PeriodTracker";
import DietRecommendations from "./pages/DietRecommendations";
import ExerciseRecommendations from "./pages/ExerciseRecommendations";
import Journal from "./pages/Journal";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const AppContent = () => {
  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(() => {
  return !!localStorage.getItem('accessToken');
});

  const location = useLocation();

  const handleLogin = () => {
    setIsLoggedIn(true);
  };

  const handleLogout = () => {
  localStorage.removeItem('accessToken');
  setIsLoggedIn(false);
};


  // Redirect to home if logged in and trying to access signin/signup
  useEffect(() => {
    if (isLoggedIn && (location.pathname === '/signin' || location.pathname === '/signup')) {
      window.history.replaceState(null, '', '/');
    }
  }, [isLoggedIn, location.pathname]);

  return (
    <div className="min-h-screen">
      {isLoggedIn ? <Navigation onLogout={handleLogout} /> : <PreLoginNavigation />}
      <Routes>
        {isLoggedIn ? (
          <>
            <Route path="/" element={<Landing />} />
            <Route path="/daily-log" element={<DailyLog />} />
            <Route path="/period-tracker" element={<PeriodTracker />} />
            <Route path="/diet" element={<DietRecommendations />} />
            <Route path="/exercise" element={<ExerciseRecommendations />} />
            <Route path="/journal" element={<Journal />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/signin" element={<Navigate to="/" replace />} />
            <Route path="/signup" element={<Navigate to="/" replace />} />
          </>
        ) : (
          <>
            <Route path="/" element={<PreLoginLanding />} />
            <Route path="/signin" element={<SignIn onLogin={handleLogin} />} />
            <Route path="/signup" element={<SignUp />} />
          </>
        )}
        <Route path="*" element={<NotFound />} />
      </Routes>
      {isLoggedIn && <FloatingChatBot />}
    </div>
  );
};

const App = () => {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <AppContent />
        </BrowserRouter>
      </TooltipProvider>
    </QueryClientProvider>
  );
};

export default App;
