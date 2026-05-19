import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Calendar, Heart, BookOpen, Activity, Coffee, FileText, BarChart3, LogOut, Menu, X } from 'lucide-react';
import { Button } from '@/components/ui/button';


interface NavigationProps {
  onLogout: () => void;
}


const Navigation = ({ onLogout }: NavigationProps) => {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const navItems = [
    { name: 'Home', path: '/', icon: Heart },
    { name: 'Daily Log', path: '/daily-log', icon: FileText },
    { name: 'Period Tracker', path: '/period-tracker', icon: Calendar },
    { name: 'Diet', path: '/diet', icon: Coffee },
    { name: 'Exercise', path: '/exercise', icon: Activity },
    { name: 'Journal', path: '/journal', icon: BookOpen },
    { name: 'Dashboard', path: '/dashboard', icon: BarChart3 },
  ];

  return (
    <nav className="sticky top-0 z-40 bg-gray-900/95 backdrop-blur-sm border-b border-pink-800/30">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <Link to="/" className="flex items-center space-x-2">
            <div className="bg-gradient-to-r from-pink-600 to-purple-600 p-2 rounded-xl">
              <Heart className="w-6 h-6 text-white" />
            </div>
            <span className="text-xl font-semibold bg-gradient-to-r from-pink-400 to-purple-400 bg-clip-text text-transparent">
              Ovapal
            </span>
          </Link>

          {/* Navigation Links */}
          <div className="hidden md:flex items-center space-x-8">
            {navItems.map((item) => {
              const isActive = location.pathname === item.path;
              return (
                <Link
                  key={item.name}
                  to={item.path}
                  className={`flex items-center space-x-2 px-3 py-2 rounded-lg text-sm font-medium transition-all duration-300 ${isActive
                      ? 'bg-gradient-to-r from-pink-600/20 to-purple-600/20 text-pink-400 border border-pink-600/30'
                      : 'text-gray-300 hover:text-pink-400 hover:bg-gray-800/50'
                    }`}
                >
                  <item.icon className="w-4 h-4" />
                  <span>{item.name}</span>
                </Link>
              );
            })}
            <Button
              onClick={() => {
                onLogout();
                navigate('/');
              }}
              variant="ghost"
              className="text-gray-300 hover:text-pink-400 hover:bg-gray-800/50"
            >
              <LogOut className="w-4 h-4 mr-2" />
              Logout
            </Button>

          </div>

          {/* Mobile Menu Button */}
          <div className="md:hidden">
            <button
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="text-gray-300 hover:text-pink-400 transition-colors duration-300 focus:outline-none"
            >
              {isMobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Menu Dropdown */}
      {isMobileMenuOpen && (
        <div className="md:hidden bg-gray-900 border-b border-pink-800/30 animate-in slide-in-from-top-2 duration-300">
          <div className="px-4 pt-2 pb-4 space-y-2 flex flex-col">
            {navItems.map((item) => {
              const isActive = location.pathname === item.path;
              return (
                <Link
                  key={item.name}
                  to={item.path}
                  onClick={() => setIsMobileMenuOpen(false)}
                  className={`flex items-center space-x-3 px-4 py-3 rounded-lg text-base font-medium transition-all duration-300 ${isActive
                      ? 'bg-gradient-to-r from-pink-600/20 to-purple-600/20 text-pink-400 border border-pink-600/30'
                      : 'text-gray-300 hover:text-pink-400 hover:bg-gray-800/50'
                    }`}
                >
                  <item.icon className="w-5 h-5" />
                  <span>{item.name}</span>
                </Link>
              );
            })}
            <Button
              onClick={() => {
                setIsMobileMenuOpen(false);
                onLogout();
                navigate('/');
              }}
              variant="ghost"
              className="w-full justify-start text-base font-medium px-4 py-6 text-gray-300 hover:text-pink-400 hover:bg-gray-800/50"
            >
              <LogOut className="w-5 h-5 mr-3" />
              Logout
            </Button>
          </div>
        </div>
      )}
    </nav>
  );
};

export default Navigation;
