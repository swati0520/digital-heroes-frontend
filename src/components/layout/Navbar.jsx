import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { LayoutDashboard, LogIn, LogOut, Menu, User, X } from 'lucide-react';

export default function Navbar({ user, logout }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const navLinks = [
    { path: '/', label: 'Studio Overview' },
    { path: '/catalog', label: 'Product Catalog' },
    { path: '/designer', label: 'Web-to-Print CAD', badge: 'CAD' },
    { path: '/gallery', label: 'Press Archive' },
  ];
  const endSession = async () => {
    try { await logout(); } finally { navigate('/'); setMobileMenuOpen(false); }
  };

  const accountLinks = user?.role === 'customer'
    ? [{ path: '/dashboard', label: 'Client Portal', icon: User }]
    : user?.role === 'admin'
      ? [{ path: '/admin/dashboard', label: 'Admin Dashboard', icon: LayoutDashboard }]
      : [];

  return (
    <header className="sticky top-0 z-40 bg-zinc-950/95 backdrop-blur-md border-b border-zinc-800 text-zinc-100">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <Link to="/" className="flex items-center gap-3 text-left group">
            <div className="w-10 h-10 rounded bg-amber-500 flex items-center justify-center text-zinc-950 font-black text-lg tracking-tighter shadow-inner group-hover:bg-amber-400 transition-colors">DH</div>
            <div>
              <div className="flex items-center gap-2"><span className="font-bold tracking-tight text-white text-lg leading-none">Digital Heroes</span><span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-zinc-800 text-amber-400 border border-zinc-700">W2P</span></div>
              <p className="text-[11px] font-mono text-zinc-400 tracking-widest uppercase mt-0.5">Boutique Industrial Print</p>
            </div>
          </Link>
          <nav className="hidden lg:flex items-center gap-1">
            {navLinks.map(item => <Link key={item.path} to={item.path} aria-current={location.pathname === item.path ? 'page' : undefined} className={`px-3.5 py-2 rounded-md text-sm font-medium transition-all flex items-center gap-2 ${location.pathname === item.path ? 'bg-zinc-800 text-amber-400 shadow-sm' : 'text-zinc-300 hover:text-white hover:bg-zinc-900'}`}>{item.label}{item.badge && <span className="text-[10px] font-mono font-bold px-1.5 py-0.2 bg-amber-500/20 text-amber-400 border border-amber-500/30 rounded">{item.badge}</span>}</Link>)}
          </nav>
          <div className="hidden md:flex items-center gap-2.5">
            {accountLinks.map(({ path, label, icon: Icon }) => <Link key={path} to={path} className="px-3.5 py-2 rounded-md text-xs font-mono uppercase tracking-wider border bg-zinc-900 text-zinc-200 border-zinc-700 hover:border-zinc-500 transition-all flex items-center gap-2"><Icon className="w-3.5 h-3.5 text-amber-500" />{label}</Link>)}
            {user ? <button onClick={endSession} className="px-3.5 py-2 rounded-md text-xs font-mono uppercase tracking-wider border bg-zinc-900 text-zinc-200 border-zinc-700 hover:border-zinc-500 flex items-center gap-2"><LogOut className="w-3.5 h-3.5" />Logout</button> : <>
              <Link to="/login" className="px-3.5 py-2 rounded-md text-xs font-mono uppercase tracking-wider border border-zinc-700 text-zinc-200 hover:bg-zinc-900 flex items-center gap-2"><LogIn className="w-3.5 h-3.5" />Login</Link>
              <Link to="/signup" className="px-3.5 py-2 rounded-md text-xs font-mono uppercase tracking-wider bg-amber-500 text-zinc-950 font-bold">Signup</Link>
            </>}
          </div>
          <button onClick={() => setMobileMenuOpen(!mobileMenuOpen)} className="block lg:hidden p-2 rounded-md text-zinc-300 hover:bg-zinc-800">{mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}</button>
        </div>
      </div>
      {mobileMenuOpen && <div className="lg:hidden bg-zinc-900 border-b border-zinc-800 px-4 pt-2 pb-5 space-y-2">
        {navLinks.map(item => <Link key={item.path} to={item.path} onClick={() => setMobileMenuOpen(false)} className="block px-3 py-2.5 rounded-md text-sm text-zinc-300">{item.label}</Link>)}
        {accountLinks.map(({ path, label }) => <Link key={path} to={path} onClick={() => setMobileMenuOpen(false)} className="block px-3 py-2.5 rounded-md text-sm text-amber-400">{label}</Link>)}
        {user ? <button onClick={endSession} className="w-full px-3 py-2.5 text-left text-sm text-zinc-200">Logout</button> : <div className="flex gap-3 px-3 py-2"><Link to="/login" onClick={() => setMobileMenuOpen(false)} className="text-zinc-200">Login</Link><Link to="/signup" onClick={() => setMobileMenuOpen(false)} className="text-amber-400">Signup</Link></div>}
      </div>}
    </header>
  );
}
