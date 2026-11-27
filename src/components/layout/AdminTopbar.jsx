import { LogOut, Shield } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export default function AdminTopbar({ user, logout }) {
  const navigate = useNavigate();
  const handleLogout = async () => {
    await logout();
    navigate('/', { replace: true });
  };

  return (
    <header className="sticky top-0 z-40 border-b border-zinc-800 bg-zinc-950 text-white">
      <div className="mx-auto flex min-h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded bg-amber-500 font-black text-zinc-950">DH</div>
          <div>
            <div className="font-bold leading-tight">Digital Heroes</div>
            <div className="text-[10px] font-mono uppercase tracking-widest text-amber-400">Admin Panel</div>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className="hidden text-right sm:block">
            <div className="text-sm font-semibold">{user?.name || 'Administrator'}</div>
            <div className="text-[11px] text-zinc-400">{user?.email || 'Admin account'}</div>
          </div>
          <span className="flex items-center gap-1.5 rounded border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-[10px] font-mono uppercase text-amber-400">
            <Shield className="h-3.5 w-3.5" /> Admin
          </span>
          <button onClick={handleLogout} className="flex items-center gap-2 rounded border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-mono uppercase text-zinc-200 hover:border-zinc-500">
            <LogOut className="h-3.5 w-3.5" /> <span className="hidden sm:inline">Logout</span>
          </button>
        </div>
      </div>
    </header>
  );
}
