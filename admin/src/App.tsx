import React from 'react';
import { Loader2 } from 'lucide-react';
import { LayoutShell } from './components/LayoutShell';
import { AdminProvider, useAdmin } from './context/AdminContext';
import { AdminLoginView } from './views/AdminLoginView';
import { BannersView } from './views/BannersView';
import { CategoriesView } from './views/CategoriesView';
import { CustomersView } from './views/CustomersView';
import { DashboardView } from './views/DashboardView';
import { DeliveryPartnersView } from './views/DeliveryPartnersView';
import { NotificationsView } from './views/NotificationsView';
import { OrdersView } from './views/OrdersView';
import { ProductsView } from './views/ProductsView';

const AdminRouter: React.FC = () => {
  const { section } = useAdmin();

  switch (section) {
    case 'dashboard':
      return <DashboardView />;
    case 'orders':
      return <OrdersView />;
    case 'delivery_partners':
      return <DeliveryPartnersView />;
    case 'categories':
      return <CategoriesView />;
    case 'products':
      return <ProductsView />;
    case 'banners':
      return <BannersView />;
    case 'customers':
      return <CustomersView />;
    case 'notifications':
      return <NotificationsView />;
  }
};

const AdminGate: React.FC = () => {
  const { adminUser, authLoading } = useAdmin();

  if (authLoading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[#F8FAFC] text-[#0F172A] dark:bg-[#0B1120] dark:text-white">
        <Loader2 className="h-8 w-8 animate-spin text-[#9E1B2A]" />
        <p className="text-xs font-semibold text-[#64748B] dark:text-[#94A3B8]">
          Verifying Firebase Admin Session...
        </p>
      </div>
    );
  }

  if (!adminUser) {
    return <AdminLoginView />;
  }

  return (
    <LayoutShell>
      <AdminRouter />
    </LayoutShell>
  );
};

export function App() {
  return (
    <AdminProvider>
      <AdminGate />
    </AdminProvider>
  );
}

export default App;
