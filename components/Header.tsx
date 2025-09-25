
import React from 'react';

export const Header: React.FC = () => {
  return (
    <header className="bg-white shadow-md">
      <div className="container mx-auto px-4 md:px-8 py-4 flex items-center justify-center">
         <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-blue-600 mr-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path><path d="m12 14 4-2.5"></path><path d="m12 14-4-2.5"></path><path d="m12 14-4 2.5"></path><path d="m12 14 4 2.5"></path><path d="m12 10 4-2.5"></path><path d="m12 10-4-2.5"></path></svg>
        <h1 className="text-2xl md:text-3xl font-bold text-slate-800 tracking-tight">
          Simulador de Aposentadoria <span className="text-blue-600">MG</span>
        </h1>
      </div>
    </header>
  );
};
