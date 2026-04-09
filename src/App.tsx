import React, { useState, useRef, useMemo } from 'react';
import { generateGraphData, GraphData } from './services/geminiService';
import { Search, Copy, Check, MapPin, Navigation, Info, AlertCircle, Loader2, Terminal, Map as MapIcon, ChevronRight, Database, Maximize2, ZoomIn, Share2, Layers, Image as ImageIcon, Upload } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

const GraphVisualization = ({ graph }: { graph: GraphData['graph'] }) => {
  const padding = 50;
  const width = 600;
  const height = 450;

  // Sanitize nodes to ensure they are valid numbers
  const validNodes = useMemo(() => 
    (graph.nodes || []).filter(n => n && typeof n.lat === 'number' && !isNaN(n.lat) && typeof n.lon === 'number' && !isNaN(n.lon)),
    [graph.nodes]
  );

  const bounds = useMemo(() => {
    if (validNodes.length === 0) return null;
    let minLat = validNodes[0].lat;
    let maxLat = validNodes[0].lat;
    let minLon = validNodes[0].lon;
    let maxLon = validNodes[0].lon;

    validNodes.forEach(n => {
      minLat = Math.min(minLat, n.lat);
      maxLat = Math.max(maxLat, n.lat);
      minLon = Math.min(minLon, n.lon);
      maxLon = Math.max(maxLon, n.lon);
    });

    if (isNaN(minLat) || isNaN(maxLat) || isNaN(minLon) || isNaN(maxLon)) return null;
    return { minLat, maxLat, minLon, maxLon };
  }, [validNodes]);

  const project = (lat: number, lon: number) => {
    if (!bounds) return { x: 0, y: 0 };
    const { minLat, maxLat, minLon, maxLon } = bounds;
    const latDiff = maxLat - minLat || 1;
    const lonDiff = maxLon - minLon || 1;

    const x = padding + ((lon - minLon) / lonDiff) * (width - 2 * padding);
    const y = height - (padding + ((lat - minLat) / latDiff) * (height - 2 * padding));
    
    return { 
      x: isNaN(x) ? 0 : x, 
      y: isNaN(y) ? 0 : y 
    };
  };

  const nodePositions = useMemo(() => {
    const positions: Record<string, { x: number, y: number }> = {};
    validNodes.forEach(n => {
      positions[n.id] = project(n.lat, n.lon);
    });
    return positions;
  }, [validNodes, bounds]);

  const isHighlightedEdge = (source: string, target: string) => {
    return graph.highlight.edges.some(e => 
      (e.source === source && e.target === target) || (e.source === target && e.target === source)
    );
  };

  const isHighlightedNode = (id: string) => {
    return graph.highlight.nodes.includes(id);
  };

  if (validNodes.length === 0) {
    return (
      <div className="relative w-full aspect-[4/3] bg-slate-950 rounded-2xl border border-slate-800 flex items-center justify-center text-slate-600 text-xs italic">
        No valid graph data to display
      </div>
    );
  }

  return (
    <div className="relative w-full aspect-[4/3] bg-slate-950 rounded-2xl border border-slate-800 overflow-hidden group">
      <div className="absolute inset-0 opacity-10 pointer-events-none" 
           style={{ backgroundImage: 'radial-gradient(circle, #334155 1px, transparent 1px)', backgroundSize: '30px 30px' }} />
      
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-full drop-shadow-2xl">
        {/* Edges */}
        {graph.edges.map((edge, i) => {
          const start = nodePositions[edge.source];
          const end = nodePositions[edge.target];
          if (!start || !end) return null;
          
          const highlighted = isHighlightedEdge(edge.source, edge.target);
          
          return (
            <motion.line
              key={`edge-${i}`}
              initial={{ pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: highlighted ? 1 : 0.3 }}
              transition={{ duration: 1, delay: i * 0.02 }}
              x1={start.x}
              y1={start.y}
              x2={end.x}
              y2={end.y}
              stroke={highlighted ? "#ef4444" : "#475569"}
              strokeWidth={highlighted ? 4 : 1.5}
              strokeLinecap="round"
            />
          );
        })}

        {/* Nodes */}
        {validNodes.map((node, i) => {
          const pos = nodePositions[node.id];
          const highlighted = isHighlightedNode(node.id);
          const isStart = graph.shortest_path[0] === node.id;
          const isEnd = graph.shortest_path[graph.shortest_path.length - 1] === node.id;

          return (
            <g key={`node-${i}`}>
              <motion.circle
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ delay: i * 0.05, type: 'spring', stiffness: 200 }}
                cx={pos.x}
                cy={pos.y}
                r={highlighted ? 6 : 4}
                fill={isStart ? "#22c55e" : isEnd ? "#ef4444" : highlighted ? "#ef4444" : "#1e293b"}
                stroke={highlighted ? "#fca5a5" : "#475569"}
                strokeWidth={2}
                className={highlighted ? "filter drop-shadow-[0_0_8px_rgba(239,68,68,0.5)]" : ""}
              />
              {highlighted && (
                <text
                  x={pos.x}
                  y={pos.y - 12}
                  textAnchor="middle"
                  className="text-[8px] fill-slate-400 font-mono font-bold uppercase tracking-tighter pointer-events-none"
                >
                  {node.name || node.id}
                </text>
              )}
            </g>
          );
        })}
      </svg>

      <div className="absolute bottom-4 left-4 flex flex-col gap-2">
        <div className="flex gap-2">
          <div className="px-2 py-1 bg-slate-900/80 backdrop-blur border border-slate-800 rounded text-[10px] text-slate-400 font-mono flex items-center gap-1.5">
            <div className="w-2 h-2 rounded-full bg-red-500" /> Shortest Path
          </div>
          <div className="px-2 py-1 bg-slate-900/80 backdrop-blur border border-slate-800 rounded text-[10px] text-slate-400 font-mono flex items-center gap-1.5">
            <div className="w-2 h-2 rounded-full bg-slate-600" /> Connections
          </div>
        </div>
      </div>

      <div className="absolute top-4 right-4 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
        <button className="p-2 bg-slate-900/80 backdrop-blur border border-slate-800 rounded-lg text-slate-400 hover:text-white transition-colors">
          <Layers className="w-4 h-4" />
        </button>
        <button className="p-2 bg-slate-900/80 backdrop-blur border border-slate-800 rounded-lg text-slate-400 hover:text-white transition-colors">
          <Maximize2 className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

