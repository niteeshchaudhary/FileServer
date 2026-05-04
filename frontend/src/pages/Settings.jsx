import { Settings as SettingsIcon, User, Shield, Bell } from 'lucide-react';

export default function Settings() {
  const userEmail = localStorage.getItem('user_email') || 'User';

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
            <button className="text-primary-600 border-primary-600 whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm">
              Account
            </button>
            <button className="text-gray-500 border-transparent hover:text-gray-700 hover:border-gray-300 whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm ml-8">
              Security
            </button>
            <button className="text-gray-500 border-transparent hover:text-gray-700 hover:border-gray-300 whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm ml-8">
              Notifications
            </button>
          </nav>
        </div>
        
        <div className="p-6">
          <div className="max-w-2xl">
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

            <div className="mt-8 pt-8 border-t border-gray-200">
              <h3 className="text-lg font-medium leading-6 text-gray-900 mb-4 flex items-center">
                <Shield className="h-5 w-5 mr-2 text-gray-400" /> Security
              </h3>
              <button disabled className="inline-flex items-center px-4 py-2 border border-gray-300 shadow-sm text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 opacity-50 cursor-not-allowed">
                Change Password (Coming Soon)
              </button>
            </div>
            
            <div className="mt-8 pt-8 border-t border-gray-200">
              <h3 className="text-lg font-medium leading-6 text-gray-900 mb-4 flex items-center">
                <Bell className="h-5 w-5 mr-2 text-gray-400" /> Notifications
              </h3>
              <div className="flex items-start">
                <div className="flex items-center h-5">
                  <input id="comments" name="comments" type="checkbox" className="focus:ring-primary-500 h-4 w-4 text-primary-600 border-gray-300 rounded" disabled />
                </div>
                <div className="ml-3 text-sm">
                  <label htmlFor="comments" className="font-medium text-gray-700 opacity-50">Email alerts for deleted files</label>
                  <p className="text-gray-500 opacity-50">Get notified when a file is permanently deleted.</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
