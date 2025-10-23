import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { API } from '../App';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { Shield, Settings, DollarSign, BarChart3, Mail, Plus, Edit, Trash2, Eye, EyeOff } from 'lucide-react';
import Layout from '../components/Layout';

export default function AdminPanel() {
  const [stats, setStats] = useState(null);
  const [seoSettings, setSeoSettings] = useState(null);
  const [plans, setPlans] = useState([]);
  const [paymentProviders, setPaymentProviders] = useState([]);
  const [combinations, setCombinations] = useState([]);
  const [loading, setLoading] = useState(false);

  // Plan management states
  const [showPlanModal, setShowPlanModal] = useState(false);
  const [editingPlan, setEditingPlan] = useState(null);
  const [planForm, setPlanForm] = useState({
    name: '',
    price: '',
    credits: '',
    is_active: true
  });

  useEffect(() => {
    fetchStats();
    fetchSEOSettings();
    fetchPlans();
    fetchPaymentProviders();
    fetchCombinations();
  }, []);

  const fetchStats = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get(`${API}/admin/stats`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setStats(response.data);
    } catch (error) {
      toast.error('Failed to fetch stats');
    }
  };

  const fetchSEOSettings = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get(`${API}/admin/seo`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setSeoSettings(response.data);
    } catch (error) {
      toast.error('Failed to fetch SEO settings');
    }
  };

  const fetchPlans = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get(`${API}/admin/plans`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setPlans(response.data);
    } catch (error) {
      toast.error('Failed to fetch plans');
    }
  };

  const fetchPaymentProviders = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get(`${API}/admin/payment-providers`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setPaymentProviders(response.data);
    } catch (error) {
      toast.error('Failed to fetch payment providers');
    }
  };

  const fetchCombinations = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get(`${API}/admin/finder-combinations`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setCombinations(response.data);
    } catch (error) {
      toast.error('Failed to fetch combinations');
    }
  };

  const updateSEOSettings = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      await axios.put(`${API}/admin/seo`, seoSettings, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success('SEO settings updated successfully!');
    } catch (error) {
      toast.error('Failed to update SEO settings');
    } finally {
      setLoading(false);
    }
  };

  // Plan Management Functions
  const openCreatePlanModal = () => {
    setPlanForm({ name: '', price: '', credits: '', is_active: true });
    setEditingPlan(null);
    setShowPlanModal(true);
  };

  const openEditPlanModal = (plan) => {
    setPlanForm({
      name: plan.name,
      price: plan.price.toString(),
      credits: plan.credits.toString(),
      is_active: plan.is_active
    });
    setEditingPlan(plan);
    setShowPlanModal(true);
  };

  const closePlanModal = () => {
    setShowPlanModal(false);
    setPlanForm({ name: '', price: '', credits: '', is_active: true });
    setEditingPlan(null);
  };

  const handleSavePlan = async (e) => {
    e.preventDefault();
    setLoading(true);

    const planData = {
      id: editingPlan?.id || `plan_${Date.now()}`,
      name: planForm.name,
      price: parseFloat(planForm.price),
      credits: parseInt(planForm.credits),
      is_active: planForm.is_active
    };

    try {
      const token = localStorage.getItem('token');
      
      if (editingPlan) {
        // Update existing plan
        await axios.put(`${API}/admin/plans/${editingPlan.id}`, planData, {
          headers: { Authorization: `Bearer ${token}` }
        });
        toast.success('Plan updated successfully!');
      } else {
        // Create new plan
        await axios.post(`${API}/admin/plans`, planData, {
          headers: { Authorization: `Bearer ${token}` }
        });
        toast.success('Plan created successfully!');
      }

      fetchPlans();
      closePlanModal();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to save plan');
    } finally {
      setLoading(false);
    }
  };

  const handleDeletePlan = async (planId, planName) => {
    if (!window.confirm(`Are you sure you want to delete the "${planName}" plan? This action cannot be undone.`)) {
      return;
    }

    try {
      const token = localStorage.getItem('token');
      await axios.delete(`${API}/admin/plans/${planId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success('Plan deleted successfully!');
      fetchPlans();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to delete plan');
    }
  };

  const handleTogglePlanStatus = async (plan) => {
    const updatedPlan = { ...plan, is_active: !plan.is_active };
    
    try {
      const token = localStorage.getItem('token');
      await axios.put(`${API}/admin/plans/${plan.id}`, updatedPlan, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success(`Plan ${updatedPlan.is_active ? 'activated' : 'deactivated'} successfully!`);
      fetchPlans();
    } catch (error) {
      toast.error('Failed to update plan status');
    }
  };

  return (
    <Layout>
      <div className="space-y-8" data-testid="admin-panel">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl sm:text-4xl font-bold flex items-center">
              <Shield className="w-8 h-8 mr-3 text-purple-600" />
              Super Admin Panel
            </h1>
            <p className="text-gray-600 mt-2">Manage application settings and performance</p>
          </div>
        </div>

        {/* Stats Overview */}
        {stats && (
          <div className="grid md:grid-cols-4 gap-6">
            <Card className="glass-card" data-testid="stat-users">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium">Total Users</CardTitle>
                <Shield className="w-4 h-4 text-blue-600" />
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold gradient-text">{stats.total_users}</div>
              </CardContent>
            </Card>

            <Card className="glass-card" data-testid="stat-verifications">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium">Verifications</CardTitle>
                <Mail className="w-4 h-4 text-green-600" />
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold gradient-text">{stats.total_verifications}</div>
              </CardContent>
            </Card>

            <Card className="glass-card" data-testid="stat-findings">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium">Email Findings</CardTitle>
                <BarChart3 className="w-4 h-4 text-purple-600" />
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold gradient-text">{stats.total_findings}</div>
              </CardContent>
            </Card>

            <Card className="glass-card" data-testid="stat-revenue">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium">Total Revenue</CardTitle>
                <DollarSign className="w-4 h-4 text-orange-600" />
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold gradient-text">${stats.total_revenue.toFixed(2)}</div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Admin Tabs */}
        <Card className="glass-card">
          <CardContent className="pt-6">
            <Tabs defaultValue="seo">
              <TabsList className="grid w-full grid-cols-4">
                <TabsTrigger data-testid="tab-seo" value="seo">SEO Settings</TabsTrigger>
                <TabsTrigger data-testid="tab-plans" value="plans">Plans</TabsTrigger>
                <TabsTrigger data-testid="tab-payments" value="payments">Payments</TabsTrigger>
                <TabsTrigger data-testid="tab-combinations" value="combinations">Finder Patterns</TabsTrigger>
              </TabsList>

              {/* SEO Settings Tab */}
              <TabsContent value="seo" className="space-y-4">
                <Card>
                  <CardHeader>
                    <CardTitle>SEO Configuration</CardTitle>
                    <CardDescription>Manage meta tags and SEO settings</CardDescription>
                  </CardHeader>
                  <CardContent>
                    {seoSettings && (
                      <form onSubmit={updateSEOSettings} className="space-y-4">
                        <div>
                          <Label htmlFor="meta_title">Meta Title</Label>
                          <Input
                            id="meta_title"
                            data-testid="meta-title-input"
                            value={seoSettings.meta_title}
                            onChange={(e) => setSeoSettings({ ...seoSettings, meta_title: e.target.value })}
                          />
                        </div>
                        <div>
                          <Label htmlFor="meta_description">Meta Description</Label>
                          <Textarea
                            id="meta_description"
                            data-testid="meta-description-input"
                            value={seoSettings.meta_description}
                            onChange={(e) => setSeoSettings({ ...seoSettings, meta_description: e.target.value })}
                            rows={3}
                          />
                        </div>
                        <div>
                          <Label htmlFor="meta_keywords">Meta Keywords</Label>
                          <Input
                            id="meta_keywords"
                            data-testid="meta-keywords-input"
                            value={seoSettings.meta_keywords}
                            onChange={(e) => setSeoSettings({ ...seoSettings, meta_keywords: e.target.value })}
                          />
                        </div>
                        <div>
                          <Label htmlFor="og_image">OG Image URL</Label>
                          <Input
                            id="og_image"
                            data-testid="og-image-input"
                            value={seoSettings.og_image}
                            onChange={(e) => setSeoSettings({ ...seoSettings, og_image: e.target.value })}
                            placeholder="https://example.com/image.jpg"
                          />
                        </div>
                        <Button data-testid="update-seo-btn" type="submit" disabled={loading}>
                          {loading ? 'Updating...' : 'Update SEO Settings'}
                        </Button>
                      </form>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>

              {/* Plans Tab with Full Management */}
              <TabsContent value="plans" className="space-y-4">
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-lg font-semibold">Manage Pricing Plans</h3>
                  <Button onClick={openCreatePlanModal} data-testid="create-plan-btn">
                    <Plus className="w-4 h-4 mr-2" />
                    Create New Plan
                  </Button>
                </div>

                <div className="grid md:grid-cols-3 gap-4">
                  {plans.map((plan) => (
                    <Card key={plan.id} data-testid={`admin-plan-${plan.name}`} className="relative">
                      <CardHeader>
                        <CardTitle className="flex items-center justify-between">
                          <span>{plan.name}</span>
                          <Badge variant={plan.is_active ? 'default' : 'secondary'}>
                            {plan.is_active ? 'Active' : 'Inactive'}
                          </Badge>
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="space-y-2 text-sm mb-4">
                          <p><strong>Price:</strong> ${plan.price.toFixed(2)}</p>
                          <p><strong>Credits:</strong> {plan.credits.toLocaleString()}</p>
                          <p><strong>Per Credit:</strong> ${(plan.price / plan.credits).toFixed(4)}</p>
                        </div>
                        
                        <div className="flex gap-2 flex-wrap">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => openEditPlanModal(plan)}
                            data-testid={`edit-plan-${plan.name}`}
                          >
                            <Edit className="w-3 h-3 mr-1" />
                            Edit
                          </Button>
                          
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleTogglePlanStatus(plan)}
                            data-testid={`toggle-plan-${plan.name}`}
                          >
                            {plan.is_active ? <EyeOff className="w-3 h-3 mr-1" /> : <Eye className="w-3 h-3 mr-1" />}
                            {plan.is_active ? 'Deactivate' : 'Activate'}
                          </Button>
                          
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => handleDeletePlan(plan.id, plan.name)}
                            data-testid={`delete-plan-${plan.name}`}
                          >
                            <Trash2 className="w-3 h-3 mr-1" />
                            Delete
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </TabsContent>

              {/* Payment Providers Tab */}
              <TabsContent value="payments" className="space-y-4">
                <div className="grid md:grid-cols-2 gap-4">
                  {paymentProviders.map((provider) => (
                    <Card key={provider.id} data-testid={`provider-${provider.name}`}>
                      <CardHeader>
                        <CardTitle className="flex items-center justify-between">
                          <span>{provider.name}</span>
                          <Badge variant={provider.is_active ? 'default' : 'secondary'}>
                            {provider.is_active ? 'Active' : 'Inactive'}
                          </Badge>
                        </CardTitle>
                        <CardDescription className="capitalize">{provider.type}</CardDescription>
                      </CardHeader>
                    </Card>
                  ))}
                </div>
                <Card>
                  <CardContent className="p-6">
                    <p className="text-sm text-gray-600">
                      Payment providers are configured via environment variables and API. Razorpay integration is now active!
                    </p>
                  </CardContent>
                </Card>
              </TabsContent>

              {/* Finder Combinations Tab */}
              <TabsContent value="combinations" className="space-y-4">
                <div className="grid md:grid-cols-2 gap-4">
                  {combinations.map((combo) => (
                    <Card key={combo.id} data-testid={`combo-${combo.order}`}>
                      <CardHeader>
                        <CardTitle className="flex items-center justify-between text-base">
                          <span>#{combo.order} {combo.pattern}</span>
                          <Badge variant={combo.is_active ? 'default' : 'secondary'}>
                            {combo.is_active ? 'Active' : 'Inactive'}
                          </Badge>
                        </CardTitle>
                      </CardHeader>
                    </Card>
                  ))}
                </div>
                <Card>
                  <CardContent className="p-6">
                    <p className="text-sm text-gray-600">
                      These patterns are tried in order when finding emails. You can add custom patterns via API:
                    </p>
                    <code className="block mt-2 p-3 bg-gray-100 rounded text-xs">
                      POST /api/admin/finder-combinations
                    </code>
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </div>

      {/* Plan Create/Edit Modal */}
      {showPlanModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <Card className="w-full max-w-md">
            <CardHeader>
              <CardTitle>{editingPlan ? 'Edit Plan' : 'Create New Plan'}</CardTitle>
              <CardDescription>
                {editingPlan ? 'Update plan details' : 'Add a new pricing plan'}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSavePlan} className="space-y-4">
                <div>
                  <Label htmlFor="plan_name">Plan Name</Label>
                  <Input
                    id="plan_name"
                    value={planForm.name}
                    onChange={(e) => setPlanForm({ ...planForm, name: e.target.value })}
                    placeholder="e.g., Starter, Professional"
                    required
                  />
                </div>
                
                <div>
                  <Label htmlFor="plan_price">Price ($)</Label>
                  <Input
                    id="plan_price"
                    type="number"
                    step="0.01"
                    value={planForm.price}
                    onChange={(e) => setPlanForm({ ...planForm, price: e.target.value })}
                    placeholder="e.g., 9.99"
                    required
                  />
                </div>
                
                <div>
                  <Label htmlFor="plan_credits">Credits</Label>
                  <Input
                    id="plan_credits"
                    type="number"
                    value={planForm.credits}
                    onChange={(e) => setPlanForm({ ...planForm, credits: e.target.value })}
                    placeholder="e.g., 1000"
                    required
                  />
                </div>
                
                <div className="flex items-center space-x-2">
                  <input
                    type="checkbox"
                    id="plan_active"
                    checked={planForm.is_active}
                    onChange={(e) => setPlanForm({ ...planForm, is_active: e.target.checked })}
                    className="w-4 h-4"
                  />
                  <Label htmlFor="plan_active">Active (visible to users)</Label>
                </div>
                
                <div className="flex gap-2 justify-end pt-4">
                  <Button type="button" variant="outline" onClick={closePlanModal}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={loading}>
                    {loading ? 'Saving...' : editingPlan ? 'Update Plan' : 'Create Plan'}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}
    </Layout>
  );
}
