import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AdminSidebar from './components/AdminSidebar';
import AdminOverview from './components/AdminOverview';
import OrderManagement from './components/OrderManagement';
import ProductionPipeline from './components/ProductionPipeline';
import ProofManagement from './components/ProofManagement';
import NotificationManagement from './components/NotificationManagement.jsx';
import ProductionFiles from './components/ProductionFiles';
import ProductManagement from './components/ProductManagement';
import DesignManagement from './components/DesignManagement.jsx';
import UserManagement from './components/UserManagement';
import ReportsAnalytics from './components/ReportsAnalytics.jsx';
import CompletedArchive from './components/CompletedArchive.jsx';
import SiteContentManagement from './components/SiteContentManagement.jsx';
import { InvoicesPage, PaymentsPage, SettingsPage } from './components/AdminDataPages.jsx';
import { getContentText } from '../../services/siteContentApi.js';

const Admin = ({content, orders = [], usersList = [], divisionsState = [], dataStatus, showToast, user, refreshSiteContent, initialSection = 'overview' }) => {
  const text = key => getContentText(content, key);
  const [adminSection, setAdminSection] = useState(initialSection);
  const routerNavigate = useNavigate();
  useEffect(() => setAdminSection(initialSection), [initialSection]);
  const changeSection = (section) => {
    setAdminSection(section);
    const paths = { overview: 'dashboard', orders: 'orders', products: 'products', designs: 'designs', users: 'users', notifications: 'notifications', proofs: 'proofs', pipeline: 'production', files: 'files', reports: 'reports', archive: 'archive', payments: 'payments', invoices: 'invoices', settings: 'settings', 'site-content': 'site-content' };
    routerNavigate(`/admin/${paths[section] || 'dashboard'}`);
  };

  const updateOrderStage = () => {
    showToast(text('states.backendUnavailable'), 'error');
  };

  const renderSection = () => {
    switch (adminSection) {
      case 'orders':
        return (
          <OrderManagement
            content={content}
            orders={orders}
            dataStatus={dataStatus}
            showToast={showToast}
            updateOrderStage={updateOrderStage}
          />
        );
      case 'pipeline':
        return (
          <ProductionPipeline
            content={content}
            orders={orders}
            dataStatus={dataStatus}
            updateOrderStage={updateOrderStage}
            onOpenFiles={() => changeSection('files')}
          />
        );
      case 'proofs':
        return (
          <ProofManagement
            user={user}
          />
        );
      case 'files':
        return <ProductionFiles content={content} dataStatus={dataStatus} showToast={showToast} />;
      case 'products':
        return (
          <ProductManagement
            content={content}
            divisionsState={divisionsState}
            dataStatus={dataStatus}
            showToast={showToast}
          />
        );
      case 'designs':
        return <DesignManagement showToast={showToast} />;
      case 'users':
        return <UserManagement content={content} usersList={usersList} dataStatus={dataStatus} showToast={showToast} />;
      case 'notifications':
        return <NotificationManagement />;
      case 'reports':
        return <ReportsAnalytics />;
      case 'archive':
        return <CompletedArchive />;
      case 'payments':
        return <PaymentsPage orders={orders} dataStatus={dataStatus} />;
      case 'invoices':
        return <InvoicesPage content={content} orders={orders} dataStatus={dataStatus} />;
      case 'settings':
        return <SettingsPage />;
      case 'site-content':
        return <SiteContentManagement content={content} dataStatus={dataStatus} refreshSiteContent={refreshSiteContent} />;
      case 'overview':
      default:
        return (
          <AdminOverview onOpenOrders={() => changeSection('orders')} />
        );
    }
  };

  return (
    <div className="bg-stone-100 min-h-screen">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7">
          <AdminSidebar content={content} activeSection={adminSection} onSectionChange={changeSection} />
          <main className="lg:col-span-9 space-y-6">{renderSection()}</main>
        </div>
      </div>
    </div>
  );
};

export default Admin;
