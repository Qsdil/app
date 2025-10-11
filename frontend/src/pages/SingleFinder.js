import { useState } from 'react';
import axios from 'axios';
import { API } from '../App';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { Search, CheckCircle2, XCircle, Mail } from 'lucide-react';
import Layout from '../components/Layout';

export default function SingleFinder() {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [domain, setDomain] = useState('');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);

  const handleFind = async (e) => {
    e.preventDefault();
    setLoading(true);
    setResult(null);
    
    try {
      const token = localStorage.getItem('token');
      const response = await axios.post(
        `${API}/finder/single?first_name=${encodeURIComponent(firstName)}&last_name=${encodeURIComponent(lastName)}&domain=${encodeURIComponent(domain)}`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setResult(response.data);
      if (response.data.found) {
        toast.success('Email found!');
      } else {
        toast.warning('No valid email found');
      }
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Email finder failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Layout>
      <div className="max-w-3xl mx-auto space-y-8" data-testid="single-finder-page">
        <div>
          <h1 className="text-3xl sm:text-4xl font-bold">Single Email Finder</h1>
          <p className="text-gray-600 mt-2">Find email addresses using name and domain</p>
        </div>

        <Card className="glass-card">
          <CardHeader>
            <CardTitle>Enter Details</CardTitle>
            <CardDescription>We'll search through common email patterns to find the right address</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleFind} className="space-y-4">
              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="firstName">First Name</Label>
                  <Input
                    id="firstName"
                    data-testid="first-name-input"
                    type="text"
                    placeholder="John"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="lastName">Last Name</Label>
                  <Input
                    id="lastName"
                    data-testid="last-name-input"
                    type="text"
                    placeholder="Doe"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    required
                  />
                </div>
              </div>
              <div>
                <Label htmlFor="domain">Domain</Label>
                <Input
                  id="domain"
                  data-testid="domain-input"
                  type="text"
                  placeholder="example.com"
                  value={domain}
                  onChange={(e) => setDomain(e.target.value)}
                  required
                />
              </div>
              <Button data-testid="find-btn" type="submit" className="w-full" disabled={loading}>
                {loading ? (
                  <div className="flex items-center">
                    <div className="spinner mr-2"></div>
                    Searching...
                  </div>
                ) : (
                  <>
                    <Search className="w-4 h-4 mr-2" /> Find Email
                  </>
                )}
              </Button>
              <p className="text-sm text-gray-500 text-center">
                Credits used: {result ? result.attempts : '1-7'} (depends on patterns tried)
              </p>
            </form>
          </CardContent>
        </Card>

        {result && (
          <Card className="glass-card fade-in" data-testid="result-card">
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <span>Search Result</span>
                <Badge variant={result.found ? 'success' : 'destructive'}>
                  {result.found ? 'Found' : 'Not Found'}
                </Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {result.found ? (
                <>
                  <div className="p-6 bg-gradient-to-r from-green-50 to-blue-50 rounded-lg text-center">
                    <CheckCircle2 className="w-12 h-12 text-green-600 mx-auto mb-4" />
                    <p className="text-sm text-gray-600 mb-2">Email Found:</p>
                    <p className="text-2xl font-bold text-green-600 flex items-center justify-center">
                      <Mail className="w-6 h-6 mr-2" />
                      {result.email}
                    </p>
                  </div>

                  <div className="grid md:grid-cols-2 gap-4">
                    <div className="p-4 bg-gray-50 rounded-lg">
                      <p className="text-sm text-gray-600 mb-1">Pattern Used</p>
                      <p className="font-semibold">{result.pattern}</p>
                    </div>
                    
                    <div className="p-4 bg-gray-50 rounded-lg">
                      <p className="text-sm text-gray-600 mb-1">Attempts Made</p>
                      <p className="font-semibold">{result.attempts}</p>
                    </div>
                    
                    <div className="p-4 bg-gray-50 rounded-lg">
                      <p className="text-sm text-gray-600 mb-1">Provider</p>
                      <p className="font-semibold capitalize">{result.provider || 'Unknown'}</p>
                    </div>
                    
                    <div className="p-4 bg-gray-50 rounded-lg">
                      <p className="text-sm text-gray-600 mb-1">Credits Used</p>
                      <p className="font-semibold">{result.attempts}</p>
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
                </>
              ) : (
                <div className="p-6 bg-red-50 rounded-lg text-center">
                  <XCircle className="w-12 h-12 text-red-600 mx-auto mb-4" />
                  <p className="font-semibold text-red-600">No valid email found</p>
                  <p className="text-sm text-gray-600 mt-2">
                    Tried {result.attempts} pattern{result.attempts > 1 ? 's' : ''} for {result.first_name} {result.last_name} @ {result.domain}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        <Card className="glass-card">
          <CardHeader>
            <CardTitle>Email Patterns We Try</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid sm:grid-cols-2 gap-2 text-sm">
              <div className="p-3 bg-blue-50 rounded-lg">first.last@domain.com</div>
              <div className="p-3 bg-blue-50 rounded-lg">first@domain.com</div>
              <div className="p-3 bg-blue-50 rounded-lg">last@domain.com</div>
              <div className="p-3 bg-blue-50 rounded-lg">flast@domain.com</div>
              <div className="p-3 bg-blue-50 rounded-lg">lfirst@domain.com</div>
              <div className="p-3 bg-blue-50 rounded-lg">f.last@domain.com</div>
              <div className="p-3 bg-blue-50 rounded-lg">l.first@domain.com</div>
            </div>
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
}
