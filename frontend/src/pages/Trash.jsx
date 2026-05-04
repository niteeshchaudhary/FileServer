import { useState, useEffect } from 'react';
import { Trash2, RotateCcw, AlertTriangle, Loader2, Database } from 'lucide-react';
import api from '../api';
import { formatDistanceToNow } from 'date-fns';

export default function Trash() {
  const [buckets, setBuckets] = useState([]);
  const [selectedBucket, setSelectedBucket] = useState(''); // Empty means All Buckets
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api.get('/buckets/').then(res => {
      setBuckets(res.data);
    });
    // Sync notification preference
    api.get('/auth/me').then(res => {
      localStorage.setItem('email_alerts', res.data.email_notifications);
    });
  }, []);

  useEffect(() => {
    setLoading(true);
    const params = selectedBucket ? { bucket_id: selectedBucket } : {};
    api.get('/files/trash', { params })
      .then(res => setFiles(res.data))
      .finally(() => setLoading(false));
  }, [selectedBucket]);

  const handleRestore = async (id) => {
    await api.post(`/files/${id}/restore`);
    setFiles(files.filter(f => f.id !== id));
  };

  const triggerNotification = (title, body) => {
    const alertsEnabled = localStorage.getItem('email_alerts') === 'true';
    if (!alertsEnabled) return;

    if ("Notification" in window) {
      if (Notification.permission === "granted") {
        new Notification(title, { body });
      } else if (Notification.permission !== "denied") {
        Notification.requestPermission().then(permission => {
          if (permission === "granted") {
            new Notification(title, { body });
          }
        });
      }
    }
  };

  const handlePermanentDelete = async (id) => {
    const fileToDelete = files.find(f => f.id === id);
    if (!confirm('Permanently delete this file? This action cannot be undone.')) return;
    try {
      await api.delete(`/files/${id}/permanent`);
      setFiles(files.filter(f => f.id !== id));
      triggerNotification('File Deleted', `"${fileToDelete?.filename}" has been permanently deleted.`);
    } catch (err) {
      alert('Failed to delete file permanently');
    }
  };

  const handleClearTrash = async () => {
    if (!files.length) return;
    const msg = selectedBucket 
      ? 'Permanently delete ALL files in the trash for this bucket? This action cannot be undone.'
      : 'Permanently delete ALL files in the trash ACROSS ALL BUCKETS? This action cannot be undone.';
    
    if (!confirm(msg)) return;

    try {
      if (selectedBucket) {
        await api.post('/files/trash/clear', { bucket_id: selectedBucket });
      } else {
        // If all buckets, we can either call clear for each or implement a backend clear all
        // For now, let's call it for each unique bucket_id in files
        const uniqueBuckets = [...new Set(files.map(f => f.bucket_id))];
        await Promise.all(uniqueBuckets.map(bid => api.post('/files/trash/clear', { bucket_id: bid })));
      }
      const count = files.length;
      setFiles([]);
      triggerNotification('Trash Cleared', `${count} files have been permanently deleted.`);
    } catch (err) {
      alert('Failed to clear trash');
    }
  };

  const formatSize = (bytes) => {
    if (!bytes) return '-';
    const num = parseInt(bytes);
    if (isNaN(num)) return bytes;
    if (num < 1024) return num + ' B';
    if (num < 1024 * 1024) return (num / 1024).toFixed(1) + ' KB';
    return (num / (1024 * 1024)).toFixed(1) + ' MB';
  };

  return (
    <div className="max-w-7xl mx-auto">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center">
            <Trash2 className="h-6 w-6 mr-2 text-gray-500" /> Trash Bin
          </h1>
          <p className="text-sm text-gray-500 mt-1 flex items-center">
            <AlertTriangle className="h-4 w-4 mr-1 text-yellow-500" />
            Files are automatically deleted after 30 days.
          </p>
        </div>
        
        <div className="flex items-center space-x-3 w-full sm:w-auto">
          <select 
            value={selectedBucket} 
            onChange={e => setSelectedBucket(e.target.value)}
            className="block w-full sm:w-64 pl-3 pr-10 py-2 text-base border-gray-300 focus:outline-none focus:ring-primary-500 focus:border-primary-500 sm:text-sm rounded-md shadow-sm border"
          >
            <option value="">All Buckets</option>
            {buckets.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
          <button 
            onClick={handleClearTrash}
            disabled={!files.length || loading}
            className="inline-flex items-center px-4 py-2 border border-red-300 text-red-700 rounded-md bg-white hover:bg-red-50 text-sm font-medium shadow-sm disabled:opacity-50 whitespace-nowrap"
          >
            Clear Trash
          </button>
        </div>
      </div>

      <div className="bg-white border border-gray-200 rounded-lg shadow-sm overflow-hidden">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Name</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Bucket</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Size</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Deleted</th>
              <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {loading ? (
              <tr><td colSpan="5" className="px-6 py-10 text-center"><Loader2 className="animate-spin h-6 w-6 text-primary-500 mx-auto" /></td></tr>
            ) : files.length === 0 ? (
              <tr><td colSpan="5" className="px-6 py-10 text-center text-sm text-gray-500">Trash is empty.</td></tr>
            ) : (
              files.map(file => {
                const delDate = new Date(file.deleted_at + 'Z');
                const daysPassed = Math.floor((new Date() - delDate) / (1000 * 60 * 60 * 24));
                const daysLeft = Math.max(0, 30 - daysPassed);
                
                return (
                  <tr key={file.id}>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{file.filename}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      <span className="px-2 py-1 bg-gray-100 rounded text-xs">{file.bucket_name || 'Unknown'}</span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{formatSize(file.size)}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {formatDistanceToNow(delDate, { addSuffix: true })} <br/>
                      <span className="text-xs text-red-500">{daysLeft} days left</span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium space-x-3">
                      <button onClick={() => handleRestore(file.id)} className="text-primary-600 hover:text-primary-900 inline-flex items-center">
                        <RotateCcw className="h-4 w-4 mr-1" /> Restore
                      </button>
                      <button onClick={() => handlePermanentDelete(file.id)} className="text-red-600 hover:text-red-900 inline-flex items-center">
                        <Trash2 className="h-4 w-4 mr-1" /> Delete Permanently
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
