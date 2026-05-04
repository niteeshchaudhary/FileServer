import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Database, Globe, Lock, Loader2, Trash2, Layers } from 'lucide-react';
import api from '../api';

export default function Buckets() {
  const [buckets, setBuckets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newBucket, setNewBucket] = useState({ name: '', description: '', is_public: false, is_versioned: false });
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    fetchBuckets();
  }, []);

  const fetchBuckets = async () => {
    try {
      const res = await api.get('/buckets/');
      setBuckets(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setCreating(true);
    
    // Optimistic update - create a temp id and add to list
    const tempId = 'temp-' + Date.now();
    const provisioningBucket = {
      id: tempId,
      name: newBucket.name,
      description: newBucket.description,
      is_public: newBucket.is_public,
      is_versioned: newBucket.is_versioned,
      created_at: new Date().toISOString(),
      status: 'provisioning'
    };
    
    setBuckets(prev => [provisioningBucket, ...prev]);
    setIsModalOpen(false);

    try {
      await api.post('/buckets/', newBucket);
      setNewBucket({ name: '', description: '', is_public: false, is_versioned: false });
      fetchBuckets();
    } catch (err) {
      alert(err.response?.data?.detail || 'Failed to create bucket');
      // Remove the failed provisioning bucket
      setBuckets(prev => prev.filter(b => b.id !== tempId));
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = async (e, id) => {
    e.preventDefault();
    e.stopPropagation();
    if (!confirm('Are you sure you want to delete this bucket? All files will be permanently lost.')) return;
    try {
      await api.delete(`/buckets/${id}`);
      fetchBuckets();
    } catch (err) {
      alert(err.response?.data?.detail || 'Failed to delete bucket');
    }
  };

  if (loading) {
    return <div className="flex justify-center items-center h-full"><Loader2 className="animate-spin h-8 w-8 text-primary-500" /></div>;
  }

  return (
    <div className="max-w-7xl mx-auto">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Buckets</h1>
        <button 
          onClick={() => setIsModalOpen(true)}
          className="flex items-center px-4 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700 font-medium shadow-sm"
        >
          <Plus className="h-5 w-5 mr-2" />
          Create Bucket
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {buckets.map((bucket) => {
          const isProvisioning = bucket.status === 'provisioning';
          
          const CardContent = (
            <>
              <div className="flex items-center justify-between mb-4">
                <div className={`p-2 rounded-lg transition-colors ${isProvisioning ? 'bg-gray-100 text-gray-400' : 'bg-primary-50 text-primary-600 group-hover:bg-primary-100 group-hover:text-primary-700'}`}>
                  {isProvisioning ? <Loader2 className="h-6 w-6 animate-spin" /> : <Database className="h-6 w-6" />}
                </div>
                <div className="flex space-x-2">
                  {!isProvisioning && bucket.is_versioned && (
                    <span className="flex items-center text-xs font-medium text-blue-700 bg-blue-50 px-2.5 py-0.5 rounded-full" title="Versioning Enabled">
                      <Layers className="h-3 w-3 mr-1" /> v
                    </span>
                  )}
                  {isProvisioning ? (
                    <span className="text-xs font-medium text-gray-500 animate-pulse">Provisioning...</span>
                  ) : bucket.is_public ? (
                    <span className="flex items-center text-xs font-medium text-green-700 bg-green-50 px-2.5 py-0.5 rounded-full">
                      <Globe className="h-3 w-3 mr-1" /> Public
                    </span>
                  ) : (
                    <span className="flex items-center text-xs font-medium text-gray-600 bg-gray-100 px-2.5 py-0.5 rounded-full">
                      <Lock className="h-3 w-3 mr-1" /> Private
                    </span>
                  )}
                </div>
              </div>
              <h3 className="text-lg font-semibold text-gray-900 mb-1 pr-8">{bucket.name}</h3>
              {!isProvisioning && <h6 className="text-[10px] text-gray-400 mb-2 font-mono">{bucket.id}</h6>}
              <p className="text-sm text-gray-500 line-clamp-2 h-10">{bucket.description || 'No description provided'}</p>
              <div className="mt-4 pt-4 border-t border-gray-100 text-xs text-gray-400 flex justify-between items-center">
                <span>{isProvisioning ? 'Just now' : `Created ${new Date(bucket.created_at).toLocaleDateString()}`}</span>
              </div>
              {!isProvisioning && (
                <button 
                  onClick={(e) => handleDelete(e, bucket.id)}
                  className="absolute right-4 bottom-4 p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-full transition-colors opacity-0 group-hover:opacity-100"
                  title="Delete Bucket"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </>
          );

          return isProvisioning ? (
            <div key={bucket.id} className="bg-white rounded-lg border border-gray-200 shadow-sm p-6 relative opacity-70 cursor-not-allowed">
              {CardContent}
            </div>
          ) : (
            <Link 
              key={bucket.id} 
              to={`/buckets/${bucket.id}`}
              className="bg-white rounded-lg border border-gray-200 shadow-sm hover:shadow-md hover:border-primary-300 transition-all p-6 block group relative"
            >
              {CardContent}
            </Link>
          );
        })}
      </div>

      {buckets.length === 0 && (
        <div className="text-center py-20 bg-white rounded-lg border border-gray-200 border-dashed">
          <Database className="mx-auto h-12 w-12 text-gray-300" />
          <h3 className="mt-2 text-sm font-medium text-gray-900">No buckets</h3>
          <p className="mt-1 text-sm text-gray-500">Get started by creating a new bucket.</p>
        </div>
      )}

      {isModalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div className="flex items-center justify-center min-h-screen px-4 pt-4 pb-20 text-center sm:p-0">
            <div className="fixed inset-0 transition-opacity" aria-hidden="true">
              <div className="absolute inset-0 bg-gray-500 opacity-75" onClick={() => setIsModalOpen(false)}></div>
            </div>
            <div className="absolute z-51 inline-block align-bottom bg-white rounded-lg text-left overflow-hidden shadow-xl transform transition-all sm:my-8 sm:align-middle sm:max-w-lg sm:w-full">
              <form onSubmit={handleCreate}>
                <div className="bg-white px-4 pt-5 pb-4 sm:p-6 sm:pb-4">
                  <h3 className="text-lg font-medium leading-6 text-gray-900 mb-4">Create New Bucket</h3>
                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700">Name</label>
                      <input
                        type="text"
                        required
                        value={newBucket.name}
                        onChange={e => setNewBucket({...newBucket, name: e.target.value})}
                        className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-primary-500 focus:border-primary-500 sm:text-sm"
                        placeholder="my-awesome-bucket"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700">Description</label>
                      <textarea
                        value={newBucket.description}
                        onChange={e => setNewBucket({...newBucket, description: e.target.value})}
                        className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-primary-500 focus:border-primary-500 sm:text-sm"
                        rows="3"
                      />
                    </div>
                    <div className="space-y-3 pt-2">
                      <div className="flex items-center">
                        <input
                          id="is_public"
                          type="checkbox"
                          checked={newBucket.is_public}
                          onChange={e => setNewBucket({...newBucket, is_public: e.target.checked})}
                          className="h-4 w-4 text-primary-600 focus:ring-primary-500 border-gray-300 rounded"
                        />
                        <label htmlFor="is_public" className="ml-2 block text-sm text-gray-900">
                          Public Access (Anyone with link can read)
                        </label>
                      </div>
                      <div className="flex items-center">
                        <input
                          id="is_versioned"
                          type="checkbox"
                          checked={newBucket.is_versioned}
                          onChange={e => setNewBucket({...newBucket, is_versioned: e.target.checked})}
                          className="h-4 w-4 text-primary-600 focus:ring-primary-500 border-gray-300 rounded"
                        />
                        <label htmlFor="is_versioned" className="ml-2 block text-sm text-gray-900">
                          Enable Versioning (Keep multiple versions of files)
                        </label>
                      </div>
                    </div>
                  </div>
                </div>
                <div className="bg-gray-50 px-4 py-3 sm:px-6 sm:flex sm:flex-row-reverse">
                  <button
                    type="submit"
                    disabled={creating}
                    className="w-full inline-flex justify-center rounded-md border border-transparent shadow-sm px-4 py-2 bg-primary-600 text-base font-medium text-white hover:bg-primary-700 focus:outline-none sm:ml-3 sm:w-auto sm:text-sm disabled:opacity-50"
                  >
                    {creating ? 'Creating...' : 'Create'}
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
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
