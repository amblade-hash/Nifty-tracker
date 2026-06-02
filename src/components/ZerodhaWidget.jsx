import React, { useState, useEffect } from 'react';
import { ShieldCheck, RefreshCw, Trash2, Key, Info } from 'lucide-react';

export default function ZerodhaWidget({ 
  selectedStock, 
  niftyPrice, 
  optionChain = [], 
  onOrderPlaced 
}) {
  const [activeTab, setActiveTab] = useState('positions'); // positions, holdings, funds, settings
  const [profile, setProfile] = useState({
    client_id: 'ZR1234',
    user_name: 'Dinesh Kumar',
    cash_balance: 150000,
    margin_used: 0,
    margin_available: 150000
  });
  const [holdings, setHoldings] = useState([]);
  const [positions, setPositions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Trading form state
  const [tradeSymbol, setTradeSymbol] = useState('NIFTY');
  const [tradeType, setTradeType] = useState('CE'); // CE, PE, EQ
  const [tradeAction, setTradeAction] = useState('BUY'); // BUY, SELL
  const [tradeStrike, setTradeStrike] = useState('');
  const [tradeQty, setTradeQty] = useState(75); // Nifty lot size is 75 (or 25/50 in newer adjustments, let's keep 75/50 editable)
  const [tradePrice, setTradePrice] = useState(100);

  // API Config State
  const [config, setConfig] = useState({
    apiKey: '',
    apiSecret: '',
    requestToken: '',
    isLive: false
  });

  // Fetch initial Zerodha state
  const fetchZerodhaData = async () => {
    try {
      const [profileRes, holdingsRes, positionsRes, configRes] = await Promise.all([
        fetch('/api/zerodha/profile').then(r => r.json()),
        fetch('/api/zerodha/holdings').then(r => r.json()),
        fetch('/api/zerodha/positions').then(r => r.json()),
        fetch('/api/zerodha/config').then(r => r.json())
      ]);

      setProfile(profileRes);
      setHoldings(holdingsRes);
      setPositions(positionsRes);
      setConfig(configRes);
    } catch (err) {
      console.error('Error fetching Zerodha data:', err);
    }
  };

  useEffect(() => {
    fetchZerodhaData();
    // Poll holdings and positions for P&L updates
    const interval = setInterval(fetchZerodhaData, 3000);

    const handleQuickTrade = (e) => {
      const { symbol, type, strike, price } = e.detail;
      setTradeSymbol(symbol);
      setTradeType(type);
      setTradeStrike(strike);
      setTradePrice(price);
      setActiveTab('positions'); // Switch to positions tab to show execution
    };

    window.addEventListener('quick-trade-select', handleQuickTrade);

    return () => {
      clearInterval(interval);
      window.removeEventListener('quick-trade-select', handleQuickTrade);
    };
  }, []);

  // Update trading form when selectedStock changes
  useEffect(() => {
    if (selectedStock) {
      setTradeSymbol(selectedStock.symbol);
      setTradeType('EQ');
      setTradePrice(selectedStock.price);
      setTradeStrike('');
      setActiveTab('positions');
    }
  }, [selectedStock]);

  // Update trade price when trade type, strike or niftyPrice changes
  useEffect(() => {
    if (tradeSymbol === 'NIFTY') {
      if (tradeType === 'EQ') {
        setTradePrice(Math.round(niftyPrice));
        setTradeStrike('');
      } else if (optionChain.length > 0) {
        // Default strike to ATM if not set
        const atmStrike = Math.round(niftyPrice / 50) * 50;
        const currentStrike = tradeStrike ? parseInt(tradeStrike) : atmStrike;
        if (!tradeStrike) setTradeStrike(atmStrike.toString());

        const opt = optionChain.find(o => o.strike === currentStrike);
        if (opt) {
          setTradePrice(tradeType === 'CE' ? opt.call.price : opt.put.price);
        }
      }
    }
  }, [tradeSymbol, tradeType, tradeStrike, niftyPrice, optionChain]);

  const handleSaveConfig = async (e) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const res = await fetch('/api/zerodha/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(config)
      });
      const data = await res.json();
      if (data.success) {
        setSuccessMsg('Zerodha API Configuration Saved Successfully!');
        fetchZerodhaData();
      } else {
        setErrorMsg('Failed to save config.');
      }
    } catch (err) {
      setErrorMsg('Error contacting server.');
    } finally {
      setLoading(false);
    }
  };

  const handlePlaceOrder = async (e) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg('');
    setSuccessMsg('');

    try {
      const res = await fetch('/api/zerodha/order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          symbol: tradeSymbol,
          strike: tradeStrike ? parseInt(tradeStrike) : null,
          type: tradeType,
          action: tradeAction,
          quantity: parseInt(tradeQty),
          price: parseFloat(tradePrice)
        })
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setSuccessMsg(`Order Executed: ${tradeAction} ${tradeQty} ${tradeSymbol} ${tradeStrike || ''}${tradeType} @ ₹${tradePrice}`);
        setProfile(data.profile);
        setPositions(data.positions);
        if (onOrderPlaced) onOrderPlaced();
      } else {
        setErrorMsg(data.error || 'Order placement failed');
      }
    } catch (err) {
      setErrorMsg('Failed to connect to trading backend');
    } finally {
      setLoading(false);
    }
  };

  const handleResetSimulation = async () => {
    if (confirm('Are you sure you want to reset your paper trading balance and clear active positions?')) {
      try {
        const res = await fetch('/api/zerodha/reset', { method: 'POST' });
        const data = await res.json();
        if (data.success) {
          setProfile(data.profile);
          setPositions(data.positions);
          setSuccessMsg('Simulation balances reset successfully!');
        }
      } catch (err) {
        console.error('Reset failed', err);
      }
    }
  };

  const calculateTotalPnL = () => {
    return positions.reduce((sum, pos) => sum + pos.pnl, 0);
  };

  const totalPnL = calculateTotalPnL();

  return (
    <div className="glass-card zerodha-widget">
      <div className="kite-header">
        <span className="kite-logo">KITE ZERODHA</span>
        <span className="kite-user">{profile.client_id} - {profile.user_name}</span>
      </div>

      {/* Tabs */}
      <div className="tab-nav">
        <button 
          className={`tab-btn ${activeTab === 'positions' ? 'active' : ''}`}
          onClick={() => setActiveTab('positions')}
        >
          Positions ({positions.length})
        </button>
        <button 
          className={`tab-btn ${activeTab === 'holdings' ? 'active' : ''}`}
          onClick={() => setActiveTab('holdings')}
        >
          Holdings
        </button>
        <button 
          className={`tab-btn ${activeTab === 'funds' ? 'active' : ''}`}
          onClick={() => setActiveTab('funds')}
        >
          Funds
        </button>
        <button 
          className={`tab-btn ${activeTab === 'settings' ? 'active' : ''}`}
          onClick={() => setActiveTab('settings')}
        >
          API Settings
        </button>
      </div>

      {/* Messages */}
      {successMsg && (
        <div style={{ padding: '0.5rem', background: 'rgba(16,185,129,0.1)', border: '1px solid rgba(16,185,129,0.3)', borderRadius: '8px', color: 'var(--color-green)', fontSize: '0.75rem', marginBottom: '0.75rem' }}>
          {successMsg}
        </div>
      )}
      {errorMsg && (
        <div style={{ padding: '0.5rem', background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: '8px', color: 'var(--color-red)', fontSize: '0.75rem', marginBottom: '0.75rem' }}>
          {errorMsg}
        </div>
      )}

      {/* Tab Contents */}
      <div style={{ flexGrow: 1, minHeight: '180px' }}>
        {activeTab === 'positions' && (
          <div>
            {positions.length === 0 ? (
              <div className="text-center text-muted py-6" style={{ fontSize: '0.8rem' }}>
                <p>No active positions.</p>
                <p style={{ fontSize: '0.7rem', marginTop: '0.25rem' }}>Use the Trade Executor below to enter a trade.</p>
              </div>
            ) : (
              <div className="portfolio-list">
                {positions.map((pos, idx) => (
                  <div key={idx} className="portfolio-item">
                    <div className="portfolio-item-left">
                      <span className="portfolio-symbol">
                        {pos.symbol}
                      </span>
                      <span className="portfolio-qty">
                        Qty: {pos.quantity} | Avg: ₹{pos.average_price}
                      </span>
                    </div>
                    <div className="portfolio-item-right">
                      <span className="portfolio-value">₹{(pos.quantity * pos.current_price).toFixed(2)}</span>
                      <span className={`portfolio-pnl ${pos.pnl >= 0 ? 'positive' : 'negative'}`}>
                        {pos.pnl >= 0 ? '+' : ''}{pos.pnl.toFixed(2)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
            
            {/* Total PnL Footer */}
            {positions.length > 0 && (
              <div className="flex-between font-mono" style={{ padding: '0.75rem 0.5rem 0 0.5rem', borderTop: '1px dashed var(--border-color)', marginTop: '0.75rem', fontSize: '0.85rem' }}>
                <span>Total P&L:</span>
                <span className={`portfolio-pnl ${totalPnL >= 0 ? 'positive' : 'negative'}`} style={{ fontWeight: '700' }}>
                  ₹{totalPnL >= 0 ? '+' : ''}{totalPnL.toFixed(2)}
                </span>
              </div>
            )}
          </div>
        )}

        {activeTab === 'holdings' && (
          <div className="portfolio-list">
            {holdings.map((hold, idx) => {
              const currentValue = hold.quantity * hold.current_price;
              const totalCost = hold.quantity * hold.average_price;
              const pnl = currentValue - totalCost;
              return (
                <div key={idx} className="portfolio-item">
                  <div className="portfolio-item-left">
                    <span className="portfolio-symbol">{hold.symbol}</span>
                    <span className="portfolio-qty">Qty: {hold.quantity} | Avg: ₹{hold.average_price}</span>
                  </div>
                  <div className="portfolio-item-right">
                    <span className="portfolio-value">₹{currentValue.toFixed(2)}</span>
                    <span className={`portfolio-pnl ${pnl >= 0 ? 'positive' : 'negative'}`}>
                      {pnl >= 0 ? '+' : ''}{pnl.toFixed(2)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {activeTab === 'funds' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', fontSize: '0.8rem' }}>
            <div className="flex-between">
              <span>Cash Balance:</span>
              <span className="font-mono" style={{ fontWeight: '600' }}>₹{profile.cash_balance.toFixed(2)}</span>
            </div>
            <div className="flex-between">
              <span>Used Margin:</span>
              <span className="font-mono text-muted">₹{profile.margin_used.toFixed(2)}</span>
            </div>
            <div className="flex-between" style={{ borderTop: '1px solid var(--border-color)', paddingTop: '0.5rem' }}>
              <span style={{ fontWeight: '600' }}>Available Margin:</span>
              <span className="font-mono positive" style={{ fontWeight: '700' }}>₹{profile.margin_available.toFixed(2)}</span>
            </div>
            
            <button 
              onClick={handleResetSimulation} 
              className="trade-action-btn" 
              style={{ marginTop: '1rem', width: '100%', padding: '0.5rem', background: '#334155', color: '#ffffff' }}
            >
              Reset Simulation Balances
            </button>
          </div>
        )}

        {activeTab === 'settings' && (
          <form onSubmit={handleSaveConfig} className="settings-panel">
            <div className="toggle-switch">
              <input 
                type="checkbox" 
                id="live-mode-toggle"
                className="toggle-input" 
                checked={config.isLive}
                onChange={(e) => setConfig({ ...config, isLive: e.target.checked })}
              />
              <span className="toggle-slider"></span>
              <span>Enable Kite Live Mode</span>
            </div>

            {config.isLive && (
              <>
                <div className="settings-input-group">
                  <label>Kite API Key</label>
                  <input 
                    type="text" 
                    placeholder="Enter API Key"
                    value={config.apiKey}
                    onChange={(e) => setConfig({ ...config, apiKey: e.target.value })}
                    required
                  />
                </div>
                <div className="settings-input-group">
                  <label>Kite API Secret</label>
                  <input 
                    type="password" 
                    placeholder="Enter API Secret"
                    value={config.apiSecret}
                    onChange={(e) => setConfig({ ...config, apiSecret: e.target.value })}
                    required
                  />
                </div>
                <div className="settings-input-group">
                  <label>Kite Request Token</label>
                  <input 
                    type="text" 
                    placeholder="OAuth Request Token"
                    value={config.requestToken}
                    onChange={(e) => setConfig({ ...config, requestToken: e.target.value })}
                  />
                </div>
                <div style={{ display: 'flex', gap: '0.5rem', fontSize: '0.7rem', color: 'var(--text-secondary)', background: 'rgba(59,130,246,0.1)', padding: '0.5rem', borderRadius: '8px', border: '1px solid rgba(59,130,246,0.2)' }}>
                  <Info size={14} style={{ flexShrink: 0, color: 'var(--color-blue)' }} />
                  <span>Live mode attempts calls using the Node `kiteconnect` package. Requires active API developer credentials.</span>
                </div>
              </>
            )}

            {!config.isLive && (
              <div style={{ display: 'flex', gap: '0.5rem', fontSize: '0.75rem', color: 'var(--text-secondary)', background: 'rgba(16,185,129,0.05)', padding: '0.6rem', borderRadius: '8px', border: '1px dashed rgba(16,185,129,0.15)', alignItems: 'center' }}>
                <ShieldCheck style={{ color: 'var(--color-green)' }} size={24} />
                <span><strong>Demo Sandbox Active:</strong> Simulates order fills, records holdings, and calculates paper P&L instantly without requiring active Zerodha API tokens.</span>
              </div>
            )}

            <button type="submit" className="settings-save-btn" disabled={loading}>
              {loading ? 'Saving...' : 'Save Configurations'}
            </button>
          </form>
        )}
      </div>

      {/* Trade execution widget (sticky bottom of card) */}
      <div className="trade-executor" style={{ borderTop: '1px solid var(--border-color)', paddingTop: '1rem', marginTop: '1rem' }}>
        <div style={{ fontSize: '0.8rem', fontWeight: '600', marginBottom: '0.5rem', display: 'flex', justifyContent: 'space-between' }}>
          <span>TRADE EXECUTOR</span>
          <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>
            Nifty Spot: ₹{Math.round(niftyPrice)}
          </span>
        </div>

        <form onSubmit={handlePlaceOrder}>
          <div className="trade-input-row">
            <div className="trade-input-group">
              <label>Symbol</label>
              <select value={tradeSymbol} onChange={(e) => setTradeSymbol(e.target.value)}>
                <option value="NIFTY">NIFTY 50 Index</option>
                {selectedStock && <option value={selectedStock.symbol}>{selectedStock.symbol}</option>}
                {!selectedStock && holdings.map(h => (
                  <option key={h.symbol} value={h.symbol}>{h.symbol}</option>
                ))}
              </select>
            </div>
            
            <div className="trade-input-group">
              <label>Instrument</label>
              <select 
                value={tradeType} 
                onChange={(e) => {
                  setTradeType(e.target.value);
                  if (e.target.value === 'EQ') setTradeStrike('');
                }}
              >
                {tradeSymbol === 'NIFTY' ? (
                  <>
                    <option value="CE">Call Option (CE)</option>
                    <option value="PE">Put Option (PE)</option>
                  </>
                ) : (
                  <>
                    <option value="EQ">Equity (EQ)</option>
                    <option value="CE">Call Option (CE)</option>
                    <option value="PE">Put Option (PE)</option>
                  </>
                )}
              </select>
            </div>
          </div>

          <div className="trade-input-row">
            {tradeType !== 'EQ' ? (
              <div className="trade-input-group">
                <label>Strike</label>
                <select value={tradeStrike} onChange={(e) => setTradeStrike(e.target.value)}>
                  {optionChain.length > 0 ? (
                    optionChain.map(opt => (
                      <option key={opt.strike} value={opt.strike}>{opt.strike}</option>
                    ))
                  ) : (
                    <>
                      <option value={Math.round(niftyPrice / 50) * 50}>
                        {Math.round(niftyPrice / 50) * 50} (ATM)
                      </option>
                    </>
                  )}
                </select>
              </div>
            ) : (
              <div className="trade-input-group">
                <label>Strike</label>
                <input type="text" value="N/A (Equity)" disabled />
              </div>
            )}

            <div className="trade-input-group">
              <label>Action</label>
              <select value={tradeAction} onChange={(e) => setTradeAction(e.target.value)}>
                <option value="BUY">BUY (Long)</option>
                <option value="SELL">SELL (Short / Close)</option>
              </select>
            </div>
          </div>

          <div className="trade-input-row">
            <div className="trade-input-group">
              <label>Qty (Lots/Shares)</label>
              <input 
                type="number" 
                min="1" 
                value={tradeQty} 
                onChange={(e) => setTradeQty(parseInt(e.target.value) || 0)} 
                required 
              />
            </div>
            <div className="trade-input-group">
              <label>Price</label>
              <input 
                type="number" 
                step="0.05"
                min="0.05"
                value={tradePrice}
                onChange={(e) => setTradePrice(parseFloat(e.target.value) || 0)}
                required
              />
            </div>
          </div>

          <div style={{ display: 'flex', gap: '0.25rem', marginTop: '0.25rem', marginBottom: '0.75rem' }}>
            {tradeSymbol === 'NIFTY' && (
              <>
                <button type="button" onClick={() => setTradeQty(50)} className="trade-action-btn" style={{ flexGrow: 1, padding: '0.25rem' }}>50 Qty</button>
                <button type="button" onClick={() => setTradeQty(75)} className="trade-action-btn" style={{ flexGrow: 1, padding: '0.25rem' }}>75 Qty</button>
                <button type="button" onClick={() => setTradeQty(150)} className="trade-action-btn" style={{ flexGrow: 1, padding: '0.25rem' }}>150 Qty</button>
              </>
            )}
          </div>

          <button 
            type="submit" 
            className={`trade-execute-btn ${tradeAction === 'BUY' ? 'buy' : 'sell'}`}
            disabled={loading}
          >
            {loading ? 'Executing...' : `${tradeAction} ${tradeSymbol} ${tradeType === 'EQ' ? '' : tradeStrike + ' ' + tradeType}`}
          </button>
        </form>
      </div>
    </div>
  );
}
