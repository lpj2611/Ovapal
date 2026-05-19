import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart, Mail, Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';

interface SignInProps {
  onLogin: () => void;
}

type SignInResponse = {
  message?: string;
  accessToken?: string;
};

const SignIn = ({ onLogin }: SignInProps) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      const res = await fetch('http://localhost:5000/auth/signin', {
        method: 'POST',
        credentials: 'include', // important: allow browser to store HttpOnly refresh cookie
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      let data: SignInResponse = {};
      try {
        data = (await res.json()) as SignInResponse;
      } catch {
        // response might be empty or non-JSON
      }

      if (!res.ok) {
        toast({
          title: 'Login Failed',
          description: data.message || `Server returned ${res.status}`,
          variant: 'destructive',
        });
        setIsLoading(false);
        return;
      }

      const accessToken = data.accessToken;
      if (!accessToken) {
        toast({
          title: 'Login Failed',
          description: 'No access token returned from server.',
          variant: 'destructive',
        });
        setIsLoading(false);
        return;
      }

      // Save access token (for demo: localStorage; prefer memory in real prod apps)
      localStorage.setItem('accessToken', accessToken);

      toast({
        title: 'Welcome back!',
        description: 'Login successful.',
      });

      onLogin();
    } catch (error) {
      console.error('Sign in error:', error);
      toast({
        title: 'Server Error',
        description: 'Could not connect to server.',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-gray-800 to-purple-900 flex items-center justify-center px-4">
      <div className="max-w-md w-full">
        <div className="pcos-card p-8">
          <div className="text-center mb-8">
            <div className="bg-gradient-to-r from-pink-600 to-purple-600 p-3 rounded-xl inline-block mb-4">
              <Heart className="w-8 h-8 text-white" />
            </div>
            <h1 className="text-2xl font-bold text-white mb-2">Welcome Back</h1>
            <p className="text-gray-300">Sign in to your Ovapal account</p>
          </div>

          <form onSubmit={handleSignIn} className="space-y-6">
            <div>
              <Label htmlFor="email" className="text-white mb-2 block">
                Email
              </Label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="pcos-input pl-10"
                  placeholder="Enter your email"
                  required
                />
              </div>
            </div>

            <div>
              <Label htmlFor="password" className="text-white mb-2 block">
                Password
              </Label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
                <Input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pcos-input pl-10"
                  placeholder="Enter your password"
                  required
                />
              </div>
            </div>

            <Button type="submit" className="pcos-button w-full" disabled={isLoading}>
              {isLoading ? 'Signing In...' : 'Sign In'}
            </Button>
          </form>

          <div className="mt-6 text-center">
            <Link to="/forgot-password" className="text-pink-400 hover:text-pink-300 text-sm">
              Forgot your password?
            </Link>
          </div>

          <div className="mt-8 text-center">
            <p className="text-gray-300">
              Don't have an account?{' '}
              <Link to="/signup" className="text-pink-400 hover:text-pink-300 font-medium">
                Sign up here
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SignIn;
