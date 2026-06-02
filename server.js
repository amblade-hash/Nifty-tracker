import express from 'express';
import cors from 'cors';
import yahooFinance from 'yahoo-finance2';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

// List of Nifty 50 stock tickers on Yahoo Finance
const NIFTY_50_TICKERS = [
  'ADANIENT.NS', 'ADANIPORTS.NS', 'APOLLOHOSP.NS', 'ASIANPAINT.NS', 'AXISBANK.NS',
  'BAJAJ-AUTO.NS', 'BAJFINANCE.NS', 'BAJAJFINSV.NS', 'BPCL.NS', 'BHARTIARTL.NS',
  'BRITANNIA.NS', 'CIPLA.NS', 'COALINDIA.NS', 'DIVISLAB.NS', 'DRREDDY.NS',
  'EICHERMOT.NS', 'GRASIM.NS', 'HCLTECH.NS', 'HDFCBANK.NS', 'HDFCLIFE.NS',
  'HEROMOTOCO.NS', 'HINDALCO.NS', 'HINDUNILVR.NS', 'ICICIBANK.NS', 'ITC.NS',
  'INDUSINDBK.NS', 'INFY.NS', 'JSWSTEEL.NS', 'KOTAKBANK.NS', 'LTIM.NS',
  'LT.NS', 'M&M.NS', 'MARUTI.NS', 'NTPC.NS', 'NESTLEIND.NS',
  'ONGC.NS', 'POWERGRID.NS', 'RELIANCE.NS', 'SBILIFE.NS', 'SHRIRAMFIN.NS',
  'SBIN.NS', 'SUNPHARMA.NS', 'TCS.NS', 'TATACONSUM.NS', 'TATAMOTORS.NS',
  'TATASTEEL.NS', 'TECHM.NS', 'TITAN.NS', 'ULTRACEMCO.NS', 'WIPRO.NS'
];

// Mapping of tickers to clean display names
const TICKER_NAMES = {
  'ADANIENT.NS': 'Adani Enterprises', 'ADANIPORTS.NS': 'Adani Ports', 'APOLLOHOSP.NS': 'Apollo Hospitals',
  'ASIANPAINT.NS': 'Asian Paints', 'AXISBANK.NS': 'Axis Bank', 'BAJAJ-AUTO.NS': 'Bajaj Auto',
  'BAJFINANCE.NS': 'Bajaj Finance', 'BAJAJFINSV.NS': 'Bajaj Finserv', 'BPCL.NS': 'BPCL',
  'BHARTIARTL.NS': 'Bharti Airtel', 'BRITANNIA.NS': 'Britannia Industries', 'CIPLA.NS': 'Cipla',
  'COALINDIA.NS': 'Coal India', 'DIVISLAB.NS': 'Divis Labs', 'DRREDDY.NS': 'Dr Reddys Labs',
  'EICHERMOT.NS': 'Eicher Motors', 'GRASIM.NS': 'Grasim Industries', 'HCLTECH.NS': 'HCL Tech',
  'HDFCBANK.NS': 'HDFCBank', 'HDFCLIFE.NS': 'HDFCLife', 'HEROMOTOCO.NS': 'Hero MotoCorp',
  'HINDALCO.NS': 'Hindalco', 'HINDUNILVR.NS': 'Hindustan Unilever', 'ICICIBANK.NS': 'ICICI Bank',
  'ITC.NS': 'ITC', 'INDUSINDBK.NS': 'IndusInd Bank', 'INFY.NS': 'Infosys',
  'JSWSTEEL.NS': 'JSW Steel', 'KOTAKBANK.NS': 'Kotak Mahindra Bank', 'LTIM.NS': 'LTIMindtree',
  'LT.NS': 'Larsen & Toubro', 'M&M.NS': 'M&M', 'MARUTI.NS': 'Maruti Suzuki',
  'NTPC.NS': 'NTPC', 'NESTLEIND.NS': 'Nestle India', 'ONGC.NS': 'ONGC',
  'POWERGRID.NS': 'Power Grid', 'RELIANCE.NS': 'Reliance Industries', 'SBILIFE.NS': 'SBI Life Insurance',
  'SHRIRAMFIN.NS': 'Shriram Finance', 'SBIN.NS': 'State Bank of India', 'SUNPHARMA.NS': 'Sun Pharma',
  'TCS.NS': 'TCS', 'TATACONSUM.NS': 'Tata Consumer', 'TATAMOTORS.NS': 'Tata Motors',
  'TATASTEEL.NS': 'Tata Steel', 'TECHM.NS': 'Tech Mahindra', 'TITAN.NS': 'Titan Company',
  'ULTRACEMCO.NS': 'UltraTech Cement', 'WIPRO.NS': 'Wipro'
};

