import { BrowserRouter, Route, Routes, useLocation } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import UserProvider from "./context/UserContext";
import { FollowsProvider } from "./context/FollowsContext";
import PageViewTracker from "./components/common/analytics/PageViewTracker";
import DashboardLayout from "./components/layout/DashboardLayout";
import Home from "./components/pages/home/Home";
import Exams from "./components/pages/exams/Exams";
import ExamDetails from "./components/pages/examDetails/ExamDetails";
import Login from "./components/pages/auth/Login";
import Signup from "./components/pages/auth/Signup";
import ProtectedRoutes from "./routes/ProtectedRoutes";
import AdminRoutes from "./routes/AdminRoutes";
import Unauthenticated from "./routes/Unauthenticated";
import Profile from "./components/pages/profile/Profile";
import Recommendations from "./components/pages/recommendations/Recommendations";
import EligibilityAssistant from "./components/pages/assistant/EligibilityAssistant";
import Following from "./components/pages/following/Following";
import Alerts from "./components/pages/alerts/Alerts";
import About from "./components/pages/about/About";
import { PrivacyPolicy, TermsOfUse, Disclaimer, ContactUs } from "./components/pages/legal/LegalPages";
import HowItWorks from "./components/pages/howItWorks/HowItWorks";
import ExamsAdmin from "./components/pages/admin/ExamsAdmin";
import ExamCalendar from "./components/pages/calendar/ExamCalendar";
import Results from "./components/pages/results/Results";
import Applications from "./components/pages/applications/Applications";
import {
  AdmitCardResultsListPage,
  DeadlinesListPage,
  ImportantUpdatesListPage,
} from "./components/pages/dashboard/DashboardFeedPages";

const AppRoutes = () => (
  <Routes>
    <Route path="/" element={<Home />} />
    <Route path="/exams" element={<Exams />} />
    <Route path="/exam/:id" element={<ExamDetails />} />
    <Route path="/admit-cards" element={<Results kind="admit_cards" />} />
    <Route path="/results" element={<Results kind="results" />} />
    <Route path="/deadlines" element={<DeadlinesListPage />} />
    <Route path="/important-updates" element={<ImportantUpdatesListPage />} />
    <Route path="/admit-cards-and-results" element={<AdmitCardResultsListPage />} />
    <Route path="/how-it-works" element={<HowItWorks />} />
    <Route path="/about" element={<About />} />
    <Route path="/privacy" element={<PrivacyPolicy />} />
    <Route path="/terms" element={<TermsOfUse />} />
    <Route path="/disclaimer" element={<Disclaimer />} />
    <Route path="/contact" element={<ContactUs />} />
    <Route path="/calendar" element={<ExamCalendar />} />
    <Route path="/assistant" element={<EligibilityAssistant />} />

    <Route element={<Unauthenticated />}>
      <Route path="/login" element={<Login />} />
      <Route path="/signup" element={<Signup />} />
    </Route>

    <Route element={<ProtectedRoutes />}>
      <Route path="/profile" element={<Profile />} />
      <Route path="/recommendations" element={<Recommendations />} />
      <Route path="/following" element={<Following />} />
      <Route path="/applications" element={<Applications />} />
      <Route path="/alerts" element={<Alerts />} />
    </Route>

    <Route element={<AdminRoutes />}>
      <Route path="/admin/exams" element={<ExamsAdmin />} />
    </Route>
  </Routes>
);

function AppShell() {
  const { pathname } = useLocation();
  const isAuth = pathname === "/login" || pathname === "/signup";

  if (isAuth) {
    return (
      <div className="h-full min-h-screen flex flex-col bg-surface-muted">
        <Toaster position="bottom-right" />
        <div className="flex-1 min-h-0">
          <AppRoutes />
        </div>
      </div>
    );
  }

  return (
    <>
      <Toaster position="bottom-right" />
      <DashboardLayout>
        <AppRoutes />
      </DashboardLayout>
    </>
  );
}

function App() {
  return (
    <BrowserRouter>
      <PageViewTracker />
      <UserProvider>
        <FollowsProvider>
          <AppShell />
        </FollowsProvider>
      </UserProvider>
    </BrowserRouter>
  );
}

export default App;
