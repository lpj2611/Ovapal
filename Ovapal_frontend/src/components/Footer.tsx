
import { Heart } from 'lucide-react';

const Footer = () => {
  const currentYear = new Date().getFullYear();
  return (
    <footer className="py-8 px-4 bg-gray-900 border-t border-pink-800/30">
      <div className="max-w-4xl mx-auto text-center flex flex-col items-center space-y-3">
        <div className="flex items-center justify-center space-x-2 text-white text-lg font-semibold">
          <div className="bg-gradient-to-r from-pink-600 to-purple-600 p-2 rounded-xl flex items-center">
            <Heart className="w-6 h-6 text-white" />
          </div>
          <span className="bg-gradient-to-r from-pink-400 to-purple-400 bg-clip-text text-transparent font-bold text-xl">
            Ovapal
          </span>
          <span className="ml-2 text-base font-normal text-gray-300">
            | Made with <span role="img" aria-label="love">💕</span> for women managing PCOS
          </span>
        </div>
        <div className="text-gray-400 text-sm mt-1">
          Made for women, by women.
        </div>
        <div className="text-gray-500 text-xs mt-1">
          &copy; {currentYear} Ovapal. All rights reserved.
        </div>
      </div>
    </footer>
  );
};

export default Footer;
