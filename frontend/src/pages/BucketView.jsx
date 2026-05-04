import { useState, useEffect, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import { File, Folder, Download, Trash2, UploadCloud, RefreshCw, ChevronRight, Loader2, Link as LinkIcon, Eye } from 'lucide-react';
import api from '../api';
import { formatDistanceToNow } from 'date-fns';

export default function BucketView() {
  const { id } = useParams();
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedFiles, setSelectedFiles] = useState(new Set());
  const [uploading, setUploading] = useState(false);
  const [currentPath, setCurrentPath] = useState('/');
  const [pathInput, setPathInput] = useState('/');
  const [bucket, setBucket] = useState(null);
  const fileInputRef = useRef(null);
  const folderInputRef = useRef(null);

  const fetchFiles = async () => {
    setLoading(true);
    try {
      const res = await api.get('/files/', { params: { bucket_id: id, path: currentPath } });
      setFiles(res.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFiles();
    api.get(`/buckets/${id}`).then(res => setBucket(res.data)).catch(e => console.error(e));
  }, [id, currentPath]);

  const handleSelectAll = (e) => {
    if (e.target.checked) {
      setSelectedFiles(new Set(files.map(f => f.id)));
    } else {
      setSelectedFiles(new Set());
    }
  };

  const handleSelect = (fileId) => {
    const newSelected = new Set(selectedFiles);
    if (newSelected.has(fileId)) {
      newSelected.delete(fileId);
    } else {
      newSelected.add(fileId);
    }
    setSelectedFiles(newSelected);
  };

  const handleUpload = async (e, isFolder = false) => {
    const selectedFiles = Array.from(e.target.files);
    if (selectedFiles.length === 0) return;

    setUploading(true);
    try {
      const axiosModule = await import('axios');
      const pureAxios = axiosModule.default;

      for (const file of selectedFiles) {
        let uploadPath = currentPath;
        
        // If it's a folder upload, handle the nested path
        if (isFolder && file.webkitRelativePath) {
          const parts = file.webkitRelativePath.split('/');
          // The last part is the filename, parts before it are the folder names
          const relativeFolderParts = parts.slice(0, -1);
          
          let rollingPath = currentPath;
          for (const part of relativeFolderParts) {
            // Create folder metadata if it doesn't exist (idempotent on backend)
            await api.post('/files/folder', {
              filename: part,
              path: rollingPath,
              bucket_id: id
            });
            rollingPath = rollingPath + part + '/';
          }
          uploadPath = rollingPath;
        }

        // 1. Get presigned URL
        const { data: { upload_url, storage_key } } = await api.post(
          `/files/upload-url?filename=${encodeURIComponent(file.name)}&mime_type=${encodeURIComponent(file.type || 'application/octet-stream')}&bucket_id=${id}`
        );

        // 2. Upload to S3
        await pureAxios.put(upload_url, file, {
          headers: {
            'Content-Type': file.type || 'application/octet-stream'
          }
        });

        // 3. Save metadata
        await api.post('/files/', {
          filename: file.name,
          path: uploadPath,
          size: file.size.toString(),
          mime_type: file.type || 'application/octet-stream',
          bucket_id: id,
          storage_key: storage_key
        });
      }
      
      fetchFiles();
    } catch (err) {
      alert('Upload failed: ' + (err.response?.data?.detail || err.message));
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
      if (folderInputRef.current) folderInputRef.current.value = '';
    }
  };

  const handleDownloadZip = async (type) => {
    const params = { bucket_id: id };
    if (type === 'selected') params.file_ids = Array.from(selectedFiles);
    if (type === 'folder') params.path = currentPath;
    
    const res = await api.get('/files/zip', { params, responseType: 'blob' });
    const url = window.URL.createObjectURL(new Blob([res.data]));
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `download_${id.substring(0,8)}.zip`);
    document.body.appendChild(link);
    link.click();
  };

  const handleDelete = async (fileId) => {
    if (!confirm('Move this item to trash?')) return;
    try {
      await api.delete(`/files/${fileId}`);
      setFiles(files.filter(f => f.id !== fileId));
    } catch (err) {
      console.error(err);
      alert('Failed to move to trash');
    }
  };

  const handleBulkDelete = async () => {
    if (selectedFiles.size === 0) return;
    if (!confirm(`Move ${selectedFiles.size} items to trash?`)) return;
    try {
      await Promise.all(Array.from(selectedFiles).map(fid => api.delete(`/files/${fid}`)));
      setFiles(files.filter(f => !selectedFiles.has(f.id)));
      setSelectedFiles(new Set());
    } catch (err) {
      console.error(err);
      alert('Failed to complete bulk deletion');
    }
  };

  const handleCreateFolder = async () => {
    const name = prompt('Enter folder name:');
    if (!name) return;
    
    try {
      await api.post('/files/folder', {
        filename: name,
        path: currentPath,
        bucket_id: id
      });
      fetchFiles();
    } catch (err) {
      alert('Failed to create folder');
    }
  };

  const handleShare = async (file) => {
    let expires = 3600;
    if (bucket && !bucket.is_public) {
      const hours = prompt('Enter share link validity in hours (1-168):', '1');
      if (hours === null) return;
      const h = parseInt(hours);
      if (isNaN(h) || h <= 0) {
        alert('Invalid duration');
        return;
      }
      expires = h * 3600;
    }
    
    try {
      const res = await api.get('/files/download-url', { 
        params: { file_id: file.id, expires_in: expires } 
      });
      await navigator.clipboard.writeText(res.data.download_url);
      alert('Share link copied to clipboard!');
    } catch (err) {
      alert('Failed to generate share link');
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
    <div className="flex flex-col h-full">
      <div className="mb-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <nav className="flex text-gray-500 text-sm font-medium" aria-label="Breadcrumb">
          <ol className="inline-flex items-center space-x-1 md:space-x-3">
            <li className="inline-flex items-center">
              <Link to="/" className="hover:text-primary-600">Buckets</Link>
            </li>
            <li>
              <div className="flex items-center">
                <ChevronRight className="w-4 h-4 mx-1" />
                <button 
                  onClick={() => { setCurrentPath('/'); setPathInput('/'); }}
                  className="hover:text-primary-600"
                >
                  {id.substring(0,8)}...
                </button>
              </div>
            </li>
            {currentPath !== '/' && currentPath.split('/').filter(p => p).map((part, index, array) => (
              <li key={index}>
                <div className="flex items-center">
                  <ChevronRight className="w-4 h-4 mx-1" />
                  <button 
                    onClick={() => {
                      const newPath = '/' + array.slice(0, index + 1).join('/') + '/';
                      setCurrentPath(newPath);
                      setPathInput(newPath);
                    }}
                    className={index === array.length - 1 ? "text-gray-900 font-bold" : "hover:text-primary-600"}
                  >
                    {part}
                  </button>
                </div>
              </li>
            ))}
          </ol>
        </nav>
        
        <form 
          onSubmit={(e) => { e.preventDefault(); setCurrentPath(pathInput); }}
          className="flex items-center space-x-2"
        >
          <label className="text-sm font-medium text-gray-700">Path:</label>
          <input 
            type="text" 
            value={pathInput}
            onChange={(e) => setPathInput(e.target.value)}
            className="block w-48 border border-gray-300 rounded-md shadow-sm py-1 px-3 text-sm focus:outline-none focus:ring-primary-500 focus:border-primary-500"
            placeholder="/"
          />
          <button type="submit" className="px-3 py-1 bg-gray-100 border border-gray-300 rounded-md text-sm font-medium hover:bg-gray-200">
            Go
          </button>
        </form>
      </div>

      <div className="bg-white rounded-t-lg border border-gray-200 border-b-0 p-4 flex justify-between items-center flex-wrap gap-4 shadow-sm">
        <div className="flex space-x-2">
          <input 
            type="file" 
            ref={fileInputRef} 
            onChange={(e) => handleUpload(e, false)} 
            multiple
            className="hidden" 
          />
          <input 
            type="file" 
            ref={folderInputRef} 
            onChange={(e) => handleUpload(e, true)} 
            webkitdirectory="true"
            directory="true"
            multiple
            className="hidden" 
          />
          <div className="relative group">
            <button 
              disabled={uploading}
              className="flex items-center px-4 py-2 bg-primary-600 text-white rounded font-medium shadow-sm hover:bg-primary-700 disabled:opacity-50 text-sm"
            >
              {uploading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <UploadCloud className="h-4 w-4 mr-2" />}
              Upload
            </button>
            <div className="absolute left-0 mt-0 w-40 bg-white border border-gray-200 rounded-md shadow-lg hidden group-hover:block z-10">
              <div className="py-1">
                <button 
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
                >
                  Upload Files
                </button>
                <button 
                  onClick={() => folderInputRef.current?.click()}
                  className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
                >
                  Upload Folder
                </button>
              </div>
            </div>
          </div>
          <button 
            onClick={handleCreateFolder}
            className="flex items-center px-4 py-2 border border-gray-300 text-gray-700 rounded bg-white hover:bg-gray-50 text-sm font-medium shadow-sm"
          >
            <Folder className="h-4 w-4 mr-2" />
            New Folder
          </button>
          <button 
            onClick={fetchFiles}
            className="flex items-center px-3 py-2 border border-gray-300 text-gray-700 rounded bg-white hover:bg-gray-50 text-sm font-medium shadow-sm"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
        </div>
        
        <div className="flex space-x-2">
          <div className="relative group">
            <button className="flex items-center px-3 py-2 border border-gray-300 text-gray-700 rounded bg-white hover:bg-gray-50 text-sm font-medium shadow-sm">
              <Download className="h-4 w-4 mr-2" />
              Download ZIP
            </button>
            <div className="absolute right-0 mt-0 w-48 bg-white border border-gray-200 rounded-md shadow-lg hidden group-hover:block z-10">
              <div className="py-1">
                <button 
                  onClick={() => handleDownloadZip('folder')}
                  className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
                >
                  Current Folder
                </button>
                <button 
                  onClick={() => handleDownloadZip('selected')}
                  disabled={selectedFiles.size === 0}
                  className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 disabled:opacity-50"
                >
                  Selected Files ({selectedFiles.size})
                </button>
                <button 
                  onClick={() => handleDownloadZip('bucket')}
                  className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-100"
                >
                  Entire Bucket
                </button>
              </div>
            </div>
          </div>
          
          <button 
            onClick={handleBulkDelete}
            disabled={selectedFiles.size === 0}
            className="flex items-center px-3 py-2 border border-red-300 text-red-700 rounded bg-white hover:bg-red-50 text-sm font-medium shadow-sm disabled:opacity-50"
          >
            <Trash2 className="h-4 w-4 mr-2" />
            Delete Selected
          </button>
        </div>
      </div>

      <div className="bg-white border border-gray-200 rounded-b-lg shadow-sm flex-1 overflow-auto">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50 sticky top-0">
            <tr>
              <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-10">
                <input 
                  type="checkbox" 
                  className="h-4 w-4 text-primary-600 focus:ring-primary-500 border-gray-300 rounded"
                  checked={files.length > 0 && selectedFiles.size === files.length}
                  onChange={handleSelectAll}
                />
              </th>
              <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Name
              </th>
              <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Size
              </th>
              <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Type
              </th>
              <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Modified
              </th>
              <th scope="col" className="relative px-6 py-3">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {loading ? (
              <tr>
                <td colSpan="6" className="px-6 py-10 text-center">
                  <Loader2 className="animate-spin h-6 w-6 text-primary-500 mx-auto" />
                </td>
              </tr>
            ) : files.length === 0 ? (
              <tr>
                <td colSpan="6" className="px-6 py-10 text-center text-sm text-gray-500">
                  No files in this bucket.
                </td>
              </tr>
            ) : (
              files.map((file) => (
                <tr key={file.id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <input 
                      type="checkbox" 
                      className="h-4 w-4 text-primary-600 focus:ring-primary-500 border-gray-300 rounded"
                      checked={selectedFiles.has(file.id)}
                      onChange={() => handleSelect(file.id)}
                    />
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center">
                      {file.mime_type === 'application/x-directory' ? (
                        <Folder className="flex-shrink-0 h-5 w-5 text-primary-500 mr-3" />
                      ) : (
                        <File className="flex-shrink-0 h-5 w-5 text-gray-400 mr-3" />
                      )}
                      {file.mime_type === 'application/x-directory' ? (
                        <button 
                          onClick={() => {
                            const newPath = currentPath + file.filename + '/';
                            setCurrentPath(newPath);
                            setPathInput(newPath);
                          }}
                          className="text-sm font-medium text-primary-600 hover:text-primary-800"
                        >
                          {file.filename}
                        </button>
                      ) : (
                        <div className="text-sm font-medium text-gray-900">{file.filename}</div>
                      )}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {formatSize(file.size)}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {file.mime_type || '-'}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    {file.updated_at ? (() => {
                      const d = new Date(file.updated_at);
                      return isNaN(d.getTime()) ? 'Invalid date' : formatDistanceToNow(d, { addSuffix: true });
                    })() : 'Never'}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                    {file.mime_type !== 'application/x-directory' && (
                      <div className="flex items-center justify-end space-x-2">
                        <button 
                          onClick={() => handleShare(file)}
                          className="text-gray-400 hover:text-primary-600"
                          title="Share Link"
                        >
                          <LinkIcon className="h-4 w-4" />
                        </button>
                        <button 
                          onClick={async () => {
                            const res = await api.get('/files/download-url', { params: { file_id: file.id } });
                            window.open(res.data.download_url, '_blank');
                          }}
                          className="text-primary-600 hover:text-primary-900"
                          title="Download/Preview"
                        >
                          <Download className="h-4 w-4" />
                        </button>
                        <button 
                          onClick={() => handleDelete(file.id)}
                          className="text-gray-400 hover:text-red-600"
                          title="Move to Trash"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    )}
                    {file.mime_type === 'application/x-directory' && (
                       <button 
                        onClick={() => handleDelete(file.id)}
                        className="text-gray-400 hover:text-red-600 ml-auto"
                        title="Move to Trash"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