// In-Memory state
let cachedMarketData = null;
let lastCacheTime = 0;
const CACHE_DURATION = 15000; // 15 seconds

// Historical data for trend line
let historicalAdvances = [];
let historicalDeclines = [];
let historicalTimestamps = [];

// Zerodha Mock State
const zerodhaConfig = {
  apiKey: '',
  apiSecret: '',
  requestToken: '',
  isLive: false
};

const zerodhaProfile = {
  client_id: 'ZR1234',
  user_name: 'Dinesh Kumar',
  email: 'dinesh.k@mockzerodha.com',
  broker: 'ZERODHA',
  cash_balance: 150000.00,
  margin_used: 0.00,
  margin_available: 150000.00
};

let zerodhaHoldings = [
  { symbol: 'RELIANCE', quantity: 20, average_price: 2450.00, current_price: 2485.40, pnl: 708.00 },
  { symbol: 'HDFCBANK', quantity: 50, average_price: 1510.00, current_price: 1505.20, pnl: -240.00 },
  { symbol: 'INFY', quantity: 30, average_price: 1420.00, current_price: 1465.10, pnl: 1353.00 }
];

let zerodhaPositions = [];

// Generate Simulated Nifty 50 Stock data (in case Yahoo fails or is rate limited)
function generateSimulatedData() {
  const isUpSession = Math.sin(Date.now() / 600000) > -0.2; // Slowly cyclical general sentiment
  let advances = 0;
  let declines = 0;
  
  const stocks = NIFTY_50_TICKERS.map((ticker, index) => {
    const basePrice = 200 + (index * 75) % 3000;
    // Introduce random fluctuation centered on general market drift
    const drift = isUpSession ? 0.3 : -0.2;
    const changePercent = parseFloat(((Math.random() - 0.45) * 3 + drift).toFixed(2));
    const currentPrice = parseFloat((basePrice * (1 + changePercent / 100)).toFixed(2));
    const change = parseFloat((currentPrice - basePrice).toFixed(2));
    
    if (changePercent >= 0) advances++;
    else declines++;
    
    return {
      symbol: ticker.replace('.NS', ''),
      name: TICKER_NAMES[ticker] || ticker,
      price: currentPrice,
      change: change,
      changePercent: changePercent,
      volume: Math.floor(Math.random() * 5000000) + 100000
    };
  });

  const niftyPrice = parseFloat((23000 + (advances - declines) * 12 + Math.sin(Date.now() / 30000) * 15).toFixed(2));
  const niftyChange = parseFloat(((niftyPrice - 22950) / 22950 * 100).toFixed(2));

  return {
    nifty: {
      price: niftyPrice,
      change: niftyChange,
      changePercent: niftyChange,
      isPositive: niftyChange >= 0
    },
    stocks,
    advances,
    declines,
    source: 'simulated'
  };
}

// Fetch actual data from Yahoo Finance
async function fetchYahooData() {
  try {
    // 1. Fetch Nifty 50 Index
    const niftyQuote = await yahooFinance.quote('^NSEI');
    
    // 2. Fetch all 50 component stocks in a single batch
    const quotes = await yahooFinance.quote(NIFTY_50_TICKERS);
    
    let advances = 0;
    let declines = 0;
    
    const stocks = quotes.map(quote => {
      const changePercent = quote.regularMarketChangePercent || 0;
      const change = quote.regularMarketChange || 0;
      if (changePercent >= 0) advances++;
      else declines++;
      
      return {
        symbol: quote.symbol.replace('.NS', ''),
        name: TICKER_NAMES[quote.symbol] || quote.symbol,
        price: quote.regularMarketPrice || 0,
        change: parseFloat(change.toFixed(2)),
        changePercent: parseFloat(changePercent.toFixed(2)),
        volume: quote.regularMarketVolume || 0
      };
    });

    return {
      nifty: {
        price: niftyQuote.regularMarketPrice || 23000,
        change: parseFloat((niftyQuote.regularMarketChange || 0).toFixed(2)),
        changePercent: parseFloat((niftyQuote.regularMarketChangePercent || 0).toFixed(2)),
        isPositive: (niftyQuote.regularMarketChange || 0) >= 0
      },
      stocks,
      advances,
      declines,
      source: 'live'
    };
  } catch (error) {
    console.warn("Yahoo Finance Fetch failed, falling back to simulated data. Error:", error.message);
    return generateSimulatedData();
  }
}

