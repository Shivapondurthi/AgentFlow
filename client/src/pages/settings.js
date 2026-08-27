import React, { useEffect, useState } from 'react';
import AppShell from '@/components/AppShell';
import ProtectedRoute from '@/components/ProtectedRoute';
import useAuthStore from '@/store/authStore';
import api from '@/services/api';
import { User, Shield, CheckCircle, XCircle, Database, Settings, Sun, Moon } from 'lucide-react';

export default function SettingsPage() {
  const user = useAuthStore((s) => s.user);
  const token = useAuthStore((s) => s.token);
  
  const [healthData, setHealthData] = useState(null);
  const [loadingHealth, setLoadingHealth] = useState(true);

  useEffect(() => {
    async function fetchHealth() {
      try {
        const res = await api.get('/health');
        if (res.data.success) {
          setHealthData(res.data.data);
        }
      } catch (err) {
        console.error('Failed to fetch health data:', err);
      } finally {
        setLoadingHealth(false);
      }
    }
    fetchHealth();
  }, []);

  const ConfigIndicator = ({ label, isConfigured }) => (
    <div className="flex items-center justify-between py-2 border-b border-slate-100 last:border-0">
      <span className="text-sm text-slate-700">{label}</span>
      <div className="flex items-center space-x-2">
        {isConfigured ? (
          <CheckCircle className="w-4 h-4 text-emerald-500" />
        ) : (
          <XCircle className="w-4 h-4 text-red-500" />
        )}
        <span className={`text-xs font-medium ${isConfigured ? 'text-emerald-700' : 'text-red-700'}`}>
          {isConfigured ? 'Configured' : 'Missing'}
        </span>
      </div>
    </div>
  );

  return (
    <ProtectedRoute>
      <AppShell>
        <div className="max-w-4xl mx-auto space-y-6">
          <h1 className="text-2xl font-semibold text-slate-900 mb-6">Settings</h1>

          {/* Profile Section */}
          <div className="card p-6">
            <div className="flex items-center space-x-3 mb-4">
              <User className="w-5 h-5 text-brand-500" />
              <h2 className="text-lg font-medium text-slate-900">Profile</h2>
            </div>
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Name</label>
                <div className="text-sm text-slate-900 font-medium">{user?.name}</div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Email</label>
                <div className="text-sm text-slate-900 font-medium">{user?.email}</div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Role</label>
                <div className="inline-flex items-center px-2 py-1 rounded bg-slate-100 text-xs font-medium text-slate-700 uppercase">
                  {user?.role}
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* System Health */}
            <div className="card p-6">
              <div className="flex items-center space-x-3 mb-4">
                <Database className="w-5 h-5 text-brand-500" />
                <h2 className="text-lg font-medium text-slate-900">System Health</h2>
              </div>
              
              {loadingHealth ? (
                <div className="animate-pulse space-y-3">
                  <div className="h-4 bg-slate-200 rounded w-full"></div>
                  <div className="h-4 bg-slate-200 rounded w-3/4"></div>
                </div>
              ) : healthData ? (
                <div className="space-y-1">
                  <div className="flex items-center justify-between py-2 border-b border-slate-100">
                    <span className="text-sm text-slate-700">Data Layer</span>
                    <span className="text-xs font-medium text-slate-600 bg-slate-100 px-2 py-1 rounded">
                      {healthData.dataLayer}
                    </span>
                  </div>
                  <ConfigIndicator label="JWT Secret" isConfigured={healthData.config?.hasJwtSecret} />
                  <ConfigIndicator label="Encryption Key" isConfigured={healthData.config?.hasEncryptionKey} />
                  <ConfigIndicator label="Redis URL" isConfigured={healthData.config?.hasRedis} />
                  <ConfigIndicator label="OpenRouter API" isConfigured={healthData.config?.hasOpenRouter} />
                  <ConfigIndicator label="Gemini API" isConfigured={healthData.config?.hasGemini} />
                </div>
              ) : (
                <div className="text-sm text-red-500">Failed to load system health</div>
              )}
            </div>

            <div className="space-y-6">
              {/* Security Controls */}
              <div className="card p-6">
                <div className="flex items-center space-x-3 mb-4">
                  <Shield className="w-5 h-5 text-brand-500" />
                  <h2 className="text-lg font-medium text-slate-900">Security</h2>
                </div>
                
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-500 mb-1">Active Session</label>
                    <div className="text-xs font-mono bg-slate-50 p-2 rounded border border-slate-100 text-slate-600 break-all">
                      {token ? `${token.substring(0, 24)}...` : 'No active token'}
                    </div>
                  </div>
                  
                  <div className="pt-2 border-t border-slate-100">
                    <h3 className="text-sm font-medium text-slate-900 mb-2">Change Password</h3>
                    <div className="space-y-3">
                      <input 
                        type="password" 
                        placeholder="Current password" 
                        className="input-field text-sm w-full"
                        disabled
                      />
                      <input 
                        type="password" 
                        placeholder="New password" 
                        className="input-field text-sm w-full"
                        disabled
                      />
                      <button className="btn-primary w-full opacity-50 cursor-not-allowed" disabled>
                        Update Password
                      </button>
                    </div>
                    <p className="text-xs text-slate-500 mt-2">
                      Password changing is disabled in this environment.
                    </p>
                  </div>
                </div>
              </div>

              {/* Theme Settings */}
              <div className="card p-6">
                <div className="flex items-center space-x-3 mb-4">
                  <Settings className="w-5 h-5 text-brand-500" />
                  <h2 className="text-lg font-medium text-slate-900">Appearance</h2>
                </div>
                
                <div className="flex items-center justify-between">
                  <span className="text-sm text-slate-700">Theme</span>
                  <div className="flex items-center p-1 bg-slate-100 rounded-lg cursor-not-allowed opacity-60">
                    <button className="flex items-center px-3 py-1.5 text-xs font-medium rounded-md bg-white text-slate-900 shadow-sm" disabled>
                      <Sun className="w-3.5 h-3.5 mr-1.5" /> Light
                    </button>
                    <button className="flex items-center px-3 py-1.5 text-xs font-medium rounded-md text-slate-500" disabled>
                      <Moon className="w-3.5 h-3.5 mr-1.5" /> Dark
                    </button>
                  </div>
                </div>
                <p className="text-xs text-slate-400 mt-3">
                  Dark mode is currently disabled in this build per specification D5.
                </p>
              </div>
            </div>
          </div>
        </div>
      </AppShell>
    </ProtectedRoute>
  );
}
