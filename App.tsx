
import React, { useState, useCallback, useRef } from 'react';
import ReactFlow, {
  Node,
  Edge,
  addEdge,
  Background,
  Controls,
  Connection,
  useNodesState,
  useEdgesState,
  ReactFlowProvider,
  Panel,
  MarkerType,
} from 'reactflow';
import { 
  Bot, 
  Database, 
  Zap, 
  Play, 
  Plus, 
  Trash2, 
  Settings, 
  MessageSquare,
  LayoutGrid,
  Layers,
  Sliders,
  Key,
  Bookmark,
  ChevronRight,
  Download,
  Upload,
  FileJson,
  ScanLine,
  ImagePlus,
  Eye
} from 'lucide-react';
import { AgentNode, MemoryNode } from './components/CustomNodes';
import { AgentData, MemoryData, ChatMessage, ProviderConfig, AIProvider, ModelPreset, OCRModel } from './types';
import { generateAgentResponse } from './services/geminiService';
import { processOCR } from './services/ocrService';

// Initial Nodes
const initialNodes: Node[] = [
  {
    id: 'agent-1',
    type: 'agent',
    position: { x: 250, y: 100 },
    data: { 
      label: 'Research Agent', 
      role: 'You are a senior data researcher.', 
      goal: 'Find facts.', 
      provider: 'google',
      model: 'gemini-2.5-flash' 
    },
  },
  {
    id: 'memory-1',
    type: 'memory',
    position: { x: 650, y: 100 },
    data: { 
      label: 'Project Alpha Data', 
      description: 'Q1 Financials', 
      entries: ['Revenue: $1.2M', 'Growth: 15%', 'Key Risk: Supply Chain'] 
    },
  },
];

const initialEdges: Edge[] = [
  { id: 'e1-2', source: 'agent-1', target: 'memory-1', animated: true, style: { stroke: '#9ca3af', strokeWidth: 2 } },
];

const nodeTypes = {
  agent: AgentNode,
  memory: MemoryNode,
};

// Default Presets
const defaultPresets: ModelPreset[] = [
  { id: 'p1', name: 'Gemini Flash (Speed)', provider: 'google', model: 'gemini-2.5-flash' },
  { id: 'p2', name: 'Gemini Pro (Reasoning)', provider: 'google', model: 'gemini-3-pro-preview' },
  { id: 'p3', name: 'GPT-4o (General)', provider: 'openai', model: 'gpt-4o' },
  { id: 'p4', name: 'Claude Sonnet (Coding)', provider: 'anthropic', model: 'claude-3-5-sonnet-20240620' },
];

