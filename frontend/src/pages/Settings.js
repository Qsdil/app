import { useState, useEffect } from 'react';
import axios from 'axios';
import { API } from '../App';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { toast } from 'sonner';
import { Settings as SettingsIcon, Shield, Wifi, WifiOff } from 'lucide-react';
import Layout from '../components/Layout';

export default function Settings() {
  const [useProxy, setUseProxy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get(`${API}/auth/me`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setUseProxy(response.data.use_proxy || false);
    } catch (error) {
      toast.error('Failed to fetch settings');
    } finally {
      setInitialLoading(false);
    }
  };

  const handleProxyToggle = async (checked) => {
    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      await axios.put(
        `${API}/auth/proxy-preference?use_proxy=${checked}`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setUseProxy(checked);
      toast.success(`Proxy ${checked ? 'enabled' : 'disabled'} successfully!`);
    } catch (error) {
      toast.error('Failed to update proxy settings');
    } finally {
      setLoading(false);
    }
  };

  if (initialLoading) {
    return (
      <Layout>
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="spinner"></div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="max-w-4xl mx-auto space-y-8" data-testid="settings-page">
        <div>
          <h1 className="text-3xl sm:text-4xl font-bold flex items-center">
            <SettingsIcon className="w-8 h-8 mr-3" />
            Settings
          </h1>
          <p className="text-gray-600 mt-2">Manage your account preferences</p>
        </div>

        <Card className="glass-card">
          <CardHeader>
            <CardTitle className="flex items-center">
              <Shield className="w-5 h-5 mr-2 text-blue-600" />
              Email Verification Settings
            </CardTitle>
            <CardDescription>Configure how email verification requests are sent</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="flex items-center justify-between p-6 border rounded-lg bg-gradient-to-r from-blue-50 to-purple-50">
              <div className="flex-1">
                <div className="flex items-center mb-2">
                  {useProxy ? (
                    <Wifi className="w-5 h-5 text-blue-600 mr-2" />
                  ) : (
                    <WifiOff className="w-5 h-5 text-gray-600 mr-2" />
                  )}
                  <Label htmlFor="proxy-toggle" className="text-lg font-semibold cursor-pointer">
                    Use Proxy for Verification
                  </Label>
                </div>
                <p className="text-sm text-gray-600">
                  {useProxy
                    ? 'Verification requests will be sent through rotating proxies for better anonymity.'
                    : 'Verification requests will be sent directly from your IP address.'}
                </p>
              </div>
              <Switch
                id="proxy-toggle"
                data-testid="proxy-toggle"
                checked={useProxy}
                onCheckedChange={handleProxyToggle}
                disabled={loading}
              />
            </div>

            <Card className="border-l-4 border-blue-500 bg-blue-50">
              <CardContent className="pt-6">
                <h3 className="font-semibold mb-2 flex items-center">
                  <Shield className="w-4 h-4 mr-2" />
                  About Proxy Usage
                </h3>
                <div className="space-y-2 text-sm text-gray-700">
                  <p>
                    <strong>Direct IP (Default):</strong> Faster verification, uses your server's IP address.
                    Best for most users with good IP reputation.
                  </p>
                  <p>
                    <strong>Proxy Mode:</strong> Uses rotating proxies to distribute requests across multiple
                    IPs. Useful if you're sending high volumes or want to avoid rate limiting.
                  </p>
                  <p className="text-xs text-gray-600 mt-4">
                    <strong>Note:</strong> SMTP verification is performed directly regardless of this setting,
                    as most proxies don't support SMTP protocol. This setting primarily affects DNS lookups
                    and connection patterns.
                  </p>
                </div>
              </CardContent>
            </Card>

            <div className="grid md:grid-cols-2 gap-4">
              <Card>
                <CardContent className="pt-6">
                  <h4 className="font-semibold mb-2 text-green-600">✓ Direct IP Benefits</h4>
                  <ul className="text-sm space-y-1 text-gray-700">
                    <li>• Faster verification speed</li>
                    <li>• More reliable results</li>
                    <li>• No proxy overhead</li>
                    <li>• Better for small volumes</li>
                  </ul>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="pt-6">
                  <h4 className="font-semibold mb-2 text-blue-600">✓ Proxy Benefits</h4>
                  <ul className="text-sm space-y-1 text-gray-700">
                    <li>• Better for high volumes</li>
                    <li>• Distributed IP reputation</li>
                    <li>• Avoid rate limiting</li>
                    <li>• IP rotation support</li>
                  </ul>
                </CardContent>
              </Card>
            </div>
          </CardContent>
        </Card>

        <Card className="glass-card">
          <CardHeader>
            <CardTitle>Current Configuration</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid md:grid-cols-2 gap-4">
              <div className="p-4 bg-gray-50 rounded-lg">
                <p className="text-sm text-gray-600 mb-1">Verification Method</p>
                <p className="font-semibold">{useProxy ? 'Proxy Mode' : 'Direct IP'}</p>
              </div>
              <div className="p-4 bg-gray-50 rounded-lg">
                <p className="text-sm text-gray-600 mb-1">Status</p>
                <p className="font-semibold text-green-600">Active</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
}