export default function App() {
  const [query, setQuery] = useState('');
  const [placeType, setPlaceType] = useState('');
  const [startLocation, setStartLocation] = useState('');
  const [stops, setStops] = useState<string[]>(['', '']);
  const [activeTab, setActiveTab] = useState<'query' | 'nearest' | 'multistop' | 'image'>('query');
  const [image, setImage] = useState<{ data: string; mimeType: string } | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [graphData, setGraphData] = useState<GraphData | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const resultRef = useRef<HTMLPreElement>(null);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64String = (reader.result as string).split(',')[1];
        setImage({ data: base64String, mimeType: file.type });
        setImagePreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleMultiStop = async () => {
    const validStops = stops.filter(s => s.trim());
    if (validStops.length < 2) return;
    const fullQuery = `Find the shortest path visiting these locations in order: ${validStops.join(', ')}`;
    setQuery(fullQuery);
    
    setIsLoading(true);
    setError('');
    setGraphData(null);
    
    try {
      const data = await generateGraphData(fullQuery);
      setGraphData(data);
    } catch (err) {
      setError('Failed to calculate multi-stop route. Please check your inputs.');
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const addStop = () => setStops([...stops, '']);
  const removeStop = (index: number) => setStops(stops.filter((_, i) => i !== index));
  const updateStop = (index: number, value: string) => {
    const newStops = [...stops];
    newStops[index] = value;
    setStops(newStops);
  };

  const handleFindNearest = async () => {
    if (!placeType.trim() || !startLocation.trim()) return;
    const fullQuery = `Find the nearest ${placeType} from ${startLocation}`;
    setQuery(fullQuery);
    
    setIsLoading(true);
    setError('');
    setGraphData(null);
    
    try {
      const data = await generateGraphData(fullQuery);
      setGraphData(data);
    } catch (err) {
      setError('Failed to find nearest place. Please check your inputs.');
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleGenerate = async () => {
    if (!query.trim() && !image) return;
    
    setIsLoading(true);
    setError('');
    setGraphData(null);
    
    try {
      const data = await generateGraphData(query || "Analyze this map and find the optimal path", image || undefined);
      setGraphData(data);
    } catch (err) {
      setError('Failed to generate graph. Please check your query or try again.');
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const copyToClipboard = () => {
    if (graphData?.cypher) {
      navigator.clipboard.writeText(graphData.cypher);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      handleGenerate();
    }
  };

  const examples = [
    "Shortest path between Indrapuram and Noida Sector-142",
    "Find nearest cafe from Central Park",
    "Analyze this map and find the optimal path",
    "Find closest museum to Louvre",
    "Metro map style route between Central Park and Downtown"
  ];

  return (
    <div className="min-h-screen bg-[#0a0a0c] text-slate-200 font-sans selection:bg-blue-500/30">
      {/* Header */}
      <header className="border-b border-slate-800/50 bg-[#0a0a0c]/80 backdrop-blur-md sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-br from-red-600 to-rose-700 rounded-xl flex items-center justify-center shadow-lg shadow-red-900/20">
              <Share2 className="text-white w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-white">Spatial Graph AI</h1>
              <p className="text-xs text-slate-400 font-mono uppercase tracking-widest text-[10px]">Network & Route Engine</p>
            </div>
          </div>
          <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 bg-slate-800/50 rounded-full border border-slate-700/50">
            <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse" />
            <span className="text-[10px] font-medium text-slate-300">Graph Mode Active</span>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
          
          {/* Left Column: Input */}
          <div className="lg:col-span-5 space-y-8">
            <div className="flex p-1 bg-slate-900/80 rounded-xl border border-slate-800">
              <button
                onClick={() => setActiveTab('query')}
                className={`flex-1 py-2 px-2 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all ${
                  activeTab === 'query' ? 'bg-red-600 text-white shadow-lg shadow-red-900/20' : 'text-slate-500 hover:text-slate-300'
                }`}
              >
                Query
              </button>
              <button
                onClick={() => setActiveTab('nearest')}
                className={`flex-1 py-2 px-2 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all ${
                  activeTab === 'nearest' ? 'bg-red-600 text-white shadow-lg shadow-red-900/20' : 'text-slate-500 hover:text-slate-300'
                }`}
              >
                Nearest
              </button>
              <button
                onClick={() => setActiveTab('multistop')}
                className={`flex-1 py-2 px-2 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all ${
                  activeTab === 'multistop' ? 'bg-red-600 text-white shadow-lg shadow-red-900/20' : 'text-slate-500 hover:text-slate-300'
                }`}
              >
                Multi-Stop
              </button>
              <button
                onClick={() => setActiveTab('image')}
                className={`flex-1 py-2 px-2 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all ${
                  activeTab === 'image' ? 'bg-red-600 text-white shadow-lg shadow-red-900/20' : 'text-slate-500 hover:text-slate-300'
                }`}
              >
                Map Image
              </button>
            </div>

            {activeTab === 'query' && (
              <section className="space-y-4">
                <div className="flex items-center gap-2 text-red-400">
                  <Search className="w-4 h-4" />
                  <h2 className="text-sm font-semibold uppercase tracking-wider">Graph Query</h2>
                </div>
                <div className="relative group">
                  <textarea
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="e.g., Shortest path between Indrapuram and Noida..."
                    className="w-full h-48 bg-slate-900/50 border border-slate-800 rounded-2xl p-5 text-lg focus:outline-none focus:ring-2 focus:ring-red-500/50 focus:border-red-500/50 transition-all resize-none placeholder:text-slate-600 leading-relaxed"
                  />
                  <div className="absolute bottom-4 right-4 flex items-center gap-3">
                    <span className="text-[10px] text-slate-500 font-mono hidden sm:inline-block">CTRL + ENTER TO RUN</span>
                    <button
                      onClick={handleGenerate}
                      disabled={isLoading || !query.trim()}
                      className="bg-red-600 hover:bg-red-500 disabled:bg-slate-800 disabled:text-slate-600 text-white px-6 py-2.5 rounded-xl font-semibold transition-all flex items-center gap-2 shadow-lg shadow-red-900/20 active:scale-95"
                    >
                      {isLoading ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Mapping...</span>
                        </>
                      ) : (
                        <>
                          <span>Visualize</span>
                          <Terminal className="w-4 h-4" />
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </section>
            )}

            {activeTab === 'nearest' && (
              <section className="space-y-4">
                <div className="flex items-center gap-2 text-red-400">
                  <MapPin className="w-4 h-4" />
                  <h2 className="text-sm font-semibold uppercase tracking-wider">Find Nearest Place</h2>
                </div>
                <div className="p-6 bg-slate-900/50 border border-slate-800 rounded-2xl space-y-6">
                  <div className="space-y-2">
                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Starting From</label>
                    <div className="relative">
                      <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-600" />
                      <input
                        type="text"
                        value={startLocation}
                        onChange={(e) => setStartLocation(e.target.value)}
                        placeholder="e.g., Central Park"
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl py-3 pl-10 pr-4 text-sm focus:outline-none focus:ring-2 focus:ring-red-500/50 transition-all"
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Looking For (Type)</label>
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-600" />
                      <input
                        type="text"
                        value={placeType}
                        onChange={(e) => setPlaceType(e.target.value)}
                        placeholder="e.g., Cafe, Museum, Hospital"
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl py-3 pl-10 pr-4 text-sm focus:outline-none focus:ring-2 focus:ring-red-500/50 transition-all"
                      />
                    </div>
                  </div>
                  <button
                    onClick={handleFindNearest}
                    disabled={isLoading || !placeType.trim() || !startLocation.trim()}
                    className="w-full bg-red-600 hover:bg-red-500 disabled:bg-slate-800 disabled:text-slate-600 text-white py-3 rounded-xl font-bold transition-all flex items-center justify-center gap-2 shadow-lg shadow-red-900/20 active:scale-95"
                  >
                    {isLoading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Calculating Path...</span>
                      </>
                    ) : (
                      <>
                        <span>Find Nearest</span>
                        <Navigation className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </div>
              </section>
            )}

            {activeTab === 'multistop' && (
              <section className="space-y-4">
                <div className="flex items-center gap-2 text-red-400">
                  <Layers className="w-4 h-4" />
                  <h2 className="text-sm font-semibold uppercase tracking-wider">Multi-Stop Route</h2>
                </div>
                <div className="p-6 bg-slate-900/50 border border-slate-800 rounded-2xl space-y-4">
                  {stops.map((stop, index) => (
                    <div key={index} className="flex gap-2">
                      <div className="relative flex-grow">
                        <div className="absolute left-3 top-1/2 -translate-y-1/2 text-[10px] font-bold text-slate-600">
                          {index + 1}
                        </div>
                        <input
                          type="text"
                          value={stop}
                          onChange={(e) => updateStop(index, e.target.value)}
                          placeholder={`Stop ${index + 1}`}
                          className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2.5 pl-8 pr-4 text-sm focus:outline-none focus:ring-2 focus:ring-red-500/50 transition-all"
                        />
                      </div>
                      {stops.length > 2 && (
                        <button
                          onClick={() => removeStop(index)}
                          className="p-2 text-slate-500 hover:text-red-400 transition-colors"
                        >
                          <AlertCircle className="w-4 h-4 rotate-45" />
                        </button>
                      )}
                    </div>
                  ))}
                  <button
                    onClick={addStop}
                    className="w-full py-2 border border-dashed border-slate-700 rounded-xl text-xs text-slate-500 hover:text-slate-300 hover:border-slate-500 transition-all"
                  >
                    + Add Stop
                  </button>
                  <button
                    onClick={handleMultiStop}
                    disabled={isLoading || stops.filter(s => s.trim()).length < 2}
                    className="w-full bg-red-600 hover:bg-red-500 disabled:bg-slate-800 disabled:text-slate-600 text-white py-3 rounded-xl font-bold transition-all flex items-center justify-center gap-2 shadow-lg shadow-red-900/20 active:scale-95"
                  >
                    {isLoading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Calculating Route...</span>
                      </>
                    ) : (
                      <>
                        <span>Plan Route</span>
                        <Navigation className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </div>
              </section>
            )}

            {activeTab === 'image' && (
              <section className="space-y-4">
                <div className="flex items-center gap-2 text-red-400">
                  <ImageIcon className="w-4 h-4" />
                  <h2 className="text-sm font-semibold uppercase tracking-wider">Analyze Map Image</h2>
                </div>
                <div className="p-6 bg-slate-900/50 border border-slate-800 rounded-2xl space-y-6">
                  <div className="space-y-4">
                    <div 
                      className="relative w-full aspect-video bg-slate-950 border-2 border-dashed border-slate-800 rounded-xl flex flex-col items-center justify-center overflow-hidden group hover:border-red-500/50 transition-colors"
                      onClick={() => document.getElementById('map-upload')?.click()}
                    >
                      {imagePreview ? (
                        <img src={imagePreview} alt="Map Preview" className="w-full h-full object-cover" />
                      ) : (
                        <>
                          <Upload className="w-8 h-8 text-slate-700 mb-2 group-hover:text-red-500 transition-colors" />
                          <p className="text-xs text-slate-500">Click to upload map image</p>
                        </>
                      )}
                      <input 
                        id="map-upload"
                        type="file" 
                        accept="image/*" 
                        className="hidden" 
                        onChange={handleImageUpload}
                      />
                    </div>
                    <textarea
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="Optional: Describe the path or locations on the map..."
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl p-4 text-sm focus:outline-none focus:ring-2 focus:ring-red-500/50 transition-all resize-none h-24"
                    />
                  </div>
                  <button
                    onClick={handleGenerate}
                    disabled={isLoading || !image}
                    className="w-full bg-red-600 hover:bg-red-500 disabled:bg-slate-800 disabled:text-slate-600 text-white py-3 rounded-xl font-bold transition-all flex items-center justify-center gap-2 shadow-lg shadow-red-900/20 active:scale-95"
                  >
                    {isLoading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Analyzing Map...</span>
                      </>
                    ) : (
                      <>
                        <span>Analyze & Pathfind</span>
                        <Terminal className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </div>
              </section>
            )}

            <section className="space-y-4">
              <div className="flex items-center gap-2 text-slate-400">
                <Info className="w-4 h-4" />
                <h2 className="text-sm font-semibold uppercase tracking-wider">Try Examples</h2>
              </div>
              <div className="flex flex-wrap gap-2">
                {examples.map((ex, i) => (
                  <button
                    key={i}
                    onClick={() => setQuery(ex)}
                    className="text-xs bg-slate-900/80 hover:bg-slate-800 border border-slate-800 hover:border-slate-700 px-3 py-2 rounded-lg text-slate-400 hover:text-slate-200 transition-all text-left"
                  >
                    {ex}
                  </button>
                ))}
              </div>
            </section>

            <section className="p-5 bg-red-500/5 border border-red-500/10 rounded-2xl space-y-3">
              <h3 className="text-xs font-bold text-red-400 uppercase tracking-widest flex items-center gap-2">
                <Layers className="w-3 h-3" />
                Network Visualization
              </h3>
              <ul className="text-xs space-y-2 text-slate-400 leading-relaxed">
                <li><span className="text-slate-200 font-mono">Nodes</span> — Geographic locations (lat/lon)</li>
                <li><span className="text-slate-200 font-mono">Edges</span> — Physical connections between nodes</li>
                <li><span className="text-slate-200 font-mono">Highlight</span> — The computed optimal path</li>
              </ul>
            </section>
          </div>

          {/* Right Column: Result */}
          <div className="lg:col-span-7">
            <div className="h-full flex flex-col">
              <AnimatePresence mode="wait">
                {!graphData && !isLoading && !error && (
                  <motion.div
                    key="empty"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="flex-grow flex flex-col items-center justify-center text-slate-600 border-2 border-dashed border-slate-800/50 rounded-3xl min-h-[500px]"
                  >
                    <Share2 className="w-16 h-16 mb-4 opacity-10" />
                    <p className="text-sm font-medium">Enter a query to generate graph visualization</p>
                  </motion.div>
                )}

                {isLoading && (
                  <motion.div
                    key="loading"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="flex-grow flex flex-col items-center justify-center bg-[#0a0a0c]/50 backdrop-blur-[2px] z-10 rounded-3xl min-h-[500px]"
                  >
                    <div className="relative">
                      <div className="w-20 h-20 border-4 border-red-500/10 border-t-red-500 rounded-full animate-spin" />
                      <Share2 className="absolute inset-0 m-auto w-8 h-8 text-red-500 animate-pulse" />
                    </div>
                    <p className="mt-8 text-sm font-medium text-slate-400 animate-pulse">Traversing spatial graph...</p>
                  </motion.div>
                )}

                {error && (
                  <motion.div
                    key="error"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    className="flex-grow flex flex-col items-center justify-center text-red-400 p-8 text-center min-h-[500px]"
                  >
                    <AlertCircle className="w-12 h-12 mb-4 opacity-50" />
                    <p className="text-sm font-medium">{error}</p>
                  </motion.div>
                )}

                {graphData && (
                  <motion.div
                    key="result"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="space-y-6"
                  >
                    {/* Graph Visualization */}
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 text-red-400">
                          <MapIcon className="w-4 h-4" />
                          <h2 className="text-sm font-semibold uppercase tracking-wider">Network Visualization</h2>
                        </div>
                        <div className="flex items-center gap-3">
                          <div className="flex items-center gap-1.5 text-xs text-slate-400">
                            <div className="w-2 h-2 rounded-full bg-green-500" />
                            Start
                          </div>
                          <ChevronRight className="w-3 h-3 text-slate-700" />
                          <div className="flex items-center gap-1.5 text-xs text-slate-400">
                            <div className="w-2 h-2 rounded-full bg-red-500" />
                            End
                          </div>
                        </div>
                      </div>
                      <GraphVisualization graph={graphData.graph} />
                    </div>

                    {/* Route Summary Agent */}
                    {graphData.summary && (
                      <div className="space-y-4">
                        <div className="flex items-center gap-2 text-blue-400">
                          <Info className="w-4 h-4" />
                          <h2 className="text-sm font-semibold uppercase tracking-wider">Route Summary Agent</h2>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div className="p-5 bg-blue-500/5 border border-blue-500/10 rounded-2xl space-y-4">
                            <div className="flex items-center justify-between">
                              <span className="text-[10px] font-bold text-blue-400 uppercase tracking-widest">Travel Modes</span>
                              <span className="text-xs font-mono text-slate-300">{graphData.summary.total_distance.toFixed(2)} km total</span>
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                              <div className="p-3 bg-slate-900/80 rounded-xl border border-slate-800 flex flex-col items-center gap-1">
                                <Navigation className="w-4 h-4 text-blue-400" />
                                <span className="text-[10px] text-slate-500 uppercase">Car</span>
                                <span className="text-xs font-bold text-white">{graphData.summary.estimated_times.car}</span>
                              </div>
                              <div className="p-3 bg-slate-900/80 rounded-xl border border-slate-800 flex flex-col items-center gap-1">
                                <Database className="w-4 h-4 text-blue-400" />
                                <span className="text-[10px] text-slate-500 uppercase">Bus</span>
                                <span className="text-xs font-bold text-white">{graphData.summary.estimated_times.bus}</span>
                              </div>
                              <div className="p-3 bg-slate-900/80 rounded-xl border border-slate-800 flex flex-col items-center gap-1">
                                <Share2 className="w-4 h-4 text-blue-400" />
                                <span className="text-[10px] text-slate-500 uppercase">Metro</span>
                                <span className="text-xs font-bold text-white">{graphData.summary.estimated_times.metro}</span>
                              </div>
                              <div className="p-3 bg-slate-900/80 rounded-xl border border-slate-800 flex flex-col items-center gap-1">
                                <MapPin className="w-4 h-4 text-blue-400" />
                                <span className="text-[10px] text-slate-500 uppercase">Foot</span>
                                <span className="text-xs font-bold text-white">{graphData.summary.estimated_times.foot}</span>
                              </div>
                            </div>
                          </div>
                          <div className="p-5 bg-slate-900/50 border border-slate-800 rounded-2xl">
                            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block mb-3">Agent Explanation</span>
                            <p className="text-xs text-slate-400 leading-relaxed italic">
                              "{graphData.summary.description}"
                            </p>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Cypher Query */}
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 text-rose-400">
                          <Terminal className="w-4 h-4" />
                          <h2 className="text-sm font-semibold uppercase tracking-wider">Combined Cypher</h2>
                        </div>
                        <button
                          onClick={copyToClipboard}
                          className="flex items-center gap-2 text-xs bg-slate-800 hover:bg-slate-700 text-slate-300 px-3 py-1.5 rounded-lg transition-all active:scale-95"
                        >
                          {copied ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-green-400" />
                              <span className="text-green-400">Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              <span>Copy Query</span>
                            </>
                          )}
                        </button>
                      </div>
                      <div className="bg-[#0d0d11] border border-slate-800 rounded-2xl overflow-hidden">
                        <div className="flex items-center gap-2 px-4 py-2 bg-slate-900/80 border-b border-slate-800">
                          <div className="flex gap-1">
                            <div className="w-2 h-2 rounded-full bg-red-500/30" />
                            <div className="w-2 h-2 rounded-full bg-amber-500/30" />
                            <div className="w-2 h-2 rounded-full bg-green-500/30" />
                          </div>
                          <span className="text-[9px] font-mono text-slate-500 uppercase tracking-widest">graph_query.cypher</span>
                        </div>
                        <pre
                          ref={resultRef}
                          className="p-5 text-xs font-mono text-rose-300 overflow-auto max-h-[200px] leading-relaxed scrollbar-thin scrollbar-thumb-slate-800 scrollbar-track-transparent"
                        >
                          {graphData.cypher}
                        </pre>
                      </div>
                    </div>

                    {/* Stats */}
                    <div className="grid grid-cols-3 gap-4">
                      <div className="p-4 bg-slate-900/50 border border-slate-800 rounded-2xl flex flex-col gap-1">
                        <p className="text-[9px] text-slate-500 uppercase tracking-widest font-bold">Total Nodes</p>
                        <p className="text-lg font-bold text-white font-mono">{graphData.graph.nodes.length}</p>
                      </div>
                      <div className="p-4 bg-slate-900/50 border border-slate-800 rounded-2xl flex flex-col gap-1">
                        <p className="text-[9px] text-slate-500 uppercase tracking-widest font-bold">Total Edges</p>
                        <p className="text-lg font-bold text-white font-mono">{graphData.graph.edges.length}</p>
                      </div>
                      <div className="p-4 bg-slate-900/50 border border-slate-800 rounded-2xl flex flex-col gap-1">
                        <p className="text-[9px] text-slate-500 uppercase tracking-widest font-bold">Path Length</p>
                        <p className="text-lg font-bold text-white font-mono">{graphData.graph.shortest_path.length}</p>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </main>

      <footer className="max-w-6xl mx-auto px-6 py-12 border-t border-slate-800/50 mt-12">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-6 text-slate-500 text-xs">
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1.5">
              <div className="w-1 h-1 bg-red-500 rounded-full" />
              Neo4j GDS Dijkstra
            </span>
            <span className="flex items-center gap-1.5">
              <div className="w-1 h-1 bg-rose-500 rounded-full" />
              Network Graph UI
            </span>
          </div>
          <p>© 2026 Spatial Graph AI • Powered by Gemini 2.0</p>
        </div>
      </footer>
    </div>
  );
}
