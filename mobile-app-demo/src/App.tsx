import React from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AppStateProvider, useAppState } from "./hooks/useAppState";
import { PhoneShowcaseShell } from "./components/layout/PhoneShowcaseShell";
import { OnboardingFlow } from "./pages/onboarding/OnboardingFlow";
import { HomePage } from "./pages/home/HomePage";
import { ExplorePage } from "./pages/explore/ExplorePage";
import { DrJoeProfilePage } from "./pages/profile/DrJoeProfilePage";
import { AIAssistantPage } from "./pages/ai/AIAssistantPage";
import { AIVoicePage } from "./pages/ai/AIVoicePage";
import { AcademyPage } from "./pages/academy/AcademyPage";
import { StorePage } from "./pages/store/StorePage";
import { MembershipPage } from "./pages/membership/MembershipPage";
import { ConsultationsPage } from "./pages/consultations/ConsultationsPage";
import { VideoMeetingPage } from "./pages/meetings/VideoMeetingPage";
import { CoachingPage, EventsPage } from "./pages/coaching/CoachingEventsPages";
import { CommunityPage } from "./pages/community/CommunityPage";
import { ProfilePage } from "./pages/profile/ProfilePage";
import {
  TenantHomePage,
  TenantMessagesPage,
  TenantPropertyPage,
  TenantRentPage,
  TenantRepairsPage,
} from "./pages/tenant/TenantPortalPages";

function AppRoutes() {
  const { isAuthenticated, currentUser } = useAppState();
  const canSeeMain = currentUser.accessMode === "main" || currentUser.accessMode === "both";
  const canSeeTenant = currentUser.accessMode === "tenant" || currentUser.accessMode === "both";
  const defaultRoute = currentUser.accessMode === "tenant" ? "/tenant" : "/home";

  return (
    <PhoneShowcaseShell>
      {!isAuthenticated ? (
        <Routes>
          <Route path="*" element={<OnboardingFlow />} />
        </Routes>
      ) : (
        <Routes>
          {/* Main Access Routes */}
          {canSeeMain && (
            <>
              <Route path="/home" element={<HomePage />} />
              <Route path="/explore" element={<ExplorePage />} />
              <Route path="/dr-joe" element={<DrJoeProfilePage />} />
              <Route path="/ai" element={<AIAssistantPage />} />
              <Route path="/ai/voice" element={<AIVoicePage />} />
              <Route path="/academy" element={<AcademyPage />} />
              <Route path="/academy/:courseId" element={<AcademyPage />} />
              <Route path="/store" element={<StorePage />} />
              <Route path="/membership" element={<MembershipPage />} />
              <Route path="/bookings" element={<ConsultationsPage />} />
              <Route path="/video-room/:bookingId" element={<VideoMeetingPage />} />
              <Route path="/coaching" element={<CoachingPage />} />
              <Route path="/events" element={<EventsPage />} />
              <Route path="/community" element={<CommunityPage />} />
              <Route path="/profile" element={<ProfilePage />} />
            </>
          )}

          {/* Private Tenant Access Routes */}
          {canSeeTenant && (
            <>
              <Route path="/tenant" element={<TenantHomePage />} />
              <Route path="/tenant/property" element={<TenantPropertyPage />} />
              <Route path="/tenant/rent" element={<TenantRentPage />} />
              <Route path="/tenant/repairs" element={<TenantRepairsPage />} />
              <Route path="/tenant/messages" element={<TenantMessagesPage />} />
            </>
          )}

          <Route path="*" element={<Navigate to={defaultRoute} replace />} />
        </Routes>
      )}
    </PhoneShowcaseShell>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppStateProvider>
        <AppRoutes />
      </AppStateProvider>
    </BrowserRouter>
  );
}
