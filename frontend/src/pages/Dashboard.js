import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { API } from '../App';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { Mail, Search, Key, CreditCard, LogOut, Shield, FileCheck, FileSearch, BarChart3 } from 'lucide-react';
import Layout from '../components/Layout';

export default function Dashboard() {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [history, setHistory] = useState({ verifications: [], findings: [], transactions: [] });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchUserData();
    fetchHistory();
  }, []);

  const fetchUserData = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get(`${API}/auth/me`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setUser(response.data);
    } catch (error) {
      toast.error('Failed to fetch user data');
    }
  };

  const fetchHistory = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get(`${API}/user/history`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setHistory(response.data);
    } catch (error) {
      toast.error('Failed to fetch history');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/');
  };

  return (
    <Layout>
      <div className="space-y-8" data-testid="dashboard">
        {/* Header */}
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-3xl sm:text-4xl font-bold">Dashboard</h1>
            <p className="text-gray-600 mt-2">Welcome back, {user?.email}</p>
          </div>
          <Button data-testid="logout-btn" onClick={handleLogout} variant="outline" className="flex items-center">
            <LogOut className="w-4 h-4 mr-2" /> Logout
          </Button>
        </div>

        {/* Stats Cards */}
        <div className="grid md:grid-cols-4 gap-6">
          <Card className="glass-card" data-testid="credits-card">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Available Credits</CardTitle>
              <CreditCard className="w-4 h-4 text-blue-600" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold gradient-text">{user?.credits || 0}</div>
              <Button data-testid="buy-credits-btn" onClick={() => navigate('/payments')} size="sm" className="mt-4 w-full">
                Buy More Credits
              </Button>
            </CardContent>
          </Card>

          <Card className="glass-card card-hover cursor-pointer" data-testid="verify-card" onClick={() => navigate('/verify/single')}>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Email Verifier</CardTitle>
              <Mail className="w-4 h-4 text-green-600" />
            </CardHeader>
            <CardContent>
              <p className="text-sm text-gray-600">Verify email addresses</p>
              <div className="text-2xl font-semibold mt-2">{history.verifications.length} jobs</div>
            </CardContent>
          </Card>

          <Card className="glass-card card-hover cursor-pointer" data-testid="finder-card" onClick={() => navigate('/finder/single')}>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">Email Finder</CardTitle>
              <Search className="w-4 h-4 text-purple-600" />
            </CardHeader>
            <CardContent>
              <p className="text-sm text-gray-600">Find email patterns</p>
              <div className="text-2xl font-semibold mt-2">{history.findings.length} jobs</div>
            </CardContent>
          </Card>

          <Card className="glass-card card-hover cursor-pointer" data-testid="api-card" onClick={() => navigate('/api-keys')}>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium">API Access</CardTitle>
              <Key className="w-4 h-4 text-orange-600" />
            </CardHeader>
            <CardContent>
              <p className="text-sm text-gray-600">API keys & docs</p>
              <div className="text-2xl font-semibold mt-2">{user?.api_key ? 'Active' : 'Inactive'}</div>
            </CardContent>
          </Card>
        </div>

        {/* Quick Actions */}
        <Card className="glass-card">
          <CardHeader>
            <CardTitle>Quick Actions</CardTitle>
            <CardDescription>Choose what you want to do</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <Button data-testid="single-verify-btn" onClick={() => navigate('/verify/single')} className="h-24 flex flex-col items-center justify-center">
                <FileCheck className="w-6 h-6 mb-2" />
                Single Verifier
              </Button>
              <Button data-testid="bulk-verify-btn" onClick={() => navigate('/verify/bulk')} className="h-24 flex flex-col items-center justify-center" variant="outline">
                <Mail className="w-6 h-6 mb-2" />
                Bulk Verifier
              </Button>
              <Button data-testid="single-finder-btn" onClick={() => navigate('/finder/single')} className="h-24 flex flex-col items-center justify-center" variant="outline">
                <Search className="w-6 h-6 mb-2" />
                Single Finder
              </Button>
              <Button data-testid="bulk-finder-btn" onClick={() => navigate('/finder/bulk')} className="h-24 flex flex-col items-center justify-center" variant="outline">
                <FileSearch className="w-6 h-6 mb-2" />
                Bulk Finder
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* History */}
        <Card className="glass-card">
          <CardHeader>
            <CardTitle>Recent Activity</CardTitle>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="verifications">
              <TabsList className="grid w-full grid-cols-3">
                <TabsTrigger data-testid="tab-verifications" value="verifications">Verifications</TabsTrigger>
                <TabsTrigger data-testid="tab-findings" value="findings">Findings</TabsTrigger>
                <TabsTrigger data-testid="tab-transactions" value="transactions">Transactions</TabsTrigger>
              </TabsList>
              
              <TabsContent value="verifications" className="space-y-4">
                {history.verifications.length === 0 ? (
                  <p className="text-center text-gray-500 py-8">No verification jobs yet</p>
                ) : (
                  history.verifications.slice(0, 5).map((job) => (
                    <div key={job.id} className="flex justify-between items-center p-4 border rounded-lg">
                      <div>
                        <p className="font-medium">{job.type === 'single' ? 'Single' : 'Bulk'} Verification</p>
                        <p className="text-sm text-gray-600">{new Date(job.created_at).toLocaleString()}</p>
                      </div>
                      <Badge variant={job.status === 'completed' ? 'success' : job.status === 'failed' ? 'destructive' : 'default'}>
                        {job.status}
                      </Badge>
                    </div>
                  ))
                )}
              </TabsContent>
              
              <TabsContent value="findings" className="space-y-4">
                {history.findings.length === 0 ? (
                  <p className="text-center text-gray-500 py-8">No finder jobs yet</p>
                ) : (
                  history.findings.slice(0, 5).map((job) => (
                    <div key={job.id} className="flex justify-between items-center p-4 border rounded-lg">
                      <div>
                        <p className="font-medium">{job.type === 'single' ? 'Single' : 'Bulk'} Finder</p>
                        <p className="text-sm text-gray-600">{new Date(job.created_at).toLocaleString()}</p>
                      </div>
                      <Badge variant={job.status === 'completed' ? 'success' : job.status === 'failed' ? 'destructive' : 'default'}>
                        {job.status}
                      </Badge>
                    </div>
                  ))
                )}
              </TabsContent>
              
              <TabsContent value="transactions" className="space-y-4">
                {history.transactions.length === 0 ? (
                  <p className="text-center text-gray-500 py-8">No transactions yet</p>
                ) : (
                  history.transactions.slice(0, 5).map((tx) => (
                    <div key={tx.id} className="flex justify-between items-center p-4 border rounded-lg">
                      <div>
                        <p className="font-medium">${tx.amount.toFixed(2)} - {tx.credits} credits</p>
                        <p className="text-sm text-gray-600">{new Date(tx.created_at).toLocaleString()}</p>
                      </div>
                      <Badge variant={tx.status === 'completed' ? 'success' : tx.status === 'failed' ? 'destructive' : 'default'}>
                        {tx.status}
                      </Badge>
                    </div>
                  ))
                )}
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>

        {user?.role === 'superadmin' && (
          <Card className="glass-card border-2 border-purple-500">
            <CardHeader>
              <CardTitle className="flex items-center">
                <Shield className="w-5 h-5 mr-2 text-purple-600" />
                Super Admin Access
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Button data-testid="admin-panel-btn" onClick={() => navigate('/admin')} className="w-full">
                <BarChart3 className="w-4 h-4 mr-2" /> Open Admin Panel
              </Button>
            </CardContent>
          </Card>
        )}
      </div>
    </Layout>
  );
}
