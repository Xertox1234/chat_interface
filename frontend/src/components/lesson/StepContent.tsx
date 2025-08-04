import React, { type ReactNode } from 'react';

interface StepContentProps {
  children: ReactNode;
}

const StepContent: React.FC<StepContentProps> = ({ children }) => {
  return (
    <div className="max-w-4xl mx-auto">
      <div className="space-y-6">
        {children}
      </div>
    </div>
  );
};

export default StepContent;