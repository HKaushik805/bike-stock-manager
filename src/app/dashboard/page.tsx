'use client';
import { supabase } from '@/utils/supabase';
import { ArrowUpDown, ChevronDown, ChevronUp, Download, History, LogOut, Package, Search, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

export default function Dashboard() {
  const router = useRouter();
  const [view, setView] = useState<'balance' | 'log'>('balance');
  const [parts, setParts] = useState<any[]>([]);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  
  const [statsFilter, setStatsFilter] = useState<'all' | 'today' | 'yesterday' | 'week' | 'month'>('all');
  const [sortKey, setSortKey] = useState<string>('part_no');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');

  const [inForm, setInForm] = useState({ partNo: '', quantity: '' as any, price: '' as any, date: new Date().toISOString().split('T')[0] });
  const [outForm, setOutForm] = useState({ partNo: '', quantity: '' as any, price: '' as any, date: new Date().toISOString().split('T')[0] });

  const [suggestions, setSuggestions] = useState<any[]>([]);
  const [activeSuggestionField, setActiveSuggestionField] = useState<'in' | 'out' | null>(null);

  useEffect(() => {
    checkUser();
    fetchData();
  }, []);

  async function checkUser() {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) router.push('/');
  }

  // SENIOR DEV OPTIMIZATION: Fetch pre-calculated data from the SQL View
  async function fetchData() {
    setLoading(true);
    
    // Fetch calculated balances from our SQL View (Fast for 2k+ parts)
    const { data: balanceData } = await supabase.from('stock_balance_view').select('*');
    
    // Fetch recent transactions (Limited to 100 for performance, can load more if needed)
    const { data: transData } = await supabase.from('transactions')
      .select('*, parts(part_no)')
      .order('created_at', { ascending: false })
      .limit(200);

    if (balanceData) setParts(balanceData);
    if (transData) setTransactions(transData);
    
    setLoading(false);
  }

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(val);
  };

  const handlePartNoChange = (val: string, type: 'in' | 'out') => {
    const upperVal = val.toUpperCase();
    if (type === 'in') setInForm({ ...inForm, partNo: upperVal });
    else setOutForm({ ...outForm, partNo: upperVal });

    if (val.length > 0) {
      const matches = parts.filter(p => p.part_no.includes(upperVal)).slice(0, 5);
      setSuggestions(matches);
      setActiveSuggestionField(type);
    } else {
      setSuggestions([]);
    }
  };

  const selectSuggestion = (part: any, type: 'in' | 'out') => {
    if (type === 'in') setInForm({ ...inForm, partNo: part.part_no, price: part.unit_price || '' });
    else setOutForm({ ...outForm, partNo: part.part_no, price: part.unit_price || '' });
    setSuggestions([]);
    setActiveSuggestionField(null);
  };

  const exportData = () => {
    let csvContent = "data:text/csv;charset=utf-8,Part Number,Balance,Price,Value\n";
    getSortedParts().forEach(p => { csvContent += `${p.part_no},${p.balance},${p.unit_price},${p.total_value}\n`; });
    window.open(encodeURI(csvContent));
  };

  const deleteTransaction = async (id: string) => {
    if (!confirm("Delete this log?")) return;
    await supabase.from('transactions').delete().eq('id', id);
    fetchData();
  };

  const deletePart = async (id: string, partNo: string) => {
    if (!confirm(`Delete ${partNo} and all history?`)) return;
    await supabase.from('parts').delete().eq('id', id);
    fetchData();
  };

  const getFilteredStats = () => {
    // Note: Stock In/Out totals still use the full transaction list for current filters
    const filtered = transactions.filter(t => {
      if (statsFilter === 'all') return true;
      const tDate = new Date(t.date);
      const now = new Date();
      if (statsFilter === 'today') return t.date === now.toISOString().split('T')[0];
      if (statsFilter === 'week') return tDate >= new Date(now.setDate(now.getDate() - 7));
      if (statsFilter === 'month') return tDate >= new Date(now.setDate(now.getDate() - 30));
      return true;
    });

    return {
      stockIn: filtered.filter(t => t.type === 'IN').reduce((acc, t) => acc + t.quantity, 0),
      stockOut: filtered.filter(t => t.type === 'OUT').reduce((acc, t) => acc + t.quantity, 0),
      totalValue: parts.reduce((acc, p) => acc + (p.total_value || 0), 0)
    };
  };

  const { stockIn: displayIn, stockOut: displayOut, totalValue } = getFilteredStats();

  const handleSort = (key: string) => {
    if (sortKey === key) setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    else { setSortKey(key); setSortOrder('asc'); }
  };

  const getSortedParts = () => {
    return [...parts].filter(p => p.part_no.includes(searchQuery.toUpperCase()))
      .sort((a, b) => {
        const valA = a[sortKey]; const valB = b[sortKey];
        if (valA < valB) return sortOrder === 'asc' ? -1 : 1;
        if (valA > valB) return sortOrder === 'asc' ? 1 : -1;
        return 0;
      });
  };

  const getSortedTransactions = () => {
    return [...transactions].sort((a, b) => {
      let valA = sortKey === 'part_no' ? a.parts?.part_no : a[sortKey];
      let valB = sortKey === 'part_no' ? b.parts?.part_no : b[sortKey];
      if (valA < valB) return sortOrder === 'asc' ? -1 : 1;
      if (valA > valB) return sortOrder === 'asc' ? 1 : -1;
      return 0;
    });
  };

  async function handleRecord(type: 'IN' | 'OUT') {
    const currentForm = type === 'IN' ? inForm : outForm;
    const qtyNum = Number(currentForm.quantity);
    if (!currentForm.partNo || qtyNum <= 0) return alert("Invalid inputs.");

    if (type === 'OUT') {
      const existing = parts.find(p => p.part_no === currentForm.partNo.toUpperCase());
      if ((existing?.balance || 0) < qtyNum) return alert("Insufficient Stock.");
    }

    const upsertData: any = { part_no: currentForm.partNo.toUpperCase() };
    if (type === 'IN') upsertData.unit_price = Number(inForm.price || 0);

    const { data: part } = await supabase.from('parts').upsert(upsertData, { onConflict: 'part_no' }).select().single();
    if (part) {
      await supabase.from('transactions').insert({ part_id: part.id, type, quantity: qtyNum, date: currentForm.date });
      if (type === 'IN') setInForm({ ...inForm, partNo: '', quantity: '', price: '' });
      else setOutForm({ ...outForm, partNo: '', quantity: '', price: '' });
      fetchData();
    }
  }

  const SortIcon = ({ col }: { col: string }) => {
    if (sortKey !== col) return <ArrowUpDown size={12} className="ml-1 opacity-20" />;
    return sortOrder === 'asc' ? <ChevronUp size={14} className="ml-1 text-blue-500" /> : <ChevronDown size={14} className="ml-1 text-blue-500" />;
  };

  return (
    <div className="min-h-screen bg-[#070707] text-gray-200 font-sans pb-20">
      <div className="max-w-7xl mx-auto p-4 md:p-8">
        
        {/* Responsive Header */}
        <header className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8 border-b border-gray-900 pb-6">
          <div>
            <h1 className="text-xl md:text-2xl font-black tracking-tighter text-white uppercase italic flex items-center gap-2">
              <Package className="text-blue-500" /> StockMaster <span className="text-blue-500 text-xs not-italic font-mono ml-2">V4.0</span>
            </h1>
            <p className="text-gray-600 text-[9px] font-mono tracking-[0.3em] uppercase">Enterprise Scalability Enabled</p>
          </div>
          <div className="flex w-full sm:w-auto gap-2">
            <button onClick={exportData} className="flex-1 sm:flex-none flex items-center justify-center gap-2 bg-[#151515] px-4 py-2.5 rounded-2xl border border-gray-800 text-blue-400 hover:text-white transition-all text-[10px] font-black uppercase">
              <Download size={14}/> CSV
            </button>
            <button onClick={async () => { await supabase.auth.signOut(); router.push('/'); }} className="bg-red-500/10 text-red-500 p-2.5 rounded-2xl border border-red-500/20 hover:bg-red-500 hover:text-white transition-all"><LogOut size={20}/></button>
          </div>
        </header>

        {/* Filters */}
        <div className="flex items-center gap-2 mb-8 bg-[#111] p-1.5 rounded-2xl border border-gray-900 shadow-inner overflow-x-auto no-scrollbar">
          {(['all', 'today', 'yesterday', 'week', 'month'] as const).map((f) => (
            <button key={f} onClick={() => setStatsFilter(f)} className={`whitespace-nowrap px-4 py-2 text-[9px] font-black rounded-xl transition-all uppercase ${statsFilter === f ? 'bg-blue-600 text-white shadow-xl' : 'text-gray-600 hover:text-gray-400'}`}>
              {f === 'week' ? '7 Days' : f === 'month' ? '30 Days' : f}
            </button>
          ))}
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4 mb-8">
          <StatCard title="Total Value" value={formatCurrency(totalValue)} subtitle="Current" color="text-emerald-400" />
          <StatCard title="Stock In" value={displayIn} subtitle={statsFilter} color="text-blue-400" />
          <StatCard title="Stock Out" value={displayOut} subtitle={statsFilter} color="text-rose-400" />
          <StatCard title="Low Stock" value={parts.filter(p => p.balance <= 5).length} subtitle="Alert" color="text-orange-500" />
        </div>

        {/* Forms */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-12">
          <div className="bg-[#111] p-5 md:p-6 rounded-3xl border border-gray-900 shadow-2xl">
            <h2 className="text-blue-500 font-black mb-4 text-[10px] uppercase tracking-widest">Purchase</h2>
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row gap-2">
                <input type="date" value={inForm.date} onChange={e => setInForm({...inForm, date: e.target.value})} className="bg-[#181818] border border-gray-800 p-3 rounded-2xl flex-1 outline-none text-xs focus:border-blue-500"/>
                <div className="flex gap-2">
                  <input type="number" placeholder="Qty" value={inForm.quantity} onChange={e => setInForm({...inForm, quantity: e.target.value})} className="bg-[#181818] border border-gray-800 p-3 rounded-2xl w-20 outline-none text-xs text-center"/>
                  <input type="number" placeholder="Price" value={inForm.price} onChange={e => setInForm({...inForm, price: e.target.value})} className="bg-[#181818] border border-gray-800 p-3 rounded-2xl w-28 outline-none text-xs text-blue-400 font-black"/>
                </div>
              </div>
              <div className="relative">
                <input placeholder="Part Number..." value={inForm.partNo} onChange={e => handlePartNoChange(e.target.value, 'in')} className="w-full bg-[#181818] border border-gray-800 p-3 rounded-2xl outline-none text-xs font-mono uppercase focus:border-blue-500"/>
                {activeSuggestionField === 'in' && suggestions.length > 0 && (
                  <div className="absolute z-[100] w-full bg-[#1a1a1a] border border-gray-800 mt-2 rounded-2xl shadow-2xl overflow-hidden backdrop-blur-md">
                    {suggestions.map(s => <div key={s.id} onClick={() => selectSuggestion(s, 'in')} className="p-4 hover:bg-blue-600 cursor-pointer text-xs border-b border-white/5 flex justify-between items-center group">
                      <span className="font-mono font-bold group-hover:text-white">{s.part_no}</span>
                      <span className="text-gray-500 text-[10px]">{formatCurrency(s.unit_price)}</span>
                    </div>)}
                  </div>
                )}
              </div>
              <button onClick={() => handleRecord('IN')} className="w-full py-4 bg-blue-600 hover:bg-blue-700 text-white rounded-2xl font-black text-[11px] tracking-widest uppercase shadow-lg active:scale-[0.97]">Record Purchase</button>
            </div>
          </div>

          <div className="bg-[#111] p-5 md:p-6 rounded-3xl border border-gray-900 shadow-2xl">
            <h2 className="text-rose-500 font-black mb-4 text-[10px] uppercase tracking-widest">Sale</h2>
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row gap-2">
                <input type="date" value={outForm.date} onChange={e => setOutForm({...outForm, date: e.target.value})} className="bg-[#181818] border border-gray-800 p-3 rounded-2xl flex-1 outline-none text-xs focus:border-rose-500"/>
                <input type="number" placeholder="Qty" value={outForm.quantity} onChange={e => setOutForm({...outForm, quantity: e.target.value})} className="bg-[#181818] border border-gray-800 p-3 rounded-2xl w-full sm:w-32 outline-none text-xs text-center"/>
              </div>
              <div className="relative">
                <input placeholder="Part Number..." value={outForm.partNo} onChange={e => handlePartNoChange(e.target.value, 'out')} className="w-full bg-[#181818] border border-gray-800 p-3 rounded-2xl outline-none text-xs font-mono uppercase focus:border-rose-500"/>
                {activeSuggestionField === 'out' && suggestions.length > 0 && (
                  <div className="absolute z-[100] w-full bg-[#1a1a1a] border border-gray-800 mt-2 rounded-2xl shadow-2xl overflow-hidden backdrop-blur-md">
                    {suggestions.map(s => <div key={s.id} onClick={() => selectSuggestion(s, 'out')} className="p-4 hover:bg-rose-600 cursor-pointer text-xs border-b border-white/5 flex justify-between items-center group">
                      <span className="font-mono font-bold group-hover:text-white">{s.part_no}</span>
                      <span className="text-gray-500 text-[10px]">Stock: {s.balance}</span>
                    </div>)}
                  </div>
                )}
              </div>
              <button onClick={() => handleRecord('OUT')} className="w-full py-4 bg-rose-600 hover:bg-rose-700 text-white rounded-2xl font-black text-[11px] tracking-widest uppercase shadow-lg active:scale-[0.97]">Record Sale</button>
            </div>
          </div>
        </div>

        {/* Optimized Data Table Section */}
        <div className="bg-[#111] rounded-3xl border border-gray-900 overflow-hidden shadow-2xl">
          <div className="flex bg-[#0a0a0a] p-2 gap-2 border-b border-gray-900">
            <button onClick={() => setView('balance')} className={`flex-1 py-3 rounded-2xl text-[10px] font-black uppercase flex items-center justify-center gap-2 transition-all ${view === 'balance' ? 'bg-blue-600 text-white shadow-xl' : 'text-gray-600'}`}><Package size={14}/> Stock Balance</button>
            <button onClick={() => setView('log')} className={`flex-1 py-3 rounded-2xl text-[10px] font-black uppercase flex items-center justify-center gap-2 transition-all ${view === 'log' ? 'bg-blue-600 text-white shadow-xl' : 'text-gray-600'}`}><History size={14}/> Transactions</button>
          </div>

          {view === 'balance' ? (
            <>
              <div className="p-4 bg-[#0d0d0d] flex gap-4 border-b border-gray-900">
                <div className="relative flex-1">
                  <Search className="absolute left-4 top-3 text-gray-700" size={16}/>
                  <input placeholder="Search 2,000+ parts..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)} className="bg-[#151515] pl-12 pr-4 py-3 rounded-2xl w-full outline-none text-xs border border-transparent focus:border-gray-800 transition-all"/>
                </div>
              </div>
              <div className="overflow-x-auto no-scrollbar">
                <table className="w-full text-left min-w-[600px]">
                  <thead className="bg-[#080808] text-gray-700 text-[9px] uppercase font-black tracking-widest cursor-pointer">
                    <tr>
                      <th className="p-5" onClick={() => handleSort('part_no')}>Part No. <SortIcon col="part_no" /></th>
                      <th className="p-5 text-center" onClick={() => handleSort('balance')}>Balance <SortIcon col="balance" /></th>
                      <th className="p-5 text-center" onClick={() => handleSort('unit_price')}>Price <SortIcon col="unit_price" /></th>
                      <th className="p-5 text-center" onClick={() => handleSort('total_value')}>Value <SortIcon col="total_value" /></th>
                      <th className="p-5 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-900/50 text-xs">
                    {getSortedParts().map(part => (
                      <tr key={part.id} className="hover:bg-white/5 transition-colors group">
                        <td className="p-5 font-mono font-bold text-gray-400 group-hover:text-blue-400 transition-all">{part.part_no}</td>
                        <td className="p-5 text-center">
                          <span className={`px-4 py-1 rounded-xl font-black ${part.balance <= 5 ? 'bg-rose-500/10 text-rose-500 border border-rose-500/20' : 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/20'}`}>{part.balance}</span>
                        </td>
                        <td className="p-5 text-center text-gray-600 font-mono">{formatCurrency(part.unit_price || 0)}</td>
                        <td className="p-5 text-center font-black text-gray-300">{formatCurrency(part.total_value || 0)}</td>
                        <td className="p-5 text-right">
                          <button onClick={() => deletePart(part.id, part.part_no)} className="text-gray-800 hover:text-rose-500 transition-all p-2 rounded-xl hover:bg-rose-500/10"><Trash2 size={16}/></button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <div className="overflow-x-auto no-scrollbar">
              <table className="w-full text-left min-w-[600px]">
                <thead className="bg-[#080808] text-gray-700 text-[9px] uppercase font-black tracking-widest cursor-pointer">
                  <tr>
                    <th className="p-5" onClick={() => handleSort('date')}>Date <SortIcon col="date" /></th>
                    <th className="p-5" onClick={() => handleSort('part_no')}>Part No. <SortIcon col="part_no" /></th>
                    <th className="p-5 text-center">Type</th>
                    <th className="p-5 text-center" onClick={() => handleSort('quantity')}>Qty <SortIcon col="quantity" /></th>
                    <th className="p-5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-900/50 text-xs font-mono">
                  {getSortedTransactions().map(t => (
                    <tr key={t.id} className="hover:bg-white/5 text-gray-500 group">
                      <td className="p-5 text-[10px] opacity-50">{t.date}</td>
                      <td className="p-5 font-bold text-gray-400 group-hover:text-gray-200">{t.parts?.part_no}</td>
                      <td className="p-5 text-center"><span className={t.type === 'IN' ? 'text-blue-500 bg-blue-500/10 px-3 py-1 rounded-xl text-[9px] font-black' : 'text-rose-500 bg-rose-500/10 px-3 py-1 rounded-xl text-[9px] font-black'}>{t.type === 'IN' ? 'PURCHASE' : 'SALE'}</span></td>
                      <td className="p-5 text-center font-black text-gray-300">{t.quantity}</td>
                      <td className="p-5 text-right">
                        <button onClick={() => deleteTransaction(t.id)} className="text-gray-800 hover:text-rose-500 p-2 rounded-xl hover:bg-rose-500/10 transition-all"><Trash2 size={16}/></button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function StatCard({ title, value, subtitle, color = "text-white" }: any) {
  return (
    <div className="bg-[#111] p-5 rounded-3xl border border-gray-900 relative group overflow-hidden shadow-2xl transition-all">
      <div className="absolute top-0 left-0 w-1 h-full bg-blue-600 opacity-0 group-hover:opacity-100 transition-all"></div>
      <div className="flex flex-col gap-1 mb-2">
        <p className="text-gray-600 text-[8px] font-black uppercase tracking-[0.2em]">{title}</p>
        <span className="text-[7px] w-fit bg-gray-900 px-2 py-0.5 rounded-lg text-gray-500 font-black uppercase border border-gray-800">{subtitle}</span>
      </div>
      <p className={`text-xl sm:text-2xl md:text-3xl font-black ${color} tracking-tighter truncate`}>{value}</p>
    </div>
  );
}