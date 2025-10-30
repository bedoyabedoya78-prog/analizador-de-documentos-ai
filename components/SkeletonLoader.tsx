import React from 'react';

const SkeletonLoader: React.FC = () => (
    <div className="space-y-3 py-2">
        <div className="h-4 bg-gray-300 rounded w-full animate-pulse"></div>
        <div className="h-4 bg-gray-300 rounded w-5/6 animate-pulse" style={{ animationDelay: '0.1s' }}></div>
        <div className="h-4 bg-gray-300 rounded w-full animate-pulse" style={{ animationDelay: '0.15s' }}></div>
        <div className="h-4 bg-gray-300 rounded w-3/4 animate-pulse" style={{ animationDelay: '0.2s' }}></div>
    </div>
);

export default SkeletonLoader;