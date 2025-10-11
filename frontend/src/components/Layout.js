import { useNavigate, useLocation } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Mail, Home, Shield, Search, Key, CreditCard, FileCheck, BarChart3, Settings } from 'lucide-react';

export default function Layout({ children }) {
  const navigate = useNavigate();
  const location = useLocation();
  const user = JSON.parse(localStorage.getItem('user') || '{}');

  const navItems = [
    { path: '/dashboard', label: 'Dashboard', icon: Home },
    { path: '/verify/single', label: 'Single Verify', icon: FileCheck },
    { path: '/verify/bulk', label: 'Bulk Verify', icon: Mail },
    { path: '/finder/single', label: 'Single Finder', icon: Search },
    { path: '/finder/bulk', label: 'Bulk Finder', icon: Search },
    { path: '/api-keys', label: 'API Keys', icon: Key },
    { path: '/payments', label: 'Buy Credits', icon: CreditCard },
    { path: '/settings', label: 'Settings', icon: Settings },
  ];

  if (user.role === 'superadmin') {
    navItems.push({ path: '/admin', label: 'Admin Panel', icon: Shield });
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-green-50">
      {/* Top Bar */}
      <div className="bg-white border-b sticky top-0 z-50 shadow-sm">
        <div className="container mx-auto px-4">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center space-x-2 cursor-pointer" onClick={() => navigate('/dashboard')}>
              <Mail className="w-6 h-6 text-blue-600" />
              <span className="text-xl font-bold gradient-text">EmailVerifier</span>
            </div>
            
            <div className="flex items-center space-x-4">
              <div className="px-4 py-2 bg-gradient-to-r from-blue-100 to-green-100 rounded-full" data-testid="credits-display">
                <span className="text-sm font-semibold">{user.credits || 0} Credits</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="container mx-auto px-4 py-8">
        <div className="flex flex-col lg:flex-row gap-8">
          {/* Sidebar */}
          <aside className="lg:w-64 space-y-2">
            <div className="glass-card p-4 space-y-2" data-testid="sidebar-nav">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = location.pathname === item.path;
                return (
                  <Button
                    key={item.path}
                    data-testid={`nav-${item.label.toLowerCase().replace(/\s+/g, '-')}`}
                    onClick={() => navigate(item.path)}
                    variant={isActive ? 'default' : 'ghost'}
                    className="w-full justify-start"
                  >
                    <Icon className="w-4 h-4 mr-2" />
                    {item.label}
                  </Button>
                );
              })}
            </div>
          </aside>

          {/* Main Content Area */}
          <main className="flex-1">
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
