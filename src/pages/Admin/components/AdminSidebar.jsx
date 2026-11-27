import { Archive, BarChart3, Bell, Box, ClipboardList, CreditCard, Download, Eye, FileText, Globe, Layers3, LayoutDashboard, Printer, Settings, Users } from 'lucide-react';
import { getContentText } from '../../../services/siteContentApi.js';

const sidebarItems = [
  { id: 'overview', icon: LayoutDashboard },
  { id: 'orders', icon: ClipboardList },
  { id: 'pipeline', icon: Printer },
  { id: 'proofs', icon: Eye },
  { id: 'files', icon: Download },
  { id: 'products', icon: Box },
  { id: 'designs', icon: Layers3 },
  { id: 'users', icon: Users },
  { id: 'notifications', icon: Bell },
  { id: 'payments', icon: CreditCard },
  { id: 'invoices', icon: FileText },
  { id: 'reports', icon: BarChart3 },
  { id: 'site-content', icon: Globe },
  { id: 'archive', icon: Archive },
  { id: 'settings', icon: Settings },
];

const fallbackLabels = { designs: 'Designs', notifications: 'Notifications', payments: 'Payments', invoices: 'Invoices', settings: 'Settings', 'site-content': 'Site Content' };

const AdminSidebar = ({content,  activeSection, onSectionChange }) => {
  const text = key => getContentText(content, key);

  return <aside className="lg:col-span-3">
    <div className="bg-zinc-950 text-white rounded-2xl p-4 border border-zinc-800 sticky top-24">
      <div className="px-3 py-2 mb-3 border-b border-zinc-800">
        <span className="text-[10px] font-mono text-amber-400 uppercase tracking-widest">
          {text('admin.sidebar.eyebrow')}
        </span>
        <h2 className="font-black text-base tracking-tight">{text('admin.sidebar.title')}</h2>
      </div>
      <nav className="space-y-1">
        {sidebarItems.map(item => {
          const Icon = item.icon;
          const isActive = activeSection === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onSectionChange(item.id)}
              className={'w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-mono transition-all ' + (
                isActive
                  ? 'bg-amber-500 text-zinc-950 font-bold'
                  : 'text-zinc-300 hover:bg-zinc-900 hover:text-white'
              )}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{text('admin.navigation.' + item.id) || fallbackLabels[item.id] || item.id}</span>
            </button>
          );
        })}
      </nav>
    </div>
  </aside>;
};

export default AdminSidebar;
