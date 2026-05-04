import { Link, useLocation } from 'react-router-dom';
import { Database, Trash2, Key, Settings, HardDrive, LogOut } from 'lucide-react';
import { cn } from '../utils';

const navItems = [
  { name: 'Buckets', path: '/', icon: Database },
  { name: 'Trash Bin', path: '/trash', icon: Trash2 },
  { name: 'API Keys', path: '/api-keys', icon: Key },
  { name: 'Settings', path: '/settings', icon: Settings },
];

export default function Sidebar({ onLogout }) {
  const location = useLocation();

  return (
    <div className="w-64 bg-gray-900 text-white flex flex-col h-screen border-r border-gray-800">
      <div className="h-16 flex items-center px-6 border-b border-gray-800">
        <HardDrive className="h-6 w-6 text-primary-500 mr-2" />
        <span className="font-bold text-lg tracking-tight">CloudStore</span>
      </div>
      
      <div className="flex-1 overflow-y-auto py-4">
        <nav className="space-y-1 px-3">
          {navItems.map((item) => {
            const isActive = location.pathname === item.path || (item.path !== '/' && location.pathname.startsWith(item.path));
            return (
              <Link
                key={item.name}
                to={item.path}
                className={cn(
                  "flex items-center px-3 py-2 text-sm font-medium rounded-md group transition-colors",
                  isActive 
                    ? "bg-gray-800 text-white" 
                    : "text-gray-300 hover:bg-gray-800 hover:text-white"
                )}
              >
                <item.icon className={cn(
                  "mr-3 flex-shrink-0 h-5 w-5",
                  isActive ? "text-primary-500" : "text-gray-400 group-hover:text-gray-300"
                )} />
                {item.name}
              </Link>
            );
          })}
        </nav>
      </div>
      
      <div className="p-4 border-t border-gray-800">
        <div className="flex items-center mb-4 px-2">
          <div className="w-8 h-8 rounded-full bg-primary-600 flex items-center justify-center text-sm font-bold mr-3">
            {localStorage.getItem('user_email')?.[0]?.toUpperCase() || 'U'}
          </div>
          <div className="overflow-hidden">
            <p className="text-sm font-medium truncate">{localStorage.getItem('user_email')}</p>
          </div>
        </div>
        <button 
          onClick={onLogout}
          className="w-full flex items-center px-3 py-2 text-sm font-medium text-gray-300 rounded-md hover:bg-gray-800 hover:text-white transition-colors"
        >
          <LogOut className="mr-3 h-5 w-5 text-gray-400" />
          Sign Out
        </button>
      </div>
    </div>
  );
}
