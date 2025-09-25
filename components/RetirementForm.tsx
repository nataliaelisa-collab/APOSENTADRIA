import React, { useState } from 'react';
import { UserData, Gender, Role, DisabilityDegree } from '../types';
import { EC20_DATE } from '../constants';

interface RetirementFormProps {
  onSubmit: (data: UserData) => void;
  isLoading: boolean;
}

const RetirementForm: React.FC<RetirementFormProps> = ({ onSubmit, isLoading }) => {
  const [formData, setFormData] = useState<Omit<UserData, 'entryDatePre1998'>>({
    gender: Gender.Female,
    role: Role.Administrative,
    birthDate: '',
    entryDate: '',
    contributionDays_2020: 0,
    contributionDays_today: 0,
    hasAveragedTime: false,
    averagedTimeInDays: 0,
    averagedTimeIncluded: false,
    disabilityDegree: DisabilityDegree.None,
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target;
    
    if (name === 'hasAveragedTime') {
        const hasTime = value === 'yes';
        setFormData(prev => ({
            ...prev,
            hasAveragedTime: hasTime,
            averagedTimeInDays: hasTime ? prev.averagedTimeInDays : 0,
            averagedTimeIncluded: hasTime ? prev.averagedTimeIncluded : false,
        }));
        return;
    }

    if (type === 'checkbox') {
        const { checked } = e.target as HTMLInputElement;
        setFormData(prev => ({ ...prev, [name]: checked }));
    } else {
        setFormData(prev => ({
            ...prev,
            [name]: type === 'number' ? (value ? Number(value) : 0) : value,
        }));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    // Logical validation for provided data
    if (formData.entryDate && formData.birthDate) {
      const entryDateObj = new Date(formData.entryDate);
      const birthDateObj = new Date(formData.birthDate);
      if (entryDateObj < birthDateObj) {
        alert("A data de ingresso не pode ser anterior à data de nascimento.");
        return;
      }
    }

    if (formData.contributionDays_today > 0 && formData.contributionDays_today < formData.contributionDays_2020) {
      alert("O tempo de contribuição atual не pode ser menor que o tempo até 2020.");
      return;
    }

    const fullData: UserData = {
      ...formData,
      entryDatePre1998: formData.entryDate ? new Date(formData.entryDate) <= EC20_DATE : false,
      averagedTimeInDays: formData.hasAveragedTime ? formData.averagedTimeInDays : 0,
    };
    onSubmit(fullData);
  };
  
  const inputStyle = "w-full px-4 py-2 bg-slate-50 border border-slate-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-shadow";
  const labelStyle = "block text-sm font-medium text-slate-700 mb-1";


  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <h2 className="text-xl font-semibold text-center text-slate-800 mb-6">Informações do Servidor</h2>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div>
          <label htmlFor="gender" className={labelStyle}>Sexo</label>
          <select id="gender" name="gender" value={formData.gender} onChange={handleChange} className={inputStyle}>
            <option value={Gender.Female}>Feminino</option>
            <option value={Gender.Male}>Masculino</option>
          </select>
        </div>
        <div>
          <label htmlFor="role" className={labelStyle}>Cargo</label>
          <select id="role" name="role" value={formData.role} onChange={handleChange} className={inputStyle}>
            <option value={Role.Administrative}>Administrativo</option>
            <option value={Role.Teacher}>Professor(a)</option>
          </select>
        </div>
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div>
          <label htmlFor="birthDate" className={labelStyle}>Data de Nascimento</label>
          <input type="date" id="birthDate" name="birthDate" value={formData.birthDate} onChange={handleChange} className={inputStyle} required />
        </div>
        <div>
          <label htmlFor="entryDate" className={labelStyle}>Ingresso em cargo efetivo no Estado de Minas Gerais</label>
          <input type="date" id="entryDate" name="entryDate" value={formData.entryDate} onChange={handleChange} className={inputStyle} required />
        </div>
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div>
            <label htmlFor="contributionDays_2020" className={labelStyle}>Tempo de Contribuição até 15/09/2020 (dias)</label>
            <input type="number" id="contributionDays_2020" name="contributionDays_2020" value={formData.contributionDays_2020} onChange={handleChange} className={inputStyle} placeholder="Ex: 10180" min="0" />
        </div>
        <div>
            <label htmlFor="contributionDays_today" className={labelStyle}>Tempo de Contribuição até Hoje (dias)</label>
            <input type="number" id="contributionDays_today" name="contributionDays_today" value={formData.contributionDays_today} onChange={handleChange} className={inputStyle} placeholder="Ex: 11545" min="0" />
        </div>
      </div>
      
      <p className="text-xs text-center text-slate-500 -mt-4">
        Se os campos de tempo de contribuição forem deixados em branco, o cálculo será feito com base na Data de Ingresso.
      </p>

      <div className="pt-4 border-t border-slate-200">
        <h3 className="text-lg font-medium text-slate-800 mb-4">Servidor com Deficiência</h3>
        <div>
          <label htmlFor="disabilityDegree" className={labelStyle}>Possui deficiência (avaliada conforme LC 142/2013)?</label>
          <select
            id="disabilityDegree"
            name="disabilityDegree"
            value={formData.disabilityDegree}
            onChange={handleChange}
            className={inputStyle}
          >
            <option value={DisabilityDegree.None}>Não</option>
            <option value={DisabilityDegree.Grave}>Grave</option>
            <option value={DisabilityDegree.Moderada}>Moderada</option>
            <option value={DisabilityDegree.Leve}>Leve</option>
          </select>
        </div>
      </div>

      <div className="pt-4 border-t border-slate-200">
         <h3 className="text-lg font-medium text-slate-800 mb-4">Tempo Averbado / Vinculado</h3>
         <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label htmlFor="hasAveragedTime" className={labelStyle}>Possui tempo averbado ou vinculado?</label>
              <select 
                id="hasAveragedTime" 
                name="hasAveragedTime" 
                value={formData.hasAveragedTime ? 'yes' : 'no'} 
                onChange={handleChange} 
                className={inputStyle}
              >
                <option value="no">Não</option>
                <option value="yes">Sim</option>
              </select>
            </div>
            {formData.hasAveragedTime && (
                <div>
                    <label htmlFor="averagedTimeInDays" className={labelStyle}>Quantos dias averbados?</label>
                    <input type="number" id="averagedTimeInDays" name="averagedTimeInDays" value={formData.averagedTimeInDays} onChange={handleChange} className={inputStyle} placeholder="Ex: 3650" min="0" />
                </div>
            )}
         </div>
         {formData.hasAveragedTime && formData.averagedTimeInDays && formData.averagedTimeInDays > 0 && (
            <div className="mt-4">
                <div className="flex items-center">
                    <input
                        id="averagedTimeIncluded"
                        name="averagedTimeIncluded"
                        type="checkbox"
                        checked={!!formData.averagedTimeIncluded}
                        onChange={handleChange}
                        className="h-4 w-4 text-blue-600 border-slate-300 rounded focus:ring-blue-500"
                    />
                    <label htmlFor="averagedTimeIncluded" className="ml-2 block text-sm text-slate-700">
                        Os tempos de contribuição (acima) já incluem este tempo averbado?
                    </label>
                </div>
            </div>
         )}
      </div>

      <div>
        <button type="submit" disabled={isLoading} className="w-full bg-blue-600 text-white font-bold py-3 px-4 rounded-lg hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 transition-all disabled:bg-slate-400 disabled:cursor-not-allowed flex items-center justify-center">
          {isLoading ? (
            <>
              <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
              Analisando...
            </>
          ) : (
            'Analisar Aposentadoria'
          )}
        </button>
      </div>
    </form>
  );
};

export default RetirementForm;