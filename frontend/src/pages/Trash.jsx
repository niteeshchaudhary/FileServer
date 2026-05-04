import { useState, useEffect } from 'react';
import { Trash2, RotateCcw, AlertTriangle, Loader2, Database } from 'lucide-react';
import api from '../api';
import { formatDistanceToNow } from 'date-fns';

export default function Trash() {
  const [buckets, setBuckets] = useState([]);
  const [selectedBucket, setSelectedBucket] = useState('');
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api.get('/buckets/').then(res => {
      setBuckets(res.data);
      if (res.data.length > 0) setSelectedBucket(res.data[0].id);
    });
  }, []);

  useEffect(() => {
    if (selectedBucket) {
      setLoading(true);
      api.get('/files/trash', { params: { bucket_id: selectedBucket } })
        .then(res => setFiles(res.data))
        .finally(() => setLoading(false));
    }
  }, [selectedBucket]);

  const handleRestore = async (id) => {
    await api.post(`/files/${id}/restore`);
    setFiles(files.filter(f => f.id !== id));
  };

  return (
    <div className="max-w-7xl mx-auto">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center">
            <Trash2 className="h-6 w-6 mr-2 text-gray-500" /> Trash Bin
          </h1>
          <p className="text-sm text-gray-500 mt-1 flex items-center">
            <AlertTriangle className="h-4 w-4 mr-1 text-yellow-500" />
            Files are automatically deleted after 30 days.
          </p>
        </div>
        
        {buckets.length > 0 && (
          <select 
            value={selectedBucket} 
            onChange={e => setSelectedBucket(e.target.value)}
            className="block w-64 pl-3 pr-10 py-2 text-base border-gray-300 focus:outline-none focus:ring-primary-500 focus:border-primary-500 sm:text-sm rounded-md shadow-sm"
          >
            {buckets.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        )}
      </div>

      <div className="bg-white border border-gray-200 rounded-lg shadow-sm overflow-hidden">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Name</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Size</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Deleted</th>
              <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {loading ? (
              <tr><td colSpan="4" className="px-6 py-10 text-center"><Loader2 className="animate-spin h-6 w-6 text-primary-500 mx-auto" /></td></tr>
            ) : files.length === 0 ? (
              <tr><td colSpan="4" className="px-6 py-10 text-center text-sm text-gray-500">Trash is empty.</td></tr>
            ) : (
              files.map(file => {
                const delDate = new Date(file.deleted_at + 'Z');
                const daysPassed = Math.floor((new Date() - delDate) / (1000 * 60 * 60 * 24));
                const daysLeft = Math.max(0, 30 - daysPassed);
                
                return (
                  <tr key={file.id}>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{file.filename}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{file.size}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {formatDistanceToNow(delDate, { addSuffix: true })} <br/>
                      <span className="text-xs text-red-500">{daysLeft} days left</span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                      <button onClick={() => handleRestore(file.id)} className="text-primary-600 hover:text-primary-900 flex items-center justify-end w-full">
                        <RotateCcw className="h-4 w-4 mr-1" /> Restore
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
