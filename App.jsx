import { useEffect, useState } from 'react';
import io from 'socket.io-client';
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { motion } from 'framer-motion';
import { Wind, Thermometer, Droplets, Activity, Shield, CheckCircle, Zap, Radio, Target } from 'lucide-react';

const socket = io('http://localhost:3000'); 

// --- SENSOR CARD ---
const SensorCard = ({ title, value, unit, icon: Icon, color, delay }) => {
  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: delay }}
      className={`p-6 rounded-2xl border border-white/5 bg-white/5 backdrop-blur-lg shadow-xl relative overflow-hidden group`}
    >
      <div className={`absolute -right-4 -top-4 opacity-10 group-hover:opacity-20 transition-opacity duration-500`}>
        <Icon size={120} color={color} />
      </div>
      <div className="flex items-center gap-3 mb-4">
        <div style={{ backgroundColor: `${color}20` }} className="p-3 rounded-xl"><Icon size={24} color={color} /></div>
        <h3 className="text-gray-400 font-medium tracking-wide">{title}</h3>
      </div>
      <div className="flex items-end gap-2">
        <motion.span key={value} initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="text-5xl font-bold text-white">
          {value}
        </motion.span>
        <span className="text-xl text-gray-500 mb-1">{unit}</span>
      </div>
    </motion.div>
  );
};

