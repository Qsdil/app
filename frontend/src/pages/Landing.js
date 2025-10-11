import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { API } from '../App';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from 'sonner';
import { Mail, Search, Shield, Zap, CheckCircle2, ArrowRight } from 'lucide-react';

export default function Landing() {
  const navigate = useNavigate();
  const [showAuth, setShowAuth] = useState(false);
  const [showOTP, setShowOTP] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSignup = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const response = await axios.post(`${API}/auth/signup`, { email, password });
      toast.success(response.data.message);
      setShowOTP(true);
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Signup failed');
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const response = await axios.post(`${API}/auth/login`, { email, password });
      if (response.data.requires_verification) {
        toast.info(response.data.message);
        setShowOTP(true);
      } else {
        localStorage.setItem('token', response.data.token);
        localStorage.setItem('user', JSON.stringify(response.data.user));
        toast.success('Login successful!');
        navigate('/dashboard');
      }
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOTP = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const response = await axios.post(`${API}/auth/verify-otp`, { email, otp });
      localStorage.setItem('token', response.data.token);
      localStorage.setItem('user', JSON.stringify(response.data.user));
      toast.success('Email verified successfully!');
      navigate('/dashboard');
    } catch (error) {
      toast.error(error.response?.data?.detail || 'OTP verification failed');
    } finally {
      setLoading(false);
    }
  };

  if (showOTP) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 via-white to-green-50 p-4">
        <Card className="w-full max-w-md glass-card">
          <CardHeader className="text-center">
            <CardTitle className="text-2xl font-bold">Verify Your Email</CardTitle>
            <CardDescription>Enter the OTP code sent to {email}</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleVerifyOTP} className="space-y-4">
              <div>
                <Label htmlFor="otp">OTP Code</Label>
                <Input
                  id="otp"
                  data-testid="otp-input"
                  type="text"
                  placeholder="Enter 6-digit code"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  required
                  maxLength={6}
                  className="text-center text-2xl tracking-widest"
                />
              </div>
              <Button data-testid="verify-otp-btn" type="submit" className="w-full" disabled={loading}>
                {loading ? 'Verifying...' : 'Verify Email'}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (showAuth) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 via-white to-green-50 p-4">
        <Card className="w-full max-w-md glass-card">
          <CardHeader className="text-center">
            <CardTitle className="text-2xl font-bold gradient-text">Welcome to EmailVerifier</CardTitle>
            <CardDescription>Verify & find emails with precision</CardDescription>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="login" className="w-full">
              <TabsList className="grid w-full grid-cols-2 mb-6">
                <TabsTrigger data-testid="login-tab" value="login">Login</TabsTrigger>
                <TabsTrigger data-testid="signup-tab" value="signup">Sign Up</TabsTrigger>
              </TabsList>
              
              <TabsContent value="login">
                <form onSubmit={handleLogin} className="space-y-4">
                  <div>
                    <Label htmlFor="login-email">Email</Label>
                    <Input
                      id="login-email"
                      data-testid="login-email-input"
                      type="email"
                      placeholder="you@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                    />
                  </div>
                  <div>
                    <Label htmlFor="login-password">Password</Label>
                    <Input
                      id="login-password"
                      data-testid="login-password-input"
                      type="password"
                      placeholder="••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                    />
                  </div>
                  <Button data-testid="login-submit-btn" type="submit" className="w-full" disabled={loading}>
                    {loading ? 'Logging in...' : 'Login'}
                  </Button>
                </form>
              </TabsContent>
              
              <TabsContent value="signup">
                <form onSubmit={handleSignup} className="space-y-4">
                  <div>
                    <Label htmlFor="signup-email">Email</Label>
                    <Input
                      id="signup-email"
                      data-testid="signup-email-input"
                      type="email"
                      placeholder="you@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                    />
                  </div>
                  <div>
                    <Label htmlFor="signup-password">Password</Label>
                    <Input
                      id="signup-password"
                      data-testid="signup-password-input"
                      type="password"
                      placeholder="••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      minLength={6}
                    />
                  </div>
                  <div className="text-sm text-gray-600 bg-blue-50 p-3 rounded-lg">
                    🎁 Get 20 free credits on signup!
                  </div>
                  <Button data-testid="signup-submit-btn" type="submit" className="w-full" disabled={loading}>
                    {loading ? 'Creating account...' : 'Create Account'}
                  </Button>
                </form>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-green-50">
      {/* Navigation */}
      <nav className="container mx-auto px-4 py-6 flex justify-between items-center">
        <div className="flex items-center space-x-2">
          <Mail className="w-8 h-8 text-blue-600" />
          <span className="text-2xl font-bold gradient-text">EmailVerifier</span>
        </div>
        <Button data-testid="get-started-btn" onClick={() => setShowAuth(true)} className="btn-primary">
          Get Started <ArrowRight className="ml-2 w-4 h-4" />
        </Button>
      </nav>

      {/* Hero Section */}
      <section className="container mx-auto px-4 py-20 text-center">
        <div className="max-w-4xl mx-auto fade-in">
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold mb-6">
            Verify & Find Email Addresses
            <span className="block gradient-text mt-2">With Precision & Speed</span>
          </h1>
          <p className="text-base sm:text-lg text-gray-600 mb-8 max-w-2xl mx-auto">
            Professional email verification and finder tool. Verify deliverability, find email patterns, and ensure your campaigns reach real people.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button data-testid="hero-start-btn" onClick={() => setShowAuth(true)} className="btn-primary text-lg px-8 py-6">
              Start Verifying <ArrowRight className="ml-2 w-5 h-5" />
            </Button>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="container mx-auto px-4 py-20">
        <div className="text-center mb-12">
          <h2 className="text-3xl sm:text-4xl font-bold mb-4">Powerful Features</h2>
          <p className="text-base sm:text-lg text-gray-600">Everything you need for email verification and discovery</p>
        </div>
        
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
          <Card className="card-hover glass-card" data-testid="feature-card-1">
            <CardHeader>
              <Shield className="w-12 h-12 text-blue-600 mb-4" />
              <CardTitle>Email Verification</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-gray-600">Validate email addresses with SMTP, DNS, and syntax checks. Detect disposable, role-based, and catch-all emails.</p>
            </CardContent>
          </Card>
          
          <Card className="card-hover glass-card" data-testid="feature-card-2">
            <CardHeader>
              <Search className="w-12 h-12 text-green-600 mb-4" />
              <CardTitle>Email Finder</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-gray-600">Find email addresses using name and domain. Smart pattern matching with 7+ combinations.</p>
            </CardContent>
          </Card>
          
          <Card className="card-hover glass-card" data-testid="feature-card-3">
            <CardHeader>
              <Zap className="w-12 h-12 text-yellow-600 mb-4" />
              <CardTitle>Bulk Processing</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-gray-600">Process up to 1,000 emails at once. Upload CSV files and download filtered results.</p>
            </CardContent>
          </Card>
          
          <Card className="card-hover glass-card" data-testid="feature-card-4">
            <CardHeader>
              <CheckCircle2 className="w-12 h-12 text-purple-600 mb-4" />
              <CardTitle>API Access</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-gray-600">Integrate verification into your apps. Generate API keys and access programmatically.</p>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Pricing Section */}
      <section className="container mx-auto px-4 py-20">
        <div className="text-center mb-12">
          <h2 className="text-3xl sm:text-4xl font-bold mb-4">Simple, Transparent Pricing</h2>
          <p className="text-base sm:text-lg text-gray-600">Pay only for what you use. No subscriptions.</p>
        </div>
        
        <div className="grid md:grid-cols-3 gap-8 max-w-5xl mx-auto">
          <Card className="card-hover glass-card" data-testid="price-card-1">
            <CardHeader className="text-center">
              <CardTitle className="text-2xl">Starter</CardTitle>
              <div className="text-4xl font-bold gradient-text mt-4">$5</div>
              <CardDescription>1,000 Credits</CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2 text-sm">
                <li className="flex items-center"><CheckCircle2 className="w-4 h-4 text-green-600 mr-2" /> Single verification</li>
                <li className="flex items-center"><CheckCircle2 className="w-4 h-4 text-green-600 mr-2" /> Bulk upload</li>
                <li className="flex items-center"><CheckCircle2 className="w-4 h-4 text-green-600 mr-2" /> Email finder</li>
                <li className="flex items-center"><CheckCircle2 className="w-4 h-4 text-green-600 mr-2" /> API access</li>
              </ul>
            </CardContent>
          </Card>
          
          <Card className="card-hover glass-card border-2 border-blue-500" data-testid="price-card-2">
            <CardHeader className="text-center">
              <div className="text-sm font-semibold text-blue-600 mb-2">MOST POPULAR</div>
              <CardTitle className="text-2xl">Professional</CardTitle>
              <div className="text-4xl font-bold gradient-text mt-4">$10</div>
              <CardDescription>1,500 Credits</CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2 text-sm">
                <li className="flex items-center"><CheckCircle2 className="w-4 h-4 text-green-600 mr-2" /> Everything in Starter</li>
                <li className="flex items-center"><CheckCircle2 className="w-4 h-4 text-green-600 mr-2" /> Priority processing</li>
                <li className="flex items-center"><CheckCircle2 className="w-4 h-4 text-green-600 mr-2" /> Better value</li>
                <li className="flex items-center"><CheckCircle2 className="w-4 h-4 text-green-600 mr-2" /> Email support</li>
              </ul>
            </CardContent>
          </Card>
          
          <Card className="card-hover glass-card" data-testid="price-card-3">
            <CardHeader className="text-center">
              <CardTitle className="text-2xl">Business</CardTitle>
              <div className="text-4xl font-bold gradient-text mt-4">$25</div>
              <CardDescription>5,000 Credits</CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2 text-sm">
                <li className="flex items-center"><CheckCircle2 className="w-4 h-4 text-green-600 mr-2" /> Everything in Professional</li>
                <li className="flex items-center"><CheckCircle2 className="w-4 h-4 text-green-600 mr-2" /> Best value per credit</li>
                <li className="flex items-center"><CheckCircle2 className="w-4 h-4 text-green-600 mr-2" /> Priority support</li>
                <li className="flex items-center"><CheckCircle2 className="w-4 h-4 text-green-600 mr-2" /> Dedicated account</li>
              </ul>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* CTA Section */}
      <section className="container mx-auto px-4 py-20 text-center">
        <Card className="max-w-3xl mx-auto glass-card p-8">
          <h2 className="text-3xl sm:text-4xl font-bold mb-4">Ready to Get Started?</h2>
          <p className="text-base sm:text-lg text-gray-600 mb-8">Sign up now and get 20 free credits to try our service!</p>
          <Button data-testid="cta-start-btn" onClick={() => setShowAuth(true)} className="btn-primary text-lg px-8 py-6">
            Start Free Trial <ArrowRight className="ml-2 w-5 h-5" />
          </Button>
        </Card>
      </section>

      {/* Footer */}
      <footer className="container mx-auto px-4 py-8 text-center text-gray-600 border-t">
        <p>© 2025 EmailVerifier. All rights reserved.</p>
      </footer>
    </div>
  );
}
