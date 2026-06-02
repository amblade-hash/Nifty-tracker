import React from 'react';

export default function Heatmap({ stocks = [], onSelectStock }) {
  // Utility to determine heat color based on daily change percentage
  const getNodeStyle = (pct) => {
    if (pct >= 2.0) {
      return {
        backgroundColor: 'rgba(16, 185, 129, 0.85)',
        color: '#ffffff',
        boxShadow: '0 0 10px rgba(16, 185, 129, 0.4)',
        borderColor: 'rgba(16, 185, 129, 0.5)'
      };
    } else if (pct >= 0.75) {
      return {
        backgroundColor: 'rgba(16, 185, 129, 0.5)',
        color: '#f8fafc',
        borderColor: 'rgba(16, 185, 129, 0.2)'
      };
    } else if (pct >= 0) {
      return {
        backgroundColor: 'rgba(16, 185, 129, 0.2)',
        color: '#e2e8f0',
        borderColor: 'rgba(16, 185, 129, 0.1)'
      };
    } else if (pct > -0.75) {
      return {
        backgroundColor: 'rgba(239, 68, 68, 0.2)',
        color: '#e2e8f0',
        borderColor: 'rgba(239, 68, 68, 0.1)'
      };
    } else if (pct > -2.0) {
      return {
        backgroundColor: 'rgba(239, 68, 68, 0.5)',
        color: '#f8fafc',
        borderColor: 'rgba(239, 68, 68, 0.2)'
      };
    } else {
      return {
        backgroundColor: 'rgba(239, 68, 68, 0.85)',
        color: '#ffffff',
        boxShadow: '0 0 10px rgba(239, 68, 68, 0.4)',
        borderColor: 'rgba(239, 68, 68, 0.5)'
      };
    }
  };

  if (!stocks || stocks.length === 0) {
    return (
      <div className="text-center text-muted py-8 font-mono">
        No stock data loaded. Make sure the server is running.
      </div>
    );
  }

  // Sort stocks so gainers are shown first, or keep them alphabetically
  // Keeping them alphabetical helps quickly locate stocks, but sorting highlights extremes
  // Let's sort alphabetically so it mimics standard heatmap layouts
  const sortedStocks = [...stocks].sort((a, b) => a.symbol.localeCompare(b.symbol));

  return (
    <div>
      <div className="flex-between mb-4">
        <span className="text-muted" style={{ fontSize: '0.75rem' }}>
          *Click a stock to load it into the Order Widget
        </span>
        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', fontSize: '0.7rem' }}>
          <span style={{ color: 'var(--color-red)' }}>Decline</span>
          <div style={{ 
            width: '60px', 
            height: '8px', 
            borderRadius: '4px',
            background: 'linear-gradient(to right, var(--color-red), rgba(239,68,68,0.2), rgba(16,185,129,0.2), var(--color-green))' 
          }} />
          <span style={{ color: 'var(--color-green)' }}>Incline</span>
        </div>
      </div>
      
      <div className="heatmap-container">
        {sortedStocks.map((stock) => {
          const nodeStyle = getNodeStyle(stock.changePercent);
          return (
            <div
              key={stock.symbol}
              className="heatmap-node"
              style={nodeStyle}
              onClick={() => onSelectStock && onSelectStock(stock)}
              title={`${stock.name}\nPrice: ₹${stock.price}\nChange: ${stock.changePercent}% (${stock.change > 0 ? '+' : ''}${stock.change})\nVol: ${(stock.volume / 100000).toFixed(1)}L`}
            >
              <span className="heatmap-symbol">{stock.symbol}</span>
              <span className="heatmap-change">
                {stock.changePercent > 0 ? '+' : ''}{stock.changePercent}%
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