function Flow() {
  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);
  const [selectedNode, setSelectedNode] = useState<Node | null>(null);
  
  // App State
  const [activeTab, setActiveTab] = useState<'build' | 'settings'>('build');
  const [apiKeys, setApiKeys] = useState<ProviderConfig>({
    openai: '',
    anthropic: '',
    google: 'env-var' // Simulated representation
  });

  // Preset State
  const [presets, setPresets] = useState<ModelPreset[]>(defaultPresets);
  const [newPreset, setNewPreset] = useState<Partial<ModelPreset>>({
    name: '',
    provider: 'google',
    model: 'gemini-2.5-flash'
  });

  // OCR State
  const [ocrModel, setOcrModel] = useState<OCRModel>('deepseek-ollama');
  
  // Chat State
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>([]);
  const [inputMessage, setInputMessage] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [activeAgentId, setActiveAgentId] = useState<string | null>('agent-1');

  // File Inputs Refs
  const memoryImportRef = useRef<HTMLInputElement>(null);
  const ocrImportRef = useRef<HTMLInputElement>(null);

  const onConnect = useCallback(
    (params: Connection) => setEdges((eds) => addEdge({ 
      ...params, 
      animated: true, 
      style: { stroke: '#9ca3af', strokeWidth: 2 },
      markerEnd: { type: MarkerType.ArrowClosed }
    }, eds)),
    [setEdges]
  );

  const onNodeClick = useCallback((event: React.MouseEvent, node: Node) => {
    setSelectedNode(node);
    if (node.type === 'agent') {
      setActiveAgentId(node.id);
      setChatHistory([]); // Clear chat when switching context agent
    }
  }, []);

  const onDragOver = useCallback((event: React.DragEvent) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
  }, []);

  const onDrop = useCallback(
    (event: React.DragEvent) => {
      event.preventDefault();
      const type = event.dataTransfer.getData('application/reactflow');
      if (!type) return;

      const position = {
        x: event.clientX - 300, // Offset for sidebar
        y: event.clientY - 50,
      };

      const newNode: Node = {
        id: `${type}-${Date.now()}`,
        type,
        position,
        data: type === 'agent' 
          ? { 
              label: 'New Agent', 
              role: 'Helpful Assistant', 
              goal: 'Assist user', 
              provider: 'google',
              model: 'gemini-2.5-flash' 
            }
          : { label: 'New Memori', description: 'Empty Context', entries: [] },
      };

      setNodes((nds) => nds.concat(newNode));
    },
    [setNodes]
  );

  // Update Node Data
  const updateNodeData = (key: string, value: any) => {
    if (!selectedNode) return;
    setNodes((nds) =>
      nds.map((node) => {
        if (node.id === selectedNode.id) {
          const newData = { ...node.data, [key]: value };
          // If provider changes directly, set a default model for that provider
          if (key === 'provider') {
            if (value === 'google' && !node.data.model.includes('gemini')) newData.model = 'gemini-2.5-flash';
            if (value === 'openai' && !node.data.model.includes('gpt')) newData.model = 'gpt-4o';
            if (value === 'anthropic' && !node.data.model.includes('claude')) newData.model = 'claude-3-5-sonnet-20240620';
          }
          return { ...node, data: newData };
        }
        return node;
      })
    );
    setSelectedNode((prev) => {
       if(!prev) return null;
       const newData = { ...prev.data, [key]: value };
       if (key === 'provider') {
         if (value === 'google' && !prev.data.model.includes('gemini')) newData.model = 'gemini-2.5-flash';
         if (value === 'openai' && !prev.data.model.includes('gpt')) newData.model = 'gpt-4o';
         if (value === 'anthropic' && !prev.data.model.includes('claude')) newData.model = 'claude-3-5-sonnet-20240620';
       }
       return { ...prev, data: newData };
    });
  };

  const applyPreset = (presetId: string) => {
    const preset = presets.find(p => p.id === presetId);
    if (!preset || !selectedNode) return;
    
    setNodes((nds) =>
      nds.map((node) => {
        if (node.id === selectedNode.id) {
          return { 
            ...node, 
            data: { 
              ...node.data, 
              provider: preset.provider, 
              model: preset.model 
            } 
          };
        }
        return node;
      })
    );
    setSelectedNode((prev) => {
      if (!prev) return null;
      return { 
        ...prev, 
        data: { 
          ...prev.data, 
          provider: preset.provider, 
          model: preset.model 
        } 
      };
    });
  };

  const addPreset = () => {
    if (!newPreset.name || !newPreset.model) return;
    const preset: ModelPreset = {
      id: `p-${Date.now()}`,
      name: newPreset.name,
      provider: newPreset.provider as AIProvider,
      model: newPreset.model
    };
    setPresets([...presets, preset]);
    setNewPreset({ name: '', provider: 'google', model: '' });
  };

  const removePreset = (id: string) => {
    setPresets(presets.filter(p => p.id !== id));
  };

  const addMemoryEntry = (entry: string) => {
    if (!selectedNode || selectedNode.type !== 'memory' || !entry.trim()) return;
    const currentEntries = (selectedNode.data as MemoryData).entries || [];
    updateNodeData('entries', [...currentEntries, entry]);
  };

  const removeMemoryEntry = (index: number) => {
    if (!selectedNode || selectedNode.type !== 'memory') return;
    const currentEntries = (selectedNode.data as MemoryData).entries || [];
    updateNodeData('entries', currentEntries.filter((_, i) => i !== index));
  };

  // --- Memory Import/Export Logic ---

  const handleExportMemory = () => {
    if (!selectedNode || selectedNode.type !== 'memory') return;
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(selectedNode.data, null, 2));
    const downloadAnchorNode = document.createElement('a');
    downloadAnchorNode.setAttribute("href", dataStr);
    downloadAnchorNode.setAttribute("download", `${selectedNode.data.label.replace(/\s+/g, '_')}_memori.json`);
    document.body.appendChild(downloadAnchorNode);
    downloadAnchorNode.click();
    downloadAnchorNode.remove();
  };

  const handleImportMemory = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file || !selectedNode) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const json = JSON.parse(e.target?.result as string);
        // Basic validation
        if (json.entries && Array.isArray(json.entries)) {
          // Update the node
          setNodes((nds) => nds.map(n => {
            if (n.id === selectedNode.id) {
              return { ...n, data: { ...n.data, ...json } };
            }
            return n;
          }));
          // Update selection
          setSelectedNode(prev => prev ? { ...prev, data: { ...prev.data, ...json } } : null);
        } else {
          alert("Invalid Memori JSON format.");
        }
      } catch (err) {
        console.error("Invalid Memori file", err);
        alert("Failed to parse JSON file.");
      }
    };
    reader.readAsText(file);
    event.target.value = ''; // Reset input
  };

  // --- OCR Logic ---

  const handleOCRUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // Capture the current selectedNode ID at the start of operation to handle race conditions
    const targetNodeId = selectedNode?.id;
    if (!file || !selectedNode || selectedNode.type !== 'memory' || !targetNodeId) return;

    // Add a temporary loading entry
    const loadingEntry = `[${ocrModel}] Processing ${file.name}...`;
    addMemoryEntry(loadingEntry);

    try {
      // Process OCR with selected model
      const text = await processOCR(file, ocrModel, apiKeys);
      
      // Replace the loading entry with the result (simulated by filtering and adding)
      setNodes((nds) => nds.map(n => {
        if (n.id === targetNodeId) {
          const currentEntries = (n.data as MemoryData).entries || [];
          const filtered = currentEntries.filter(e => e !== loadingEntry);
          return { ...n, data: { ...n.data, entries: [...filtered, text] } };
        }
        return n;
      }));

      // Update selection state only if the user is still looking at the same node
      setSelectedNode(prev => {
        if (!prev || prev.id !== targetNodeId) return prev;
        
        // Defensive check: ensure data is compatible with MemoryData
        const currentEntries = (prev.data as MemoryData).entries || [];
        const filtered = currentEntries.filter(e => e !== loadingEntry);
        return { ...prev, data: { ...prev.data, entries: [...filtered, text] } };
      });

    } catch (error) {
      console.error("OCR Failed", error);
      // Remove loading entry on fail
      const failedMsg = `[Error] Failed to process ${file.name}: ${error instanceof Error ? error.message : 'Unknown'}`;
      
      setNodes((nds) => nds.map(n => {
        if (n.id === targetNodeId) {
          const currentEntries = (n.data as MemoryData).entries || [];
          const filtered = currentEntries.filter(e => e !== loadingEntry);
          return { ...n, data: { ...n.data, entries: [...filtered, failedMsg] } };
        }
        return n;
      }));
      
      setSelectedNode(prev => {
        if (!prev || prev.id !== targetNodeId) return prev;

        const currentEntries = (prev.data as MemoryData).entries || [];
        const filtered = currentEntries.filter(e => e !== loadingEntry);
        return { ...prev, data: { ...prev.data, entries: [...filtered, failedMsg] } };
      });
    }
    
    event.target.value = ''; // Reset
  };


  // Find connected memory for the active agent
  const getConnectedMemory = useCallback((agentId: string) => {
    const connectedEdges = edges.filter(e => e.source === agentId);
    const memoryNodes: string[] = [];
    
    connectedEdges.forEach(edge => {
      const targetNode = nodes.find(n => n.id === edge.target);
      if (targetNode && targetNode.type === 'memory') {
        const memData = targetNode.data as MemoryData;
        if (memData.entries) {
          memoryNodes.push(...memData.entries);
        }
      }
    });
    return memoryNodes;
  }, [nodes, edges]);

  const handleSendMessage = async () => {
    if (!inputMessage.trim() || !activeAgentId || isProcessing) return;

    const currentAgent = nodes.find(n => n.id === activeAgentId);
    if (!currentAgent) return;

    const userMsg: ChatMessage = { role: 'user', content: inputMessage, timestamp: Date.now() };
    setChatHistory(prev => [...prev, userMsg]);
    setInputMessage('');
    setIsProcessing(true);

    try {
      const memoryContext = getConnectedMemory(activeAgentId);
      const responseText = await generateAgentResponse(
        inputMessage,
        currentAgent.data as AgentData,
        memoryContext,
        chatHistory,
        apiKeys
      );

      const aiMsg: ChatMessage = { role: 'model', content: responseText, timestamp: Date.now() };
      setChatHistory(prev => [...prev, aiMsg]);
    } catch (e) {
      console.error(e);
      const errorMsg: ChatMessage = { role: 'system', content: `Error: ${e instanceof Error ? e.message : 'Unknown'}`, timestamp: Date.now() };
      setChatHistory(prev => [...prev, errorMsg]);
    } finally {
      setIsProcessing(false);
    }
  };

  // Sidebar Component
  const SidebarItem = ({ type, icon: Icon, label, colorClass }: any) => (
    <div 
      className={`flex items-center gap-3 p-3 rounded-lg border border-slate-200 bg-white cursor-grab active:cursor-grabbing hover:shadow-md hover:border-blue-300 transition-all ${colorClass}`}
      onDragStart={(event) => {
        event.dataTransfer.setData('application/reactflow', type);
        event.dataTransfer.effectAllowed = 'move';
      }}
      draggable
    >
      <Icon size={18} />
      <span className="font-medium text-slate-700 text-sm">{label}</span>
    </div>
  );

  return (
    <div className="flex h-screen w-screen bg-slate-50 font-sans overflow-hidden">
      {/* Hidden File Inputs */}
      <input 
        type="file" 
        ref={memoryImportRef} 
        onChange={handleImportMemory} 
        accept=".json" 
        className="hidden" 
      />
      <input 
        type="file" 
        ref={ocrImportRef} 
        onChange={handleOCRUpload} 
        accept="image/*" 
        className="hidden" 
      />

      {/* Left Sidebar - Navigation & Content */}
      <div className="w-80 bg-white border-r border-slate-200 flex flex-col z-20 shadow-sm">
        {/* Header */}
        <div className="p-5 border-b border-slate-100">
          <div className="flex items-center gap-2 text-google-blue mb-1">
            <LayoutGrid size={24} />
            <h1 className="font-bold text-xl tracking-tight text-slate-800">Agno Arch</h1>
          </div>
          <p className="text-xs text-slate-500">Agent Design Kit (ADK)</p>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-slate-200">
          <button 
            onClick={() => setActiveTab('build')}
            className={`flex-1 py-3 text-xs font-semibold uppercase tracking-wider ${activeTab === 'build' ? 'text-google-blue border-b-2 border-google-blue bg-blue-50/30' : 'text-slate-500 hover:text-slate-700'}`}
          >
            Components
          </button>
          <button 
            onClick={() => setActiveTab('settings')}
            className={`flex-1 py-3 text-xs font-semibold uppercase tracking-wider ${activeTab === 'settings' ? 'text-google-blue border-b-2 border-google-blue bg-blue-50/30' : 'text-slate-500 hover:text-slate-700'}`}
          >
            Settings
          </button>
        </div>

        <div className="p-4 flex-1 overflow-y-auto">
          {activeTab === 'build' ? (
            <div className="space-y-4">
              <div>
                <h2 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3 flex items-center gap-2">
                  <Layers size={12} /> Nodes
                </h2>
                <div className="space-y-2">
                  <SidebarItem type="agent" icon={Bot} label="Agno Agent" colorClass="text-google-blue" />
                  <SidebarItem type="memory" icon={Database} label="Memori SQLite" colorClass="text-google-green" />
                </div>
              </div>

              <div className="bg-blue-50 p-3 rounded-lg border border-blue-100">
                <h3 className="text-blue-800 font-semibold text-sm mb-1">Getting Started</h3>
                <p className="text-xs text-blue-600 leading-relaxed">
                  Drag agents and memory nodes to the canvas. Connect them to enable persistent memory during chats.
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              {/* API Keys Section */}
              <div>
                <h2 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3 flex items-center gap-2">
                  <Key size={12} /> API Keys
                </h2>
                
                <div className="space-y-3">
                   {/* Google */}
                   <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Google Gemini</label>
                    <div className="relative">
                      <input 
                        type="password" 
                        value="******************" 
                        disabled 
                        className="w-full pl-8 pr-3 py-2 bg-slate-100 border border-slate-200 rounded text-xs text-slate-400" 
                      />
                      <Zap size={12} className="absolute left-2.5 top-2.5 text-green-500 fill-green-500" />
                    </div>
                  </div>

                  {/* OpenAI */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">OpenAI</label>
                    <div className="relative">
                      <input 
                        type="password" 
                        value={apiKeys.openai}
                        onChange={(e) => setApiKeys(prev => ({...prev, openai: e.target.value}))}
                        placeholder="sk-..."
                        className="w-full pl-8 pr-3 py-2 bg-white border border-slate-300 rounded text-xs focus:ring-2 focus:ring-green-500/20 focus:border-green-500 outline-none" 
                      />
                      <Key size={12} className="absolute left-2.5 top-2.5 text-slate-400" />
                    </div>
                  </div>

                  {/* Anthropic */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Anthropic</label>
                    <div className="relative">
                      <input 
                        type="password" 
                        value={apiKeys.anthropic}
                        onChange={(e) => setApiKeys(prev => ({...prev, anthropic: e.target.value}))}
                        placeholder="sk-ant-..."
                        className="w-full pl-8 pr-3 py-2 bg-white border border-slate-300 rounded text-xs focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500 outline-none" 
                      />
                      <Key size={12} className="absolute left-2.5 top-2.5 text-slate-400" />
                    </div>
                  </div>
                </div>
              </div>

              {/* Model Registry Section */}
              <div>
                <h2 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3 flex items-center gap-2">
                  <Bookmark size={12} /> Model Registry
                </h2>
                <p className="text-xs text-slate-500 mb-3">
                  Define reusable model/provider combinations.
                </p>

                {/* Add New Preset */}
                <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 mb-3 space-y-2">
                   <input 
                     type="text"
                     placeholder="Name (e.g., Fast Reasoner)"
                     value={newPreset.name}
                     onChange={(e) => setNewPreset(prev => ({...prev, name: e.target.value}))}
                     className="w-full px-2 py-1.5 bg-white border border-slate-200 rounded text-xs focus:outline-none focus:border-blue-400"
                   />
                   <div className="flex gap-2">
                     <select 
                        value={newPreset.provider}
                        onChange={(e) => setNewPreset(prev => ({...prev, provider: e.target.value as AIProvider}))}
                        className="w-1/3 px-2 py-1.5 bg-white border border-slate-200 rounded text-xs focus:outline-none focus:border-blue-400"
                     >
                       <option value="google">Google</option>
                       <option value="openai">OpenAI</option>
                       <option value="anthropic">Anthropic</option>
                     </select>
                     <input 
                       type="text"
                       placeholder="Model ID (e.g. gpt-4)"
                       value={newPreset.model}
                       onChange={(e) => setNewPreset(prev => ({...prev, model: e.target.value}))}
                       className="w-2/3 px-2 py-1.5 bg-white border border-slate-200 rounded text-xs focus:outline-none focus:border-blue-400"
                     />
                   </div>
                   <button 
                     onClick={addPreset}
                     disabled={!newPreset.name || !newPreset.model}
                     className="w-full py-1.5 bg-slate-800 text-white text-xs font-medium rounded hover:bg-slate-700 disabled:opacity-50 transition-colors flex items-center justify-center gap-2"
                   >
                     <Plus size={12} /> Add to Registry
                   </button>
                </div>

                {/* List Presets */}
                <div className="space-y-2">
                   {presets.map(preset => (
                     <div key={preset.id} className="group flex items-center justify-between p-2 rounded bg-white border border-slate-200 hover:border-blue-300 transition-all">
                        <div className="overflow-hidden">
                           <div className="text-xs font-bold text-slate-700 truncate">{preset.name}</div>
                           <div className="text-[10px] text-slate-500 truncate flex items-center gap-1">
                             <span className={`w-1.5 h-1.5 rounded-full ${
                               preset.provider === 'openai' ? 'bg-green-500' : 
                               preset.provider === 'anthropic' ? 'bg-amber-500' : 'bg-blue-500'
                             }`} />
                             {preset.model}
                           </div>
                        </div>
                        <button 
                          onClick={() => removePreset(preset.id)}
                          className="p-1 text-slate-300 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-all"
                        >
                          <Trash2 size={12} />
                        </button>
                     </div>
                   ))}
                </div>
              </div>
            </div>
          )}
        </div>
        
        <div className="p-4 border-t border-slate-100 text-center text-xs text-slate-400">
          Agno ADK v1.4
        </div>
      </div>

      {/* Main Canvas Area */}
      <div className="flex-1 relative h-full">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onConnect={onConnect}
          onNodeClick={onNodeClick}
          onDragOver={onDragOver}
          onDrop={onDrop}
          nodeTypes={nodeTypes}
          fitView
          className="bg-slate-50"
        >
          <Background color="#cbd5e1" gap={20} size={1} />
          <Controls className="bg-white border border-slate-200 shadow-lg text-slate-600" />
          <Panel position="top-center" className="bg-white/80 backdrop-blur-md px-4 py-2 rounded-full border border-slate-200 shadow-sm text-xs font-medium text-slate-500 flex items-center gap-2">
            <Zap size={14} className="text-yellow-500 fill-yellow-500" />
            Active Environment: Local Simulation
          </Panel>
        </ReactFlow>
      </div>

      {/* Right Sidebar - Properties & Chat */}
      <div className="w-96 bg-white border-l border-slate-200 flex flex-col z-20 shadow-xl">
        
        {/* Toggle Header */}
        <div className="flex border-b border-slate-200">
          <button className="flex-1 py-3 text-sm font-medium text-slate-700 bg-white border-b-2 border-google-blue">
            Inspector & Chat
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-0 scrollbar-hide">
          {/* Agent Configuration Panel */}
          {selectedNode && selectedNode.type === 'agent' && (
            <div className="p-5 space-y-6">
              <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
                <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center text-google-blue">
                  <Bot size={20} />
                </div>
                <div>
                  <h2 className="font-bold text-slate-800">Agent Config</h2>
                  <p className="text-xs text-slate-500">ID: {selectedNode.id}</p>
                </div>
              </div>

              <div className="space-y-5">
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Name</label>
                  <input 
                    type="text" 
                    value={selectedNode.data.label}
                    onChange={(e) => updateNodeData('label', e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-google-blue/20 focus:border-google-blue"
                  />
                </div>

                {/* Quick Strategy Selector */}
                <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                  <div className="flex items-center justify-between mb-2">
                     <label className="text-xs font-bold text-slate-700 flex items-center gap-1">
                       <Zap size={12} className="text-yellow-500" /> Quick Strategy
                     </label>
                     <span className="text-[10px] text-slate-400 bg-white px-2 py-0.5 rounded border border-slate-100">
                       Registry
                     </span>
                  </div>
                  <select 
                    onChange={(e) => applyPreset(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 mb-2 cursor-pointer"
                    defaultValue=""
                  >
                    <option value="" disabled>Select a preset...</option>
                    {presets.map(p => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.provider})
                      </option>
                    ))}
                  </select>
                  <div className="flex items-center gap-2 text-[10px] text-slate-400 px-1">
                    <ChevronRight size={10} />
                    <span>Applies provider & model settings instantly</span>
                  </div>
                </div>
                
                {/* Manual Override (Collapsed Look) */}
                <div className="space-y-3 pt-2">
                  <div className="flex items-center gap-2 text-xs text-slate-400 font-medium">
                    <Sliders size={12} />
                    <span>Manual Override</span>
                    <div className="h-px bg-slate-100 flex-1"></div>
                  </div>
                  
                  <div className="grid grid-cols-2 gap-3">
                    <div className="col-span-2">
                      <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Provider</label>
                      <select 
                        value={selectedNode.data.provider || 'google'}
                        onChange={(e) => updateNodeData('provider', e.target.value)}
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-google-blue/20 focus:border-google-blue"
                      >
                        <option value="google">Google GenAI / Vertex</option>
                        <option value="openai">OpenAI</option>
                        <option value="anthropic">Anthropic</option>
                      </select>
                    </div>

                    <div className="col-span-2">
                      <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Model ID</label>
                      <div className="relative">
                        <input 
                          type="text"
                          value={selectedNode.data.model}
                          onChange={(e) => updateNodeData('model', e.target.value)}
                          className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs font-mono focus:outline-none focus:ring-2 focus:ring-google-blue/20 focus:border-google-blue"
                        />
                        {/* Helper list based on provider */}
                        <div className="absolute right-2 top-2 text-[10px] text-slate-400 pointer-events-none bg-white pl-2">
                           {selectedNode.data.provider === 'google' ? 'Gemini' : selectedNode.data.provider === 'openai' ? 'GPT' : 'Claude'}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Role / Persona</label>
                  <textarea 
                    value={selectedNode.data.role}
                    onChange={(e) => updateNodeData('role', e.target.value)}
                    rows={3}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-google-blue/20 focus:border-google-blue resize-none"
                  />
                </div>
              </div>
              
              <div className="pt-4 border-t border-slate-100">
                 <div className="flex items-center justify-between mb-2">
                   <span className="text-xs font-bold text-slate-500 uppercase">Connected Memory</span>
                   <span className="text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded-full">
                     {getConnectedMemory(selectedNode.id).length} items
                   </span>
                 </div>
              </div>
            </div>
          )}

          {/* Memory Configuration Panel */}
          {selectedNode && selectedNode.type === 'memory' && (
            <div className="p-5 space-y-6">
              <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
                <div className="w-10 h-10 bg-green-100 rounded-full flex items-center justify-center text-google-green">
                  <Database size={20} />
                </div>
                <div>
                  <h2 className="font-bold text-slate-800">Memori Store</h2>
                  <p className="text-xs text-slate-500">SQLite Simulation</p>
                </div>
              </div>

              {/* Data Ingestion Tools */}
              <div className="space-y-3">
                 <div className="grid grid-cols-2 gap-2">
                    <button 
                       onClick={handleExportMemory}
                       className="flex items-center justify-center gap-2 py-2 px-3 bg-white border border-slate-200 rounded-lg text-xs font-medium text-slate-600 hover:border-google-green hover:text-google-green transition-all"
                    >
                       <Download size={14} /> Export JSON
                    </button>
                    <button 
                       onClick={() => memoryImportRef.current?.click()}
                       className="flex items-center justify-center gap-2 py-2 px-3 bg-white border border-slate-200 rounded-lg text-xs font-medium text-slate-600 hover:border-google-green hover:text-google-green transition-all"
                    >
                       <Upload size={14} /> Import JSON
                    </button>
                 </div>
                 
                 {/* OCR Section */}
                 <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                    <div className="flex items-center gap-2 mb-2">
                      <Eye size={14} className="text-slate-500" />
                      <span className="text-xs font-bold text-slate-700 uppercase">Vision Ingestion</span>
                    </div>
                    
                    <select 
                      value={ocrModel} 
                      onChange={(e) => setOcrModel(e.target.value as OCRModel)}
                      className="w-full mb-2 px-2 py-1.5 bg-white border border-slate-200 rounded text-xs focus:outline-none focus:border-google-green"
                    >
                      <option value="deepseek-ollama">DeepSeek R1 (Ollama Local)</option>
                      <option value="gemini-flash">Gemini 2.5 Flash (Fast)</option>
                      <option value="gemini-pro">Gemini 3 Pro (High Quality)</option>
                      <option value="openai-gpt4o">OpenAI GPT-4o</option>
                    </select>

                    <button 
                       onClick={() => ocrImportRef.current?.click()}
                       className="w-full flex items-center justify-center gap-2 py-2 px-3 bg-slate-800 border border-slate-800 rounded-lg text-xs font-medium text-white hover:bg-slate-700 transition-all shadow-sm"
                    >
                       <ScanLine size={14} /> Select Image & Run
                    </button>
                 </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Database Name</label>
                <input 
                  type="text" 
                  value={selectedNode.data.label}
                  onChange={(e) => updateNodeData('label', e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-google-green/20 focus:border-google-green"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase mb-2">Data Entries</label>
                <div className="space-y-2 mb-3">
                  {(selectedNode.data as MemoryData).entries.map((entry, idx) => (
                    <div key={idx} className="flex gap-2 items-start group">
                      <div className="flex-1 bg-slate-50 border border-slate-200 p-2 rounded text-xs text-slate-700 font-mono break-all whitespace-pre-wrap">
                        {entry}
                      </div>
                      <button 
                        onClick={() => removeMemoryEntry(idx)}
                        className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded transition-colors opacity-0 group-hover:opacity-100"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                  {(selectedNode.data as MemoryData).entries.length === 0 && (
                    <div className="text-center py-4 text-xs text-slate-400 italic bg-slate-50 rounded border border-dashed border-slate-200">
                      No memory entries yet.
                    </div>
                  )}
                </div>
                
                <div className="flex gap-2">
                  <input 
                    id="new-entry"
                    type="text"
                    placeholder="Add fact..."
                    className="flex-1 px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-google-green/20 focus:border-google-green"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        addMemoryEntry(e.currentTarget.value);
                        e.currentTarget.value = '';
                      }
                    }}
                  />
                  <button 
                    onClick={() => {
                      const input = document.getElementById('new-entry') as HTMLInputElement;
                      addMemoryEntry(input.value);
                      input.value = '';
                    }}
                    className="p-2 bg-google-green text-white rounded-lg hover:bg-green-600 transition-colors"
                  >
                    <Plus size={16} />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Default Empty State */}
          {!selectedNode && (
            <div className="h-full flex flex-col items-center justify-center p-10 text-center text-slate-400">
              <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mb-4">
                <Settings size={32} className="text-slate-300" />
              </div>
              <p className="text-sm font-medium text-slate-600">No Component Selected</p>
              <p className="text-xs mt-2">Click on an Agent or Memori node on the canvas to configure.</p>
            </div>
          )}
        </div>

        {/* Chat Interface */}
        {selectedNode && selectedNode.type === 'agent' && (
          <div className="h-1/2 border-t border-slate-200 bg-slate-50 flex flex-col">
            <div className="px-4 py-3 border-b border-slate-200 bg-white flex items-center gap-2">
               <MessageSquare size={14} className="text-google-blue" />
               <span className="text-xs font-bold text-slate-700 uppercase">Live Simulation</span>
               {isProcessing && <span className="ml-auto text-xs text-google-blue animate-pulse">Thinking...</span>}
            </div>
            
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {chatHistory.length === 0 && (
                 <div className="text-center mt-4">
                    <p className="text-xs text-slate-400">
                      Start chatting with {selectedNode.data.label} <br/>
                      <span className="opacity-75">via {selectedNode.data.provider || 'google'}</span>
                    </p>
                 </div>
              )}
              {chatHistory.map((msg, idx) => (
                <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[85%] rounded-2xl px-4 py-2 text-sm shadow-sm ${
                    msg.role === 'user' 
                      ? 'bg-google-blue text-white rounded-br-none' 
                      : msg.role === 'system'
                        ? 'bg-red-50 text-red-600 border border-red-100'
                        : 'bg-white text-slate-700 border border-slate-200 rounded-bl-none'
                  }`}>
                    {msg.content}
                  </div>
                </div>
              ))}
            </div>

            <div className="p-3 bg-white border-t border-slate-200">
              <div className="relative">
                <input
                  type="text"
                  value={inputMessage}
                  onChange={(e) => setInputMessage(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
                  placeholder={`Message ${selectedNode.data.label}...`}
                  className="w-full pl-4 pr-10 py-2.5 bg-slate-50 border border-slate-200 rounded-full text-sm focus:outline-none focus:ring-2 focus:ring-google-blue/20 focus:border-google-blue transition-all"
                  disabled={isProcessing}
                />
                <button 
                  onClick={handleSendMessage}
                  disabled={!inputMessage.trim() || isProcessing}
                  className="absolute right-1.5 top-1.5 p-1.5 bg-google-blue text-white rounded-full hover:bg-blue-600 disabled:opacity-50 disabled:hover:bg-google-blue transition-colors"
                >
                  <Play size={14} className="ml-0.5" />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// Wrapper for ReactFlow Provider
export default function App() {
  return (
    <ReactFlowProvider>
      <Flow />
    </ReactFlowProvider>
  );
}