// Get combined market details (Cache implementation)
async function getMarketData() {
  const now = Date.now();
  if (cachedMarketData && (now - lastCacheTime < CACHE_DURATION)) {
    return cachedMarketData;
  }
  
  const data = await fetchYahooData();
  cachedMarketData = data;
  lastCacheTime = now;

  // Add to historical analytics
  historicalAdvances.push(data.advances);
  historicalDeclines.push(data.declines);
  const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  historicalTimestamps.push(timeStr);

  // Keep last 30 intervals
  if (historicalAdvances.length > 30) {
    historicalAdvances.shift();
    historicalDeclines.shift();
    historicalTimestamps.shift();
  }

  return cachedMarketData;
}

// Option Chain & Decision Helper Logic
function calculateOptionsAnalytics(niftyPrice, advances, declines) {
  // Round to nearest 50 (standard strike interval for Nifty)
  const spotStrike = Math.round(niftyPrice / 50) * 50;
  const strikes = [];
  
  // Generate 7 strikes around ATM
  for (let i = -3; i <= 3; i++) {
    strikes.push(spotStrike + (i * 50));
  }

  // Sentiment ratio calculations
  const totalStocks = advances + declines;
  const advanceRatio = advances / totalStocks; // 0.0 to 1.0

  // Standard OI distribution (Calls higher above spot, Puts higher below spot)
  let totalCallOI = 0;
  let totalPutOI = 0;
  let totalCallVolume = 0;
  let totalPutVolume = 0;

  const optionChain = strikes.map(strike => {
    // Generate realistic base numbers based on strike proximity
    const dist = Math.abs(strike - niftyPrice);
    const activityFactor = Math.max(0.1, 1 - (dist / 250)); // Higher activity near the ATM

    // Standard OI logic:
    // Puts represent support (high OI below spot is bullish)
    // Calls represent resistance (high OI above spot is bearish)
    let callOIBase = Math.floor((Math.random() * 2000000 + 1000000) * activityFactor);
    let putOIBase = Math.floor((Math.random() * 2000000 + 1000000) * activityFactor);

    // Apply market bias based on current stock incline/decline
    if (strike > niftyPrice) {
      // Out Of Money (OTM) Calls
      // If advances are high, call writers back off (lower Call OI, higher spot drive)
      callOIBase = Math.floor(callOIBase * (1.3 - advanceRatio * 0.6));
    } else {
      // OTM Puts
      // If advances are high, put writers are aggressive (higher Put OI, stronger support)
      putOIBase = Math.floor(putOIBase * (0.4 + advanceRatio * 1.2));
    }

    // Call / Put pricing (Intrinsic + Extrinsic)
    const timeValue = 50 * activityFactor + Math.random() * 5;
    const callPrice = parseFloat((Math.max(0, niftyPrice - strike) + timeValue).toFixed(2));
    const putPrice = parseFloat((Math.max(0, strike - niftyPrice) + timeValue).toFixed(2));

    const callVolume = Math.floor(callOIBase * (0.8 + Math.random() * 0.4));
    const putVolume = Math.floor(putOIBase * (0.8 + Math.random() * 0.4));

    totalCallOI += callOIBase;
    totalPutOI += putOIBase;
    totalCallVolume += callVolume;
    totalPutVolume += putVolume;

    return {
      strike,
      call: {
        price: callPrice,
        oi: callOIBase,
        volume: callVolume,
        oiChange: Math.floor((Math.random() - 0.3) * 150000)
      },
      put: {
        price: putPrice,
        oi: putOIBase,
        volume: putVolume,
        oiChange: Math.floor((Math.random() - 0.2) * 150000)
      }
    };
  });

  // Calculate Put-Call Ratio (PCR)
  const pcrOI = parseFloat((totalPutOI / totalCallOI).toFixed(2));
  const pcrVolume = parseFloat((totalPutVolume / totalCallVolume).toFixed(2));

  // Determine Recommendation Engine Triggers
  // Factors:
  // 1. Breadth Score: -100 to +100 (based on advances/declines)
  const breadthScore = ((advances - declines) / totalStocks) * 100;
  
  // 2. PCR Score: PCR around 1.0 is neutral, > 1.25 is bullish, < 0.75 is bearish
  let pcrScore = 0;
  if (pcrOI > 1.3) pcrScore = 100;
  else if (pcrOI > 1.1) pcrScore = 50;
  else if (pcrOI > 0.95) pcrScore = 20;
  else if (pcrOI < 0.7) pcrScore = -100;
  else if (pcrOI < 0.85) pcrScore = -50;
  else pcrScore = -10;

  // 3. Combined Decision Signal
  const totalScore = breadthScore * 0.5 + pcrScore * 0.5;
  let signal = 'NEUTRAL';
  let reasoning = 'Nifty indices and Options Open Interest are displaying balanced sentiment. Wait for key breakouts.';

  if (totalScore > 40) {
    signal = 'STRONG BUY CALL';
    reasoning = `Strong bullish setup. Nifty 50 breadth is highly positive (${advances} advances / ${declines} declines) and high Put-Call Ratio (PCR: ${pcrOI}) indicates strong option support building.`;
  } else if (totalScore > 15) {
    signal = 'BUY CALL';
    reasoning = `Moderate bullish strength. Incline/Decline ratio is supportive (${advances} up). Call writing is easing, signaling resistance is lifting.`;
  } else if (totalScore < -40) {
    signal = 'STRONG BUY PUT';
    reasoning = `Highly bearish outlook. Declining stocks dominate (${declines} declines). Low PCR (PCR: ${pcrOI}) highlights heavy Call writing, indicating strong overhead resistance.`;
  } else if (totalScore < -15) {
    signal = 'BUY PUT';
    reasoning = `Mild bearish setup. Nifty breadth is negative, and increasing Call Open Interest restricts potential upside movements.`;
  }

  return {
    optionChain,
    totals: {
      callOI: totalCallOI,
      putOI: totalPutOI,
      pcrOI,
      pcrVolume
    },
    decision: {
      signal,
      reasoning,
      score: Math.round(totalScore),
      breadthScore: Math.round(breadthScore),
      pcrScore: Math.round(pcrScore)
    }
  };
}

