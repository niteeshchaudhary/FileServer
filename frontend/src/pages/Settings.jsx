import { useState, useEffect } from 'react';
import { Settings as SettingsIcon, User, Shield, Bell, Loader2 } from 'lucide-react';
import api from '../api';

export default function Settings() {
  const userEmail = localStorage.getItem('user_email') || 'User';
  const [activeTab, setActiveTab] = useState('Account');

  // Password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);
  const [passwordMsg, setPasswordMsg] = useState({ text: '', type: '' });

  // Notifications state
  const [emailAlerts, setEmailAlerts] = useState(false);

  useEffect(() => {
    api.get('/auth/me').then(res => {
      setEmailAlerts(res.data.email_notifications);
      localStorage.setItem('email_alerts', res.data.email_notifications);
    });
  }, []);

  const handleAlertChange = async (e) => {
    const val = e.target.checked;
    setEmailAlerts(val);
    try {
      await api.patch('/auth/me', { email_notifications: val });
      localStorage.setItem('email_alerts', val);
    } catch (err) {
      alert('Failed to update notification settings');
      setEmailAlerts(!val); // revert
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      setPasswordMsg({ text: 'New passwords do not match', type: 'error' });
      return;
    }
    if (newPassword.length < 6) {
      setPasswordMsg({ text: 'Password must be at least 6 characters', type: 'error' });
      return;
    }

    setChangingPassword(true);
    setPasswordMsg({ text: '', type: '' });
    try {
      await api.post('/auth/change-password', {
        current_password: currentPassword,
        new_password: newPassword
      });
      setPasswordMsg({ text: 'Password changed successfully', type: 'success' });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setPasswordMsg({ text: err.response?.data?.detail || 'Failed to change password', type: 'error' });
    } finally {
      setChangingPassword(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900 flex items-center">
          <SettingsIcon className="h-6 w-6 mr-2 text-gray-500" /> Settings
        </h1>
        <p className="text-sm text-gray-500 mt-1">
          Manage your account settings and preferences.
        </p>
      </div>

      <div className="bg-white border border-gray-200 rounded-lg shadow-sm overflow-hidden">
        <div className="border-b border-gray-200">
          <nav className="flex -mb-px px-6">
            <button 
              onClick={() => setActiveTab('Account')}
              className={`${activeTab === 'Account' ? 'text-primary-600 border-primary-600' : 'text-gray-500 border-transparent hover:text-gray-700 hover:border-gray-300'} whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm`}
            >
              Account
            </button>
            <button 
              onClick={() => setActiveTab('Security')}
              className={`${activeTab === 'Security' ? 'text-primary-600 border-primary-600' : 'text-gray-500 border-transparent hover:text-gray-700 hover:border-gray-300'} whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm ml-8`}
            >
              Security
            </button>
            <button 
              onClick={() => setActiveTab('Notifications')}
              className={`${activeTab === 'Notifications' ? 'text-primary-600 border-primary-600' : 'text-gray-500 border-transparent hover:text-gray-700 hover:border-gray-300'} whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm ml-8`}
            >
              Notifications
            </button>
          </nav>
        </div>
        
        <div className="p-6">
          <div className="max-w-2xl">
            {activeTab === 'Account' && (
              <div>
                <h3 className="text-lg font-medium leading-6 text-gray-900 mb-4 flex items-center">
                  <User className="h-5 w-5 mr-2 text-gray-400" /> Profile Information
                </h3>
                <div className="grid grid-cols-1 gap-y-6 sm:grid-cols-2 sm:gap-x-4">
                  <div className="sm:col-span-2">
                    <label className="block text-sm font-medium text-gray-700">Email Address</label>
                    <div className="mt-1 flex rounded-md shadow-sm">
                      <input
                        type="email"
                        disabled
                        value={userEmail}
                        className="flex-1 block w-full min-w-0 rounded-md sm:text-sm border-gray-300 bg-gray-50 text-gray-500 px-3 py-2 border"
                      />
                    </div>
                    <p className="mt-2 text-sm text-gray-500">Your email is used for login and cannot be changed.</p>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'Security' && (
              <div>
                <h3 className="text-lg font-medium leading-6 text-gray-900 mb-4 flex items-center">
                  <Shield className="h-5 w-5 mr-2 text-gray-400" /> Security
                </h3>
                <form onSubmit={handleChangePassword} className="space-y-4 max-w-sm">
                  {passwordMsg.text && (
                    <div className={`p-3 text-sm rounded ${passwordMsg.type === 'error' ? 'bg-red-50 text-red-700 border border-red-200' : 'bg-green-50 text-green-700 border border-green-200'}`}>
                      {passwordMsg.text}
                    </div>
                  )}
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Current Password</label>
                    <input
                      type="password"
                      required
                      value={currentPassword}
                      onChange={e => setCurrentPassword(e.target.value)}
                      className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-primary-500 focus:border-primary-500 sm:text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">New Password</label>
                    <input
                      type="password"
                      required
                      value={newPassword}
                      onChange={e => setNewPassword(e.target.value)}
                      className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-primary-500 focus:border-primary-500 sm:text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Confirm New Password</label>
                    <input
                      type="password"
                      required
                      value={confirmPassword}
                      onChange={e => setConfirmPassword(e.target.value)}
                      className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-primary-500 focus:border-primary-500 sm:text-sm"
                    />
                  </div>
                  <button 
                    type="submit"
                    disabled={changingPassword}
                    className="inline-flex items-center px-4 py-2 border border-transparent shadow-sm text-sm font-medium rounded-md text-white bg-primary-600 hover:bg-primary-700 disabled:opacity-50"
                  >
                    {changingPassword ? <Loader2 className="animate-spin h-4 w-4 mr-2" /> : null}
                    Update Password
                  </button>
                </form>
              </div>
            )}
            
            {activeTab === 'Notifications' && (
              <div>
                <h3 className="text-lg font-medium leading-6 text-gray-900 mb-4 flex items-center">
                  <Bell className="h-5 w-5 mr-2 text-gray-400" /> Notifications
                </h3>
                <div className="flex items-start">
                  <div className="flex items-center h-5">
                    <input 
                      id="comments" 
                      name="comments" 
                      type="checkbox" 
                      checked={emailAlerts}
                      onChange={handleAlertChange}
                      className="focus:ring-primary-500 h-4 w-4 text-primary-600 border-gray-300 rounded" 
                    />
                  </div>
                  <div className="ml-3 text-sm">
                    <label htmlFor="comments" className="font-medium text-gray-700">Email alerts for deleted files</label>
                    <p className="text-gray-500">Get notified when a file is permanently deleted from the trash.</p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
