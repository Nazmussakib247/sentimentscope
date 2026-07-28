import { lazy, Suspense } from "react";
import { Loader2 } from "lucide-react";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { DashboardLayout } from "@/components/DashboardLayout";
import ErrorBoundary from "@/components/ErrorBoundary";
import ProtectedRoute from "@/components/ProtectedRoute";

// Route-level code splitting: each page loads on demand.
const Dashboard = lazy(() => import("./pages/Dashboard"));
const Datasets = lazy(() => import("./pages/Datasets"));
const DatasetAnalysis = lazy(() => import("./pages/DatasetAnalysis"));
const Preprocessing = lazy(() => import("./pages/Preprocessing"));
const Training = lazy(() => import("./pages/Training"));
const Predictions = lazy(() => import("./pages/Predictions"));
const BatchPredict = lazy(() => import("./pages/BatchPredict"));
const Visualizations = lazy(() => import("./pages/Visualizations"));
const ModelCompare = lazy(() => import("./pages/ModelCompare"));
const DatasetCompare = lazy(() => import("./pages/DatasetCompare"));
const KaggleImport = lazy(() => import("./pages/KaggleImport"));
const ExportPage = lazy(() => import("./pages/ExportPage"));
const Admin = lazy(() => import("./pages/Admin"));
const Login = lazy(() => import("./pages/Login"));
const Profile = lazy(() => import("./pages/Profile"));
const NotFound = lazy(() => import("./pages/NotFound"));

const queryClient = new QueryClient();

const PageLoader = () => (
  <div className="min-h-[50vh] flex items-center justify-center">
    <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
  </div>
);

const App = () => (
  <ErrorBoundary>
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Sonner />
        <BrowserRouter>
          <Suspense fallback={<PageLoader />}>
            <Routes>
              <Route path="/login" element={<Login />} />
              <Route
                path="/*"
                element={
                  <DashboardLayout>
                    <Suspense fallback={<PageLoader />}>
                      <Routes>
                        <Route path="/" element={<Dashboard />} />
                        <Route path="/datasets" element={<Datasets />} />
                        <Route path="/datasets/:id/analyze" element={<DatasetAnalysis />} />
                        <Route path="/preprocessing" element={<Preprocessing />} />
                        <Route path="/training" element={<Training />} />
                        <Route path="/predictions" element={<Predictions />} />
                        <Route path="/batch" element={<BatchPredict />} />
                        <Route path="/visualizations" element={<Visualizations />} />
                        <Route path="/compare" element={<ModelCompare />} />
                        <Route path="/compare-datasets" element={<DatasetCompare />} />
                        <Route path="/kaggle" element={<KaggleImport />} />
                        <Route path="/export" element={<ExportPage />} />
                        <Route
                          path="/admin"
                          element={
                            <ProtectedRoute>
                              <Admin />
                            </ProtectedRoute>
                          }
                        />
                        <Route
                          path="/profile"
                          element={
                            <ProtectedRoute>
                              <Profile />
                            </ProtectedRoute>
                          }
                        />
                        <Route path="*" element={<NotFound />} />
                      </Routes>
                    </Suspense>
                  </DashboardLayout>
                }
              />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </TooltipProvider>
    </QueryClientProvider>
  </ErrorBoundary>
);

export default App;
