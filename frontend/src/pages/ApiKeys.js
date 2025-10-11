import { useState, useEffect } from 'react';
import axios from 'axios';
import { API } from '../App';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { toast } from 'sonner';
import { Key, Copy, Eye, EyeOff, Code } from 'lucide-react';
import Layout from '../components/Layout';

export default function ApiKeys() {
  const [apiKey, setApiKey] = useState(null);
  const [showKey, setShowKey] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchApiKey();
  }, []);

  const fetchApiKey = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get(`${API}/auth/me`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setApiKey(response.data.api_key);
    } catch (error) {
      toast.error('Failed to fetch API key');
    }
  };

  const generateApiKey = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      const response = await axios.post(`${API}/auth/generate-api-key`, {}, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setApiKey(response.data.api_key);
      toast.success('API key generated successfully!');
    } catch (error) {
      toast.error('Failed to generate API key');
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text);
    toast.success('Copied to clipboard!');
  };

  const maskKey = (key) => {
    if (!key) return '';
    return key.substring(0, 10) + '...' + key.substring(key.length - 10);
  };

  return (
    <Layout>
      <div className="max-w-4xl mx-auto space-y-8" data-testid="api-keys-page">
        <div>
          <h1 className="text-3xl sm:text-4xl font-bold">API Access</h1>
          <p className="text-gray-600 mt-2">Integrate email verification into your applications</p>
        </div>

        <Card className="glass-card">
          <CardHeader>
            <CardTitle className="flex items-center">
              <Key className="w-5 h-5 mr-2 text-orange-600" />
              Your API Key
            </CardTitle>
            <CardDescription>Use this key to authenticate API requests</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {apiKey ? (
              <div className="space-y-4">
                <div className="flex gap-2">
                  <Input
                    data-testid="api-key-display"
                    value={showKey ? apiKey : maskKey(apiKey)}
                    readOnly
                    className="font-mono"
                  />
                  <Button
                    data-testid="toggle-visibility-btn"
                    onClick={() => setShowKey(!showKey)}
                    variant="outline"
                    size="icon"
                  >
                    {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </Button>
                  <Button
                    data-testid="copy-key-btn"
                    onClick={() => copyToClipboard(apiKey)}
                    variant="outline"
                    size="icon"
                  >
                    <Copy className="w-4 h-4" />
                  </Button>
                </div>
                <Button
                  data-testid="regenerate-btn"
                  onClick={generateApiKey}
                  variant="destructive"
                  className="w-full"
                  disabled={loading}
                >
                  Regenerate API Key
                </Button>
                <p className="text-sm text-red-600">
                  Warning: Regenerating will invalidate your current key
                </p>
              </div>
            ) : (
              <div className="text-center py-8">
                <Key className="w-16 h-16 mx-auto text-gray-400 mb-4" />
                <p className="text-gray-600 mb-4">You don't have an API key yet</p>
                <Button data-testid="generate-btn" onClick={generateApiKey} disabled={loading}>
                  {loading ? 'Generating...' : 'Generate API Key'}
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="glass-card">
          <CardHeader>
            <CardTitle className="flex items-center">
              <Code className="w-5 h-5 mr-2 text-blue-600" />
              API Documentation
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div>
              <h3 className="font-semibold mb-2">Base URL</h3>
              <code className="block p-3 bg-gray-100 rounded-lg text-sm">
                {process.env.REACT_APP_BACKEND_URL}/api
              </code>
            </div>

            <div>
              <h3 className="font-semibold mb-2">Authentication</h3>
              <p className="text-sm text-gray-600 mb-2">Include your API key in the Authorization header:</p>
              <code className="block p-3 bg-gray-100 rounded-lg text-sm">
                Authorization: Bearer YOUR_API_KEY
              </code>
            </div>

            <div>
              <h3 className="font-semibold mb-2">Verify Single Email</h3>
              <code className="block p-3 bg-gray-100 rounded-lg text-sm overflow-x-auto">
                POST /verify/single?email=user@example.com
              </code>
              <p className="text-sm text-gray-600 mt-2">Response:</p>
              <pre className="p-3 bg-gray-100 rounded-lg text-xs overflow-x-auto mt-2">
{`{
  "email": "user@example.com",
  "status": "valid",
  "reason": "smtp_ok",
  "is_free_mail": true,
  "is_catch_all": false,
  "provider": "gmail"
}`}
              </pre>
            </div>

            <div>
              <h3 className="font-semibold mb-2">Find Email</h3>
              <code className="block p-3 bg-gray-100 rounded-lg text-sm overflow-x-auto">
                POST /finder/single?first_name=John&last_name=Doe&domain=example.com
              </code>
              <p className="text-sm text-gray-600 mt-2">Response:</p>
              <pre className="p-3 bg-gray-100 rounded-lg text-xs overflow-x-auto mt-2">
{`{
  "found": true,
  "email": "john.doe@example.com",
  "pattern": "first.last@domain",
  "attempts": 1,
  "provider": "gsuite"
}`}
              </pre>
            </div>

            <div>
              <h3 className="font-semibold mb-2">Bulk Verification</h3>
              <code className="block p-3 bg-gray-100 rounded-lg text-sm overflow-x-auto">
                POST /verify/bulk
              </code>
              <p className="text-sm text-gray-600 mt-2">Upload CSV file with "email" column (multipart/form-data)</p>
              <p className="text-sm text-gray-600 mt-2">Response:</p>
              <pre className="p-3 bg-gray-100 rounded-lg text-xs overflow-x-auto mt-2">
{`{
  "job_id": "uuid-here",
  "status": "pending",
  "total_count": 100
}`}
              </pre>
            </div>

            <div>
              <h3 className="font-semibold mb-2">Check Job Status</h3>
              <code className="block p-3 bg-gray-100 rounded-lg text-sm overflow-x-auto">
                GET /verify/job/JOB_ID
              </code>
            </div>

            <div>
              <h3 className="font-semibold mb-2">Download Results</h3>
              <code className="block p-3 bg-gray-100 rounded-lg text-sm overflow-x-auto">
                GET /verify/job/JOB_ID/download?filter_type=all
              </code>
              <p className="text-sm text-gray-600 mt-2">Filter types: all, valid, risky, risky_invalid</p>
            </div>

            <div className="p-4 bg-blue-50 rounded-lg">
              <p className="text-sm text-gray-700">
                <strong>Note:</strong> All API requests consume credits from your account. Single verification = 1 credit, Email finding = 1-7 credits depending on patterns tried.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
}
