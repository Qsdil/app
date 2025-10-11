import { useState } from 'react';
import axios from 'axios';
import { API } from '../App';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { Mail, CheckCircle2, XCircle, AlertTriangle } from 'lucide-react';
import Layout from '../components/Layout';

export default function SingleVerifier() {
  const [email, setEmail] = useState('');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);

  const handleVerify = async (e) => {
    e.preventDefault();
    setLoading(true);
    setResult(null);
    
    try {
      const token = localStorage.getItem('token');
      const response = await axios.post(
        `${API}/verify/single?email=${encodeURIComponent(email)}`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setResult(response.data);
      toast.success('Verification complete!');
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Verification failed');
    } finally {
      setLoading(false);
    }
  };

  const getStatusIcon = (status) => {
    if (status === 'valid') return <CheckCircle2 className="w-5 h-5 text-green-600" />;
    if (status === 'invalid') return <XCircle className="w-5 h-5 text-red-600" />;
    return <AlertTriangle className="w-5 h-5 text-orange-600" />;
  };

  const getStatusBadge = (status) => {
    if (status === 'valid') return <Badge className="bg-green-600">Valid</Badge>;
    if (status === 'invalid') return <Badge className="bg-red-600">Invalid</Badge>;
    return <Badge className="bg-orange-600">Risky</Badge>;
  };

  return (
    <Layout>
      <div className="max-w-3xl mx-auto space-y-8" data-testid="single-verifier-page">
        <div>
          <h1 className="text-3xl sm:text-4xl font-bold">Single Email Verifier</h1>
          <p className="text-gray-600 mt-2">Verify individual email addresses instantly</p>
        </div>

        <Card className="glass-card">
          <CardHeader>
            <CardTitle>Enter Email Address</CardTitle>
            <CardDescription>Verify deliverability and get detailed information</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleVerify} className="space-y-4">
              <div>
                <Label htmlFor="email">Email Address</Label>
                <Input
                  id="email"
                  data-testid="email-input"
                  type="email"
                  placeholder="user@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="text-lg"
                />
              </div>
              <Button data-testid="verify-btn" type="submit" className="w-full" disabled={loading}>
                {loading ? (
                  <div className="flex items-center">
                    <div className="spinner mr-2"></div>
                    Verifying...
                  </div>
                ) : (
                  <>
                    <Mail className="w-4 h-4 mr-2" /> Verify Email (1 credit)
                  </>
                )}
              </Button>
            </form>
          </CardContent>
        </Card>

        {result && (
          <Card className="glass-card fade-in" data-testid="result-card">
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <span>Verification Result</span>
                {getStatusBadge(result.status)}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid md:grid-cols-2 gap-4">
                <div className="p-4 bg-gray-50 rounded-lg">
                  <p className="text-sm text-gray-600 mb-1">Email</p>
                  <p className="font-semibold">{result.email}</p>
                </div>
                
                <div className="p-4 bg-gray-50 rounded-lg">
                  <p className="text-sm text-gray-600 mb-1">Status</p>
                  <div className="flex items-center">
                    {getStatusIcon(result.status)}
                    <span className="font-semibold ml-2 capitalize">{result.status}</span>
                  </div>
                </div>
                
                <div className="p-4 bg-gray-50 rounded-lg">
                  <p className="text-sm text-gray-600 mb-1">Reason</p>
                  <p className="font-semibold">{result.reason}</p>
                </div>
                
                <div className="p-4 bg-gray-50 rounded-lg">
                  <p className="text-sm text-gray-600 mb-1">Provider</p>
                  <p className="font-semibold capitalize">{result.provider || 'Unknown'}</p>
                </div>
              </div>

              <div className="grid md:grid-cols-2 gap-4">
                <div className="flex items-center justify-between p-4 border rounded-lg">
                  <span className="text-sm font-medium">Free Email Provider</span>
                  <Badge variant={result.is_free_mail ? 'default' : 'secondary'}>
                    {result.is_free_mail ? 'Yes' : 'No'}
                  </Badge>
                </div>
                
                <div className="flex items-center justify-between p-4 border rounded-lg">
                  <span className="text-sm font-medium">Catch-All Domain</span>
                  <Badge variant={result.is_catch_all ? 'default' : 'secondary'}>
                    {result.is_catch_all ? 'Yes' : 'No'}
                  </Badge>
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </Layout>
  );
}
