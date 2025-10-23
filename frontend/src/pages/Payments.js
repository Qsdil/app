import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { API } from '../App';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { CreditCard, CheckCircle2 } from 'lucide-react';
import Layout from '../components/Layout';

// Load Razorpay script
const loadRazorpayScript = () => {
  return new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
};

export default function Payments() {
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState(null);
  const [razorpayLoaded, setRazorpayLoaded] = useState(false);

  useEffect(() => {
    fetchPlans();
    loadRazorpayScript().then((loaded) => {
      setRazorpayLoaded(loaded);
      if (!loaded) {
        toast.error('Failed to load payment gateway. Please refresh the page.');
      }
    });
  }, []);

  const fetchPlans = async () => {
    try {
      const response = await axios.get(`${API}/plans`);
      setPlans(response.data);
    } catch (error) {
      toast.error('Failed to fetch plans');
    }
  };

  const handleRazorpayPayment = async (planId) => {
    if (!razorpayLoaded) {
      toast.error('Payment gateway not loaded. Please refresh the page.');
      return;
    }

    setLoading(true);
    setSelectedPlan(planId);
    
    try {
      const token = localStorage.getItem('token');
      const user = JSON.parse(localStorage.getItem('user') || '{}');
      
      // Create Razorpay order
      const response = await axios.post(
        `${API}/payments/razorpay/create-order?plan_id=${planId}`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      
      const { razorpay_order_id, amount_in_paise, order_id, key_id } = response.data;
      
      // Configure Razorpay options
      const options = {
        key: key_id,
        amount: amount_in_paise,
        currency: 'INR',
        name: 'EmailVerifier',
        description: 'Purchase Credits',
        order_id: razorpay_order_id,
        handler: async (response) => {
          // Payment successful, verify on backend
          try {
            await axios.post(
              `${API}/payments/razorpay/verify`,
              {
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
                order_id: order_id
              },
              { headers: { Authorization: `Bearer ${token}` } }
            );
            
            toast.success('Payment successful! Credits added to your account.');
            
            // Refresh page to update credits
            setTimeout(() => {
              window.location.reload();
            }, 1500);
          } catch (error) {
            toast.error('Payment verification failed. Please contact support.');
            console.error('Verification error:', error);
          }
        },
        prefill: {
          name: user.email?.split('@')[0] || 'User',
          email: user.email || '',
          contact: ''
        },
        theme: {
          color: '#3B82F6'
        },
        modal: {
          ondismiss: () => {
            setLoading(false);
            setSelectedPlan(null);
            toast.info('Payment cancelled');
          }
        }
      };
      
      const razorpay = new window.Razorpay(options);
      razorpay.open();
      
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Payment initiation failed');
      console.error('Payment error:', error);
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
                  onClick={() => handleRazorpayPayment(plan.id)}
                  className="w-full"
                  disabled={loading || !razorpayLoaded}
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
                <p className="font-semibold">Razorpay</p>
                <Badge className="mt-2 bg-green-600">Active</Badge>
                <p className="text-xs text-gray-500 mt-1">Cards, UPI, Net Banking</p>
              </div>
              <div className="p-4 border rounded-lg text-center opacity-60">
                <CreditCard className="w-8 h-8 mx-auto text-blue-500 mb-2" />
                <p className="font-semibold">PayPal</p>
                <Badge className="mt-2" variant="secondary">Integrating Soon</Badge>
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

        {!razorpayLoaded && (
          <Card className="glass-card border-orange-500">
            <CardContent className="p-4">
              <p className="text-orange-600 text-sm">
                ⚠️ Payment gateway is loading... If this persists, please refresh the page.
              </p>
            </CardContent>
          </Card>
        )}
      </div>
    </Layout>
  );
}
