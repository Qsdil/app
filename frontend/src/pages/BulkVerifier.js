import { useState, useRef, useEffect } from 'react';
import axios from 'axios';
import { API } from '../App';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { Upload, Download, FileText, RefreshCw } from 'lucide-react';
import Layout from '../components/Layout';

export default function BulkVerifier() {
  const [file, setFile] = useState(null);
  const [jobId, setJobId] = useState(null);
  const [job, setJob] = useState(null);
  const [loading, setLoading] = useState(false);
  const fileInputRef = useRef(null);
  const pollInterval = useRef(null);

  useEffect(() => {
    if (jobId && job?.status !== 'completed' && job?.status !== 'failed') {
      pollInterval.current = setInterval(fetchJobStatus, 3000);
      return () => clearInterval(pollInterval.current);
    }
  }, [jobId, job?.status]);

  const handleFileChange = (e) => {
    const selectedFile = e.target.files[0];
    if (selectedFile) {
      if (!selectedFile.name.endsWith('.csv')) {
        toast.error('Please upload a CSV file');
        return;
      }
      setFile(selectedFile);
      toast.success('File selected: ' + selectedFile.name);
    }
  };

  const handleUpload = async () => {
    if (!file) {
      toast.error('Please select a file first');
      return;
    }

    setLoading(true);
    const formData = new FormData();
    formData.append('file', file);

    try {
      const token = localStorage.getItem('token');
      const response = await axios.post(`${API}/verify/bulk`, formData, {
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'multipart/form-data'
        }
      });
      setJobId(response.data.job_id);
      setJob(response.data);
      toast.success('Upload successful! Processing started...');
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Upload failed');
    } finally {
      setLoading(false);
    }
  };

  const fetchJobStatus = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get(`${API}/verify/job/${jobId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setJob(response.data);
      
      if (response.data.status === 'completed') {
        clearInterval(pollInterval.current);
        toast.success('Verification completed!');
      } else if (response.data.status === 'failed') {
        clearInterval(pollInterval.current);
        toast.error('Verification failed');
      }
    } catch (error) {
      console.error('Failed to fetch job status:', error);
    }
  };

  const handleDownload = async (filterType) => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get(
        `${API}/verify/job/${jobId}/download?filter_type=${filterType}`,
        {
          headers: { Authorization: `Bearer ${token}` },
          responseType: 'blob'
        }
      );
      
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `verified-${filterType}-${jobId}.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      toast.success('Download started!');
    } catch (error) {
      toast.error('Download failed');
    }
  };

  const downloadTemplate = async () => {
    try {
      const response = await axios.get(`${API}/templates/verifier`, {
        responseType: 'blob'
      });
      
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'verifier-template.csv');
      document.body.appendChild(link);
      link.click();
      link.remove();
      toast.success('Template downloaded!');
    } catch (error) {
      toast.error('Failed to download template');
    }
  };

  return (
    <Layout>
      <div className="max-w-4xl mx-auto space-y-8" data-testid="bulk-verifier-page">
        <div>
          <h1 className="text-3xl sm:text-4xl font-bold">Bulk Email Verifier</h1>
          <p className="text-gray-600 mt-2">Upload a CSV file to verify up to 1,000 emails at once</p>
        </div>

        <Card className="glass-card">
          <CardHeader>
            <CardTitle>Upload CSV File</CardTitle>
            <CardDescription>
              Your CSV must have an "email" column. Maximum 1,000 emails per file.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Button data-testid="download-template-btn" onClick={downloadTemplate} variant="outline" className="w-full">
              <Download className="w-4 h-4 mr-2" /> Download CSV Template
            </Button>
            
            <div className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center">
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv"
                onChange={handleFileChange}
                className="hidden"
                data-testid="file-input"
              />
              
              {file ? (
                <div className="space-y-4">
                  <FileText className="w-16 h-16 mx-auto text-blue-600" />
                  <p className="font-semibold">{file.name}</p>
                  <p className="text-sm text-gray-600">{(file.size / 1024).toFixed(2)} KB</p>
                  <div className="flex gap-2 justify-center">
                    <Button data-testid="change-file-btn" onClick={() => fileInputRef.current.click()} variant="outline">
                      Change File
                    </Button>
                    <Button data-testid="upload-btn" onClick={handleUpload} disabled={loading}>
                      {loading ? 'Uploading...' : 'Upload & Verify'}
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <Upload className="w-16 h-16 mx-auto text-gray-400" />
                  <p className="text-gray-600">Click to select a CSV file</p>
                  <Button data-testid="select-file-btn" onClick={() => fileInputRef.current.click()}>
                    Select File
                  </Button>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {job && (
          <Card className="glass-card fade-in" data-testid="job-status-card">
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <span>Job Status</span>
                <Badge variant={job.status === 'completed' ? 'success' : job.status === 'failed' ? 'destructive' : 'default'}>
                  {job.status}
                </Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {job.status === 'processing' && (
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span>Processing...</span>
                    <span>{job.progress}%</span>
                  </div>
                  <Progress value={job.progress} className="h-2" />
                  <div className="flex items-center justify-center text-sm text-gray-600">
                    <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                    Please wait while we verify your emails
                  </div>
                </div>
              )}

              {job.status === 'completed' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="p-4 bg-green-50 rounded-lg">
                      <p className="text-sm text-gray-600 mb-1">Total Processed</p>
                      <p className="text-2xl font-bold text-green-600">{job.total_count}</p>
                    </div>
                    <div className="p-4 bg-blue-50 rounded-lg">
                      <p className="text-sm text-gray-600 mb-1">Progress</p>
                      <p className="text-2xl font-bold text-blue-600">{job.progress}%</p>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <p className="font-semibold mb-3">Download Results:</p>
                    <div className="grid sm:grid-cols-2 gap-2">
                      <Button data-testid="download-all-btn" onClick={() => handleDownload('all')} variant="outline" className="w-full">
                        <Download className="w-4 h-4 mr-2" /> All Results
                      </Button>
                      <Button data-testid="download-valid-btn" onClick={() => handleDownload('valid')} variant="outline" className="w-full">
                        <Download className="w-4 h-4 mr-2" /> Valid Only
                      </Button>
                      <Button data-testid="download-risky-btn" onClick={() => handleDownload('risky')} variant="outline" className="w-full">
                        <Download className="w-4 h-4 mr-2" /> Risky Only
                      </Button>
                      <Button data-testid="download-invalid-btn" onClick={() => handleDownload('risky_invalid')} variant="outline" className="w-full">
                        <Download className="w-4 h-4 mr-2" /> Risky + Invalid
                      </Button>
                    </div>
                  </div>
                </div>
              )}

              {job.status === 'pending' && (
                <div className="text-center py-4">
                  <RefreshCw className="w-8 h-8 mx-auto text-blue-600 animate-spin" />
                  <p className="mt-2 text-gray-600">Job queued for processing...</p>
                </div>
              )}

              {job.status === 'failed' && (
                <div className="text-center py-4 text-red-600">
                  <p>Job failed to process. Please try again.</p>
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </div>
    </Layout>
  );
}
