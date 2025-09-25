
import React, { useState, useCallback } from 'react';
import { UserData, AnalysisResult } from './types';
import { analyzeRetirement } from './services/retirementCalculator';
import RetirementForm from './components/RetirementForm';
import ResultsDisplay from './components/ResultsDisplay';
import { Header } from './components/Header';
import { Footer } from './components/Footer';

const App: React.FC = () => {
  const [analysisResult, setAnalysisResult] = useState<AnalysisResult | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const handleAnalysis = useCallback((data: UserData) => {
    setIsLoading(true);
    setError(null);
    setAnalysisResult(null);
    
    // Simulate async calculation for better UX
    setTimeout(() => {
      try {
        const result = analyzeRetirement(data);
        setAnalysisResult(result);
      } catch (e) {
        if (e instanceof Error) {
          setError(e.message);
        } else {
          setError('Ocorreu um erro desconhecido durante a análise.');
        }
      } finally {
        setIsLoading(false);
      }
    }, 500);
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800">
      <Header />
      <main className="container mx-auto p-4 md:p-8">
        <div className="max-w-4xl mx-auto">
          <p className="text-center text-slate-600 mb-8">
            Preencha os campos abaixo para simular as possibilidades de aposentadoria de acordo com as regras da ECE 104/2020 para servidores de Minas Gerais.
          </p>
          <div className="bg-white p-6 md:p-8 rounded-2xl shadow-lg border border-slate-200">
            <RetirementForm onSubmit={handleAnalysis} isLoading={isLoading} />
          </div>
          
          {isLoading && (
            <div className="text-center mt-8">
              <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
              <p className="mt-2 text-blue-600 font-semibold">Analisando...</p>
            </div>
          )}

          {error && (
            <div className="mt-8 bg-red-100 border-l-4 border-red-500 text-red-700 p-4 rounded-md" role="alert">
              <p className="font-bold">Erro na Análise</p>
              <p>{error}</p>
            </div>
          )}

          {analysisResult && !isLoading && (
            <div className="mt-10">
              <ResultsDisplay result={analysisResult} />
            </div>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default App;
