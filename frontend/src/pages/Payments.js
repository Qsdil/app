import { useState, useEffect } from 'react';
import axios from 'axios';
import { API } from '../App';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { CreditCard, CheckCircle2 } from 'lucide-react';
import Layout from '../components/Layout';

export default function Payments() {
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState(null);

  useEffect(() => {
    fetchPlans();
  }, []);

  const fetchPlans = async () => {
    try {
      const response = await axios.get(`${API}/plans`);
      setPlans(response.data);
    } catch (error) {
      toast.error('Failed to fetch plans');
    }
  };

  const handlePurchase = async (planId) => {
    setLoading(true);
    setSelectedPlan(planId);
    
    try {
      const token = localStorage.getItem('token');
      const response = await axios.post(
        `${API}/payments/create-order?plan_id=${planId}`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      
      // For demo purposes, we'll simulate payment completion
      // In production, this would redirect to PayPal
      const orderId = response.data.order_id;
      
      toast.info('Redirecting to PayPal... (Demo: Auto-completing payment)');
      
      // Simulate payment completion
      setTimeout(async () => {
        try {
          await axios.post(
            `${API}/payments/complete?order_id=${orderId}&transaction_id=demo_tx_${Date.now()}`,
            {},
            { headers: { Authorization: `Bearer ${token}` } }
          );
          toast.success('Payment completed! Credits added to your account.');
          
          // Refresh user data
          setTimeout(() => {
            window.location.reload();
          }, 1500);
        } catch (error) {
          toast.error('Payment completion failed');
        }
      }, 2000);
      
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Payment initiation failed');
    } finally {
      setLoading(false);
      setSelectedPlan(null);
    }
  };

  return (
    <Layout>
      <div className="max-w-6xl mx-auto space-y-8" data-testid="payments-page">
        <div className="text-center">
          <h1 className="text-3xl sm:text-4xl font-bold">Buy Credits</h1>
          <p className="text-gray-600 mt-2">Choose a plan that fits your needs</p>
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          {plans.map((plan, index) => (
            <Card
              key={plan.id}
              className={`glass-card card-hover ${
                index === 1 ? 'border-2 border-blue-500 relative' : ''
              }`}
              data-testid={`plan-card-${index}`}
            >
              {index === 1 && (
                <div className="absolute -top-4 left-1/2 transform -translate-x-1/2">
                  <Badge className="bg-blue-600 px-4 py-1">MOST POPULAR</Badge>
                </div>
              )}
              <CardHeader className="text-center">
                <CardTitle className="text-2xl">{plan.name}</CardTitle>
                <div className="text-4xl font-bold gradient-text mt-4">
                  ${plan.price.toFixed(2)}
                </div>
                <CardDescription className="text-lg font-semibold">
                  {plan.credits.toLocaleString()} Credits
                </CardDescription>
                <p className="text-sm text-gray-500 mt-2">
                  ${(plan.price / plan.credits * 1000).toFixed(3)} per 1,000 credits
                </p>
              </CardHeader>
              <CardContent className="space-y-4">
                <ul className="space-y-2 text-sm mb-6">
                  <li className="flex items-center">
                    <CheckCircle2 className="w-4 h-4 text-green-600 mr-2" />
                    Single verification
                  </li>
                  <li className="flex items-center">
                    <CheckCircle2 className="w-4 h-4 text-green-600 mr-2" />
                    Bulk upload (1,000 max)
                  </li>
                  <li className="flex items-center">
                    <CheckCircle2 className="w-4 h-4 text-green-600 mr-2" />
                    Email finder
                  </li>
                  <li className="flex items-center">
                    <CheckCircle2 className="w-4 h-4 text-green-600 mr-2" />
                    API access
                  </li>
                  <li className="flex items-center">
                    <CheckCircle2 className="w-4 h-4 text-green-600 mr-2" />
                    Provider detection
                  </li>
                </ul>
                <Button
                  data-testid={`purchase-btn-${index}`}
                  onClick={() => handlePurchase(plan.id)}
                  className="w-full"
                  disabled={loading}
                  variant={index === 1 ? 'default' : 'outline'}
                >
                  {loading && selectedPlan === plan.id ? (
                    <div className="flex items-center">
                      <div className="spinner mr-2"></div>
                      Processing...
                    </div>
                  ) : (
                    <>
                      <CreditCard className="w-4 h-4 mr-2" /> Purchase Now
                    </>
                  )}
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>

        <Card className="glass-card">
          <CardHeader>
            <CardTitle>Payment Methods</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="p-4 border rounded-lg text-center">
                <CreditCard className="w-8 h-8 mx-auto text-blue-600 mb-2" />
                <p className="font-semibold">PayPal</p>
                <Badge className="mt-2 bg-green-600">Active</Badge>
              </div>
              <div className="p-4 border rounded-lg text-center opacity-60">
                <CreditCard className="w-8 h-8 mx-auto text-orange-600 mb-2" />
                <p className="font-semibold">Bitcoin (BTC)</p>
                <Badge className="mt-2" variant="secondary">Coming Soon</Badge>
              </div>
              <div className="p-4 border rounded-lg text-center opacity-60">
                <CreditCard className="w-8 h-8 mx-auto text-purple-600 mb-2" />
                <p className="font-semibold">Ethereum (ETH)</p>
                <Badge className="mt-2" variant="secondary">Coming Soon</Badge>
              </div>
              <div className="p-4 border rounded-lg text-center opacity-60">
                <CreditCard className="w-8 h-8 mx-auto text-blue-500 mb-2" />
                <p className="font-semibold">XRP</p>
                <Badge className="mt-2" variant="secondary">Coming Soon</Badge>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="glass-card bg-gradient-to-r from-blue-50 to-green-50">
          <CardContent className="p-6">
            <div className="flex items-center justify-between flex-wrap gap-4">
              <div>
                <h3 className="text-xl font-bold mb-2">Need more credits?</h3>
                <p className="text-gray-600">Contact us for custom enterprise plans with volume discounts</p>
              </div>
              <Button variant="outline">
                Contact Sales
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
}