// ----------------------------------------------------
// API ROUTES
// ----------------------------------------------------

// 1. Get Live Nifty stats + Stock lists
app.get('/api/market-summary', async (req, res) => {
  try {
    const market = await getMarketData();
    res.json(market);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 2. Get Options chain, Put-Call Ratio, and Options Signal decision helper
app.get('/api/option-sentiment', async (req, res) => {
  try {
    const market = await getMarketData();
    const analytics = calculateOptionsAnalytics(market.nifty.price, market.advances, market.declines);
    res.json(analytics);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 3. Get historical advance/decline updates
app.get('/api/historical-breadth', (req, res) => {
  res.json({
    timestamps: historicalTimestamps,
    advances: historicalAdvances,
    declines: historicalDeclines
  });
});

// 4. Get/Update Zerodha Config
app.get('/api/zerodha/config', (req, res) => {
  res.json(zerodhaConfig);
});

app.post('/api/zerodha/config', (req, res) => {
  const { apiKey, apiSecret, requestToken, isLive } = req.body;
  if (apiKey !== undefined) zerodhaConfig.apiKey = apiKey;
  if (apiSecret !== undefined) zerodhaConfig.apiSecret = apiSecret;
  if (requestToken !== undefined) zerodhaConfig.requestToken = requestToken;
  if (isLive !== undefined) zerodhaConfig.isLive = isLive;
  
  res.json({ success: true, config: zerodhaConfig });
});

// 5. Get Zerodha User Profile details
app.get('/api/zerodha/profile', (req, res) => {
  res.json(zerodhaProfile);
});

// 6. Get Zerodha Holdings
app.get('/api/zerodha/holdings', (req, res) => {
  res.json(zerodhaHoldings);
});

// 7. Get Zerodha Active Positions
app.get('/api/zerodha/positions', (req, res) => {
  // Return active option/equity positions
  res.json(zerodhaPositions);
});

// 8. Place Zerodha Order (Simulated trading)
app.post('/api/zerodha/order', async (req, res) => {
  const { symbol, strike, type, action, quantity, price } = req.body; // type = 'CE' or 'PE' or 'EQ', action = 'BUY' or 'SELL'
  
  const cost = quantity * price;

  if (action === 'BUY') {
    if (zerodhaProfile.margin_available < cost) {
      return res.status(400).json({ error: 'Insufficient margin available' });
    }
    
    // Deduct cash and update margin
    zerodhaProfile.margin_available -= cost;
    zerodhaProfile.margin_used += cost;

    // Check if position already exists
    const contractSymbol = `${symbol}_${strike || ''}${type}`;
    const existingIndex = zerodhaPositions.findIndex(p => p.symbol === contractSymbol);

    if (existingIndex > -1) {
      const p = zerodhaPositions[existingIndex];
      const newQty = p.quantity + quantity;
      const newAvg = ((p.quantity * p.average_price) + cost) / newQty;
      p.quantity = newQty;
      p.average_price = parseFloat(newAvg.toFixed(2));
      p.current_price = price;
      p.pnl = 0.00;
    } else {
      zerodhaPositions.push({
        symbol: contractSymbol,
        instrumentType: type,
        strike: strike || null,
        quantity: quantity,
        average_price: price,
        current_price: price,
        pnl: 0.00
      });
    }
  } else {
    // SELL order (Close or Short position)
    const contractSymbol = `${symbol}_${strike || ''}${type}`;
    const existingIndex = zerodhaPositions.findIndex(p => p.symbol === contractSymbol);

    if (existingIndex > -1) {
      const p = zerodhaPositions[existingIndex];
      if (p.quantity < quantity) {
        return res.status(400).json({ error: 'Cannot sell more than active quantity' });
      }
      
      const pnlGained = (price - p.average_price) * quantity;
      p.quantity -= quantity;
      
      // Credit margin back
      zerodhaProfile.margin_available += (quantity * p.average_price) + pnlGained;
      zerodhaProfile.margin_used -= (quantity * p.average_price);
      zerodhaProfile.cash_balance += pnlGained;

      if (p.quantity === 0) {
        zerodhaPositions.splice(existingIndex, 1);
      }
    } else {
      // Initiate a Short position (simulated)
      if (zerodhaProfile.margin_available < cost) {
        return res.status(400).json({ error: 'Insufficient margin to short' });
      }
      zerodhaProfile.margin_available -= cost;
      zerodhaProfile.margin_used += cost;

      zerodhaPositions.push({
        symbol: contractSymbol,
        instrumentType: type,
        strike: strike || null,
        quantity: -quantity, // Negative quantity for short
        average_price: price,
        current_price: price,
        pnl: 0.00
      });
    }
  }

  res.json({ success: true, profile: zerodhaProfile, positions: zerodhaPositions });
});

// Reset simulation balances
app.post('/api/zerodha/reset', (req, res) => {
  zerodhaProfile.cash_balance = 150000.00;
  zerodhaProfile.margin_used = 0.00;
  zerodhaProfile.margin_available = 150000.00;
  zerodhaPositions = [];
  res.json({ success: true, profile: zerodhaProfile, positions: zerodhaPositions });
});

// Periodic task to update stock prices & active position PnLs based on simulated wiggles
setInterval(async () => {
  if (cachedMarketData) {
    const market = cachedMarketData;
    // Induce mini wiggles
    const wiggle = (Math.random() - 0.49) * 10; // slightly positive average
    market.nifty.price = parseFloat((market.nifty.price + wiggle).toFixed(2));
    market.nifty.changePercent = parseFloat(((market.nifty.price - 22950) / 22950 * 100).toFixed(2));
    market.nifty.change = parseFloat((market.nifty.price - 22950).toFixed(2));
    
    // Update active positions PnLs
    zerodhaPositions.forEach(pos => {
      if (pos.instrumentType === 'CE') {
        // Call option price rises with spot
        const pctMove = wiggle / 23000;
        const priceChange = pos.current_price * pctMove * 25; // High beta leverage
        pos.current_price = parseFloat(Math.max(1.0, pos.current_price + priceChange).toFixed(2));
      } else if (pos.instrumentType === 'PE') {
        // Put option price falls when spot rises
        const pctMove = -wiggle / 23000;
        const priceChange = pos.current_price * pctMove * 25;
        pos.current_price = parseFloat(Math.max(1.0, pos.current_price + priceChange).toFixed(2));
      } else {
        // Equity
        const pctMove = wiggle / 23000;
        pos.current_price = parseFloat(Math.max(1.0, pos.current_price * (1 + pctMove)).toFixed(2));
      }
      
      const multiplier = pos.quantity >= 0 ? 1 : -1;
      pos.pnl = parseFloat(((pos.current_price - pos.average_price) * pos.quantity).toFixed(2));
    });
  }
}, 3000);

// Initialize some historical data points for the initial graph load
for (let i = 0; i < 15; i++) {
  const time = new Date(Date.now() - (15 - i) * 60000);
  const timeStr = time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  historicalTimestamps.push(timeStr);
  
  // Random history centered on 28 advances
  const adv = Math.floor(Math.random() * 12) + 22;
  historicalAdvances.push(adv);
  historicalDeclines.push(50 - adv);
}

// Serve static assets in production
if (process.env.NODE_ENV === 'production') {
  app.use(express.static(path.join(__dirname, 'dist')));
  app.get('*', (req, res) => {
    if (!req.path.startsWith('/api')) {
      res.sendFile(path.join(__dirname, 'dist', 'index.html'));
    }
  });
}

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
