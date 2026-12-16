import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { lazy, Suspense } from "react";
import { BrowserRouter, Route, Routes, useLocation } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AnimatePresence } from "framer-motion";
import { LoaderCircle } from "lucide-react";

import { AdminLayout } from "./components/AdminLayout";

const LandingPage = lazy(() => import("./pages/LandingPage"));
const DetectPage = lazy(() => import("./pages/DetectPage"));
const CsvAnalyzerPage = lazy(() => import("./pages/CsvAnalyzerPage"));
const DemoShopPage = lazy(() => import("./pages/DemoShopPage"));
const AdminLoginPage = lazy(() => import("./pages/AdminLoginPage"));
const AdminDashboard = lazy(() => import("./pages/AdminDashboard"));
const AdminLogsPage = lazy(() => import("./pages/AdminLogsPage"));
const NotFound = lazy(() => import("./pages/NotFound"));

function PageLoading() {
  return <main role="status" className="flex min-h-screen items-center justify-center bg-background px-4 text-sm text-muted-foreground"><div className="flex items-center gap-3"><LoaderCircle className="h-5 w-5 animate-spin text-primary" aria-hidden="true" />Loading ReviewRisk…</div></main>;
}

const queryClient = new QueryClient();

function AnimatedRoutes() {
  const location = useLocation();
  return (
    <AnimatePresence mode="wait">
      <Suspense fallback={<PageLoading />}>
      <Routes location={location} key={location.pathname}>
        <Route path="/" element={<LandingPage />} />
        <Route path="/detect" element={<DetectPage />} />
        <Route path="/csv-analyzer" element={<CsvAnalyzerPage />} />
        <Route path="/demo-shop" element={<DemoShopPage />} />
        <Route path="/admin/login" element={<AdminLoginPage />} />
        <Route element={<AdminLayout />}>
          <Route path="/admin/dashboard" element={<AdminDashboard />} />
          <Route path="/admin/logs" element={<AdminLogsPage />} />
        </Route>
        <Route path="*" element={<NotFound />} />
      </Routes>
      </Suspense>
    </AnimatePresence>
  );
}

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AnimatedRoutes />
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