// --- MAIN APP ---
export default function App() {
  const [data, setData] = useState({ temp: 0, hum: 0, gas: 0 });
  const [history, setHistory] = useState([]);
  const [status, setStatus] = useState("Connecting...");
  const [diseases, setDiseases] = useState([]);
  const [activeMode, setActiveMode] = useState("Normal");

  useEffect(() => {
    fetch('http://localhost:3000/api/history').then(res => res.json()).then(data => {
        const formatted = data.map(d => ({ ...d, time: new Date(d.timestamp).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'}) }));
        setHistory(formatted);
    });
    fetch('http://localhost:3000/api/diseases').then(res => res.json()).then(data => setDiseases(data));

    socket.on('connect', () => setStatus("Connected"));
    socket.on('disconnect', () => setStatus("Disconnected"));
    socket.on('sensor-update', (newData) => {
      setData(newData);
      const time = new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});
      setHistory(prev => {
        const newEntry = { ...newData, time };
        const newHist = [...prev, newEntry];
        if (newHist.length > 30) newHist.shift(); 
        return newHist;
      });
    });
    return () => socket.off('sensor-update');
  }, []);

  const activateMode = (diseaseName) => {
    setActiveMode(diseaseName);
    socket.emit('set-mode', diseaseName);
  };

  const manualCmd = (cmd) => {
    socket.emit('manual-command', { command: cmd });
  };

  const getAirQuality = (val) => {
    if (val > 2200) return { text: "DANGER", color: "#ef4444" };
    if (val > 1500) return { text: "POOR", color: "#eab308" };
    return { text: "GOOD", color: "#10b981" }; 
  };
  const airStatus = getAirQuality(data.gas);

  return (
    <div className="min-h-screen p-8 bg-slate-900 text-white font-sans">
      <div className="max-w-6xl mx-auto space-y-8">
        
        {/* HEADER */}
        <header className="flex justify-between items-center pb-6 border-b border-white/10">
          <div>
            <h1 className="text-3xl font-bold bg-gradient-to-r from-cyan-400 to-blue-600 bg-clip-text text-transparent">AirMonitorPro</h1>
            <p className="text-slate-500 text-sm mt-1 flex items-center gap-2">
              <Activity size={14} /> System Status: <span className={`font-bold ${status === "Connected" ? "text-emerald-400" : "text-red-400"}`}>{status}</span>
            </p>
          </div>
          <div className="text-right">
             <div className="text-sm text-slate-400">Air Quality Index</div>
             <motion.div animate={{ color: airStatus.color }} className="text-2xl font-bold">{airStatus.text}</motion.div>
          </div>
        </header>

        {/* DISEASE MODE CONTROL */}
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="bg-slate-800/50 p-6 rounded-2xl border border-blue-500/20 backdrop-blur-sm">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-xl font-semibold text-blue-400 flex items-center gap-2"><Shield size={20} /> Disease Prevention Mode</h2>
            <div className="flex items-center gap-2 px-4 py-1.5 rounded-full bg-slate-900 border border-slate-700">
               <span className="text-xs text-slate-400 uppercase">Active</span>
               <span className="text-sm font-bold text-white">{activeMode}</span>
               <CheckCircle size={14} className="text-emerald-500" />
            </div>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
             <button onClick={() => activateMode("Normal")} className={`p-3 rounded-xl border text-sm font-medium transition-all ${activeMode === "Normal" ? "bg-emerald-500/20 border-emerald-500 text-emerald-400" : "bg-slate-700/50 border-transparent text-slate-400 hover:bg-slate-700"}`}>Normal</button>
             {diseases.map((d) => (
               <button key={d.name} onClick={() => activateMode(d.name)} className={`p-3 rounded-xl border text-sm font-medium transition-all ${activeMode === d.name ? "bg-blue-500/20 border-blue-500 text-blue-400 shadow-[0_0_15px_rgba(59,130,246,0.2)]" : "bg-slate-700/50 border-transparent text-slate-400 hover:bg-slate-700"}`}>{d.name}</button>
             ))}
          </div>
        </motion.div>

        {/* MANUAL HARDWARE CONTROL */}
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="bg-slate-800/50 p-6 rounded-2xl border border-purple-500/20 backdrop-blur-sm">
          <h2 className="text-xl font-semibold text-purple-400 mb-4 flex items-center gap-2"><Zap size={20} /> Manual Hardware Override</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
             <button onClick={() => manualCmd("RELAY")} className="flex items-center justify-center gap-2 px-6 py-4 rounded-xl bg-slate-700 hover:bg-emerald-600 transition-all font-bold border border-slate-600">
                <div className="w-3 h-3 rounded-full bg-emerald-400 animate-pulse"></div> Toggle Purifier Relay
             </button>
             <button onClick={() => manualCmd("IR_SEND")} className="flex items-center justify-center gap-2 px-6 py-4 rounded-xl bg-slate-700 hover:bg-rose-600 transition-all font-bold border border-slate-600">
                <Radio size={18} /> Send IR Signal
             </button>
             <button onClick={() => manualCmd("IR_LEARN")} className="flex items-center justify-center gap-2 px-6 py-4 rounded-xl bg-slate-700 hover:bg-yellow-600 transition-all font-bold border border-slate-600">
                <Target size={18} /> Learn IR (5s)
             </button>
          </div>
        </motion.div>

        {/* SENSORS */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <SensorCard title="Temperature" value={data.temp} unit="°C" icon={Thermometer} color="#f43f5e" delay={0.1} />
          <SensorCard title="Humidity" value={data.hum} unit="%" icon={Droplets} color="#3b82f6" delay={0.2} />
          <SensorCard title="Gas Levels" value={data.gas} unit="PPM" icon={Wind} color={airStatus.color} delay={0.3} />
        </div>

        {/* CHART */}
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.4 }} className="bg-slate-800/50 backdrop-blur-md rounded-2xl p-6 border border-white/5 h-[450px]">
          <h2 className="text-xl font-semibold text-slate-300 mb-6">Live Analytics</h2>
          <ResponsiveContainer width="100%" height="90%">
            <LineChart data={history}>
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.3} />
              <XAxis dataKey="time" stroke="#94a3b8" fontSize={12} minTickGap={30}/>
              <YAxis yAxisId="left" stroke="#94a3b8" fontSize={12} domain={['auto', 'auto']} />
              <YAxis yAxisId="right" orientation="right" stroke="#94a3b8" fontSize={12} />
              <Tooltip contentStyle={{ backgroundColor: '#1e293b', borderColor: '#334155' }} itemStyle={{ color: '#fff' }} />
              <Line yAxisId="left" type="monotone" dataKey="temp" stroke="#f43f5e" strokeWidth={3} dot={false} />
              <Line yAxisId="right" type="monotone" dataKey="gas" stroke={airStatus.color} strokeWidth={3} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </motion.div>
      </div>
    </div>
  );
}