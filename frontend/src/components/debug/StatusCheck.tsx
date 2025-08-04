import React, { useState, useEffect } from 'react';

const StatusCheck: React.FC = () => {
  const [backendStatus, setBackendStatus] = useState<string>('Checking...');
  const [apiStatus, setApiStatus] = useState<string>('Checking...');

  useEffect(() => {
    const checkStatus = async () => {
      // Test direct backend connection
      try {
        const backendResponse = await fetch('http://localhost:9000/health');
        if (backendResponse.ok) {
          setBackendStatus('✅ Backend running on port 9000');
        } else {
          setBackendStatus('❌ Backend responding but not healthy');
        }
      } catch (error) {
        setBackendStatus('❌ Backend not accessible on port 9000');
      }

      // Test proxy connection
      try {
        const proxyResponse = await fetch('/api/lessons/7/start', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' }
        });
        
        if (proxyResponse.ok) {
          setApiStatus('✅ API proxy working');
        } else {
          setApiStatus(`❌ API proxy error: ${proxyResponse.status}`);
        }
      } catch (error) {
        setApiStatus(`❌ API proxy failed: ${(error as Error).message}`);
      }
    };

    checkStatus();
  }, []);

  return (
    <div className="bg-gray-100 dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg p-4 mb-4">
      <h3 className="font-semibold text-gray-800 dark:text-white mb-2">🔍 System Status</h3>
      <div className="space-y-1 text-sm">
        <div>{backendStatus}</div>
        <div>{apiStatus}</div>
      </div>
    </div>
  );
};

export default StatusCheck;