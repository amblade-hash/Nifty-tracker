import React from 'react';

export default function SentimentGauge({ score = 0, signal = 'NEUTRAL' }) {
  // Normalize score from [-100, 100] to [0, 100] for visual slider/meter
  const normalizedValue = ((score + 100) / 200) * 100;
  
  // Calculate rotation angle for gauge needle:
  // -100 map to -90 deg, 0 map to 0 deg, 100 map to 90 deg
  const needleRotation = (score / 100) * 90;

  // Determine color based on signal
  let signalColor = 'var(--color-orange)';
  let glowColor = 'var(--color-orange-glow)';
  if (signal.includes('STRONG BULLISH') || signal.includes('STRONG BUY CALL')) {
    signalColor = 'var(--color-green)';
    glowColor = 'var(--color-green-glow)';
  } else if (signal.includes('BULLISH') || signal.includes('BUY CALL')) {
    signalColor = '#34d399'; // slightly softer green
    glowColor = 'rgba(52, 211, 153, 0.15)';
  } else if (signal.includes('STRONG BEARISH') || signal.includes('STRONG BUY PUT')) {
    signalColor = 'var(--color-red)';
    glowColor = 'var(--color-red-glow)';
  } else if (signal.includes('BEARISH') || signal.includes('BUY PUT')) {
    signalColor = '#f87171'; // softer red
    glowColor = 'rgba(248, 113, 113, 0.15)';
  }

  // Semi-circle path details (r=90, center is 110,105)
  // Arc length is PI * r = 282.7
  const strokeDashoffset = 282.7 - (normalizedValue / 100) * 282.7;

  return (
    <div className="gauge-container">
      <svg className="gauge-svg" viewBox="0 0 220 120">
        <defs>
          <linearGradient id="gaugeGradient" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="var(--color-red)" />
            <stop offset="25%" stopColor="#f87171" />
            <stop offset="50%" stopColor="var(--color-orange)" />
            <stop offset="75%" stopColor="#34d399" />
            <stop offset="100%" stopColor="var(--color-green)" />
          </linearGradient>
          <filter id="glow">
            <feGaussianBlur stdDeviation="3" result="coloredBlur"/>
            <feMerge>
              <feMergeNode in="coloredBlur"/>
              <feMergeNode in="SourceGraphic"/>
            </feMerge>
          </filter>
        </defs>
        
        {/* Background Arc */}
        <path 
          className="gauge-bg" 
          d="M 20,105 A 90,90 0 0,1 200,105" 
        />
        
        {/* Colored Arc overlay */}
        <path 
          className="gauge-fill" 
          d="M 20,105 A 90,90 0 0,1 200,105" 
          stroke="url(#gaugeGradient)"
          style={{
            strokeDasharray: '282.7',
            strokeDashoffset: strokeDashoffset
          }}
        />

        {/* Outer Glowing Dot representing current level */}
        {/* Needle */}
        <g transform={`rotate(${needleRotation} 110 105)`}>
          <line 
            x1="110" 
            y1="105" 
            x2="110" 
            y2="30" 
            stroke="#f8fafc" 
            strokeWidth="3.5" 
            strokeLinecap="round"
            filter="drop-shadow(0px 2px 4px rgba(0,0,0,0.5))"
          />
          <circle cx="110" cy="105" r="8" fill="#f8fafc" stroke="#0f172a" strokeWidth="2" />
        </g>
      </svg>

      <div className="gauge-value">{score > 0 ? `+${score}` : score}</div>
      <div 
        className="gauge-label" 
        style={{ 
          color: signalColor,
          textShadow: `0 0 12px ${glowColor}`
        }}
      >
        {signal}
      </div>
    </div>
  );
}
