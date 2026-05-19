
import { Link } from 'react-router-dom';
import { Heart } from 'lucide-react';

const PreLoginNavigation = () => {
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
          <div className="flex items-center space-x-6">
            <Link
              to="/"
              className="text-gray-300 hover:text-pink-400 transition-colors duration-300 font-medium"
            >
              Home
            </Link>
            <Link
              to="/signin"
              className="text-gray-300 hover:text-pink-400 transition-colors duration-300 font-medium"
            >
              Sign In
            </Link>
            <Link
              to="/signup"
              className="pcos-button text-sm"
            >
              Sign Up
            </Link>
          </div>
        </div>
      </div>
    </nav>
  );
};

export default PreLoginNavigation;
