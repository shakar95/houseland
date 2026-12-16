import { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { initNativeApp, setNativeRouterNavigator } from '@/lib/nativeBridge';
import { AuthProvider } from '@/context/AuthContext';
import { LanguageProvider } from '@/context/LanguageContext';
import { Layout } from '@/components/layout/Layout';
import { ListingsPage } from '@/pages/ListingsPage';
import { PropertyDetailPage } from '@/pages/PropertyDetailPage';
import { EditPropertyPage } from '@/pages/EditPropertyPage';
import { SubmitPropertyPage } from '@/pages/SubmitPropertyPage';
import { MyPropertiesPage } from '@/pages/MyPropertiesPage';
import { LoginPage } from '@/pages/LoginPage';
import { AboutPage } from '@/pages/AboutPage';
import { PrivacyPolicyPage } from '@/pages/PrivacyPolicyPage';
import { AccountSettingsPage } from '@/pages/AccountSettingsPage';
import { AuthCallbackPage } from '@/pages/AuthCallbackPage';
import { DashboardLayout } from '@/pages/dashboard/DashboardLayout';
import { AnalyticsPage } from '@/pages/dashboard/AnalyticsPage';
import { PropertiesPage } from '@/pages/dashboard/PropertiesPage';
import { NeighborhoodsAdminPage } from '@/pages/dashboard/NeighborhoodsAdminPage';
import { CrmPage } from '@/pages/dashboard/CrmPage';
import { StaffPage } from '@/pages/dashboard/StaffPage';
import { SettingsPage } from '@/pages/dashboard/SettingsPage';

function ScrollToTopOnNavigate() {
  const { pathname } = useLocation();
  useEffect(() => {
    if (pathname === '/' || pathname === '/listings') return;
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    const appMain = document.querySelector('.app-main');
    if (appMain) appMain.scrollTop = 0;
  }, [pathname]);
  return null;
}

function NativeRouterBridge() {
  const navigate = useNavigate();
  useEffect(() => {
    setNativeRouterNavigator({
      goBack: () => navigate(-1),
      goHome: () => navigate('/', { replace: true }),
    });
    return () => setNativeRouterNavigator(null);
  }, [navigate]);
  return null;
}

export default function App() {
  useEffect(() => {
    initNativeApp();
  }, []);

  return (
    <LanguageProvider>
      <AuthProvider>
        <BrowserRouter>
          <NativeRouterBridge />
          <ScrollToTopOnNavigate />
          <Routes>
            <Route element={<Layout />}>
              <Route path="/" element={<ListingsPage />} />
              <Route path="/listings" element={<Navigate to="/" replace />} />
              <Route path="/property/:code" element={<PropertyDetailPage />} />
              <Route path="/property/:code/edit" element={<EditPropertyPage />} />
              <Route path="/submit" element={<SubmitPropertyPage />} />
              <Route path="/my-properties" element={<MyPropertiesPage />} />
              <Route path="/account" element={<AccountSettingsPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
              <Route path="/privacy" element={<Navigate to="/privacy-policy" replace />} />
            </Route>
            <Route path="/auth/callback" element={<AuthCallbackPage />} />
            <Route path="/dashboard" element={<DashboardLayout />}>
              <Route index element={<AnalyticsPage />} />
              <Route path="properties" element={<PropertiesPage />} />
              <Route path="neighborhoods" element={<NeighborhoodsAdminPage />} />
              <Route path="crm" element={<CrmPage />} />
              <Route path="settings" element={<SettingsPage />} />
              <Route path="staff" element={<StaffPage />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </LanguageProvider>
  );
}
