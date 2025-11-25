import React, { memo } from 'react';
import { Handle, Position, NodeProps } from 'reactflow';
import { Bot, Database, Sparkles, Brain, Command } from 'lucide-react';
import { AgentData, MemoryData, AIProvider } from '../types';

const ProviderIcon = ({ provider }: { provider: AIProvider }) => {
  switch (provider) {
    case 'openai':
      return <Sparkles size={14} className="text-green-600" />;
    case 'anthropic':
      return <Brain size={14} className="text-amber-600" />;
    case 'google':
    default:
      return <Command size={14} className="text-blue-600" />;
  }
};

const ProviderBadge = ({ provider }: { provider: AIProvider }) => {
  const styles = {
    google: 'bg-blue-50 text-blue-700 border-blue-100',
    openai: 'bg-green-50 text-green-700 border-green-100',
    anthropic: 'bg-amber-50 text-amber-700 border-amber-100'
  };

  const labels = {
    google: 'Gemini',
    openai: 'OpenAI',
    anthropic: 'Anthropic'
  };

  return (
    <div className={`flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${styles[provider] || styles.google}`}>
      <ProviderIcon provider={provider} />
      {labels[provider] || 'Gemini'}
    </div>
  );
};

export const AgentNode = memo(({ data, selected }: NodeProps<AgentData>) => {
  return (
    <div className={`shadow-lg rounded-xl border-2 bg-white min-w-[200px] transition-all duration-200 ${selected ? 'border-google-blue ring-2 ring-google-blue/20' : 'border-slate-200 hover:border-google-blue/50'}`}>
      <div className={`h-2 rounded-t-xl w-full ${
        data.provider === 'openai' ? 'bg-gradient-to-r from-green-500 to-emerald-600' :
        data.provider === 'anthropic' ? 'bg-gradient-to-r from-amber-500 to-orange-600' :
        'bg-gradient-to-r from-google-blue to-blue-600'
      }`} />
      
      <div className="p-4">
        <div className="flex items-start justify-between mb-3">
          <div className="bg-slate-50 p-2 rounded-lg text-slate-600 border border-slate-100">
            <Bot size={20} />
          </div>
          <ProviderBadge provider={data.provider || 'google'} />
        </div>
        
        <div className="mb-2">
          <h3 className="font-bold text-slate-800 text-sm">{data.label}</h3>
          <p className="text-[10px] text-slate-400 font-medium uppercase tracking-wider truncate max-w-[150px]">
            {data.model || 'gemini-2.5-flash'}
          </p>
        </div>
        
        <div className="text-xs text-slate-500 line-clamp-2 italic bg-slate-50 p-2 rounded border border-slate-100 border-dashed">
          "{data.role}"
        </div>
      </div>
      <Handle type="source" position={Position.Right} className="w-3 h-3 bg-slate-400 border-2 border-white" />
      <Handle type="target" position={Position.Left} className="w-3 h-3 bg-slate-400 border-2 border-white" />
    </div>
  );
});

export const MemoryNode = memo(({ data, selected }: NodeProps<MemoryData>) => {
  return (
    <div className={`shadow-lg rounded-xl border-2 bg-white min-w-[180px] transition-all duration-200 ${selected ? 'border-google-green ring-2 ring-google-green/20' : 'border-slate-200 hover:border-google-green/50'}`}>
      <div className="bg-gradient-to-r from-google-green to-emerald-600 h-2 rounded-t-xl" />
      <div className="p-4">
        <div className="flex items-center gap-3 mb-2">
          <div className="bg-green-100 p-2 rounded-lg text-google-green">
            <Database size={20} />
          </div>
          <div>
            <h3 className="font-bold text-slate-800 text-sm">{data.label}</h3>
            <p className="text-[10px] text-slate-500 font-medium uppercase tracking-wider">Memori (SQLite)</p>
          </div>
        </div>
        <div className="text-xs text-slate-500">
          {data.entries.length} records indexed
        </div>
      </div>
      <Handle type="source" position={Position.Right} className="w-3 h-3 bg-google-green border-2 border-white" />
      <Handle type="target" position={Position.Left} className="w-3 h-3 bg-google-green border-2 border-white" />
    </div>
  );
});