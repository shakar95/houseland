import { Outlet } from 'react-router-dom';
import { AppHeader } from './AppHeader';
import { BottomNav } from './BottomNav';
import { CompleteProfileModal } from '@/components/CompleteProfileModal';

export function Layout() {
  return (
    <div className="app-shell">
      <AppHeader />
      <main className="app-main">
        <Outlet />
      </main>
      <BottomNav />
      <CompleteProfileModal />
    </div>
  );
}
