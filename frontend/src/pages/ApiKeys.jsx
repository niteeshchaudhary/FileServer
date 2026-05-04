import { useState, useEffect } from 'react';
import { Plus, Key, Loader2, Trash2 } from 'lucide-react';
import api from '../api';

export default function ApiKeys() {
  const [keys, setKeys] = useState([]);
  const [buckets, setBuckets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [creating, setCreating] = useState(false);

  const [newKeyData, setNewKeyData] = useState({ name: '', scopes: ['read'], bucket_id: '' });
  const [rawKey, setRawKey] = useState(null);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [keysRes, bucketsRes] = await Promise.all([
        api.get('/apikeys/'),
        api.get('/buckets/')
      ]);
      setKeys(keysRes.data);
      setBuckets(bucketsRes.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setCreating(true);
    try {
      const payload = {
        name: newKeyData.name,
        scopes: newKeyData.scopes,
        bucket_id: newKeyData.bucket_id || null
      };
      const res = await api.post('/apikeys/', payload);
      setRawKey(res.data.raw_key);
      fetchData(); // Refresh list
    } catch (err) {
      alert(err.response?.data?.detail || 'Failed to create API key');
    } finally {
      setCreating(false);
    }
  };

  const handleRevoke = async (id) => {
    if (!confirm('Are you sure you want to revoke this key?')) return;
    try {
      await api.delete(`/apikeys/${id}`);
      fetchData();
    } catch (err) {
      alert('Failed to revoke key');
    }
  };

  const toggleScope = (scope) => {
    const current = newKeyData.scopes;
    if (current.includes(scope)) {
      setNewKeyData({ ...newKeyData, scopes: current.filter(s => s !== scope) });
    } else {
      setNewKeyData({ ...newKeyData, scopes: [...current, scope] });
    }
  };

  if (loading) {
    return <div className="flex justify-center items-center h-full"><Loader2 className="animate-spin h-8 w-8 text-primary-500" /></div>;
  }

  return (
    <div className="max-w-7xl mx-auto">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold text-gray-900">API Keys</h1>
        <button
          onClick={() => { setIsModalOpen(true); setRawKey(null); setNewKeyData({ name: '', scopes: ['read'], bucket_id: '' }); }}
          className="flex items-center px-4 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700 font-medium shadow-sm"
        >
          <Plus className="h-5 w-5 mr-2" />
          Create API Key
        </button>
      </div>

      <div className="bg-white border border-gray-200 rounded-lg shadow-sm overflow-hidden">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Name</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Bucket ID</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Prefix</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Scopes</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Created</th>
              <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {keys.length === 0 ? (
              <tr><td colSpan="5" className="px-6 py-10 text-center text-sm text-gray-500">No API keys found.</td></tr>
            ) : (
              keys.map(key => (
                <tr key={key.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center">
                      <Key className="flex-shrink-0 h-5 w-5 text-gray-400 mr-3" />
                      <div className="text-sm font-medium text-gray-900">{key.name}</div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 font-mono">
                    {key.bucket_id}...
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 font-mono">
                    {key.key_prefix}...
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    <div className="flex gap-1">
                      {key.scopes.map(s => (
                        <span key={s} className="px-2 py-0.5 bg-gray-100 border border-gray-200 rounded text-xs">{s}</span>
                      ))}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {new Date(key.created_at).toLocaleDateString()}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                    <button onClick={() => handleRevoke(key.id)} className="text-red-600 hover:text-red-900 flex items-center justify-end w-full">
                      <Trash2 className="h-4 w-4 mr-1" /> Revoke
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div className="flex items-center justify-center min-h-screen px-4 pt-4 pb-20 text-center sm:p-0">
            <div className="fixed inset-0 transition-opacity" aria-hidden="true" onClick={() => !rawKey && setIsModalOpen(false)}>
              <div className="absolute inset-0 bg-gray-500 opacity-75"></div>
            </div>

            <div className="absolute z-5 inline-block align-bottom bg-white rounded-lg text-left overflow-hidden shadow-xl transform transition-all sm:my-8 sm:align-middle sm:max-w-lg sm:w-full">
              {rawKey ? (
                <div className="bg-white px-4 pt-5 pb-4 sm:p-6 sm:pb-4">
                  <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-green-100 mb-4">
                    <Key className="h-6 w-6 text-green-600" />
                  </div>
                  <h3 className="text-lg font-medium leading-6 text-gray-900 text-center mb-2">API Key Generated!</h3>
                  <div className="mt-2">
                    <p className="text-sm text-gray-500 text-center mb-4">
                      Please copy this key and save it somewhere safe. For security reasons, <strong>we cannot show it to you again.</strong>
                    </p>
                    <div className="bg-gray-50 p-3 rounded border border-gray-200 flex items-center justify-between">
                      <code className="text-sm text-gray-800 font-mono break-all">{rawKey}</code>
                      <button
                        onClick={() => navigator.clipboard.writeText(rawKey)}
                        className="ml-3 px-3 py-1 bg-white border border-gray-300 rounded text-sm hover:bg-gray-50 shadow-sm"
                      >
                        Copy
                      </button>
                    </div>
                  </div>
                  <div className="mt-6 flex justify-center">
                    <button
                      onClick={() => { setIsModalOpen(false); setRawKey(null); }}
                      className="inline-flex justify-center rounded-md border border-transparent shadow-sm px-4 py-2 bg-primary-600 text-base font-medium text-white hover:bg-primary-700 focus:outline-none sm:text-sm"
                    >
                      Done
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleCreate}>
                  <div className="bg-white px-4 pt-5 pb-4 sm:p-6 sm:pb-4">
                    <h3 className="text-lg font-medium leading-6 text-gray-900 mb-4">Create New API Key</h3>
                    <div className="space-y-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700">Name</label>
                        <input
                          type="text"
                          required
                          value={newKeyData.name}
                          onChange={e => setNewKeyData({ ...newKeyData, name: e.target.value })}
                          className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-primary-500 focus:border-primary-500 sm:text-sm"
                          placeholder="e.g. CLI Tool"
                        />
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">Scopes</label>
                        <div className="flex space-x-4">
                          {['read', 'write', 'delete'].map(scope => (
                            <label key={scope} className="flex items-center">
                              <input
                                type="checkbox"
                                checked={newKeyData.scopes.includes(scope)}
                                onChange={() => toggleScope(scope)}
                                className="h-4 w-4 text-primary-600 focus:ring-primary-500 border-gray-300 rounded"
                              />
                              <span className="ml-2 text-sm text-gray-700 capitalize">{scope}</span>
                            </label>
                          ))}
                        </div>
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-gray-700">Scope to Bucket (Optional)</label>
                        <select
                          value={newKeyData.bucket_id}
                          onChange={e => setNewKeyData({ ...newKeyData, bucket_id: e.target.value })}
                          className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-primary-500 focus:border-primary-500 sm:text-sm"
                        >
                          <option value="">All Buckets</option>
                          {buckets.map(b => (
                            <option key={b.id} value={b.id}>{b.name}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>
                  <div className="bg-gray-50 px-4 py-3 sm:px-6 sm:flex sm:flex-row-reverse">
                    <button
                      type="submit"
                      disabled={creating || newKeyData.scopes.length === 0}
                      className="w-full inline-flex justify-center rounded-md border border-transparent shadow-sm px-4 py-2 bg-primary-600 text-base font-medium text-white hover:bg-primary-700 focus:outline-none sm:ml-3 sm:w-auto sm:text-sm disabled:opacity-50"
                    >
                      {creating ? 'Generating...' : 'Generate Key'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsModalOpen(false)}
                      className="mt-3 w-full inline-flex justify-center rounded-md border border-gray-300 shadow-sm px-4 py-2 bg-white text-base font-medium text-gray-700 hover:bg-gray-50 focus:outline-none sm:mt-0 sm:ml-3 sm:w-auto sm:text-sm"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
