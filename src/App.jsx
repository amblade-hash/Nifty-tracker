import React, { useState, useEffect } from 'react';
import { 
  TrendingUp, 
  TrendingDown, 
  Percent, 
  BarChart3, 
  Compass, 
  Activity, 
  Layers, 
  Briefcase 
} from 'lucide-react';
import SentimentGauge from './components/SentimentGauge';
import Heatmap from './components/Heatmap';
import ZerodhaWidget from './components/ZerodhaWidget';

export default function App() {
  const [marketData, setMarketData] = useState(null);
  const [optionSentiment, setOptionSentiment] = useState(null);
  const [history, setHistory] = useState({ timestamps: [], advances: [], declines: [] });
  const [selectedStock, setSelectedStock] = useState(null);
  const [centerTab, setCenterTab] = useState('heatmap'); // heatmap, option-chain
  const [error, setError] = useState(null);

  // Fetch all dashboard data
  const fetchData = async () => {
    try {
      const [marketRes, sentimentRes, historyRes] = await Promise.all([
        fetch('/api/market-summary').then(r => r.ok ? r.json() : Promise.reject('Market API fail')),
        fetch('/api/option-sentiment').then(r => r.ok ? r.json() : Promise.reject('Sentiment API fail')),
        fetch('/api/historical-breadth').then(r => r.ok ? r.json() : Promise.reject('History API fail'))
      ]);

      setMarketData(marketRes);
      setOptionSentiment(sentimentRes);
      setHistory(historyRes);
      setError(null);
    } catch (err) {
      console.error('Error fetching dashboard data:', err);
      setError('Connection to market feed lost. Simulating local prices...');
    }
  };

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 4000); // Poll every 4 seconds
    return () => clearInterval(interval);
  }, []);

  if (!marketData || !optionSentiment) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', gap: '1rem', background: '#060813' }}>
        <Activity size={48} className="pulse" style={{ color: 'var(--color-blue)' }} />
        <span className="font-mono text-muted" style={{ fontSize: '0.9rem' }}>Initializing Nifty 50 Market Feeds & Order Books...</span>
      </div>
    );
  }

  const { nifty, advances, declines, source } = marketData;
  const { decision, totals, optionChain } = optionSentiment;

  // Custom SVG Chart plotting
  const renderHistoryChart = () => {
    if (!history.timestamps || history.timestamps.length < 2) return null;

    const width = 600;
    const height = 140;
    const padding = 25;
    const chartWidth = width - padding * 2;
    const chartHeight = height - padding * 2;

    const maxVal = 50;
    const pointsCount = history.timestamps.length;

    // Map points to SVG coordinates
    const getCoordinates = (values) => {
      return values.map((val, idx) => {
        const x = padding + (idx / (pointsCount - 1)) * chartWidth;
        // Y-axis inverted in SVG: 0 is at top, chartHeight + padding is bottom
        const y = padding + chartHeight - (val / maxVal) * chartHeight;
        return { x, y };
      });
    };

    const advCoords = getCoordinates(history.advances);
    const decCoords = getCoordinates(history.declines);

    const createPath = (coords) => coords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(' ');
    const createAreaPath = (coords) => {
      if (coords.length === 0) return '';
      const first = coords[0];
      const last = coords[coords.length - 1];
      const linePath = createPath(coords);
      return `${linePath} L ${last.x.toFixed(1)} ${(padding + chartHeight).toFixed(1)} L ${first.x.toFixed(1)} ${(padding + chartHeight).toFixed(1)} Z`;
    };

    const advPath = createPath(advCoords);
    const decPath = createPath(decCoords);
    const advArea = createAreaPath(advCoords);
    const decArea = createAreaPath(decCoords);

    return (
      <svg viewBox={`0 0 ${width} ${height}`} style={{ width: '100%', height: 'auto', marginTop: '0.75rem' }}>
        <defs>
          <linearGradient id="advGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--color-green)" stopOpacity="0.25" />
            <stop offset="100%" stopColor="var(--color-green)" stopOpacity="0.00" />
          </linearGradient>
          <linearGradient id="decGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--color-red)" stopOpacity="0.2" />
            <stop offset="100%" stopColor="var(--color-red)" stopOpacity="0.00" />
          </linearGradient>
        </defs>

        {/* Horizontal Gridlines */}
        {[0, 25, 50].map((gridVal) => {
          const y = padding + chartHeight - (gridVal / maxVal) * chartHeight;
          return (
            <g key={gridVal}>
              <line 
                x1={padding} 
                y1={y} 
                x2={width - padding} 
                y2={y} 
                stroke="rgba(255,255,255,0.04)" 
                strokeWidth="1" 
                strokeDasharray="4 4"
              />
              <text 
                x={padding - 6} 
                y={y + 3} 
                fill="var(--text-muted)" 
                fontSize="8" 
                fontFamily="var(--font-mono)"
                textAnchor="end"
              >
                {gridVal}
              </text>
            </g>
          );
        })}

        {/* Mid-point Label (Nifty Neutral line at 25) */}
        <text 
          x={width - padding + 5} 
          y={padding + chartHeight / 2 + 3} 
          fill="var(--text-muted)" 
          fontSize="7" 
          fontFamily="var(--font-mono)"
          textAnchor="start"
        >
          MID (25)
        </text>

        {/* Area Fills */}
        <path d={advArea} fill="url(#advGrad)" />
        <path d={decArea} fill="url(#decGrad)" />

        {/* Stroke Lines */}
        <path d={advPath} fill="none" stroke="var(--color-green)" strokeWidth="2" strokeLinecap="round" />
        <path d={decPath} fill="none" stroke="var(--color-red)" strokeWidth="2" strokeLinecap="round" />

        {/* Highlights for current values */}
        {advCoords.length > 0 && (
          <>
            <circle cx={advCoords[advCoords.length-1].x} cy={advCoords[advCoords.length-1].y} r="4" fill="var(--color-green)" />
            <circle cx={decCoords[decCoords.length-1].x} cy={decCoords[decCoords.length-1].y} r="4" fill="var(--color-red)" />
          </>
        )}
      </svg>
    );
  };

  const adRatio = (advances / 50) * 100;
  const isNiftyBullish = advances > declines;

  return (
    <div className="app-container">
      {/* Header Panel */}
      <header className="app-header">
        <div className="logo-section">
          <div className="logo-icon">N</div>
          <div className="logo-text">
            <h1>Nifty 50 Sentiment Portal</h1>
            <p>Advance / Decline Breath & Options Trade Assist</p>
          </div>
        </div>

        <div className="ticker-section">
          {error && (
            <span style={{ fontSize: '0.7rem', color: 'var(--color-orange)', background: 'rgba(245,158,11,0.1)', padding: '0.2rem 0.5rem', borderRadius: '4px', marginRight: '1rem' }} className="pulse">
              {error}
            </span>
          )}
          <div className="ticker-item">
            <span className="ticker-label">NIFTY 50 INDEX</span>
            <span className="ticker-value">₹{nifty.price.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
            <span className={`ticker-change ${nifty.change >= 0 ? 'positive' : 'negative'}`}>
              {nifty.change >= 0 ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
              {nifty.change >= 0 ? '+' : ''}{nifty.change.toFixed(2)} ({nifty.changePercent > 0 ? '+' : ''}{nifty.changePercent.toFixed(2)}%)
            </span>
          </div>

          <div className="ticker-item">
            <span className="ticker-label">Feed Sourcing</span>
            <span className={`badge ${source === 'live' ? 'positive-bg' : 'neutral'}`} style={{ color: source === 'live' ? '#000' : 'white', marginTop: '0.25rem' }}>
              {source === 'live' ? 'LIVE NSE' : 'SIMULATOR'}
            </span>
          </div>
        </div>
      </header>

      {/* Main Grid */}
      <main className="dashboard-grid">
        {/* Left Column: Sentiment Gauge and Options Assistant */}
        <section className="left-sidebar" style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          
          {/* Sentiment Gauge Card */}
          <div className="glass-card">
            <div className="card-title">
              <span>Market Sentiment Meter</span>
              <Compass size={18} className="card-title-icon" />
            </div>
            <SentimentGauge score={decision.score} signal={decision.signal} />
            <p className="text-center text-muted" style={{ fontSize: '0.75rem', marginTop: '0.5rem' }}>
              Composite score calculated from stock breadth dynamics & options PCR.
            </p>
          </div>

          {/* Option Recommendation Signals */}
          <div className="glass-card">
            <div className="card-title">
              <span>Option Decision Helper</span>
              <Layers size={18} className="card-title-icon" />
            </div>
            
            <div className={`recommendation-card ${
              decision.signal.includes('STRONG BUY CALL') ? 'strong-bullish' :
              decision.signal.includes('BUY CALL') ? 'bullish' :
              decision.signal.includes('STRONG BUY PUT') ? 'strong-bearish' :
              decision.signal.includes('BUY PUT') ? 'bearish' : ''
            }`}>
              <div className="rec-header">
                <span className="rec-title">Traded recommendation</span>
                <span className={`rec-signal ${
                  decision.signal.includes('CALL') ? 'positive' :
                  decision.signal.includes('PUT') ? 'negative' : 'neutral'
                }`}>
                  {decision.signal}
                </span>
              </div>
              <p className="rec-reasoning">{decision.reasoning}</p>
            </div>

            {/* Core statistics breakdown */}
            <div style={{ marginTop: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <div>
                <div className="metric-row">
                  <span className="metric-label">Put-Call Ratio (PCR OI):</span>
                  <span className="metric-value font-mono" style={{ color: totals.pcrOI >= 1.1 ? 'var(--color-green)' : totals.pcrOI <= 0.85 ? 'var(--color-red)' : 'white' }}>
                    {totals.pcrOI}
                  </span>
                </div>
                <div className="progress-bar-bg">
                  <div 
                    className="progress-bar-fill" 
                    style={{ 
                      width: `${Math.min(100, (totals.pcrOI / 2) * 100)}%`,
                      backgroundColor: totals.pcrOI >= 1.1 ? 'var(--color-green)' : totals.pcrOI <= 0.85 ? 'var(--color-red)' : 'var(--color-orange)'
                    }} 
                  />
                </div>
              </div>

              <div>
                <div className="metric-row">
                  <span className="metric-label">Option Vol PCR:</span>
                  <span className="metric-value font-mono">{totals.pcrVolume}</span>
                </div>
              </div>

              <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: '0.75rem', marginTop: '0.5rem' }}>
                <div className="metric-row" style={{ fontSize: '0.75rem' }}>
                  <span>Stock Breath Momentum:</span>
                  <span className={isNiftyBullish ? 'positive' : 'negative'}>
                    {isNiftyBullish ? 'BULLISH BIAS' : 'BEARISH BIAS'}
                  </span>
                </div>
                <div className="metric-row" style={{ fontSize: '0.75rem' }}>
                  <span>Call Open Interest:</span>
                  <span className="font-mono text-muted">{(totals.callOI / 1000000).toFixed(1)}M contracts</span>
                </div>
                <div className="metric-row" style={{ fontSize: '0.75rem' }}>
                  <span>Put Open Interest:</span>
                  <span className="font-mono text-muted">{(totals.putOI / 1000000).toFixed(1)}M contracts</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Center Column: Heatmap, SVG Chart, Options chain */}
        <section className="center-content" style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          
          {/* Breadth and Trend Widget */}
          <div className="glass-card">
            <div className="card-title">
              <span>Nifty 50 Incline vs Decline Breadth</span>
              <BarChart3 size={18} className="card-title-icon" />
            </div>

            {/* Incline vs Decline split bar */}
            <div className="advance-decline-card">
              <div className="adv-dec-stat">
                <span className="adv-dec-count positive">{advances}</span>
                <span className="adv-dec-label">INCLINING STOCKS</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', flexGrow: 1, padding: '0 2rem' }}>
                <div className="flex-between" style={{ fontSize: '0.75rem', marginBottom: '0.25rem', fontWeight: '500' }}>
                  <span className="positive">Advances ({Math.round(adRatio)}%)</span>
                  <span className="negative">Declines ({Math.round(100 - adRatio)}%)</span>
                </div>
                <div className="progress-bar-bg" style={{ height: '10px' }}>
                  <div 
                    className="progress-bar-fill positive-bg" 
                    style={{ 
                      width: `${adRatio}%`, 
                      boxShadow: isNiftyBullish ? '0 0 10px rgba(16,185,129,0.5)' : 'none',
                      float: 'left'
                    }} 
                  />
                  <div 
                    className="progress-bar-fill negative-bg" 
                    style={{ 
                      width: `${100 - adRatio}%`,
                      boxShadow: !isNiftyBullish ? '0 0 10px rgba(239,68,68,0.5)' : 'none',
                      float: 'right' 
                    }} 
                  />
                </div>
                
                {/* Visual Indicator of Nifty Positive / Negative Breath */}
                <div className="text-center" style={{ marginTop: '0.5rem' }}>
                  <span className={`badge ${isNiftyBullish ? 'positive' : 'negative'}`} style={{ border: '1px solid currentColor', background: 'transparent', padding: '0.25rem 0.75rem', fontSize: '0.7rem' }}>
                    NIFTY IS {isNiftyBullish ? 'POSITIVE (BULLISH BREADTH)' : 'NEGATIVE (BEARISH BREADTH)'}
                  </span>
                </div>
              </div>
              <div className="adv-dec-stat">
                <span className="adv-dec-count negative">{declines}</span>
                <span className="adv-dec-label">DECLINING STOCKS</span>
              </div>
            </div>

            {/* SVG History Chart */}
            <div style={{ borderTop: '1px solid rgba(255,255,255,0.03)', paddingTop: '0.75rem' }}>
              <div className="flex-between">
                <span style={{ fontSize: '0.8rem', fontWeight: '600', color: 'var(--text-secondary)' }}>Advance / Decline Historical Trend</span>
                <span style={{ display: 'flex', gap: '0.75rem', fontSize: '0.7rem' }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                    <div style={{ width: '8px', height: '2px', background: 'var(--color-green)' }}></div> Advances
                  </span>
                  <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                    <div style={{ width: '8px', height: '2px', background: 'var(--color-red)' }}></div> Declines
                  </span>
                </span>
              </div>
              {renderHistoryChart()}
            </div>
          </div>

          {/* Toggle Panel: Component Heatmap OR Options Chain Table */}
          <div className="glass-card" style={{ flexGrow: 1 }}>
            <div className="tab-nav" style={{ borderBottomColor: 'rgba(255,255,255,0.05)', marginBottom: '1.25rem' }}>
              <button 
                className={`tab-btn ${centerTab === 'heatmap' ? 'active' : ''}`}
                style={{ fontSize: '0.9rem', paddingBottom: '0.75rem', color: centerTab === 'heatmap' ? 'var(--color-blue)' : 'var(--text-secondary)', borderBottomColor: centerTab === 'heatmap' ? 'var(--color-blue)' : 'transparent' }}
                onClick={() => setCenterTab('heatmap')}
              >
                Nifty 50 Heatmap Dashboard
              </button>
              <button 
                className={`tab-btn ${centerTab === 'option-chain' ? 'active' : ''}`}
                style={{ fontSize: '0.9rem', paddingBottom: '0.75rem', color: centerTab === 'option-chain' ? 'var(--color-blue)' : 'var(--text-secondary)', borderBottomColor: centerTab === 'option-chain' ? 'var(--color-blue)' : 'transparent' }}
                onClick={() => setCenterTab('option-chain')}
              >
                Nifty 50 Options Chain Analytics
              </button>
            </div>

            {centerTab === 'heatmap' ? (
              <Heatmap 
                stocks={marketData.stocks} 
                onSelectStock={(stock) => {
                  setSelectedStock(stock);
                  // Highlight visually that stock has been loaded
                }} 
              />
            ) : (
              <div className="option-table-wrapper">
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '0.75rem' }}>
                  <span>*Click Trade buttons to load contract into Order Panel</span>
                  <span>Spot: ₹{Math.round(nifty.price)}</span>
                </div>
                <table className="option-table">
                  <thead>
                    <tr>
                      <th colSpan="3" style={{ color: 'var(--color-green)', borderBottom: '2px solid rgba(16,185,129,0.2)' }}>CALL OPTIONS (CE)</th>
                      <th style={{ background: 'rgba(30,41,59,0.3)', borderBottom: '2px solid var(--border-color)' }}>STRIKE</th>
                      <th colSpan="3" style={{ color: 'var(--color-red)', borderBottom: '2px solid rgba(239,68,68,0.2)' }}>PUT OPTIONS (PE)</th>
                    </tr>
                    <tr>
                      <th>Vol (L)</th>
                      <th>OI (M)</th>
                      <th>Price</th>
                      <th style={{ background: 'rgba(30,41,59,0.3)' }}>Price</th>
                      <th>Price</th>
                      <th>OI (M)</th>
                      <th>Vol (L)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {optionChain.map((opt) => {
                      const isATM = Math.abs(opt.strike - nifty.price) < 25;
                      return (
                        <tr key={opt.strike} style={isATM ? { backgroundColor: 'rgba(59,130,246,0.06)' } : {}}>
                          {/* CALL Details */}
                          <td className="text-muted">{(opt.call.volume / 100000).toFixed(1)}L</td>
                          <td style={{ color: opt.call.oiChange > 0 ? 'var(--color-green)' : 'inherit' }}>
                            {(opt.call.oi / 1000000).toFixed(2)}M
                          </td>
                          <td className="call-cell">
                            ₹{opt.call.price}
                            <button 
                              className="trade-action-btn"
                              style={{ border: '1px solid var(--color-green)', color: 'var(--color-green)', background: 'transparent' }}
                              onClick={() => {
                                setSelectedStock({ symbol: 'NIFTY' });
                                // Manual form triggers
                                const widget = document.querySelector('select'); // Target Zerodha widget trigger
                                if (widget) {
                                  // Handled by state propagation
                                  // Let state handle it
                                }
                                // Set states for quick buy
                                setTradeDetails('NIFTY', 'CE', opt.strike, opt.call.price);
                              }}
                            >
                              BUY
                            </button>
                          </td>
                          
                          {/* Strike */}
                          <td className="strike-cell">
                            {opt.strike}
                            {isATM && <span style={{ display: 'block', fontSize: '0.6rem', color: 'var(--color-blue)', fontWeight: 'bold' }}>ATM</span>}
                          </td>
                          
                          {/* PUT Details */}
                          <td className="put-cell">
                            <button 
                              className="trade-action-btn"
                              style={{ border: '1px solid var(--color-red)', color: 'var(--color-red)', background: 'transparent' }}
                              onClick={() => {
                                setSelectedStock({ symbol: 'NIFTY' });
                                setTradeDetails('NIFTY', 'PE', opt.strike, opt.put.price);
                              }}
                            >
                              BUY
                            </button>
                            ₹{opt.put.price}
                          </td>
                          <td style={{ color: opt.put.oiChange > 0 ? 'var(--color-green)' : 'inherit' }}>
                            {(opt.put.oi / 1000000).toFixed(2)}M
                          </td>
                          <td className="text-muted">{(opt.put.volume / 100000).toFixed(1)}L</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>

        {/* Right Column: Zerodha Portfolio simulator */}
        <section className="zerodha-sidebar">
          <ZerodhaWidget 
            selectedStock={selectedStock} 
            niftyPrice={nifty.price}
            optionChain={optionChain}
            onOrderPlaced={() => {
              // Reset order notification state
            }}
          />
        </section>
      </main>
    </div>
  );

  // Quick state linker to feed strike details from option table directly to trade widget
  function setTradeDetails(symbol, type, strike, price) {
    // Custom DOM event or state injection:
    // To link options table clicks directly to the widget, we trigger events
    const event = new CustomEvent('quick-trade-select', {
      detail: { symbol, type, strike: strike.toString(), price }
    });
    window.dispatchEvent(event);
  }
}
