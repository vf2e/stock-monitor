import { useState, useEffect } from 'react';
import { EventsOn } from '../wailsjs/runtime/runtime';
import { LoadPortfolio, SavePortfolio } from '../wailsjs/go/main/App';
import { 
    Settings, Check, Plus, Trash2, ArrowUpRight, ArrowDownRight,
    Database, Coins, Package, Wallet, Activity, Loader2, RefreshCw
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import './App.css';

// 精确到三位小数的数字输入组件
const NumberInput = ({ value, onChange, placeholder, className }) => {
    const [displayValue, setDisplayValue] = useState(() => 
        value !== undefined && value !== null ? value.toFixed(3) : ''
    );

    useEffect(() => {
        if (value !== undefined && value !== null) {
            setDisplayValue(value.toFixed(3));
        } else {
            setDisplayValue('');
        }
    }, [value]);

    const handleChange = (e) => {
        const raw = e.target.value;
        const regex = /^\d*\.?\d{0,3}$/;
        if (raw === '' || regex.test(raw)) {
            setDisplayValue(raw);
        }
    };

    const handleBlur = () => {
        let num = parseFloat(displayValue);
        if (isNaN(num)) num = 0;
        const formatted = num.toFixed(3);
        setDisplayValue(formatted);
        onChange(parseFloat(formatted));
    };

    return (
        <input
            type="text"
            value={displayValue}
            onChange={handleChange}
            onBlur={handleBlur}
            placeholder={placeholder || "0.000"}
            className={`w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-sm font-medium text-slate-200 outline-none transition-all focus:border-indigo-500 focus:bg-indigo-500/5 focus:shadow-[0_0_0_3px_rgba(99,102,241,0.15)] ${className}`}
        />
    );
};

// 整数输入组件（用于数量）
const IntegerInput = ({ value, onChange, placeholder, className }) => {
    const [displayValue, setDisplayValue] = useState(() => 
        value !== undefined && value !== null ? value.toString() : ''
    );

    useEffect(() => {
        if (value !== undefined && value !== null) {
            setDisplayValue(value.toString());
        } else {
            setDisplayValue('');
        }
    }, [value]);

    const handleChange = (e) => {
        const raw = e.target.value;
        if (raw === '' || /^\d+$/.test(raw)) {
            setDisplayValue(raw);
        }
    };

    const handleBlur = () => {
        let num = parseInt(displayValue, 10);
        if (isNaN(num)) num = 0;
        setDisplayValue(num.toString());
        onChange(num);
    };

    return (
        <input
            type="text"
            value={displayValue}
            onChange={handleChange}
            onBlur={handleBlur}
            placeholder={placeholder || "0"}
            className={`w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-sm font-medium text-slate-200 outline-none transition-all focus:border-indigo-500 focus:bg-indigo-500/5 focus:shadow-[0_0_0_3px_rgba(99,102,241,0.15)] ${className}`}
        />
    );
};

function App() {
    const [stocks, setStocks] = useState([]);
    const [showSettings, setShowSettings] = useState(false);
    const [config, setConfig] = useState([]);
    const [isRefreshing, setIsRefreshing] = useState(false);

    useEffect(() => {
        const initFromDB = async () => {
            const dbData = await LoadPortfolio();
            if (dbData) setConfig(dbData);
        };
        initFromDB();

        const off = EventsOn("portfolio_update", data => {
            setStocks(data);
        });
        return () => off();
    }, []);

    // 保存配置并同步界面
    const saveConfig = async () => {
        await SavePortfolio(config);
        // 立即从 stocks 中移除不存在的股票（实现删除实时性）
        const configCodes = new Set(config.map(item => item.code).filter(Boolean));
        setStocks(prev => prev.filter(stock => configCodes.has(stock.code)));
        setShowSettings(false);
    };

    // 手动刷新数据（如果后端支持）
    const handleRefresh = async () => {
        setIsRefreshing(true);
        // 触发后端重新推送（假设存在该方法，若无则仅作UI反馈）
        // 这里可以调用一个后端刷新方法，如果没有则模拟延迟
        setTimeout(() => setIsRefreshing(false), 1000);
    };

    const isRise = (percent) => !percent?.includes('-');

    return (
        <div style={{ userSelect: 'none' }} className="h-screen w-screen bg-[#050506] text-slate-200 p-4 flex flex-col relative overflow-hidden font-sans">
            {/* 背景光晕 */}
            <div className="absolute top-[-10%] left-[-10%] w-[60%] h-[50%] bg-indigo-600/10 blur-[100px] rounded-full" />
            
            {/* 头部：可拖拽区域 */}
            <header style={{ WebkitAppRegion: 'drag' }} className="relative z-10 flex justify-between items-center mb-4 cursor-move">
                <div className="flex items-center gap-2">
                    <div className="w-8 h-8 bg-white/5 border border-white/10 flex items-center justify-center rounded-xl shadow-[inset_0_1px_0_0_rgba(255,255,255,0.1)]">
                        <Activity size={16} className="text-indigo-400 drop-shadow-[0_0_8px_rgba(129,140,248,0.5)]" />
                    </div>
                    <div>
                        <h1 className="text-base font-bold tracking-widest text-white uppercase">量化终端</h1>
                        <p className="text-[10px] text-slate-500 font-medium uppercase tracking-wider flex items-center gap-1">
                            <Database size={10} /> SQLite 持久化
                        </p>
                    </div>
                </div>
                <div className="flex items-center gap-2">
                    <button 
                        onClick={handleRefresh} 
                        className="p-2 bg-white/5 hover:bg-white/10 rounded-lg border border-white/5 transition-all active:scale-90"
                        disabled={isRefreshing}
                    >
                        <RefreshCw size={18} className={`text-slate-400 ${isRefreshing ? 'animate-spin' : ''}`} />
                    </button>
                    <button onClick={() => setShowSettings(true)} className="p-2 bg-white/5 hover:bg-white/10 rounded-lg border border-white/5 transition-all active:scale-90">
                        <Settings size={18} className="text-slate-400" />
                    </button>
                </div>
            </header>

            {/* 主列表 */}
            <main className="relative z-10 flex-1 overflow-y-auto custom-scrollbar space-y-3 pr-1 pb-2">
                <AnimatePresence mode="popLayout">
                    {stocks.length === 0 ? (
                        <div className="h-full flex flex-col items-center justify-center text-slate-600">
                            <Loader2 className="animate-spin mb-2" size={24} />
                            <p className="text-sm font-medium tracking-widest uppercase">同步数据中...</p>
                        </div>
                    ) : (
                        stocks.map((stock) => {
                            const rise = isRise(stock.percent);
                            const price = parseFloat(stock.price) || 0;
                            const profit = (price - stock.cost) * stock.quantity * 100;
                            const colorClass = rise ? 'text-rose-500' : 'text-emerald-400';

                            return (
                                <motion.div
                                    key={stock.code}
                                    initial={{ opacity: 0, y: 20 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={{ opacity: 0, scale: 0.9 }}
                                    className="bg-white/3 border border-white/5 rounded-2xl p-4 relative overflow-hidden group hover:border-indigo-500/30 transition-all duration-300"
                                >
                                    {/* 第一行：名称+代码+涨跌 */}
                                    <div className="flex items-center justify-between mb-2">
                                        <div className="flex items-baseline gap-2">
                                            <h2 className="text-base font-bold text-white tracking-tight">{stock.name}</h2>
                                            <span className="text-[10px] text-slate-500 font-mono opacity-60">{stock.code.toUpperCase()}</span>
                                        </div>
                                        <div className={`px-1.5 py-0.5 rounded-md text-xs font-medium flex items-center gap-0.5 ${rise ? 'bg-rose-500/10 text-rose-500' : 'bg-emerald-500/10 text-emerald-400'}`}>
                                            {rise ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}
                                            {stock.percent}
                                        </div>
                                    </div>

                                    {/* 第二行：价格 + 累计盈亏 */}
                                    <div className="flex items-end justify-between mb-3">
                                        <span className={`text-4xl font-bold tabular-nums leading-none ${colorClass} drop-shadow-[0_0_10px_currentColor]`}>
                                            {price.toFixed(2)}
                                        </span>
                                        <div className="text-right">
                                            <span className="text-[10px] text-slate-500 font-medium uppercase tracking-wider block mb-0.5">累计盈亏</span>
                                            <span className={`text-lg font-bold tabular-nums ${profit >= 0 ? 'text-rose-500' : 'text-emerald-400'}`}>
                                                {profit >= 0 ? '+' : ''}{profit.toFixed(2)}
                                            </span>
                                        </div>
                                    </div>

                                    {/* 第三行：成本均价 + 持仓仓位 */}
                                    <div className="flex items-center justify-between text-xs border-t border-white/5 pt-2">
                                        <div className="flex items-center gap-2">
                                            <Coins size={12} className="text-indigo-400/70" />
                                            <span className="text-slate-400 font-medium">成本</span>
                                            <span className="font-mono font-bold text-slate-200">{stock.cost.toFixed(3)}</span>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <Package size={12} className="text-indigo-400/70" />
                                            <span className="text-slate-400 font-medium">仓位</span>
                                            <span className="font-mono font-bold text-slate-200">{stock.quantity}<span className="text-[9px] text-slate-500 ml-0.5">手</span></span>
                                        </div>
                                    </div>
                                </motion.div>
                            );
                        })
                    )}
                </AnimatePresence>
            </main>

            {/* 设置面板 */}
            <AnimatePresence>
                {showSettings && (
                    <motion.div
                        initial={{ y: '100%' }}
                        animate={{ y: 0 }}
                        exit={{ y: '100%' }}
                        transition={{ type: "spring", damping: 30, stiffness: 300 }}
                        className="absolute inset-0 bg-[#050506]/98 backdrop-blur-3xl z-50 p-5 flex flex-col"
                    >
                        <div className="flex justify-between items-center mb-5">
                            <h2 className="text-2xl font-bold tracking-tighter text-white">投资组合</h2>
                            <button onClick={saveConfig} className="w-10 h-10 bg-white text-black rounded-full flex items-center justify-center hover:scale-110 active:scale-95 transition-all shadow-xl">
                                <Check size={20} strokeWidth={3} />
                            </button>
                        </div>

                        <div className="flex-1 space-y-3 overflow-y-auto custom-scrollbar pb-8">
                            {config.map((item, index) => (
                                <div key={index} className="bg-white/5 rounded-2xl p-4 border border-white/5 relative group">
                                    <button 
                                        onClick={() => setConfig(config.filter((_, i) => i !== index))} 
                                        className="absolute top-3 right-3 p-1.5 text-rose-500/50 hover:text-rose-500 transition-colors rounded-lg hover:bg-rose-500/10"
                                    >
                                        <Trash2 size={16} />
                                    </button>
                                    <div className="mb-3">
                                        <label className="text-[10px] text-slate-500 font-medium uppercase block mb-1 tracking-wider">股票代码</label>
                                        <input 
                                            className="w-full bg-transparent text-base font-bold outline-none border-b border-white/10 focus:border-indigo-500 transition-colors py-1" 
                                            value={item.code} 
                                            onChange={e => {
                                                const newC = [...config]; 
                                                newC[index].code = e.target.value; 
                                                setConfig(newC);
                                            }} 
                                            placeholder="例如 000001" 
                                        />
                                    </div>
                                    <div className="flex gap-3">
                                        <div className="flex-1">
                                            <label className="text-[10px] text-slate-500 font-medium uppercase block mb-1 tracking-wider">持仓成本</label>
                                            <NumberInput
                                                value={item.cost}
                                                onChange={(val) => {
                                                    const newC = [...config];
                                                    newC[index].cost = val;
                                                    setConfig(newC);
                                                }}
                                                placeholder="0.000"
                                            />
                                        </div>
                                        <div className="flex-1">
                                            <label className="text-[10px] text-slate-500 font-medium uppercase block mb-1 tracking-wider">持仓数量</label>
                                            <IntegerInput
                                                value={item.qty}
                                                onChange={(val) => {
                                                    const newC = [...config];
                                                    newC[index].qty = val;
                                                    setConfig(newC);
                                                }}
                                                placeholder="0"
                                            />
                                        </div>
                                    </div>
                                </div>
                            ))}
                            <button 
                                onClick={() => setConfig([...config, { code: '', cost: 0, qty: 0 }])}
                                className="w-full py-4 rounded-2xl border-2 border-dashed border-white/10 text-slate-400 font-medium hover:border-indigo-500 hover:text-indigo-400 transition-all flex items-center justify-center gap-2 text-sm"
                            >
                                <Plus size={18} /> 添加资产
                            </button>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}

export default App;