import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  ResponsiveContainer, AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, Tooltip, CartesianGrid, Legend, LineChart, Line
} from 'recharts';
import {
  LayoutDashboard, Briefcase, Building2, TrendingUp, ShoppingBag, Landmark,
  Users, MapPin, Target, Sparkles, FileText, Play, Pause, FastForward,
  Calendar, ShieldCheck, AlertTriangle, ArrowUpRight, ArrowDownRight,
  Coins, Wallet, CreditCard, Award, BookOpen, RefreshCw, Download, Upload,
  CheckCircle2, XCircle, Plus, Minus, ChevronRight, Menu, X, Flame,
  Newspaper, GraduationCap, Wrench, Home, DollarSign, Layers, Send, Save
} from 'lucide-react';
import { initializeApp, getApps } from 'firebase/app';
import { getAuth, signInAnonymously, signInWithCustomToken, onAuthStateChanged } from 'firebase/auth';
import { getFirestore, doc, getDoc, setDoc } from 'firebase/firestore';

// ============================================================================
// 1. FIREBASE INITIALIZATION (Safe & Compliant with Mandatory Rules)
// ============================================================================
let firebaseApp = null;
let auth = null;
let db = null;
const appId = typeof __app_id !== 'undefined' ? __app_id : 'biznation-sim';

try {
  if (typeof __firebase_config !== 'undefined' && __firebase_config) {
    const firebaseConfig = JSON.parse(__firebase_config);
    firebaseApp = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
    auth = getAuth(firebaseApp);
    db = getFirestore(firebaseApp);
  }
} catch (err) {
  console.warn('Firebase initialization skipped (running in offline mode):', err);
}

// ============================================================================
// 2. CURRENCY & FORMATTING ENGINE (Configurable for future currencies)
// ============================================================================
const CURRENCY_CONFIG = {
  code: 'INR',
  symbol: '₹',
  locale: 'en-IN',
};

const formatINR = (value = 0) => {
  const num = Math.round(Number(value) || 0);
  const sign = num < 0 ? '-' : '';
  return `${sign}${CURRENCY_CONFIG.symbol}${Math.abs(num).toLocaleString(CURRENCY_CONFIG.locale)}`;
};

const formatCompactINR = (value = 0) => {
  const num = Number(value) || 0;
  const sign = num < 0 ? '-' : '';
  const abs = Math.abs(num);
  if (abs >= 1e7) return `${sign}${CURRENCY_CONFIG.symbol}${(abs / 1e7).toFixed(2)}Cr`;
  if (abs >= 1e5) return `${sign}${CURRENCY_CONFIG.symbol}${(abs / 1e5).toFixed(2)}L`;
  if (abs >= 1e3) return `${sign}${CURRENCY_CONFIG.symbol}${(abs / 1e3).toFixed(1)}K`;
  return `${sign}${CURRENCY_CONFIG.symbol}${Math.round(abs)}`;
};

const clamp = (val, min, max) => Math.max(min, Math.min(max, val));

// ============================================================================
// 3. STATIC GAME DATA & ECONOMIC CATALOGS
// ============================================================================
const DIFFICULTIES = [
  { id: 'easy', name: 'Easy Mode', cash: 100000, desc: 'Comfortable seed capital to launch a small business immediately.', badge: 'Beginner Friendly', color: 'emerald' },
  { id: 'normal', name: 'Normal Mode', cash: 10000, desc: 'Classic journey. Balance active income, savings, and smart first investments.', badge: 'Recommended', color: 'amber' },
  { id: 'hard', name: 'Hard Mode', cash: 1000, desc: 'Tight liquidity. Build skills, work, and avoid debt traps to survive.', badge: 'Challenging', color: 'orange' },
  { id: 'extreme', name: 'Extreme Mode', cash: 0, desc: 'Start with ₹0. Earn your very first rupee through career & freelancing.', badge: 'True Grit', color: 'rose' },
];

const PLAYER_LEVELS = [
  { level: 1, title: 'Beginner', minNetWorth: 0, minPassive: 0 },
  { level: 2, title: 'Money Saver', minNetWorth: 25000, minPassive: 0 },
  { level: 3, title: 'First Entrepreneur', minNetWorth: 100000, minPassive: 2000 },
  { level: 4, title: 'Business Owner', minNetWorth: 500000, minPassive: 15000 },
  { level: 5, title: 'Smart Investor', minNetWorth: 1500000, minPassive: 40000 },
  { level: 6, title: 'Property Investor', minNetWorth: 5000000, minPassive: 100000 },
  { level: 7, title: 'Multi-Business Owner', minNetWorth: 15000000, minPassive: 250000 },
  { level: 8, title: 'Business Tycoon', minNetWorth: 50000000, minPassive: 600000 },
  { level: 9, title: 'Corporate Leader', minNetWorth: 250000000, minPassive: 2000000 },
  { level: 10, title: 'Billionaire', minNetWorth: 1000000000, minPassive: 5000000 },
];

const CITY_DISTRICTS = [
  { id: 'suburbs', name: 'Residential Suburbs', zone: 'Residential', rentMult: 0.75, demandMult: 0.85, compMult: 0.8, yieldBonus: 1.0, growthRate: 0.004, color: '#38BDF8', desc: 'Affordable rents, steady family footfall, ideal for first shops & starter apartments.' },
  { id: 'industrial', name: 'Industrial Zone', zone: 'Industrial', rentMult: 0.85, demandMult: 0.95, compMult: 0.75, yieldBonus: 1.15, growthRate: 0.005, color: '#94A3B8', desc: 'Warehouses, logistics, and manufacturing units thrive with lower land costs.' },
  { id: 'shopping', name: 'Shopping District', zone: 'Commercial', rentMult: 1.25, demandMult: 1.35, compMult: 1.25, yieldBonus: 1.1, growthRate: 0.006, color: '#F59E0B', desc: 'High retail footfall for cafes, clothing brands, and food outlets. High competition.' },
  { id: 'business_park', name: 'Tech Business Park', zone: 'Corporate', rentMult: 1.3, demandMult: 1.3, compMult: 1.1, yieldBonus: 1.2, growthRate: 0.007, color: '#818CF8', desc: 'Hub for IT agencies, SaaS startups, offices, and high-margin B2B services.' },
  { id: 'financial', name: 'Financial District', zone: 'Financial', rentMult: 1.65, demandMult: 1.55, compMult: 1.35, yieldBonus: 1.25, growthRate: 0.008, color: '#10B981', desc: 'Prestige corporate addresses, luxury dining, and high-value commercial towers.' },
  { id: 'waterfront', name: 'Premium Waterfront', zone: 'Luxury', rentMult: 2.0, demandMult: 1.75, compMult: 1.2, yieldBonus: 1.3, growthRate: 0.009, color: '#EC4899', desc: 'Ultra-prime villas, boutique hotels, and flagship malls with top appreciation.' },
];

const CAREERS = [
  { id: 'small_biz_emp', title: 'Small Business Employee', salary: 12000, skillReq: null, skillMin: 0, expReq: 0, hours: 8, promoTitle: 'Store Supervisor', promoSalary: 22000, promoExp: 6 },
  { id: 'graphic_designer', title: 'Graphic Designer', salary: 22000, skillReq: 'marketing', skillMin: 15, expReq: 0, hours: 8, promoTitle: 'Senior Brand Designer', promoSalary: 42000, promoExp: 8 },
  { id: 'sales_exec', title: 'Sales Executive', salary: 25000, skillReq: 'sales', skillMin: 15, expReq: 0, hours: 9, promoTitle: 'Regional Sales Manager', promoSalary: 52000, promoExp: 8 },
  { id: 'content_creator', title: 'Content Creator', salary: 20000, skillReq: 'marketing', skillMin: 20, expReq: 0, hours: 6, promoTitle: 'Media Influencer', promoSalary: 65000, promoExp: 10 },
  { id: 'digital_marketer', title: 'Digital Marketer', salary: 35000, skillReq: 'marketing', skillMin: 30, expReq: 3, hours: 8, promoTitle: 'Growth Marketing Head', promoSalary: 75000, promoExp: 10 },
  { id: 'data_analyst', title: 'Data Analyst', salary: 48000, skillReq: 'tech', skillMin: 35, expReq: 4, hours: 8, promoTitle: 'Lead Data Scientist', promoSalary: 110000, promoExp: 12 },
  { id: 'software_dev', title: 'Software Developer', salary: 65000, skillReq: 'tech', skillMin: 45, expReq: 6, hours: 9, promoTitle: 'Principal Engineer', promoSalary: 150000, promoExp: 14 },
  { id: 'consultant', title: 'Strategy Consultant', salary: 95000, skillReq: 'management', skillMin: 55, expReq: 10, hours: 10, promoTitle: 'Managing Partner', promoSalary: 220000, promoExp: 18 },
];

const SKILL_COURSES = [
  { id: 'fin_course', skill: 'financial', name: 'Financial Intelligence Bootcamp', cost: 4000, gain: 12, desc: 'Improves loan terms, investment insights, and decision outcomes.' },
  { id: 'tech_course', skill: 'tech', name: 'Full-Stack & AI Certification', cost: 6000, gain: 15, desc: 'Unlocks high-paying tech careers and boosts digital business efficiency.' },
  { id: 'mkt_course', skill: 'marketing', name: 'Performance Marketing Mastery', cost: 5000, gain: 15, desc: 'Increases customer acquisition across all owned businesses.' },
  { id: 'sales_course', skill: 'sales', name: 'B2B Sales & Negotiation', cost: 4500, gain: 15, desc: 'Raises conversion rates and unlocks better business deals.' },
  { id: 'mgmt_course', skill: 'management', name: 'Executive Operations & Leadership', cost: 8000, gain: 15, desc: 'Reduces business waste and boosts team productivity.' },
];

const SIDE_HUSTLES = [
  { id: 'freelance', name: 'General Freelancing', setupCost: 0, monthlyIncome: 6500, skillReq: null, skillMin: 0 },
  { id: 'video_edit', name: 'Video Editing Studio', setupCost: 3000, monthlyIncome: 11000, skillReq: 'marketing', skillMin: 15 },
  { id: 'smm', name: 'Social Media Management', setupCost: 2000, monthlyIncome: 14000, skillReq: 'marketing', skillMin: 25 },
  { id: 'web_dev', name: 'Website Development', setupCost: 5000, monthlyIncome: 22000, skillReq: 'tech', skillMin: 30 },
  { id: 'digital_prod', name: 'Digital Products & Templates', setupCost: 8000, monthlyIncome: 28000, skillReq: 'tech', skillMin: 35 },
  { id: 'consulting_sh', name: 'Weekend Business Consulting', setupCost: 10000, monthlyIncome: 40000, skillReq: 'management', skillMin: 45 },
];

const BUSINESS_CATALOG = [
  // Small Businesses
  { id: 'tea_shop', name: 'Tea Shop', category: 'Small', startupCost: 15000, baseRevenue: 28000, baseRent: 4500, cogsRatio: 0.35, baseMaint: 1500, idealZone: 'suburbs' },
  { id: 'fruit_shop', name: 'Fresh Fruit Shop', category: 'Small', startupCost: 25000, baseRevenue: 42000, baseRent: 6000, cogsRatio: 0.45, baseMaint: 2000, idealZone: 'suburbs' },
  { id: 'mobile_shop', name: 'Mobile Accessories Shop', category: 'Small', startupCost: 60000, baseRevenue: 85000, baseRent: 12000, cogsRatio: 0.42, baseMaint: 3500, idealZone: 'shopping' },
  { id: 'bakery', name: 'Artisan Bakery', category: 'Small', startupCost: 120000, baseRevenue: 155000, baseRent: 22000, cogsRatio: 0.38, baseMaint: 7000, idealZone: 'shopping' },
  { id: 'grocery', name: 'Neighborhood Grocery Store', category: 'Small', startupCost: 180000, baseRevenue: 240000, baseRent: 28000, cogsRatio: 0.55, baseMaint: 9000, idealZone: 'suburbs' },
  { id: 'clothing_shop', name: 'Boutique Clothing Shop', category: 'Small', startupCost: 250000, baseRevenue: 310000, baseRent: 45000, cogsRatio: 0.40, baseMaint: 12000, idealZone: 'shopping' },
  { id: 'cafe', name: 'Specialty Coffee Cafe', category: 'Small', startupCost: 450000, baseRevenue: 520000, baseRent: 75000, cogsRatio: 0.32, baseMaint: 22000, idealZone: 'shopping' },
  { id: 'restaurant', name: 'Fine Dining Restaurant', category: 'Small', startupCost: 900000, baseRevenue: 1050000, baseRent: 140000, cogsRatio: 0.36, baseMaint: 45000, idealZone: 'financial' },
  // Digital Businesses
  { id: 'dm_agency', name: 'Digital Marketing Agency', category: 'Digital', startupCost: 75000, baseRevenue: 145000, baseRent: 15000, cogsRatio: 0.15, baseMaint: 8000, idealZone: 'business_park' },
  { id: 'web_agency', name: 'Website Dev Company', category: 'Digital', startupCost: 120000, baseRevenue: 220000, baseRent: 22000, cogsRatio: 0.18, baseMaint: 12000, idealZone: 'business_park' },
  { id: 'ecom_store', name: 'D2C E-Commerce Brand', category: 'Digital', startupCost: 220000, baseRevenue: 390000, baseRent: 25000, cogsRatio: 0.44, baseMaint: 18000, idealZone: 'industrial' },
  { id: 'ai_agency', name: 'AI Automation Agency', category: 'Digital', startupCost: 350000, baseRevenue: 580000, baseRent: 45000, cogsRatio: 0.14, baseMaint: 25000, idealZone: 'business_park' },
  { id: 'software_co', name: 'Software Solutions Co.', category: 'Digital', startupCost: 850000, baseRevenue: 1250000, baseRent: 110000, cogsRatio: 0.20, baseMaint: 55000, idealZone: 'business_park' },
  { id: 'saas_startup', name: 'B2B SaaS Startup', category: 'Digital', startupCost: 1800000, baseRevenue: 2600000, baseRent: 180000, cogsRatio: 0.12, baseMaint: 120000, idealZone: 'financial' },
  // Large Businesses
  { id: 'logistics', name: 'Logistics & Fleet Co.', category: 'Large', startupCost: 3500000, baseRevenue: 4200000, baseRent: 350000, cogsRatio: 0.42, baseMaint: 220000, idealZone: 'industrial' },
  { id: 'manufacturing', name: 'Manufacturing Unit', category: 'Large', startupCost: 7500000, baseRevenue: 8800000, baseRent: 600000, cogsRatio: 0.48, baseMaint: 450000, idealZone: 'industrial' },
  { id: 'construction', name: 'Construction Company', category: 'Large', startupCost: 12000000, baseRevenue: 14500000, baseRent: 900000, cogsRatio: 0.50, baseMaint: 650000, idealZone: 'financial' },
  { id: 'hotel', name: 'Luxury Business Hotel', category: 'Large', startupCost: 25000000, baseRevenue: 28000000, baseRent: 1500000, cogsRatio: 0.30, baseMaint: 1400000, idealZone: 'waterfront' },
  { id: 'real_estate_co', name: 'Real Estate Developer', category: 'Large', startupCost: 45000000, baseRevenue: 52000000, baseRent: 2200000, cogsRatio: 0.45, baseMaint: 2000000, idealZone: 'financial' },
  { id: 'shopping_mall', name: 'Flagship Shopping Mall', category: 'Large', startupCost: 90000000, baseRevenue: 105000000, baseRent: 4000000, cogsRatio: 0.22, baseMaint: 4800000, idealZone: 'waterfront' },
];

const PROPERTY_CATALOG = [
  { id: 'studio_apt', name: 'Studio Apartment', category: 'Residential', price: 1500000, baseRent: 11000, maint: 1800, tax: 700, district: 'suburbs' },
  { id: '1bhk', name: '1BHK Urban Flat', category: 'Residential', price: 2800000, baseRent: 19000, maint: 2800, tax: 1200, district: 'suburbs' },
  { id: '2bhk', name: '2BHK Modern Apartment', category: 'Residential', price: 5200000, baseRent: 34000, maint: 4800, tax: 2200, district: 'shopping' },
  { id: 'luxury_villa', name: 'Waterfront Luxury Villa', category: 'Residential', price: 22000000, baseRent: 135000, maint: 18000, tax: 9000, district: 'waterfront' },
  { id: 'retail_shop', name: 'High-Street Retail Shop', category: 'Commercial', price: 4200000, baseRent: 38000, maint: 4000, tax: 2500, district: 'shopping' },
  { id: 'office_space', name: 'Tech Park Office Suite', category: 'Commercial', price: 8500000, baseRent: 76000, maint: 8500, tax: 5000, district: 'business_park' },
  { id: 'warehouse', name: 'Industrial Warehouse', category: 'Commercial', price: 14000000, baseRent: 128000, maint: 14000, tax: 8000, district: 'industrial' },
  { id: 'comm_bldg', name: 'Commercial Tower Floor', category: 'Commercial', price: 38000000, baseRent: 340000, maint: 35000, tax: 22000, district: 'financial' },
  { id: 'agri_land', name: 'Agricultural Land (2 Acres)', category: 'Land', price: 1800000, baseRent: 6000, maint: 1000, tax: 500, district: 'suburbs', buildCost: 2200000, builtName: 'Farmhouse & Resort', builtRent: 35000 },
  { id: 'comm_plot', name: 'Prime Commercial Plot', category: 'Land', price: 6500000, baseRent: 0, maint: 2500, tax: 3000, district: 'business_park', buildCost: 8500000, builtName: 'Commercial Plaza', builtRent: 155000 },
];

const INITIAL_MARKET_ASSETS = [
  { id: 'vayu_tech', symbol: 'VAYU', name: 'VayuTech Systems', type: 'Stock', sector: 'Technology', price: 1250, risk: 'High', dividendYield: 0.008, volatility: 0.085, history: [1180, 1210, 1195, 1230, 1250] },
  { id: 'bharat_grid', symbol: 'BGRD', name: 'BharatGrid Energy', type: 'Stock', sector: 'Energy', price: 480, risk: 'Medium', dividendYield: 0.025, volatility: 0.055, history: [460, 465, 472, 470, 480] },
  { id: 'indus_retail', symbol: 'INDR', name: 'IndusRetail Corp', type: 'Stock', sector: 'Consumer', price: 820, risk: 'Medium', dividendYield: 0.015, volatility: 0.06, history: [790, 805, 810, 800, 820] },
  { id: 'finedge_cap', symbol: 'FINE', name: 'FinEdge Capital', type: 'Stock', sector: 'Banking', price: 1640, risk: 'Medium', dividendYield: 0.02, volatility: 0.065, history: [1580, 1600, 1615, 1620, 1640] },
  { id: 'arogya_bio', symbol: 'AROG', name: 'ArogyaBio Pharma', type: 'Stock', sector: 'Healthcare', price: 960, risk: 'High', dividendYield: 0.012, volatility: 0.075, history: [940, 920, 955, 950, 960] },
  { id: 'nova_auto', symbol: 'NOVA', name: 'NovaAuto Mobility', type: 'Stock', sector: 'EV & Auto', price: 2150, risk: 'High', dividendYield: 0.01, volatility: 0.09, history: [2000, 2080, 2050, 2120, 2150] },
  { id: 'biznifty50', symbol: 'BN50', name: 'BizNifty 50 Index Fund', type: 'Index Fund', sector: 'Broad Market', price: 240, risk: 'Low-Med', dividendYield: 0.015, volatility: 0.032, history: [230, 232, 235, 238, 240] },
  { id: 'alpha_mf', symbol: 'ALPH', name: 'FlexiCap Equity Mutual Fund', type: 'Mutual Fund', sector: 'Diversified', price: 185, risk: 'Medium', dividendYield: 0.012, volatility: 0.042, history: [176, 178, 181, 182, 185] },
  { id: 'digi_gold', symbol: 'GOLD', name: '24K Digital Gold (1g)', type: 'Gold', sector: 'Commodity', price: 7450, risk: 'Low', dividendYield: 0, volatility: 0.022, history: [7250, 7300, 7360, 7400, 7450] },
  { id: 'sov_bond', symbol: 'BOND', name: 'Sovereign 10Y Bond', type: 'Bond', sector: 'Fixed Income', price: 1000, risk: 'Very Low', dividendYield: 0.072, volatility: 0.008, history: [995, 997, 998, 999, 1000] },
  { id: 'startup_eq', symbol: 'STUP', name: 'SeedStage Startup Syndicate', type: 'Startup Equity', sector: 'Venture', price: 50000, risk: 'Very High', dividendYield: 0, volatility: 0.18, history: [45000, 48000, 44000, 52000, 50000] },
];

const PHYSICAL_MARKETPLACE = [
  { id: 'laptop', name: 'Pro Workstation Laptop', price: 95000, monthlyCost: 500, depRate: 0.02, incomeBoost: 4500, isProductive: true, desc: 'Boosts freelancing & digital business output by ₹4,500/mo.' },
  { id: 'motorcycle', name: 'Commuter Motorcycle', price: 110000, monthlyCost: 3500, depRate: 0.015, incomeBoost: 0, isProductive: false, desc: 'Convenient transport, but fuel, insurance & depreciation drain cash.' },
  { id: 'office_equip', name: 'Commercial Office Equipment', price: 180000, monthlyCost: 2000, depRate: 0.012, incomeBoost: 8500, isProductive: true, desc: 'Improves agency/office productivity and adds ₹8,500/mo value.' },
  { id: 'gold_bar', name: 'Physical Gold Bar (50g)', price: 375000, monthlyCost: 0, depRate: -0.004, incomeBoost: 0, isProductive: true, desc: 'Hedge against inflation; appreciates modestly over time.' },
  { id: 'luxury_watch', name: 'Swiss Luxury Watch', price: 450000, monthlyCost: 1500, depRate: 0.01, incomeBoost: 0, isProductive: false, desc: 'Status symbol with servicing costs and zero cash flow.' },
  { id: 'hatchback', name: 'City Hatchback Car', price: 750000, monthlyCost: 12000, depRate: 0.015, incomeBoost: 0, isProductive: false, desc: 'Lifestyle liability: EMI/fuel/maintenance reduce monthly savings.' },
  { id: 'tractor', name: 'Agricultural Tractor', price: 850000, monthlyCost: 8000, depRate: 0.01, incomeBoost: 24000, isProductive: true, desc: 'Leasable farm equipment generating ₹24,000/mo gross income.' },
  { id: 'delivery_truck', name: 'Commercial Delivery Truck', price: 1600000, monthlyCost: 22000, depRate: 0.014, incomeBoost: 55000, isProductive: true, desc: 'Generates ₹55,000/mo logistics revenue when deployed.' },
  { id: 'machinery', name: 'CNC Manufacturing Machine', price: 2800000, monthlyCost: 30000, depRate: 0.012, incomeBoost: 95000, isProductive: true, desc: 'High-yield industrial asset producing ₹95,000/mo.' },
  { id: 'luxury_car', name: 'Luxury Sports Sedan (₹50L)', price: 5000000, monthlyCost: 65000, depRate: 0.022, incomeBoost: 0, isProductive: false, desc: 'Classic wealth trap! High depreciation, insurance, and ₹65k/mo upkeep.' },
];

const EMPLOYEE_ROLES = [
  { id: 'sales_rep', role: 'Sales Executive', salary: 25000, revBoost: 0.14, costCut: 0.0, desc: 'Boosts assigned business revenue by +14%.' },
  { id: 'marketer', role: 'Marketing Specialist', salary: 32000, revBoost: 0.18, costCut: 0.0, desc: 'Drives +18% customer demand & revenue.' },
  { id: 'accountant', role: 'Chartered Accountant', salary: 38000, revBoost: 0.03, costCut: 0.12, desc: 'Cuts operating waste & tax leakage by 12%.' },
  { id: 'developer', role: 'Software Developer', salary: 55000, revBoost: 0.24, costCut: 0.05, desc: 'Accelerates digital & tech revenue by +24%.' },
  { id: 'ops_mgr', role: 'Operations Manager', salary: 48000, revBoost: 0.12, costCut: 0.14, desc: 'Improves efficiency (-14% overhead) & +12% output.' },
  { id: 'gm', role: 'General Manager', salary: 75000, revBoost: 0.28, costCut: 0.10, desc: 'All-round executive boosting revenue +28% and cutting costs 10%.' },
];

const LOAN_TYPES = [
  { id: 'personal', name: 'Personal Loan', rate: 14.5, maxTenure: 36, minScore: 620, maxMult: 6, desc: 'Fast unsecured cash, high interest. Avoid unless urgent.' },
  { id: 'equipment', name: 'Equipment Loan', rate: 11.5, maxTenure: 48, minScore: 650, maxMult: 12, desc: 'Finance productive machinery or tech hardware.' },
  { id: 'business', name: 'Business Expansion Loan', rate: 11.0, maxTenure: 60, minScore: 670, maxMult: 18, desc: 'Scale profitable operations with manageable EMI.' },
  { id: 'property', name: 'Property Mortgage Loan', rate: 8.8, maxTenure: 120, minScore: 680, maxMult: 30, desc: 'Lowest interest rate, backed by real estate collateral.' },
];

const DECISION_SCENARIOS = [
  {
    id: 'sc_50k',
    minNetWorth: 0,
    title: 'The ₹50,000 Crossroads',
    prompt: 'You have an opportunity to allocate ₹50,000 (or your available savings). How do you deploy your capital?',
    options: [
      {
        label: 'A. Buy the latest flagship smartphone (₹50,000)',
        cashDelta: -50000, skillGain: null, xp: 20, creditDelta: 0,
        debrief: {
          verdict: 'Lifestyle Liability Trap',
          immediate: 'Cash drops by ₹50,000 with zero income generated.',
          longTerm: 'Depreciates 30-40% in Year 1. High opportunity cost.',
          lesson: 'Never fund depreciating luxury gadgets before building cash-flowing assets.'
        }
      },
      {
        label: 'B. Invest in a micro-business inventory & setup (₹25,000)',
        cashDelta: -25000, skillGain: { key: 'management', amt: 8 }, xp: 80, creditDelta: 10,
        debrief: {
          verdict: 'Calculated Entrepreneurial Risk',
          immediate: 'Retains half your cash as a buffer while building real business skills.',
          longTerm: 'Management skill rises (+8), improving future business margins.',
          lesson: 'Testing small with a cash buffer limits downside while unlocking upside.'
        }
      },
      {
        label: 'C. Keep Emergency Fund & take a ₹8,000 High-Income Skill Course',
        cashDelta: -8000, skillGain: { key: 'financial', amt: 12 }, xp: 100, creditDelta: 15,
        debrief: {
          verdict: 'High-IQ Wealth Foundation',
          immediate: 'Preserves liquidity while upgrading your earning power.',
          longTerm: 'Skills compound for life and protect you during recessions.',
          lesson: 'An emergency fund + marketable skills is the highest-ROI early investment.'
        }
      },
      {
        label: 'D. Put ₹30,000 into a "Double Your Money in 30 Days" tip',
        cashDelta: -30000, skillGain: { key: 'financial', amt: 5 }, xp: 30, creditDelta: -10,
        debrief: {
          verdict: 'Speculative Loss',
          immediate: 'The unverified scheme collapsed—₹30,000 wiped out.',
          longTerm: 'Reckless speculation destroys compounding capital.',
          lesson: 'If returns sound guaranteed and unrealistic, you are the exit liquidity.'
        }
      }
    ]
  },
  {
    id: 'sc_mall',
    minNetWorth: 150000,
    title: 'Prime Mall Expansion Offer',
    prompt: 'A high-footfall mall offers you a corner retail kiosk. Setup is ₹2,00,000 with steep monthly rent.',
    options: [
      {
        label: 'A. Pay ₹2,00,000 cash immediately to lock the spot',
        cashDelta: -200000, skillGain: { key: 'sales', amt: 10 }, xp: 90, creditDelta: 5,
        debrief: {
          verdict: 'Aggressive Expansion',
          immediate: 'Significant cash outflow; increases brand visibility.',
          longTerm: 'Works well only if you maintain 3–6 months of operating reserves.',
          lesson: 'Always check your liquidity runway before signing high fixed-rent leases.'
        }
      },
      {
        label: 'B. Negotiate a revenue-share pop-up for ₹40,000',
        cashDelta: -40000, skillGain: { key: 'management', amt: 12 }, xp: 120, creditDelta: 15,
        debrief: {
          verdict: 'Smart Risk Mitigation',
          immediate: 'Low upfront capex tests real footfall before committing.',
          longTerm: 'Variable costs protect you if demand slows down.',
          lesson: 'Convert fixed overhead into variable costs whenever entering a new market.'
        }
      },
      {
        label: 'C. Decline & preserve liquid reserves',
        cashDelta: 0, skillGain: { key: 'financial', amt: 6 }, xp: 60, creditDelta: 5,
        debrief: {
          verdict: 'Disciplined Capital Preservation',
          immediate: 'Zero cash burned; liquidity remains intact.',
          longTerm: 'Saying "no" to average deals keeps capital ready for great deals.',
          lesson: 'Cash is an option on future opportunities.'
        }
      }
    ]
  },
  {
    id: 'sc_crash',
    minNetWorth: 300000,
    title: 'Sudden Market Correction (-18%)',
    prompt: 'Panic headlines flood BizNation Daily as equities dip 18% in a single week. What is your move?',
    options: [
      {
        label: 'A. Panic-sell everything to cash',
        cashDelta: -15000, skillGain: { key: 'financial', amt: 4 }, xp: 30, creditDelta: 0,
        debrief: {
          verdict: 'Emotional Selling',
          immediate: 'Locked in temporary paper losses as permanent realized losses.',
          longTerm: 'Selling at the bottom misses the strongest recovery days.',
          lesson: 'Volatility is the price of admission for long-term equity returns.'
        }
      },
      {
        label: 'B. Stay calm & deploy ₹50,000 surplus into quality Index Funds',
        cashDelta: -50000, skillGain: { key: 'financial', amt: 15 }, xp: 140, creditDelta: 15,
        debrief: {
          verdict: 'Contrarian Investor Mindset',
          immediate: 'Bought diversified assets at a discount while keeping emergency cash.',
          longTerm: 'Accelerates long-term compounding when markets recover.',
          lesson: 'Wealth is often built by buying quality assets during temporary fear.'
        }
      },
      {
        label: 'C. Hold steady & review business cash flows',
        cashDelta: 0, skillGain: { key: 'financial', amt: 10 }, xp: 90, creditDelta: 10,
        debrief: {
          verdict: 'Steady Discipline',
          immediate: 'Avoided panic mistakes and kept focus on cash flow.',
          longTerm: 'Consistency beats market timing.',
          lesson: 'Doing nothing during panic is often smarter than overreacting.'
        }
      }
    ]
  }
];

const MISSIONS_LIST = [
  { id: 'm_save10k', title: 'First ₹10,000 Reserve', desc: 'Hold at least ₹10,000 in Cash or FD.', xp: 100, check: (s, f) => (s.cash + s.bankFD) >= 10000 },
  { id: 'm_job', title: 'Active Income Stream', desc: 'Start a Career or Side Hustle.', xp: 100, check: (s) => Boolean(s.career.id) || s.sideHustles.length > 0 },
  { id: 'm_first_biz', title: 'First Business Owner', desc: 'Launch your first business.', xp: 200, check: (s) => s.businesses.length >= 1 },
  { id: 'm_pos_cf', title: 'Cash Flow Positive', desc: 'Achieve positive Monthly Cash Flow.', xp: 250, check: (s, f) => f.monthlyCashFlow > 0 },
  { id: 'm_first_emp', title: 'Team Builder', desc: 'Hire your first employee.', xp: 200, check: (s) => s.employees.length >= 1 },
  { id: 'm_first_inv', title: 'Smart Investor', desc: 'Invest at least ₹25,000 in the Market.', xp: 250, check: (s, f) => f.investmentsValue >= 25000 },
  { id: 'm_first_prop', title: 'Real Estate Mogul', desc: 'Purchase your first property.', xp: 400, check: (s) => s.properties.length >= 1 },
  { id: 'm_multi_biz', title: 'Diversified Empire', desc: 'Own 3 or more operating businesses.', xp: 600, check: (s) => s.businesses.length >= 3 },
  { id: 'm_crore', title: 'Crorepati Milestone', desc: 'Reach ₹1 Crore (₹1,00,00,000) Net Worth.', xp: 1500, check: (s, f) => f.netWorth >= 10000000 },
];

const ECONOMIC_CYCLES = [
  { id: 'boom', label: 'Economic Boom', demandMult: 1.2, marketDrift: 0.025, propDrift: 0.012, inflation: 5.4, repoRate: 6.0, color: 'text-emerald-400' },
  { id: 'stable', label: 'Stable Growth', demandMult: 1.0, marketDrift: 0.01, propDrift: 0.006, inflation: 4.8, repoRate: 6.5, color: 'text-cyan-400' },
  { id: 'slowdown', label: 'Slowdown', demandMult: 0.85, marketDrift: -0.008, propDrift: -0.002, inflation: 6.5, repoRate: 7.25, color: 'text-amber-400' },
  { id: 'recession', label: 'Recession', demandMult: 0.68, marketDrift: -0.025, propDrift: -0.012, inflation: 7.4, repoRate: 7.75, color: 'text-rose-400' },
];

// ============================================================================
// 4. FINANCIAL CALCULATION ENGINE (Pure, Deterministic, Zero Drift)
// ============================================================================
const calculateBusinessPnL = (biz, state) => {
  const district = CITY_DISTRICTS.find(d => d.id === biz.districtId) || CITY_DISTRICTS[0];
  const cycle = ECONOMIC_CYCLES.find(c => c.id === state.economy.cycle) || ECONOMIC_CYCLES[1];
  const assignedEmps = state.employees.filter(e => e.businessId === biz.id);

  const empRevBoost = assignedEmps.reduce((acc, e) => acc + e.revBoost * (1 + (e.trainingLevel - 1) * 0.2), 0);
  const empCostCut = Math.min(0.45, assignedEmps.reduce((acc, e) => acc + e.costCut * (1 + (e.trainingLevel - 1) * 0.15), 0));
  const empSalaries = assignedEmps.reduce((acc, e) => acc + e.salary, 0);

  const priceMult = biz.pricing === 'budget' ? 0.85 : biz.pricing === 'premium' ? 1.22 : 1.0;
  const demandPriceFactor = biz.pricing === 'budget' ? 1.18 : biz.pricing === 'premium' ? (biz.quality >= 4 ? 1.05 : 0.72) : 1.0;
  const qualityFactor = 0.75 + biz.quality * 0.12;
  const mktBoost = 1 + Math.min(0.6, (biz.marketingBudget / Math.max(10000, biz.baseRevenue * 0.2)) * 0.35);
  const skillBoost = 1 + (state.skills.marketing * 0.002) + (state.skills.management * 0.002);
  const zoneBonus = biz.districtId === biz.idealZone ? 1.12 : 1.0;

  const grossRevenue = Math.round(
    biz.baseRevenue * biz.branches * district.demandMult * cycle.demandMult *
    priceMult * demandPriceFactor * qualityFactor * mktBoost * skillBoost * zoneBonus * (1 + empRevBoost)
  );

  const rent = Math.round(biz.baseRent * biz.branches * district.rentMult);
  const cogs = Math.round(grossRevenue * biz.cogsRatio * (1 - empCostCut * 0.5));
  const maintenance = Math.round(biz.baseMaint * biz.branches * (1 + (biz.quality - 1) * 0.15) * (1 - empCostCut));
  const marketing = biz.marketingBudget * biz.branches;
  const preTaxProfit = grossRevenue - (rent + cogs + maintenance + marketing + empSalaries);
  const tax = preTaxProfit > 0 ? Math.round(preTaxProfit * 0.22) : 0;
  const netProfit = preTaxProfit - tax;

  // Valuation = max(35% of invested capital, 24x monthly net profit + 50% base equity)
  const valuation = Math.max(
    Math.round(biz.startupCost * biz.branches * 0.35),
    Math.round(Math.max(0, netProfit) * 24 + biz.startupCost * biz.branches * 0.5)
  );

  return { grossRevenue, rent, cogs, maintenance, marketing, empSalaries, tax, netProfit, valuation };
};

const computeFinancials = (state) => {
  const cash = state.cash;
  const bankFD = state.bankFD;

  // Investments
  let investmentsValue = 0;
  let investmentsCost = 0;
  let monthlyDividends = 0;
  Object.entries(state.portfolio).forEach(([assetId, holding]) => {
    if (holding.qty > 0) {
      const mkt = state.market.find(m => m.id === assetId);
      if (mkt) {
        const val = holding.qty * mkt.price;
        investmentsValue += val;
        investmentsCost += holding.qty * holding.avgPrice;
        monthlyDividends += (val * mkt.dividendYield) / 12;
      }
    }
  });

  // Businesses
  let businessValuation = 0;
  let businessRevenue = 0;
  let businessExpenses = 0;
  let businessNetProfit = 0;
  state.businesses.forEach(biz => {
    const pnl = calculateBusinessPnL(biz, state);
    businessValuation += pnl.valuation;
    businessRevenue += pnl.grossRevenue;
    businessExpenses += (pnl.rent + pnl.cogs + pnl.maintenance + pnl.marketing + pnl.empSalaries + pnl.tax);
    businessNetProfit += pnl.netProfit;
  });

  // Real Estate
  let realEstateValue = 0;
  let rentalGross = 0;
  let rentalCosts = 0;
  state.properties.forEach(p => {
    realEstateValue += p.currentValue;
    const rent = p.isRented ? Math.round(p.monthlyRent * (p.occupancy / 100)) : 0;
    rentalGross += rent;
    rentalCosts += (p.maintenance + p.tax);
  });
  const rentalNetIncome = rentalGross - rentalCosts;

  // Physical Assets
  let physicalAssetsValue = 0;
  let assetRunningCosts = 0;
  let assetIncomeBoost = 0;
  state.physicalAssets.forEach(a => {
    physicalAssetsValue += a.currentValue;
    assetRunningCosts += a.monthlyCost;
    assetIncomeBoost += a.incomeBoost;
  });

  // Liabilities
  const totalLiabilities = state.loans.reduce((sum, l) => sum + l.remainingPrincipal, 0);
  const totalLoanEMIs = state.loans.reduce((sum, l) => sum + l.emi, 0);

  // Career & Active Income
  const careerObj = CAREERS.find(c => c.id === state.career.id);
  const careerSalary = careerObj ? (state.career.promoted ? careerObj.promoSalary : careerObj.salary) : 0;
  const sideHustleIncome = state.sideHustles.reduce((sum, shId) => {
    const sh = SIDE_HUSTLES.find(x => x.id === shId);
    return sum + (sh ? sh.monthlyIncome : 0);
  }, 0);
  const activeIncome = careerSalary + sideHustleIncome + assetIncomeBoost;

  const fdInterest = Math.round((bankFD * 0.07) / 12);
  const investmentIncome = Math.round(monthlyDividends + fdInterest);
  const passiveIncome = Math.max(0, businessNetProfit) + Math.max(0, rentalNetIncome) + investmentIncome;

  // Personal living expenses scale modestly with net worth / level
  const baseLiving = state.difficulty === 'extreme' ? 3500 : 5000;
  const personalLiving = baseLiving + (state.level - 1) * 4000;

  const totalMonthlyInflows = activeIncome + Math.max(0, businessNetProfit) + Math.max(0, rentalNetIncome) + investmentIncome;
  const totalMonthlyOutflows = personalLiving + assetRunningCosts + totalLoanEMIs + Math.max(0, -businessNetProfit) + Math.max(0, -rentalNetIncome);
  const monthlyCashFlow = totalMonthlyInflows - totalMonthlyOutflows;

  const totalAssets = Math.round(cash + bankFD + investmentsValue + realEstateValue + businessValuation + physicalAssetsValue);
  const netWorth = totalAssets - Math.round(totalLiabilities);
  const debtToAssetRatio = totalAssets > 0 ? (totalLiabilities / totalAssets) * 100 : 0;
  const emergencyMonths = totalMonthlyOutflows > 0 ? (cash + bankFD) / totalMonthlyOutflows : 12;

  return {
    cash, bankFD, investmentsValue: Math.round(investmentsValue), investmentsCost: Math.round(investmentsCost),
    realEstateValue: Math.round(realEstateValue), businessValuation: Math.round(businessValuation),
    physicalAssetsValue: Math.round(physicalAssetsValue), totalAssets, totalLiabilities: Math.round(totalLiabilities),
    netWorth, activeIncome, passiveIncome, businessRevenue, businessExpenses, businessNetProfit,
    rentalGross, rentalCosts, rentalNetIncome, investmentIncome, personalLiving, assetRunningCosts,
    totalLoanEMIs, totalMonthlyInflows, totalMonthlyOutflows, monthlyCashFlow,
    debtToAssetRatio, emergencyMonths
  };
};

const createInitialState = (playerName, difficultyId) => {
  const diff = DIFFICULTIES.find(d => d.id === difficultyId) || DIFFICULTIES[1];
  return {
    started: true,
    playerName: playerName.trim() || 'Vikram Mehta',
    difficulty: diff.id,
    date: { year: 2026, month: 1, day: 1 },
    cash: diff.cash,
    bankFD: 0,
    creditScore: 650,
    xp: 0,
    level: 1,
    skills: { financial: 10, tech: 10, marketing: 10, sales: 10, management: 10 },
    career: { id: null, expMonths: 0, promoted: false },
    sideHustles: [],
    businesses: [],
    properties: [],
    market: INITIAL_MARKET_ASSETS.map(a => ({ ...a, history: [...a.history] })),
    portfolio: {},
    physicalAssets: [],
    loans: [],
    employees: [],
    completedMissions: [],
    completedDecisions: [],
    activeDecisionId: 'sc_50k',
    lastDecisionDebrief: null,
    economy: {
      cycle: 'stable',
      inflation: 4.8,
      repoRate: 6.5,
      news: [
        { id: 'n1', date: 'Y1 M1', tag: 'MACRO', text: 'BIZNATION Economy opens in Stable Growth. Repo rate steady at 6.5%.' },
        { id: 'n2', date: 'Y1 M1', tag: 'TIP', text: 'Build an emergency fund and active income stream before taking high-interest debt.' }
      ]
    },
    history: [
      { label: 'Start', netWorth: diff.cash, income: 0, expenses: 0, cashFlow: 0 }
    ],
    transactions: [
      { id: 'tx_init', date: 'Y1 M1 D1', type: 'INFLOW', category: 'Seed Capital', desc: `Started Empire (${diff.name})`, amount: diff.cash }
    ]
  };
};

// ============================================================================
// 5. MAIN APPLICATION COMPONENT
// ============================================================================
export default function App() {
  const [gameState, setGameState] = useState(null);
  const [activeTab, setActiveTab] = useState('home');
  const [simSpeed, setSimSpeed] = useState(0); // 0=Paused, 1, 2, 4
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toasts, setToasts] = useState([]);

  // Start Screen State
  const [playerNameInput, setPlayerNameInput] = useState('Aarav Sharma');
  const [selectedDiff, setSelectedDiff] = useState('normal');
  const [user, setUser] = useState(null);
  const [cloudSaveExists, setCloudSaveExists] = useState(false);
  const [saveStatus, setSaveStatus] = useState('Ready');

  // Modals / Sub-tab states
  const [bizCategoryFilter, setBizCategoryFilter] = useState('Small');
  const [launchModalBiz, setLaunchModalBiz] = useState(null);
  const [launchDistrict, setLaunchDistrict] = useState('suburbs');
  const [selectedDistrictId, setSelectedDistrictId] = useState('suburbs');
  const [txFilter, setTxFilter] = useState('ALL');

  // AI Advisor State
  const [advisorPrompt, setAdvisorPrompt] = useState('');
  const [advisorMessages, setAdvisorMessages] = useState([
    { role: 'ai', text: 'Welcome to BIZNATION! I am your AI Financial Strategist. Ask me to audit your balance sheet, evaluate a business or property purchase, or explain any financial concept.' }
  ]);
  const [advisorLoading, setAdvisorLoading] = useState(false);

  // Compound Calculator State
  const [calcPrincipal, setCalcPrincipal] = useState(100000);
  const [calcRate, setCalcRate] = useState(12);
  const [calcYears, setCalcYears] = useState(10);

  // Toast helper
  const pushToast = useCallback((message, type = 'info') => {
    const id = Date.now() + Math.random();
    setToasts(prev => [...prev.slice(-3), { id, message, type }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 3500);
  }, []);

  // ==========================================================================
  // FIREBASE AUTH & CLOUD PERSISTENCE (Strictly Follows Rules 1, 2, 3)
  // ==========================================================================
  useEffect(() => {
    if (!auth) return;
    const initAuth = async () => {
      try {
        if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) {
          await signInWithCustomToken(auth, __initial_auth_token);
        } else {
          await signInAnonymously(auth);
        }
      } catch (err) {
        console.warn('Auth init warning:', err);
      }
    };
    initAuth();
    const unsub = onAuthStateChanged(auth, (u) => setUser(u));
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!user || !db) return;
    const checkSave = async () => {
      try {
        const ref = doc(db, 'artifacts', appId, 'users', user.uid, 'biznation_saves', 'main');
        const snap = await getDoc(ref);
        if (snap.exists()) setCloudSaveExists(true);
      } catch (err) {
        console.warn('Cloud save check error:', err);
      }
    };
    checkSave();
  }, [user]);

  const saveToCloud = useCallback(async (stateToSave, silent = true) => {
    if (!user || !db || !stateToSave) return;
    try {
      setSaveStatus('Saving...');
      const ref = doc(db, 'artifacts', appId, 'users', user.uid, 'biznation_saves', 'main');
      await setDoc(ref, { payload: JSON.stringify(stateToSave), updatedAt: Date.now() });
      setCloudSaveExists(true);
      setSaveStatus('Saved');
      if (!silent) pushToast('Empire saved to Cloud!', 'success');
    } catch (err) {
      setSaveStatus('Offline');
      if (!silent) pushToast('Cloud save unavailable right now.', 'error');
    }
  }, [user, pushToast]);

  const loadFromCloud = async () => {
    if (!user || !db) return;
    try {
      const ref = doc(db, 'artifacts', appId, 'users', user.uid, 'biznation_saves', 'main');
      const snap = await getDoc(ref);
      if (snap.exists() && snap.data().payload) {
        setGameState(JSON.parse(snap.data().payload));
        pushToast('Empire resumed from Cloud!', 'success');
      }
    } catch (err) {
      pushToast('Could not load saved game.', 'error');
    }
  };

  // ==========================================================================
  // CORE MONTH-END SIMULATION SETTLEMENT ENGINE
  // ==========================================================================
  const advanceOneMonth = useCallback((prev) => {
    const fin = computeFinancials(prev);
    let nextCash = prev.cash;
    let nextCredit = prev.creditScore;
    let nextXP = prev.xp + 15;
    const newTxs = [...prev.transactions];
    const dateStr = `Y${prev.date.year - 2025} M${prev.date.month}`;

    const logTx = (type, category, desc, amount) => {
      if (Math.round(amount) === 0) return;
      newTxs.unshift({
        id: `tx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        date: dateStr,
        type,
        category,
        desc,
        amount: Math.round(amount)
      });
    };

    // 1. Active Income
    if (fin.activeIncome > 0) {
      nextCash += fin.activeIncome;
      logTx('INFLOW', 'Active Income', 'Monthly Salary, Side Hustles & Asset Income', fin.activeIncome);
    }

    // 2. Business Profits / Losses
    if (fin.businessNetProfit !== 0) {
      nextCash += fin.businessNetProfit;
      logTx(
        fin.businessNetProfit >= 0 ? 'INFLOW' : 'OUTFLOW',
        'Businesses',
        `Net P&L across ${prev.businesses.length} business(es)`,
        Math.abs(fin.businessNetProfit)
      );
    }

    // 3. Real Estate Net Rent
    if (fin.rentalNetIncome !== 0) {
      nextCash += fin.rentalNetIncome;
      logTx(
        fin.rentalNetIncome >= 0 ? 'INFLOW' : 'OUTFLOW',
        'Real Estate',
        'Net Rental Income after maintenance & tax',
        Math.abs(fin.rentalNetIncome)
      );
    }

    // 4. Investment Dividends & FD Interest
    if (fin.investmentIncome > 0) {
      nextCash += fin.investmentIncome;
      logTx('INFLOW', 'Investments', 'Dividends & Fixed Deposit Interest', fin.investmentIncome);
    }

    // 5. Personal Living & Asset Running Costs
    const livingAndAssets = fin.personalLiving + fin.assetRunningCosts;
    nextCash -= livingAndAssets;
    logTx('OUTFLOW', 'Living & Assets', 'Monthly living expenses & asset upkeep', livingAndAssets);

    // 6. Loan EMIs
    const updatedLoans = [];
    prev.loans.forEach(loan => {
      const monthlyRate = loan.rate / 12 / 100;
      const interestPart = Math.round(loan.remainingPrincipal * monthlyRate);
      const principalPart = Math.min(loan.remainingPrincipal, Math.max(0, loan.emi - interestPart));

      if (nextCash >= loan.emi) {
        nextCash -= loan.emi;
        logTx('OUTFLOW', 'Loan EMI', `${loan.name} EMI payment`, loan.emi);
        nextCredit = clamp(nextCredit + 2, 300, 900);
        const rem = loan.remainingPrincipal - principalPart;
        if (rem > 100) {
          updatedLoans.push({ ...loan, remainingPrincipal: rem, monthsLeft: Math.max(0, loan.monthsLeft - 1) });
        } else {
          logTx('INFLOW', 'Milestone', `Paid off ${loan.name} completely!`, 0);
          nextCredit = clamp(nextCredit + 15, 300, 900);
          nextXP += 150;
        }
      } else {
        // Missed EMI penalty
        const penalty = Math.round(loan.emi * 0.05);
        nextCredit = clamp(nextCredit - 25, 300, 900);
        logTx('OUTFLOW', 'Penalty', `Missed EMI on ${loan.name} (Credit Score -25)`, penalty);
        updatedLoans.push({ ...loan, remainingPrincipal: loan.remainingPrincipal + interestPart + penalty });
      }
    });

    // 7. Economic Cycle Transition & News
    let nextCycleId = prev.economy.cycle;
    const nextNews = [...prev.economy.news];
    if (Math.random() < 0.16) {
      const pick = ECONOMIC_CYCLES[Math.floor(Math.random() * ECONOMIC_CYCLES.length)];
      if (pick.id !== nextCycleId) {
        nextCycleId = pick.id;
        nextNews.unshift({
          id: `n_${Date.now()}`,
          date: dateStr,
          tag: 'ECONOMY',
          text: `Economy shifted to ${pick.label}! Inflation at ${pick.inflation}%, Repo Rate ${pick.repoRate}%.`
        });
      }
    }
    const cycleObj = ECONOMIC_CYCLES.find(c => c.id === nextCycleId) || ECONOMIC_CYCLES[1];

    // 8. Market Price Updates
    const updatedMarket = prev.market.map(asset => {
      const shock = (Math.random() * 2 - 1) * asset.volatility;
      const pctChange = cycleObj.marketDrift + shock;
      const newPrice = Math.max(10, Math.round(asset.price * (1 + pctChange)));
      const newHist = [...asset.history.slice(-11), newPrice];
      return { ...asset, price: newPrice, history: newHist };
    });

    // 9. Real Estate Valuation & Occupancy Updates
    const updatedProps = prev.properties.map(p => {
      const dist = CITY_DISTRICTS.find(d => d.id === p.district) || CITY_DISTRICTS[0];
      const delta = dist.growthRate + cycleObj.propDrift + (Math.random() * 0.01 - 0.005);
      const newVal = Math.max(Math.round(p.purchasePrice * 0.65), Math.round(p.currentValue * (1 + delta)));
      const occ = p.isRented ? clamp(Math.round(92 + (cycleObj.demandMult - 1) * 30 + (Math.random() * 10 - 5)), 60, 100) : 0;
      return { ...p, currentValue: newVal, occupancy: occ };
    });

    // 10. Physical Assets Depreciation / Appreciation
    const updatedPhys = prev.physicalAssets.map(a => ({
      ...a,
      currentValue: Math.max(Math.round(a.purchasePrice * 0.15), Math.round(a.currentValue * (1 - a.depRate)))
    }));

    // 11. Career Experience
    const updatedCareer = prev.career.id
      ? { ...prev.career, expMonths: prev.career.expMonths + 1 }
      : prev.career;

    // 12. Advance Date
    let nextMonth = prev.date.month + 1;
    let nextYear = prev.date.year;
    if (nextMonth > 12) {
      nextMonth = 1;
      nextYear += 1;
    }

    // Build preliminary next state to compute updated Net Worth & Level
    const prelimState = {
      ...prev,
      date: { year: nextYear, month: nextMonth, day: 1 },
      cash: Math.round(nextCash),
      creditScore: nextCredit,
      xp: nextXP,
      career: updatedCareer,
      properties: updatedProps,
      market: updatedMarket,
      physicalAssets: updatedPhys,
      loans: updatedLoans,
      economy: {
        cycle: cycleObj.id,
        inflation: cycleObj.inflation,
        repoRate: cycleObj.repoRate,
        news: nextNews.slice(0, 12)
      },
      transactions: newTxs.slice(0, 120)
    };

    const nextFin = computeFinancials(prelimState);

    // 13. Check Level Progression
    let newLevel = prev.level;
    PLAYER_LEVELS.forEach(lvl => {
      if (nextFin.netWorth >= lvl.minNetWorth && nextFin.passiveIncome >= lvl.minPassive) {
        newLevel = Math.max(newLevel, lvl.level);
      }
    });

    // 14. Check Missions
    const completedMissions = [...prev.completedMissions];
    let missionXP = 0;
    MISSIONS_LIST.forEach(m => {
      if (!completedMissions.includes(m.id) && m.check(prelimState, nextFin)) {
        completedMissions.push(m.id);
        missionXP += m.xp;
      }
    });

    // 15. Trigger next Decision Scenario if none active
    let nextDecisionId = prev.activeDecisionId;
    if (!nextDecisionId) {
      const available = DECISION_SCENARIOS.find(
        sc => !prev.completedDecisions.includes(sc.id) && nextFin.netWorth >= sc.minNetWorth
      );
      if (available) nextDecisionId = available.id;
    }

    const monthLabel = `Y${nextYear - 2025}M${nextMonth}`;
    const nextHistory = [
      ...prev.history.slice(-17),
      {
        label: monthLabel,
        netWorth: nextFin.netWorth,
        income: Math.round(nextFin.totalMonthlyInflows),
        expenses: Math.round(nextFin.totalMonthlyOutflows),
        cashFlow: Math.round(nextFin.monthlyCashFlow)
      }
    ];

    const finalState = {
      ...prelimState,
      level: newLevel,
      xp: prelimState.xp + missionXP,
      completedMissions,
      activeDecisionId: nextDecisionId,
      history: nextHistory
    };

    return finalState;
  }, []);

  // Simulation Timer Loop
  useEffect(() => {
    if (!gameState || simSpeed === 0) return;
    const msPerDay = simSpeed === 1 ? 800 : simSpeed === 2 ? 380 : 160;
    const timer = setInterval(() => {
      setGameState(prev => {
        if (!prev) return prev;
        if (prev.date.day >= 30) {
          const settled = advanceOneMonth(prev);
          saveToCloud(settled, true);
          return settled;
        }
        return { ...prev, date: { ...prev.date, day: prev.date.day + 1 } };
      });
    }, msPerDay);
    return () => clearInterval(timer);
  }, [gameState?.started, simSpeed, advanceOneMonth, saveToCloud]);

  const handleInstantMonth = () => {
    if (!gameState) return;
    const settled = advanceOneMonth(gameState);
    setGameState(settled);
    saveToCloud(settled, true);
    pushToast(`Settled Month ${gameState.date.month}!`, 'info');
  };

  // ==========================================================================
  // PLAYER ACTION HANDLERS (All Validated & Logged)
  // ==========================================================================
  const transact = (updater, toastMsg, toastType = 'success') => {
    setGameState(prev => {
      const next = updater(prev);
      if (!next) return prev;
      return next;
    });
    if (toastMsg) pushToast(toastMsg, toastType);
  };

  const addTxRecord = (prev, type, category, desc, amount) => ([
    {
      id: `tx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      date: `Y${prev.date.year - 2025} M${prev.date.month} D${prev.date.day}`,
      type, category, desc, amount: Math.round(amount)
    },
    ...prev.transactions.slice(0, 119)
  ]);

  // Career & Skills
  const handleApplyJob = (job) => {
    if (job.skillReq && gameState.skills[job.skillReq] < job.skillMin) {
      return pushToast(`Requires ${job.skillReq.toUpperCase()} skill ${job.skillMin}+`, 'error');
    }
    transact(prev => ({
      ...prev,
      career: { id: job.id, expMonths: 0, promoted: false }
    }), `Hired as ${job.title}!`, 'success');
  };

  const handlePromoteJob = (job) => {
    if (gameState.career.expMonths < job.promoExp) {
      return pushToast(`Need ${job.promoExp} months experience for promotion.`, 'error');
    }
    transact(prev => ({
      ...prev,
      career: { ...prev.career, promoted: true },
      xp: prev.xp + 120
    }), `Promoted to ${job.promoTitle}!`, 'success');
  };

  const handleBuyCourse = (course) => {
    if (gameState.cash < course.cost) return pushToast('Insufficient cash for this course.', 'error');
    transact(prev => ({
      ...prev,
      cash: prev.cash - course.cost,
      skills: { ...prev.skills, [course.skill]: Math.min(100, prev.skills[course.skill] + course.gain) },
      xp: prev.xp + 50,
      transactions: addTxRecord(prev, 'OUTFLOW', 'Education', `Completed ${course.name}`, course.cost)
    }), `${course.skill.toUpperCase()} skill +${course.gain}!`, 'success');
  };

  const handleStartSideHustle = (sh) => {
    if (gameState.sideHustles.includes(sh.id)) return;
    if (sh.skillReq && gameState.skills[sh.skillReq] < sh.skillMin) {
      return pushToast(`Requires ${sh.skillReq.toUpperCase()} skill ${sh.skillMin}+`, 'error');
    }
    if (gameState.cash < sh.setupCost) return pushToast('Insufficient cash for setup.', 'error');
    transact(prev => ({
      ...prev,
      cash: prev.cash - sh.setupCost,
      sideHustles: [...prev.sideHustles, sh.id],
      transactions: sh.setupCost > 0 ? addTxRecord(prev, 'OUTFLOW', 'Side Hustle', `Launched ${sh.name}`, sh.setupCost) : prev.transactions
    }), `Started side hustle: ${sh.name}!`, 'success');
  };

  // Businesses
  const handleLaunchBusiness = () => {
    if (!launchModalBiz) return;
    if (gameState.cash < launchModalBiz.startupCost) {
      return pushToast('Insufficient cash to launch this business.', 'error');
    }
    const newBiz = {
      ...launchModalBiz,
      id: `biz_${Date.now()}`,
      districtId: launchDistrict,
      branches: 1,
      pricing: 'standard',
      quality: 3,
      marketingBudget: Math.round(launchModalBiz.baseRevenue * 0.08),
    };
    transact(prev => ({
      ...prev,
      cash: prev.cash - launchModalBiz.startupCost,
      businesses: [...prev.businesses, newBiz],
      xp: prev.xp + 150,
      transactions: addTxRecord(prev, 'OUTFLOW', 'Business Startup', `Launched ${launchModalBiz.name}`, launchModalBiz.startupCost)
    }), `Launched ${launchModalBiz.name}!`, 'success');
    setLaunchModalBiz(null);
  };

  const handleUpdateBiz = (bizId, patch) => {
    transact(prev => ({
      ...prev,
      businesses: prev.businesses.map(b => b.id === bizId ? { ...b, ...patch } : b)
    }));
  };

  const handleExpandBranch = (biz) => {
    const cost = Math.round(biz.startupCost * 0.85);
    if (gameState.cash < cost) return pushToast(`Need ${formatINR(cost)} to open a new branch.`, 'error');
    transact(prev => ({
      ...prev,
      cash: prev.cash - cost,
      businesses: prev.businesses.map(b => b.id === biz.id ? { ...b, branches: b.branches + 1 } : b),
      xp: prev.xp + 120,
      transactions: addTxRecord(prev, 'OUTFLOW', 'Expansion', `Opened Branch #${biz.branches + 1} for ${biz.name}`, cost)
    }), `Opened Branch #${biz.branches + 1} of ${biz.name}!`, 'success');
  };

  const handleSellBusiness = (biz) => {
    const pnl = calculateBusinessPnL(biz, gameState);
    transact(prev => ({
      ...prev,
      cash: prev.cash + pnl.valuation,
      businesses: prev.businesses.filter(b => b.id !== biz.id),
      employees: prev.employees.map(e => e.businessId === biz.id ? { ...e, businessId: null } : e),
      transactions: addTxRecord(prev, 'INFLOW', 'Business Exit', `Sold ${biz.name} at valuation`, pnl.valuation)
    }), `Sold ${biz.name} for ${formatINR(pnl.valuation)}!`, 'success');
  };

  // Real Estate
  const handleBuyProperty = (prop, useLoan = false) => {
    const downPayment = useLoan ? Math.round(prop.price * 0.2) : prop.price;
    if (gameState.cash < downPayment) {
      return pushToast(`Insufficient cash! Need ${formatINR(downPayment)}.`, 'error');
    }
    if (useLoan && gameState.creditScore < 650) {
      return pushToast('Credit Score 650+ required for a Property Loan.', 'error');
    }

    const newProp = {
      ...prop,
      uid: `prop_${Date.now()}`,
      purchasePrice: prop.price,
      currentValue: prop.price,
      monthlyRent: prop.baseRent,
      isRented: prop.baseRent > 0,
      occupancy: prop.baseRent > 0 ? 95 : 0,
      renovated: false,
      constructed: false
    };

    transact(prev => {
      const nextLoans = [...prev.loans];
      if (useLoan) {
        const principal = prop.price - downPayment;
        const rate = 8.8;
        const r = rate / 12 / 100;
        const n = 120;
        const emi = Math.round((principal * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1));
        nextLoans.push({
          id: `loan_${Date.now()}`,
          name: `Mortgage: ${prop.name}`,
          type: 'property',
          principal,
          remainingPrincipal: principal,
          rate,
          emi,
          monthsLeft: n
        });
      }
      return {
        ...prev,
        cash: prev.cash - downPayment,
        properties: [...prev.properties, newProp],
        loans: nextLoans,
        xp: prev.xp + 200,
        transactions: addTxRecord(prev, 'OUTFLOW', 'Real Estate', `Bought ${prop.name} (${useLoan ? '20% Down' : 'Full Cash'})`, downPayment)
      };
    }, `Purchased ${prop.name}!`, 'success');
  };

  const handleRenovateProperty = (prop) => {
    const cost = Math.round(prop.purchasePrice * 0.12);
    if (gameState.cash < cost) return pushToast(`Need ${formatINR(cost)} to renovate.`, 'error');
    transact(prev => ({
      ...prev,
      cash: prev.cash - cost,
      properties: prev.properties.map(p => p.uid === prop.uid ? {
        ...p,
        renovated: true,
        currentValue: Math.round(p.currentValue * 1.18),
        monthlyRent: Math.round(p.monthlyRent * 1.25)
      } : p),
      transactions: addTxRecord(prev, 'OUTFLOW', 'Renovation', `Renovated ${prop.name}`, cost)
    }), `Renovated ${prop.name}! Value & Rent increased.`, 'success');
  };

  const handleConstructOnLand = (prop) => {
    if (!prop.buildCost) return;
    if (gameState.cash < prop.buildCost) return pushToast(`Need ${formatINR(prop.buildCost)} for construction.`, 'error');
    transact(prev => ({
      ...prev,
      cash: prev.cash - prop.buildCost,
      properties: prev.properties.map(p => p.uid === prop.uid ? {
        ...p,
        name: p.builtName,
        category: 'Commercial',
        constructed: true,
        currentValue: Math.round(p.currentValue + p.buildCost * 1.35),
        monthlyRent: p.builtRent,
        isRented: true,
        occupancy: 92
      } : p),
      xp: prev.xp + 350,
      transactions: addTxRecord(prev, 'OUTFLOW', 'Construction', `Constructed ${prop.builtName}`, prop.buildCost)
    }), `Constructed ${prop.builtName}!`, 'success');
  };

  const handleSellProperty = (prop) => {
    transact(prev => ({
      ...prev,
      cash: prev.cash + prop.currentValue,
      properties: prev.properties.filter(p => p.uid !== prop.uid),
      transactions: addTxRecord(prev, 'INFLOW', 'Real Estate Sale', `Sold ${prop.name}`, prop.currentValue)
    }), `Sold ${prop.name} for ${formatINR(prop.currentValue)}!`, 'success');
  };

  // Investments
  const handleTradeInvestment = (asset, qty, action) => {
    const total = Math.round(asset.price * qty);
    if (action === 'BUY') {
      if (gameState.cash < total) return pushToast('Insufficient cash to buy.', 'error');
      transact(prev => {
        const cur = prev.portfolio[asset.id] || { qty: 0, avgPrice: 0 };
        const newQty = cur.qty + qty;
        const newAvg = ((cur.qty * cur.avgPrice) + total) / newQty;
        return {
          ...prev,
          cash: prev.cash - total,
          portfolio: { ...prev.portfolio, [asset.id]: { qty: newQty, avgPrice: newAvg } },
          transactions: addTxRecord(prev, 'OUTFLOW', 'Investment', `Bought ${qty}x ${asset.symbol}`, total)
        };
      }, `Bought ${qty} ${asset.symbol} for ${formatINR(total)}`, 'success');
    } else {
      const cur = gameState.portfolio[asset.id] || { qty: 0, avgPrice: 0 };
      if (cur.qty < qty) return pushToast('Not enough units to sell.', 'error');
      transact(prev => ({
        ...prev,
        cash: prev.cash + total,
        portfolio: { ...prev.portfolio, [asset.id]: { ...cur, qty: cur.qty - qty } },
        transactions: addTxRecord(prev, 'INFLOW', 'Investment Sale', `Sold ${qty}x ${asset.symbol}`, total)
      }), `Sold ${qty} ${asset.symbol} for ${formatINR(total)}`, 'success');
    }
  };

  // Physical Marketplace
  const handleBuyPhysical = (item) => {
    if (gameState.cash < item.price) return pushToast('Insufficient cash.', 'error');
    transact(prev => ({
      ...prev,
      cash: prev.cash - item.price,
      physicalAssets: [...prev.physicalAssets, { ...item, uid: `pa_${Date.now()}`, purchasePrice: item.price, currentValue: item.price }],
      transactions: addTxRecord(prev, 'OUTFLOW', item.isProductive ? 'Productive Asset' : 'Lifestyle Purchase', `Bought ${item.name}`, item.price)
    }), `Purchased ${item.name}!`, item.isProductive ? 'success' : 'info');
  };

  const handleSellPhysical = (item) => {
    transact(prev => ({
      ...prev,
      cash: prev.cash + item.currentValue,
      physicalAssets: prev.physicalAssets.filter(a => a.uid !== item.uid),
      transactions: addTxRecord(prev, 'INFLOW', 'Asset Resale', `Sold ${item.name}`, item.currentValue)
    }), `Sold ${item.name} for ${formatINR(item.currentValue)}`, 'success');
  };

  // Banking & Loans
  const handleFD = (amount, action) => {
    if (amount <= 0) return;
    if (action === 'DEPOSIT') {
      if (gameState.cash < amount) return pushToast('Insufficient cash.', 'error');
      transact(prev => ({
        ...prev,
        cash: prev.cash - amount,
        bankFD: prev.bankFD + amount,
        transactions: addTxRecord(prev, 'OUTFLOW', 'Bank FD', 'Deposited to High-Yield FD (7% p.a.)', amount)
      }), `Deposited ${formatINR(amount)} to FD`, 'success');
    } else {
      if (gameState.bankFD < amount) return pushToast('Insufficient FD balance.', 'error');
      transact(prev => ({
        ...prev,
        cash: prev.cash + amount,
        bankFD: prev.bankFD - amount,
        transactions: addTxRecord(prev, 'INFLOW', 'Bank FD', 'Withdrew from Fixed Deposit', amount)
      }), `Withdrew ${formatINR(amount)} from FD`, 'info');
    }
  };

  const handleTakeLoan = (loanType, amount, tenure) => {
    const fin = computeFinancials(gameState);
    if (gameState.creditScore < loanType.minScore) {
      return pushToast(`Rejected: Need Credit Score ${loanType.minScore}+`, 'error');
    }
    const maxAllowed = Math.max(50000, (fin.totalMonthlyInflows * loanType.maxMult) + (fin.totalAssets * 0.4) - fin.totalLiabilities);
    if (amount > maxAllowed) {
      return pushToast(`Rejected: Max eligible loan is ${formatINR(maxAllowed)} based on income & DTI.`, 'error');
    }
    const r = loanType.rate / 12 / 100;
    const emi = Math.round((amount * r * Math.pow(1 + r, tenure)) / (Math.pow(1 + r, tenure) - 1));
    transact(prev => ({
      ...prev,
      cash: prev.cash + amount,
      loans: [...prev.loans, {
        id: `loan_${Date.now()}`,
        name: loanType.name,
        type: loanType.id,
        principal: amount,
        remainingPrincipal: amount,
        rate: loanType.rate,
        emi,
        monthsLeft: tenure
      }],
      transactions: addTxRecord(prev, 'INFLOW', 'Loan Disbursed', `${loanType.name} (${loanType.rate}% p.a.)`, amount)
    }), `Approved ${loanType.name} of ${formatINR(amount)}!`, 'success');
  };

  const handleRepayLoan = (loan, full = true) => {
    const payAmt = full ? loan.remainingPrincipal : Math.min(loan.remainingPrincipal, Math.round(loan.remainingPrincipal * 0.25));
    if (gameState.cash < payAmt) return pushToast('Insufficient cash for repayment.', 'error');
    transact(prev => ({
      ...prev,
      cash: prev.cash - payAmt,
      creditScore: clamp(prev.creditScore + (full ? 15 : 5), 300, 900),
      loans: full
        ? prev.loans.filter(l => l.id !== loan.id)
        : prev.loans.map(l => l.id === loan.id ? { ...l, remainingPrincipal: l.remainingPrincipal - payAmt } : l),
      transactions: addTxRecord(prev, 'OUTFLOW', 'Loan Repayment', `Repaid ${loan.name}`, payAmt)
    }), full ? `Paid off ${loan.name}! Credit Score +15` : `Prepaid ${formatINR(payAmt)} on ${loan.name}`, 'success');
  };

  // Employees
  const handleHireEmployee = (roleObj) => {
    const hireFee = Math.round(roleObj.salary * 0.5);
    if (gameState.cash < hireFee) return pushToast(`Need ${formatINR(hireFee)} recruitment fee.`, 'error');
    const firstBizId = gameState.businesses[0]?.id || null;
    transact(prev => ({
      ...prev,
      cash: prev.cash - hireFee,
      employees: [...prev.employees, {
        ...roleObj,
        uid: `emp_${Date.now()}`,
        name: `${['Rohan', 'Priya', 'Kabir', 'Ananya', 'Siddharth', 'Meera'][Math.floor(Math.random() * 6)]} (${roleObj.role})`,
        businessId: firstBizId,
        trainingLevel: 1
      }],
      transactions: addTxRecord(prev, 'OUTFLOW', 'HR Recruitment', `Hired ${roleObj.role}`, hireFee)
    }), `Hired ${roleObj.role}!`, 'success');
  };

  const handleTrainEmployee = (emp) => {
    const cost = 15000;
    if (gameState.cash < cost) return pushToast('Need ₹15,000 for employee training.', 'error');
    transact(prev => ({
      ...prev,
      cash: prev.cash - cost,
      employees: prev.employees.map(e => e.uid === emp.uid ? { ...e, trainingLevel: e.trainingLevel + 1 } : e),
      transactions: addTxRecord(prev, 'OUTFLOW', 'HR Training', `Trained ${emp.name}`, cost)
    }), `Trained ${emp.name} to Level ${emp.trainingLevel + 1}!`, 'success');
  };

  // Decisions
  const handleDecisionChoice = (scenario, option) => {
    if (option.cashDelta < 0 && gameState.cash < Math.abs(option.cashDelta)) {
      return pushToast(`You need ${formatINR(Math.abs(option.cashDelta))} cash to choose this option.`, 'error');
    }
    transact(prev => {
      const nextSkills = { ...prev.skills };
      if (option.skillGain) {
        nextSkills[option.skillGain.key] = Math.min(100, nextSkills[option.skillGain.key] + option.skillGain.amt);
      }
      return {
        ...prev,
        cash: prev.cash + option.cashDelta,
        skills: nextSkills,
        xp: prev.xp + option.xp,
        creditScore: clamp(prev.creditScore + option.creditDelta, 300, 900),
        completedDecisions: [...prev.completedDecisions, scenario.id],
        activeDecisionId: null,
        lastDecisionDebrief: { title: scenario.title, choice: option.label, ...option.debrief },
        transactions: option.cashDelta !== 0
          ? addTxRecord(prev, option.cashDelta > 0 ? 'INFLOW' : 'OUTFLOW', 'Decision', `${scenario.title}`, Math.abs(option.cashDelta))
          : prev.transactions
      };
    }, `Decision recorded: ${option.debrief.verdict}`, 'info');
  };

  // ==========================================================================
  // GEMINI AI FINANCIAL ADVISOR (With Exponential Backoff)
  // ==========================================================================
  const askAIAdvisor = async (customQuery) => {
    const query = (customQuery || advisorPrompt).trim();
    if (!query || !gameState) return;
    const fin = computeFinancials(gameState);

    setAdvisorMessages(prev => [...prev, { role: 'user', text: query }]);
    setAdvisorPrompt('');
    setAdvisorLoading(true);

    const snapshot = `
Player: ${gameState.playerName} | Level ${gameState.level} | Date: Year ${gameState.date.year}, Month ${gameState.date.month}
Cash: ${formatINR(fin.cash)} | Bank FD: ${formatINR(fin.bankFD)} | Emergency Fund: ${fin.emergencyMonths.toFixed(1)} months
Net Worth: ${formatINR(fin.netWorth)} | Total Assets: ${formatINR(fin.totalAssets)} | Total Liabilities: ${formatINR(fin.totalLiabilities)}
Monthly Active Income: ${formatINR(fin.activeIncome)} | Passive Income: ${formatINR(fin.passiveIncome)} | Net Cash Flow: ${formatINR(fin.monthlyCashFlow)}
Businesses Owned: ${gameState.businesses.length} (Net P&L: ${formatINR(fin.businessNetProfit)}/mo)
Properties Owned: ${gameState.properties.length} (Net Rent: ${formatINR(fin.rentalNetIncome)}/mo)
Investments Value: ${formatINR(fin.investmentsValue)} | Credit Score: ${gameState.creditScore} | Economy: ${gameState.economy.cycle}
    `.trim();

    const systemPrompt = `You are the BIZNATION AI Financial Strategist inside a realistic business simulation game.
Analyze the player's live financial snapshot and answer concisely in 3-5 bullet points.
Always explain trade-offs, liquidity risks, and opportunity costs. Never guarantee returns. Use Indian Rupees (₹).`;

    const apiKey = "";
    const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview:generateContent?key=${apiKey}`;

    let replyText = null;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const res = await fetch(apiUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: `LIVE SNAPSHOT:\n${snapshot}\n\nPLAYER QUESTION: ${query}` }] }],
            systemInstruction: { parts: [{ text: systemPrompt }] }
          })
        });
        if (res.ok) {
          const data = await res.json();
          replyText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
          if (replyText) break;
        }
      } catch (e) {
        // silent retry
      }
      await new Promise(r => setTimeout(r, 1000 * Math.pow(2, attempt)));
    }

    if (!replyText) {
      // Deterministic intelligent fallback if offline
      const advice = [];
      if (fin.emergencyMonths < 3) advice.push(`• Liquidity Alert: You only have ${fin.emergencyMonths.toFixed(1)} months of emergency reserves. Aim for 3–6 months in Cash/FD before risky expansion.`);
      if (fin.monthlyCashFlow < 0) advice.push(`• Negative Cash Flow (${formatINR(fin.monthlyCashFlow)}/mo): Cut lifestyle expenses, optimize underperforming businesses, or boost active income.`);
      if (fin.debtToAssetRatio > 40) advice.push(`• High Leverage (${fin.debtToAssetRatio.toFixed(1)}% Debt-to-Asset): Prioritize paying down high-interest loans first.`);
      if (fin.passiveIncome < fin.totalMonthlyOutflows) advice.push(`• Financial Freedom Gap: Passive income (${formatINR(fin.passiveIncome)}) covers ${Math.round((fin.passiveIncome / Math.max(1, fin.totalMonthlyOutflows)) * 100)}% of your monthly expenses.`);
      if (advice.length === 0) advice.push(`• Strong Position: Healthy liquidity (${fin.emergencyMonths.toFixed(1)} mo) and positive cash flow. Consider diversifying into Index Funds, Real Estate, or expanding profitable branches.`);
      replyText = `**Financial Health Audit (Offline Strategist)**\n${advice.join('\n')}`;
    }

    setAdvisorMessages(prev => [...prev, { role: 'ai', text: replyText }]);
    setAdvisorLoading(false);
  };

  // ==========================================================================
  // RENDER: CINEMATIC START SCREEN
  // ==========================================================================
  if (!gameState) {
    return (
      <div className="min-h-screen bg-[#090E1A] text-slate-100 flex flex-col items-center justify-center p-4 sm:p-8 relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-emerald-900/20 via-[#090E1A] to-[#090E1A] pointer-events-none" />
        <div className="max-w-4xl w-full z-10 space-y-8">
          <div className="text-center space-y-3">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs font-semibold tracking-widest uppercase">
              <Sparkles className="w-3.5 h-3.5" /> Realistic Business Empire & Financial Intelligence Simulator
            </div>
            <h1 className="text-5xl sm:text-7xl font-black tracking-tight bg-gradient-to-r from-amber-300 via-yellow-400 to-emerald-400 bg-clip-text text-transparent">
              BIZNATION
            </h1>
            <p className="text-lg sm:text-xl text-slate-300 font-medium">
              Your Journey From Ordinary to Extraordinary.
            </p>
            <p className="text-sm text-slate-400 max-w-xl mx-auto italic">
              "Everyone wants to become rich. But very few understand how money actually works. Start With Nothing. Think Like an Investor. Build Your Empire."
            </p>
          </div>

          <div className="bg-[#131C31]/90 border border-slate-800 rounded-2xl p-6 sm:p-8 shadow-2xl space-y-6 backdrop-blur">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                Founder Name
              </label>
              <input
                type="text"
                value={playerNameInput}
                onChange={(e) => setPlayerNameInput(e.target.value)}
                placeholder="Enter your name..."
                className="w-full bg-[#090E1A] border border-slate-700 rounded-xl px-4 py-3 text-slate-100 focus:outline-none focus:border-emerald-500 transition"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
                Select Starting Difficulty
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {DIFFICULTIES.map(d => (
                  <button
                    key={d.id}
                    onClick={() => setSelectedDiff(d.id)}
                    className={`text-left p-4 rounded-xl border transition-all ${
                      selectedDiff === d.id
                        ? 'bg-emerald-500/10 border-emerald-400 ring-1 ring-emerald-400/50'
                        : 'bg-[#0F172A] border-slate-800 hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-bold text-slate-100">{d.name}</span>
                      <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-800 text-amber-400">
                        {formatINR(d.cash)}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 leading-relaxed">{d.desc}</p>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <button
                onClick={() => {
                  const fresh = createInitialState(playerNameInput, selectedDiff);
                  setGameState(fresh);
                  saveToCloud(fresh, true);
                }}
                className="flex-1 py-3.5 px-6 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-bold text-base shadow-lg shadow-emerald-500/20 flex items-center justify-center gap-2 transition"
              >
                <Play className="w-5 h-5 fill-current" /> Start New Empire
              </button>
              {cloudSaveExists && (
                <button
                  onClick={loadFromCloud}
                  className="py-3.5 px-6 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 font-bold text-base flex items-center justify-center gap-2 transition"
                >
                  <RefreshCw className="w-4 h-4" /> Resume Saved Empire
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ==========================================================================
  // COMPUTED LIVE METRICS FOR ACTIVE GAMEPLAY
  // ==========================================================================
  const fin = computeFinancials(gameState);
  const currentLevelObj = PLAYER_LEVELS.find(l => l.level === gameState.level) || PLAYER_LEVELS[0];
  const currentCycleObj = ECONOMIC_CYCLES.find(c => c.id === gameState.economy.cycle) || ECONOMIC_CYCLES[1];
  const activeScenario = DECISION_SCENARIOS.find(s => s.id === gameState.activeDecisionId);

  const assetAllocationData = [
    { name: 'Cash & FD', value: fin.cash + fin.bankFD, color: '#38BDF8' },
    { name: 'Businesses', value: fin.businessValuation, color: '#10B981' },
    { name: 'Real Estate', value: fin.realEstateValue, color: '#F59E0B' },
    { name: 'Investments', value: fin.investmentsValue, color: '#818CF8' },
    { name: 'Physical Assets', value: fin.physicalAssetsValue, color: '#EC4899' },
  ].filter(d => d.value > 0);

  const navItems = [
    { id: 'home', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'career', label: 'Career & Skills', icon: Briefcase },
    { id: 'businesses', label: 'Businesses', icon: Building2, badge: gameState.businesses.length || null },
    { id: 'realestate', label: 'Real Estate', icon: Home, badge: gameState.properties.length || null },
    { id: 'investments', label: 'Investments', icon: TrendingUp },
    { id: 'marketplace', label: 'Marketplace', icon: ShoppingBag },
    { id: 'banking', label: 'Banking & Loans', icon: Landmark },
    { id: 'employees', label: 'Employees', icon: Users, badge: gameState.employees.length || null },
    { id: 'city', label: 'City Map', icon: MapPin },
    { id: 'missions', label: 'Missions & Decisions', icon: Target, badge: activeScenario ? '!' : null },
    { id: 'advisor', label: 'AI Advisor & Learn', icon: Sparkles },
    { id: 'reports', label: 'Reports & Save', icon: FileText },
  ];

  // ==========================================================================
  // MAIN GAME LAYOUT
  // ==========================================================================
  return (
    <div className="min-h-screen bg-[#090E1A] text-slate-100 flex flex-col lg:flex-row font-sans">
      {/* Toast Notifications */}
      <div className="fixed bottom-4 right-4 z-50 space-y-2 max-w-sm">
        {toasts.map(t => (
          <div
            key={t.id}
            className={`px-4 py-3 rounded-xl border shadow-xl text-sm font-medium flex items-center gap-2 backdrop-blur ${
              t.type === 'error' ? 'bg-rose-950/90 border-rose-500/50 text-rose-200' :
              t.type === 'success' ? 'bg-emerald-950/90 border-emerald-500/50 text-emerald-200' :
              'bg-slate-900/90 border-slate-700 text-slate-200'
            }`}
          >
            {t.type === 'error' ? <AlertTriangle className="w-4 h-4 shrink-0" /> : <CheckCircle2 className="w-4 h-4 shrink-0" />}
            <span>{t.message}</span>
          </div>
        ))}
      </div>

      {/* Sidebar (Desktop) */}
      <aside className="hidden lg:flex lg:flex-col w-64 bg-[#0F172A] border-r border-slate-800/80 shrink-0">
        <div className="p-5 border-b border-slate-800/80">
          <div className="text-2xl font-black tracking-tight bg-gradient-to-r from-amber-300 to-emerald-400 bg-clip-text text-transparent">
            BIZNATION
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">Empire & Financial Simulator</div>
        </div>
        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {navItems.map(item => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition ${
                  active
                    ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                    : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-200'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className="w-4 h-4" />
                  {item.label}
                </span>
                {item.badge && (
                  <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                    item.badge === '!' ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300'
                  }`}>
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
        <div className="p-4 border-t border-slate-800/80 bg-[#0B1120]">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
            <span>{gameState.playerName}</span>
            <span className="text-amber-400 font-bold">Lvl {gameState.level}</span>
          </div>
          <div className="text-xs font-semibold text-slate-200 truncate">{currentLevelObj.title}</div>
          <div className="text-[11px] text-slate-500 mt-1 flex items-center justify-between">
            <span>XP: {gameState.xp}</span>
            <span className="text-emerald-400">{saveStatus}</span>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-64 bg-[#0F172A] border-r border-slate-800 p-4 flex flex-col">
            <div className="flex items-center justify-between mb-4">
              <span className="text-xl font-black text-amber-400">BIZNATION</span>
              <button onClick={() => setMobileMenuOpen(false)} className="p-1 text-slate-400"><X className="w-5 h-5" /></button>
            </div>
            <div className="flex-1 space-y-1 overflow-y-auto">
              {navItems.map(item => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    onClick={() => { setActiveTab(item.id); setMobileMenuOpen(false); }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium ${
                      activeTab === item.id ? 'bg-emerald-500/15 text-emerald-400' : 'text-slate-400'
                    }`}
                  >
                    <Icon className="w-4 h-4" /> {item.label}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="flex-1 bg-black/60" onClick={() => setMobileMenuOpen(false)} />
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top HUD */}
        <header className="sticky top-0 z-30 bg-[#0F172A]/95 backdrop-blur border-b border-slate-800 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button onClick={() => setMobileMenuOpen(true)} className="lg:hidden p-2 rounded-lg bg-slate-800 text-slate-200">
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 bg-[#090E1A] border border-slate-800 rounded-xl px-3 py-1.5 text-xs">
              <Calendar className="w-4 h-4 text-amber-400" />
              <span className="font-bold text-slate-200">
                Y{gameState.date.year - 2025} • M{gameState.date.month} • D{gameState.date.day}
              </span>
            </div>
            <div className="flex items-center bg-[#090E1A] border border-slate-800 rounded-xl p-1 gap-1">
              <button
                onClick={() => setSimSpeed(0)}
                className={`p-1.5 rounded-lg text-xs font-bold ${simSpeed === 0 ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'}`}
                title="Pause"
              >
                <Pause className="w-3.5 h-3.5" />
              </button>
              {[1, 2, 4].map(spd => (
                <button
                  key={spd}
                  onClick={() => setSimSpeed(spd)}
                  className={`px-2 py-1 rounded-lg text-xs font-bold ${simSpeed === spd ? 'bg-emerald-500 text-slate-950' : 'text-slate-400 hover:text-white'}`}
                >
                  {spd}x
                </button>
              ))}
              <button
                onClick={handleInstantMonth}
                className="ml-1 px-2.5 py-1 rounded-lg bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-500/40 text-indigo-300 text-xs font-bold flex items-center gap-1"
              >
                <FastForward className="w-3 h-3" /> +1 Mo
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <div className="px-3 py-1.5 rounded-xl bg-[#090E1A] border border-slate-800">
              <span className="text-slate-400 mr-1.5">Cash:</span>
              <span className={`font-bold ${fin.cash < 0 ? 'text-rose-400' : 'text-emerald-400'}`}>{formatCompactINR(fin.cash)}</span>
            </div>
            <div className="px-3 py-1.5 rounded-xl bg-[#090E1A] border border-slate-800">
              <span className="text-slate-400 mr-1.5">Net Worth:</span>
              <span className="font-bold text-amber-400">{formatCompactINR(fin.netWorth)}</span>
            </div>
            <div className="hidden sm:block px-3 py-1.5 rounded-xl bg-[#090E1A] border border-slate-800">
              <span className="text-slate-400 mr-1.5">Cash Flow:</span>
              <span className={`font-bold ${fin.monthlyCashFlow >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                {fin.monthlyCashFlow >= 0 ? '+' : ''}{formatCompactINR(fin.monthlyCashFlow)}/mo
              </span>
            </div>
            <div className="hidden md:block px-3 py-1.5 rounded-xl bg-[#090E1A] border border-slate-800">
              <span className="text-slate-400 mr-1.5">Credit:</span>
              <span className={`font-bold ${gameState.creditScore >= 700 ? 'text-emerald-400' : 'text-amber-400'}`}>{gameState.creditScore}</span>
            </div>
          </div>
        </header>

        {/* Active Module Body */}
        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto space-y-6">
          {/* ================================================================ */}
          {/* MODULE 1: DASHBOARD (HOME)                                       */}
          {/* ================================================================ */}
          {activeTab === 'home' && (
            <div className="space-y-6">
              {/* Top KPI Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <div className="bg-[#131C31] border border-slate-800 rounded-2xl p-5">
                  <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
                    <span className="uppercase tracking-wider font-semibold">Total Net Worth</span>
                    <Award className="w-4 h-4 text-amber-400" />
                  </div>
                  <div className="text-2xl font-black text-amber-400">{formatINR(fin.netWorth)}</div>
                  <div className="text-xs text-slate-400 mt-1">
                    Assets {formatCompactINR(fin.totalAssets)} • Debt {formatCompactINR(fin.totalLiabilities)}
                  </div>
                </div>

                <div className="bg-[#131C31] border border-slate-800 rounded-2xl p-5">
                  <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
                    <span className="uppercase tracking-wider font-semibold">Available Cash</span>
                    <Wallet className="w-4 h-4 text-emerald-400" />
                  </div>
                  <div className={`text-2xl font-black ${fin.cash < 0 ? 'text-rose-400' : 'text-emerald-400'}`}>{formatINR(fin.cash)}</div>
                  <div className="text-xs text-slate-400 mt-1">
                    FD: {formatCompactINR(fin.bankFD)} • Runway: <span className={fin.emergencyMonths < 3 ? 'text-rose-400 font-semibold' : 'text-emerald-400 font-semibold'}>{fin.emergencyMonths.toFixed(1)} mo</span>
                  </div>
                </div>

                <div className="bg-[#131C31] border border-slate-800 rounded-2xl p-5">
                  <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
                    <span className="uppercase tracking-wider font-semibold">Monthly Cash Flow</span>
                    {fin.monthlyCashFlow >= 0 ? <ArrowUpRight className="w-4 h-4 text-emerald-400" /> : <ArrowDownRight className="w-4 h-4 text-rose-400" />}
                  </div>
                  <div className={`text-2xl font-black ${fin.monthlyCashFlow >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {fin.monthlyCashFlow >= 0 ? '+' : ''}{formatINR(fin.monthlyCashFlow)}
                  </div>
                  <div className="text-xs text-slate-400 mt-1">
                    In: {formatCompactINR(fin.totalMonthlyInflows)} • Out: {formatCompactINR(fin.totalMonthlyOutflows)}
                  </div>
                </div>

                <div className="bg-[#131C31] border border-slate-800 rounded-2xl p-5">
                  <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
                    <span className="uppercase tracking-wider font-semibold">Passive vs Active</span>
                    <TrendingUp className="w-4 h-4 text-cyan-400" />
                  </div>
                  <div className="text-2xl font-black text-cyan-400">{formatINR(fin.passiveIncome)}<span className="text-xs font-normal text-slate-400">/mo</span></div>
                  <div className="text-xs text-slate-400 mt-1">
                    Active Income: {formatINR(fin.activeIncome)}/mo
                  </div>
                </div>
              </div>

              {/* Charts Row */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 bg-[#131C31] border border-slate-800 rounded-2xl p-5">
                  <h3 className="text-sm font-bold text-slate-200 mb-4">Net Worth Growth</h3>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={gameState.history}>
                        <defs>
                          <linearGradient id="nwGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#10B981" stopOpacity={0.35} />
                            <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                        <XAxis dataKey="label" stroke="#64748B" fontSize={11} />
                        <YAxis stroke="#64748B" fontSize={11} tickFormatter={v => formatCompactINR(v)} />
                        <Tooltip
                          contentStyle={{ backgroundColor: '#0F172A', borderColor: '#334155', borderRadius: '12px', fontSize: '12px' }}
                          formatter={(val) => [formatINR(val), 'Net Worth']}
                        />
                        <Area type="monotone" dataKey="netWorth" stroke="#10B981" strokeWidth={2.5} fill="url(#nwGrad)" />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="bg-[#131C31] border border-slate-800 rounded-2xl p-5 flex flex-col">
                  <h3 className="text-sm font-bold text-slate-200 mb-2">Asset Allocation</h3>
                  <div className="h-52 flex-1">
                    {assetAllocationData.length > 0 ? (
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie data={assetAllocationData} dataKey="value" nameKey="name" innerRadius={50} outerRadius={78} paddingAngle={3}>
                            {assetAllocationData.map((entry, i) => <Cell key={i} fill={entry.color} />)}
                          </Pie>
                          <Tooltip
                            contentStyle={{ backgroundColor: '#0F172A', borderColor: '#334155', borderRadius: '10px', fontSize: '12px' }}
                            formatter={(val) => formatINR(val)}
                          />
                        </PieChart>
                      </ResponsiveContainer>
                    ) : (
                      <div className="h-full flex items-center justify-center text-xs text-slate-500">No assets yet</div>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 mt-2 text-xs">
                    {assetAllocationData.map(d => (
                      <div key={d.name} className="flex items-center gap-1.5 text-slate-300">
                        <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: d.color }} />
                        <span className="truncate">{d.name}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Income vs Expenses + BizNation Daily + Active Decision */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="bg-[#131C31] border border-slate-800 rounded-2xl p-5">
                  <h3 className="text-sm font-bold text-slate-200 mb-4">Monthly Income vs Expenses</h3>
                  <div className="h-52">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={gameState.history.slice(-8)}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                        <XAxis dataKey="label" stroke="#64748B" fontSize={11} />
                        <YAxis stroke="#64748B" fontSize={11} tickFormatter={v => formatCompactINR(v)} />
                        <Tooltip
                          contentStyle={{ backgroundColor: '#0F172A', borderColor: '#334155', borderRadius: '10px', fontSize: '12px' }}
                          formatter={(val) => formatINR(val)}
                        />
                        <Bar dataKey="income" name="Inflows" fill="#10B981" radius={[4, 4, 0, 0]} />
                        <Bar dataKey="expenses" name="Outflows" fill="#F43F5E" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="bg-[#131C31] border border-slate-800 rounded-2xl p-5 flex flex-col">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-sm font-bold text-slate-200 flex items-center gap-2">
                      <Newspaper className="w-4 h-4 text-amber-400" /> BIZNATION DAILY
                    </h3>
                    <span className={`text-xs font-bold ${currentCycleObj.color}`}>{currentCycleObj.label}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 mb-3 text-xs">
                    <div className="bg-[#090E1A] p-2.5 rounded-xl border border-slate-800">
                      <div className="text-slate-400">Inflation</div>
                      <div className="font-bold text-amber-400">{gameState.economy.inflation}%</div>
                    </div>
                    <div className="bg-[#090E1A] p-2.5 rounded-xl border border-slate-800">
                      <div className="text-slate-400">Repo Rate</div>
                      <div className="font-bold text-cyan-400">{gameState.economy.repoRate}%</div>
                    </div>
                  </div>
                  <div className="space-y-2 overflow-y-auto max-h-36 pr-1">
                    {gameState.economy.news.map(n => (
                      <div key={n.id} className="text-xs bg-[#090E1A] p-2.5 rounded-lg border border-slate-800/80">
                        <span className="text-[10px] font-bold text-emerald-400 mr-1.5">[{n.tag}]</span>
                        <span className="text-slate-300">{n.text}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-[#131C31] border border-amber-500/30 rounded-2xl p-5 flex flex-col justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-amber-400 flex items-center gap-2 mb-2">
                      <Target className="w-4 h-4" /> Strategic Action Center
                    </h3>
                    {activeScenario ? (
                      <div className="space-y-3">
                        <div className="text-sm font-bold text-slate-100">{activeScenario.title}</div>
                        <p className="text-xs text-slate-300 leading-relaxed">{activeScenario.prompt}</p>
                        <button
                          onClick={() => setActiveTab('missions')}
                          className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition"
                        >
                          Make Strategic Decision →
                        </button>
                      </div>
                    ) : (
                      <p className="text-xs text-slate-400">
                        All current strategic scenarios resolved. Grow your net worth to unlock executive-level dilemmas!
                      </p>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-2 pt-4 mt-4 border-t border-slate-800">
                    <button onClick={() => setActiveTab('career')} className="py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold">Earn Income</button>
                    <button onClick={() => setActiveTab('businesses')} className="py-2 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 text-xs font-semibold">Start Business</button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ================================================================ */}
          {/* MODULE 2: CAREER, SKILLS & SIDE HUSTLES                          */}
          {/* ================================================================ */}
          {activeTab === 'career' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Skills Panel */}
                <div className="bg-[#131C31] border border-slate-800 rounded-2xl p-5 space-y-4">
                  <h2 className="text-base font-bold flex items-center gap-2">
                    <GraduationCap className="w-5 h-5 text-amber-400" /> Skills & Courses
                  </h2>
                  <div className="space-y-2.5">
                    {Object.entries(gameState.skills).map(([k, v]) => (
                      <div key={k}>
                        <div className="flex justify-between text-xs mb-1">
                          <span className="capitalize text-slate-300 font-medium">{k}</span>
                          <span className="font-bold text-emerald-400">{v}/100</span>
                        </div>
                        <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
                          <div className="h-full bg-gradient-to-r from-emerald-500 to-cyan-400" style={{ width: `${v}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="space-y-2 pt-2 border-t border-slate-800">
                    {SKILL_COURSES.map(c => (
                      <div key={c.id} className="p-3 rounded-xl bg-[#090E1A] border border-slate-800 flex items-center justify-between gap-2">
                        <div>
                          <div className="text-xs font-bold text-slate-200">{c.name}</div>
                          <div className="text-[11px] text-slate-400">+{c.gain} {c.skill} • {formatINR(c.cost)}</div>
                        </div>
                        <button
                          onClick={() => handleBuyCourse(c)}
                          className="px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 text-xs font-bold shrink-0"
                        >
                          Enroll
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Careers List */}
                <div className="lg:col-span-2 space-y-6">
                  <div className="bg-[#131C31] border border-slate-800 rounded-2xl p-5">
                    <h2 className="text-base font-bold mb-4 flex items-center gap-2">
                      <Briefcase className="w-5 h-5 text-emerald-400" /> Career Paths
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {CAREERS.map(job => {
                        const isCurrent = gameState.career.id === job.id;
                        return (
                          <div key={job.id} className={`p-4 rounded-xl border ${isCurrent ? 'bg-emerald-500/10 border-emerald-500/40' : 'bg-[#090E1A] border-slate-800'}`}>
                            <div className="flex justify-between items-start mb-1">
                              <div className="font-bold text-sm text-slate-100">
                                {isCurrent && gameState.career.promoted ? job.promoTitle : job.title}
                              </div>
                              <span className="text-xs font-bold text-emerald-400">
                                {formatINR(isCurrent && gameState.career.promoted ? job.promoSalary : job.salary)}/mo
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-400 mb-3">
                              {job.skillReq ? `Requires ${job.skillReq} ${job.skillMin}+` : 'Entry Level'} • {job.hours}h/day
                            </div>
                            {isCurrent ? (
                              <div className="flex items-center justify-between">
                                <span className="text-xs text-emerald-300 font-semibold">Exp: {gameState.career.expMonths} mo</span>
                                {!gameState.career.promoted && (
                                  <button
                                    onClick={() => handlePromoteJob(job)}
                                    className="px-3 py-1 rounded-lg bg-amber-500 text-slate-950 text-xs font-bold"
                                  >
                                    Promote ({job.promoExp}m)
                                  </button>
                                )}
                              </div>
                            ) : (
                              <button
                                onClick={() => handleApplyJob(job)}
                                className="w-full py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200"
                              >
                                Apply for Role
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Side Hustles */}
                  <div className="bg-[#131C31] border border-slate-800 rounded-2xl p-5">
                    <h2 className="text-base font-bold mb-4 flex items-center gap-2">
                      <Flame className="w-5 h-5 text-amber-400" /> Side Hustles (Run Alongside Your Job)
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                      {SIDE_HUSTLES.map(sh => {
                        const active = gameState.sideHustles.includes(sh.id);
                        return (
                          <div key={sh.id} className={`p-3.5 rounded-xl border ${active ? 'bg-amber-500/10 border-amber-500/40' : 'bg-[#090E1A] border-slate-800'}`}>
                            <div className="font-bold text-xs text-slate-100">{sh.name}</div>
                            <div className="text-xs font-bold text-emerald-400 mt-1">+{formatINR(sh.monthlyIncome)}/mo</div>
                            <div className="text-[11px] text-slate-400 mt-0.5 mb-3">
                              Setup: {formatINR(sh.setupCost)} {sh.skillReq ? `• ${sh.skillReq} ${sh.skillMin}+` : ''}
                            </div>
                            <button
                              disabled={active}
                              onClick={() => handleStartSideHustle(sh)}
                              className={`w-full py-1.5 rounded-lg text-xs font-bold ${
                                active ? 'bg-emerald-500/20 text-emerald-400 cursor-default' : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                              }`}
                            >
                              {active ? 'Active ✓' : 'Start Hustle'}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ================================================================ */}
          {/* MODULE 3: BUSINESSES (STARTUP & MANAGEMENT)                      */}
          {/* ================================================================ */}
          {activeTab === 'businesses' && (
            <div className="space-y-6">
              {/* Owned Businesses */}
              <div className="bg-[#131C31] border border-slate-800 rounded-2xl p-5">
                <h2 className="text-base font-bold mb-4 flex items-center justify-between">
                  <span>My Operating Businesses ({gameState.businesses.length})</span>
                  <span className="text-xs font-semibold text-emerald-400">Total Valuation: {formatINR(fin.businessValuation)}</span>
                </h2>
                {gameState.businesses.length === 0 ? (
                  <p className="text-sm text-slate-400">You don't own any businesses yet. Launch one from the Startup Marketplace below!</p>
                ) : (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {gameState.businesses.map(biz => {
                      const pnl = calculateBusinessPnL(biz, gameState);
                      const dist = CITY_DISTRICTS.find(d => d.id === biz.districtId);
                      return (
                        <div key={biz.id} className="p-4 rounded-xl bg-[#090E1A] border border-slate-800 space-y-3">
                          <div className="flex justify-between items-start">
                            <div>
                              <div className="font-bold text-base text-slate-100">{biz.name} <span className="text-xs text-amber-400">({biz.branches} Branch{biz.branches > 1 ? 'es' : ''})</span></div>
                              <div className="text-xs text-slate-400">{dist?.name} • Valuation: <span className="text-cyan-400 font-semibold">{formatINR(pnl.valuation)}</span></div>
                            </div>
                            <div className={`text-right font-black text-sm ${pnl.netProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                              {pnl.netProfit >= 0 ? '+' : ''}{formatINR(pnl.netProfit)}/mo
                              <div className="text-[10px] font-normal text-slate-400">Rev: {formatCompactINR(pnl.grossRevenue)}</div>
                            </div>
                          </div>

                          <div className="grid grid-cols-3 gap-2 text-[11px] bg-[#131C31] p-2.5 rounded-lg">
                            <div><span className="text-slate-400">Rent:</span> {formatCompactINR(pnl.rent)}</div>
                            <div><span className="text-slate-400">COGS:</span> {formatCompactINR(pnl.cogs)}</div>
                            <div><span className="text-slate-400">Staff:</span> {formatCompactINR(pnl.empSalaries)}</div>
                            <div><span className="text-slate-400">Mktg:</span> {formatCompactINR(pnl.marketing)}</div>
                            <div><span className="text-slate-400">Maint:</span> {formatCompactINR(pnl.maintenance)}</div>
                            <div><span className="text-slate-400">Tax:</span> {formatCompactINR(pnl.tax)}</div>
                          </div>

                          <div className="grid grid-cols-3 gap-2 text-xs">
                            <div>
                              <label className="text-[10px] text-slate-400 block mb-1">Pricing</label>
                              <select
                                value={biz.pricing}
                                onChange={(e) => handleUpdateBiz(biz.id, { pricing: e.target.value })}
                                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs"
                              >
                                <option value="budget">Budget</option>
                                <option value="standard">Standard</option>
                                <option value="premium">Premium</option>
                              </select>
                            </div>
                            <div>
                              <label className="text-[10px] text-slate-400 block mb-1">Quality ({biz.quality}/5)</label>
                              <input
                                type="range" min="1" max="5" value={biz.quality}
                                onChange={(e) => handleUpdateBiz(biz.id, { quality: Number(e.target.value) })}
                                className="w-full accent-emerald-500"
                              />
                            </div>
                            <div>
                              <label className="text-[10px] text-slate-400 block mb-1">Mktg/Br: {formatCompactINR(biz.marketingBudget)}</label>
                              <input
                                type="range" min="0" max={Math.round(biz.baseRevenue * 0.25)} step="1000" value={biz.marketingBudget}
                                onChange={(e) => handleUpdateBiz(biz.id, { marketingBudget: Number(e.target.value) })}
                                className="w-full accent-amber-500"
                              />
                            </div>
                          </div>

                          <div className="flex gap-2 pt-1">
                            <button
                              onClick={() => handleExpandBranch(biz)}
                              className="flex-1 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 text-xs font-bold"
                            >
                              + Branch ({formatCompactINR(biz.startupCost * 0.85)})
                            </button>
                            <button
                              onClick={() => handleSellBusiness(biz)}
                              className="px-3 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-400 text-xs font-bold"
                            >
                              Sell ({formatCompactINR(pnl.valuation)})
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Startup Marketplace */}
              <div className="bg-[#131C31] border border-slate-800 rounded-2xl p-5">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                  <h2 className="text-base font-bold">Business Startup Marketplace</h2>
                  <div className="flex gap-2">
                    {['Small', 'Digital', 'Large'].map(cat => (
                      <button
                        key={cat}
                        onClick={() => setBizCategoryFilter(cat)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                          bizCategoryFilter === cat ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {BUSINESS_CATALOG.filter(b => b.category === bizCategoryFilter).map(b => (
                    <div key={b.id} className="p-4 rounded-xl bg-[#090E1A] border border-slate-800 flex flex-col justify-between">
                      <div>
                        <div className="font-bold text-sm text-slate-100">{b.name}</div>
                        <div className="text-xs text-amber-400 font-bold mt-1">Startup: {formatINR(b.startupCost)}</div>
                        <div className="text-[11px] text-slate-400 mt-2 space-y-0.5">
                          <div>Est. Base Rev: {formatCompactINR(b.baseRevenue)}/mo</div>
                          <div>Base Rent: {formatCompactINR(b.baseRent)}/mo</div>
                          <div>Ideal Zone: <span className="capitalize text-slate-200">{b.idealZone.replace('_', ' ')}</span></div>
                        </div>
                      </div>
                      <button
                        onClick={() => { setLaunchModalBiz(b); setLaunchDistrict(b.idealZone); }}
                        className="mt-4 w-full py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition"
                      >
                        Configure & Launch
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Launch Business Modal */}
              {launchModalBiz && (
                <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
                  <div className="bg-[#131C31] border border-slate-700 rounded-2xl p-6 max-w-md w-full space-y-4">
                    <div className="flex justify-between items-center">
                      <h3 className="text-lg font-bold">Launch {launchModalBiz.name}</h3>
                      <button onClick={() => setLaunchModalBiz(null)} className="text-slate-400"><X className="w-5 h-5" /></button>
                    </div>
                    <div className="text-sm text-slate-300">
                      Startup Capital Required: <span className="font-bold text-amber-400">{formatINR(launchModalBiz.startupCost)}</span>
                    </div>
                    <div>
                      <label className="text-xs text-slate-400 block mb-1.5">Select City District</label>
                      <select
                        value={launchDistrict}
                        onChange={(e) => setLaunchDistrict(e.target.value)}
                        className="w-full bg-[#090E1A] border border-slate-700 rounded-xl px-3 py-2.5 text-sm"
                      >
                        {CITY_DISTRICTS.map(d => (
                          <option key={d.id} value={d.id}>
                            {d.name} (Rent {d.rentMult}x | Demand {d.demandMult}x)
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="flex gap-2 pt-2">
                      <button onClick={() => setLaunchModalBiz(null)} className="flex-1 py-2.5 rounded-xl bg-slate-800 text-sm font-bold">Cancel</button>
                      <button onClick={handleLaunchBusiness} className="flex-1 py-2.5 rounded-xl bg-emerald-500 text-slate-950 text-sm font-bold">Confirm Launch</button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ================================================================ */}
          {/* MODULE 4: REAL ESTATE                                            */}
          {/* ================================================================ */}
          {activeTab === 'realestate' && (
            <div className="space-y-6">
              <div className="bg-[#131C31] border border-slate-800 rounded-2xl p-5">
                <h2 className="text-base font-bold mb-4 flex justify-between">
                  <span>My Properties ({gameState.properties.length})</span>
                  <span className="text-xs text-emerald-400">Net Rent: {formatINR(fin.rentalNetIncome)}/mo</span>
                </h2>
                {gameState.properties.length === 0 ? (
                  <p className="text-sm text-slate-400">No properties owned yet. Acquire residential, commercial, or land assets below.</p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {gameState.properties.map(p => {
                      const netRent = (p.isRented ? Math.round(p.monthlyRent * (p.occupancy / 100)) : 0) - p.maintenance - p.tax;
                      const yieldPct = ((p.monthlyRent * 12) / p.purchasePrice) * 100;
                      const apprPct = ((p.currentValue - p.purchasePrice) / p.purchasePrice) * 100;
                      return (
                        <div key={p.uid} className="p-4 rounded-xl bg-[#090E1A] border border-slate-800 space-y-3">
                          <div className="flex justify-between">
                            <div>
                              <div className="font-bold text-sm text-slate-100">{p.name}</div>
                              <div className="text-xs text-slate-400">{p.category} • Occupancy: {p.occupancy}%</div>
                            </div>
                            <div className="text-right">
                              <div className="font-bold text-sm text-amber-400">{formatINR(p.currentValue)}</div>
                              <div className={`text-[11px] font-semibold ${apprPct >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                                {apprPct >= 0 ? '+' : ''}{apprPct.toFixed(1)}% Value
                              </div>
                            </div>
                          </div>
                          <div className="grid grid-cols-3 gap-2 text-[11px] bg-[#131C31] p-2.5 rounded-lg">
                            <div>Rent: <span className="text-emerald-400 font-bold">{formatCompactINR(p.monthlyRent)}</span></div>
                            <div>Yield: <span className="text-cyan-400 font-bold">{yieldPct.toFixed(1)}%</span></div>
                            <div>Net CF: <span className={netRent >= 0 ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>{formatCompactINR(netRent)}</span></div>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {p.monthlyRent > 0 && (
                              <button
                                onClick={() => transact(prev => ({
                                  ...prev,
                                  properties: prev.properties.map(x => x.uid === p.uid ? { ...x, isRented: !x.isRented, occupancy: !x.isRented ? 95 : 0 } : x)
                                }))}
                                className="px-3 py-1.5 rounded-lg bg-slate-800 text-xs font-semibold"
                              >
                                {p.isRented ? 'Evict Tenant' : 'Rent Out'}
                              </button>
                            )}
                            {!p.renovated && p.category !== 'Land' && (
                              <button onClick={() => handleRenovateProperty(p)} className="px-3 py-1.5 rounded-lg bg-cyan-500/15 text-cyan-400 text-xs font-bold">
                                Renovate ({formatCompactINR(p.purchasePrice * 0.12)})
                              </button>
                            )}
                            {p.category === 'Land' && !p.constructed && p.buildCost && (
                              <button onClick={() => handleConstructOnLand(p)} className="px-3 py-1.5 rounded-lg bg-amber-500/20 text-amber-300 text-xs font-bold">
                                Build ({formatCompactINR(p.buildCost)})
                              </button>
                            )}
                            <button onClick={() => handleSellProperty(p)} className="ml-auto px-3 py-1.5 rounded-lg bg-rose-500/15 text-rose-400 text-xs font-bold">
                              Sell
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="bg-[#131C31] border border-slate-800 rounded-2xl p-5">
                <h2 className="text-base font-bold mb-4">Property Listings</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {PROPERTY_CATALOG.map(p => (
                    <div key={p.id} className="p-4 rounded-xl bg-[#090E1A] border border-slate-800 flex flex-col justify-between space-y-3">
                      <div>
                        <div className="flex justify-between items-start">
                          <span className="font-bold text-sm">{p.name}</span>
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-300">{p.category}</span>
                        </div>
                        <div className="text-base font-black text-amber-400 mt-1">{formatINR(p.price)}</div>
                        <div className="text-xs text-slate-400 mt-1">
                          Rent: {formatINR(p.baseRent)}/mo • Maint+Tax: {formatINR(p.maint + p.tax)}/mo
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <button onClick={() => handleBuyProperty(p, false)} className="flex-1 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs">
                          Buy Cash
                        </button>
                        <button onClick={() => handleBuyProperty(p, true)} className="flex-1 py-2 rounded-lg bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-500/40 text-indigo-300 font-bold text-xs">
                          20% Down ({formatCompactINR(p.price * 0.2)})
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ================================================================ */}
          {/* MODULE 5: SIMULATED INVESTMENT MARKET                            */}
          {/* ================================================================ */}
          {activeTab === 'investments' && (
            <div className="space-y-6">
              <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-3 text-xs text-amber-200 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                Simulated Educational Market: All companies and prices are fictional and react to in-game economic cycles. Not real financial advice.
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {gameState.market.map(asset => {
                  const holding = gameState.portfolio[asset.id] || { qty: 0, avgPrice: 0 };
                  const val = holding.qty * asset.price;
                  const pnl = val - (holding.qty * holding.avgPrice);
                  const roi = holding.qty > 0 ? (pnl / (holding.qty * holding.avgPrice)) * 100 : 0;
                  const prevPrice = asset.history[asset.history.length - 2] || asset.price;
                  const chg = ((asset.price - prevPrice) / prevPrice) * 100;

                  return (
                    <div key={asset.id} className="bg-[#131C31] border border-slate-800 rounded-2xl p-4 space-y-3">
                      <div className="flex justify-between items-start">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-black text-sm text-slate-100">{asset.symbol}</span>
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-300">{asset.type}</span>
                          </div>
                          <div className="text-xs text-slate-400">{asset.name}</div>
                        </div>
                        <div className="text-right">
                          <div className="font-black text-base text-slate-100">{formatINR(asset.price)}</div>
                          <div className={`text-xs font-bold ${chg >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                            {chg >= 0 ? '+' : ''}{chg.toFixed(1)}%
                          </div>
                        </div>
                      </div>

                      <div className="h-14">
                        <ResponsiveContainer width="100%" height="100%">
                          <LineChart data={asset.history.map((p, i) => ({ i, p }))}>
                            <Line type="monotone" dataKey="p" stroke={chg >= 0 ? '#10B981' : '#F43F5E'} strokeWidth={2} dot={false} />
                          </LineChart>
                        </ResponsiveContainer>
                      </div>

                      <div className="flex justify-between text-[11px] text-slate-400 bg-[#090E1A] p-2 rounded-lg">
                        <span>Owned: <strong className="text-slate-200">{holding.qty}</strong> ({formatCompactINR(val)})</span>
                        <span className={pnl >= 0 ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>
                          {holding.qty > 0 ? `${pnl >= 0 ? '+' : ''}${roi.toFixed(1)}%` : `Risk: ${asset.risk}`}
                        </span>
                      </div>

                      <div className="flex gap-1.5">
                        <button onClick={() => handleTradeInvestment(asset, 1, 'BUY')} className="flex-1 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-400 text-xs font-bold">Buy 1</button>
                        <button onClick={() => handleTradeInvestment(asset, 10, 'BUY')} className="flex-1 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold">Buy 10</button>
                        <button onClick={() => handleTradeInvestment(asset, 1, 'SELL')} disabled={holding.qty < 1} className="flex-1 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 disabled:opacity-30 text-rose-400 text-xs font-bold">Sell 1</button>
                        <button onClick={() => handleTradeInvestment(asset, holding.qty, 'SELL')} disabled={holding.qty < 1} className="px-2.5 py-1.5 rounded-lg bg-slate-800 disabled:opacity-30 text-slate-300 text-xs font-bold">All</button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ================================================================ */}
          {/* MODULE 6: PHYSICAL ASSETS MARKETPLACE                            */}
          {/* ================================================================ */}
          {activeTab === 'marketplace' && (
            <div className="space-y-6">
              {gameState.physicalAssets.length > 0 && (
                <div className="bg-[#131C31] border border-slate-800 rounded-2xl p-5">
                  <h2 className="text-base font-bold mb-3">Owned Physical Items ({gameState.physicalAssets.length})</h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {gameState.physicalAssets.map(a => (
                      <div key={a.uid} className="p-3.5 rounded-xl bg-[#090E1A] border border-slate-800 flex items-center justify-between">
                        <div>
                          <div className="font-bold text-xs">{a.name}</div>
                          <div className="text-[11px] text-slate-400">
                            Resale: {formatINR(a.currentValue)} • Cost: {formatINR(a.monthlyCost)}/mo
                          </div>
                        </div>
                        <button onClick={() => handleSellPhysical(a)} className="px-3 py-1 rounded-lg bg-rose-500/15 text-rose-400 text-xs font-bold">Sell</button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="bg-[#131C31] border border-slate-800 rounded-2xl p-5">
                <h2 className="text-base font-bold mb-1">Assets vs Liabilities Marketplace</h2>
                <p className="text-xs text-slate-400 mb-4">Learn the difference: Productive Assets put money in your pocket; Lifestyle Liabilities drain cash every month.</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {PHYSICAL_MARKETPLACE.map(item => (
                    <div key={item.id} className="p-4 rounded-xl bg-[#090E1A] border border-slate-800 flex flex-col justify-between space-y-3">
                      <div>
                        <div className="flex justify-between items-start gap-2">
                          <span className="font-bold text-sm">{item.name}</span>
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                            item.isProductive ? 'bg-emerald-500/20 text-emerald-400' : 'bg-rose-500/20 text-rose-400'
                          }`}>
                            {item.isProductive ? 'Productive Asset' : 'Lifestyle Liability'}
                          </span>
                        </div>
                        <div className="text-base font-black text-amber-400 mt-1">{formatINR(item.price)}</div>
                        <p className="text-xs text-slate-400 mt-1">{item.desc}</p>
                        <div className="text-[11px] text-slate-300 mt-2 flex justify-between">
                          <span>Upkeep: {formatINR(item.monthlyCost)}/mo</span>
                          {item.incomeBoost > 0 && <span className="text-emerald-400 font-bold">+{formatINR(item.incomeBoost)}/mo</span>}
                        </div>
                      </div>
                      <button onClick={() => handleBuyPhysical(item)} className="w-full py-2 rounded-lg bg-slate-800 hover:bg-emerald-500 hover:text-slate-950 font-bold text-xs transition">
                        Purchase
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ================================================================ */}
          {/* MODULE 7: BANKING & LOANS                                        */}
          {/* ================================================================ */}
          {activeTab === 'banking' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Fixed Deposit & Credit Score */}
              <div className="space-y-6">
                <div className="bg-[#131C31] border border-slate-800 rounded-2xl p-5 space-y-4">
                  <div className="flex justify-between items-center">
                    <h2 className="text-base font-bold">High-Yield Fixed Deposit (7% p.a.)</h2>
                    <span className="text-lg font-black text-cyan-400">{formatINR(gameState.bankFD)}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button onClick={() => handleFD(10000, 'DEPOSIT')} className="py-2 rounded-xl bg-emerald-500/15 text-emerald-400 text-xs font-bold">Deposit ₹10K</button>
                    <button onClick={() => handleFD(100000, 'DEPOSIT')} className="py-2 rounded-xl bg-emerald-500/15 text-emerald-400 text-xs font-bold">Deposit ₹1L</button>
                    <button onClick={() => handleFD(10000, 'WITHDRAW')} className="py-2 rounded-xl bg-slate-800 text-slate-200 text-xs font-bold">Withdraw ₹10K</button>
                    <button onClick={() => handleFD(gameState.bankFD, 'WITHDRAW')} className="py-2 rounded-xl bg-slate-800 text-slate-200 text-xs font-bold">Withdraw All</button>
                  </div>
                </div>

                <div className="bg-[#131C31] border border-slate-800 rounded-2xl p-5 space-y-3">
                  <h2 className="text-base font-bold">Active Loans ({gameState.loans.length})</h2>
                  {gameState.loans.length === 0 ? (
                    <p className="text-xs text-slate-400">You are completely debt-free!</p>
                  ) : (
                    gameState.loans.map(l => (
                      <div key={l.id} className="p-3.5 rounded-xl bg-[#090E1A] border border-slate-800 space-y-2">
                        <div className="flex justify-between text-sm font-bold">
                          <span>{l.name}</span>
                          <span className="text-rose-400">{formatINR(l.remainingPrincipal)}</span>
                        </div>
                        <div className="text-xs text-slate-400 flex justify-between">
                          <span>EMI: {formatINR(l.emi)}/mo ({l.rate}%)</span>
                          <span>{l.monthsLeft} mo left</span>
                        </div>
                        <div className="flex gap-2">
                          <button onClick={() => handleRepayLoan(l, false)} className="flex-1 py-1.5 rounded-lg bg-slate-800 text-xs font-bold">Prepay 25%</button>
                          <button onClick={() => handleRepayLoan(l, true)} className="flex-1 py-1.5 rounded-lg bg-emerald-500 text-slate-950 text-xs font-bold">Pay Off Full</button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Loan Desk */}
              <div className="bg-[#131C31] border border-slate-800 rounded-2xl p-5 space-y-4">
                <div className="flex justify-between items-center">
                  <h2 className="text-base font-bold">Loan Approval Desk</h2>
                  <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-slate-800 text-emerald-400">
                    Credit Score: {gameState.creditScore}
                  </span>
                </div>
                <div className="space-y-3">
                  {LOAN_TYPES.map(lt => (
                    <div key={lt.id} className="p-4 rounded-xl bg-[#090E1A] border border-slate-800 space-y-2">
                      <div className="flex justify-between font-bold text-sm">
                        <span>{lt.name}</span>
                        <span className="text-amber-400">{lt.rate}% p.a.</span>
                      </div>
                      <p className="text-xs text-slate-400">{lt.desc} (Min Score: {lt.minScore})</p>
                      <div className="flex gap-2 pt-1">
                        {[50000, 200000, 1000000].map(amt => (
                          <button
                            key={amt}
                            onClick={() => handleTakeLoan(lt, amt, Math.min(36, lt.maxTenure))}
                            className="flex-1 py-1.5 rounded-lg bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-300 text-xs font-bold"
                          >
                            Borrow {formatCompactINR(amt)}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ================================================================ */}
          {/* MODULE 8: EMPLOYEES & HR                                         */}
          {/* ================================================================ */}
          {activeTab === 'employees' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-[#131C31] border border-slate-800 rounded-2xl p-5 space-y-3">
                <h2 className="text-base font-bold">My Team ({gameState.employees.length})</h2>
                {gameState.employees.length === 0 ? (
                  <p className="text-xs text-slate-400">No employees hired yet. Hire specialists to scale your businesses.</p>
                ) : (
                  gameState.employees.map(emp => (
                    <div key={emp.uid} className="p-3.5 rounded-xl bg-[#090E1A] border border-slate-800 space-y-2">
                      <div className="flex justify-between text-sm font-bold">
                        <span>{emp.name} <span className="text-xs text-amber-400">Lvl {emp.trainingLevel}</span></span>
                        <span className="text-rose-400">{formatINR(emp.salary)}/mo</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <select
                          value={emp.businessId || ''}
                          onChange={(e) => transact(prev => ({
                            ...prev,
                            employees: prev.employees.map(x => x.uid === emp.uid ? { ...x, businessId: e.target.value || null } : x)
                          }))}
                          className="flex-1 bg-slate-900 border border-slate-700 rounded-lg px-2 py-1 text-xs"
                        >
                          <option value="">Unassigned</option>
                          {gameState.businesses.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                        </select>
                        <button onClick={() => handleTrainEmployee(emp)} className="px-2.5 py-1 rounded-lg bg-cyan-500/20 text-cyan-400 text-xs font-bold">Train (₹15K)</button>
                        <button
                          onClick={() => transact(prev => ({ ...prev, employees: prev.employees.filter(x => x.uid !== emp.uid) }), `Fired ${emp.name}`, 'info')}
                          className="px-2.5 py-1 rounded-lg bg-rose-500/20 text-rose-400 text-xs font-bold"
                        >
                          Fire
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="bg-[#131C31] border border-slate-800 rounded-2xl p-5 space-y-3">
                <h2 className="text-base font-bold">Recruitment Marketplace</h2>
                {EMPLOYEE_ROLES.map(r => (
                  <div key={r.id} className="p-3.5 rounded-xl bg-[#090E1A] border border-slate-800 flex items-center justify-between gap-3">
                    <div>
                      <div className="font-bold text-sm">{r.role}</div>
                      <div className="text-xs text-slate-400">{r.desc}</div>
                      <div className="text-xs text-amber-400 font-semibold mt-0.5">Salary: {formatINR(r.salary)}/mo</div>
                    </div>
                    <button onClick={() => handleHireEmployee(r)} className="px-3.5 py-2 rounded-lg bg-emerald-500 text-slate-950 font-bold text-xs shrink-0">
                      Hire
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ================================================================ */}
          {/* MODULE 9: INTERACTIVE 2D CITY MAP                                */}
          {/* ================================================================ */}
          {activeTab === 'city' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                {CITY_DISTRICTS.map(d => {
                  const bizCount = gameState.businesses.filter(b => b.districtId === d.id).length;
                  const propCount = gameState.properties.filter(p => p.district === d.id).length;
                  const selected = selectedDistrictId === d.id;
                  return (
                    <button
                      key={d.id}
                      onClick={() => setSelectedDistrictId(d.id)}
                      className={`text-left p-5 rounded-2xl border transition-all flex flex-col justify-between min-h-[150px] ${
                        selected ? 'bg-[#1A2642] border-amber-400 ring-1 ring-amber-400/50' : 'bg-[#131C31] border-slate-800 hover:border-slate-600'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <span className="w-3 h-3 rounded-full" style={{ backgroundColor: d.color }} />
                          <span className="text-[10px] uppercase tracking-wider font-bold text-slate-400">{d.zone}</span>
                        </div>
                        <div className="font-bold text-sm text-slate-100">{d.name}</div>
                      </div>
                      <div className="pt-3 border-t border-slate-800/80 flex justify-between text-xs">
                        <span className="text-emerald-400 font-semibold">{bizCount} Biz</span>
                        <span className="text-amber-400 font-semibold">{propCount} Prop</span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {(() => {
                const dist = CITY_DISTRICTS.find(d => d.id === selectedDistrictId) || CITY_DISTRICTS[0];
                return (
                  <div className="bg-[#131C31] border border-slate-800 rounded-2xl p-5 space-y-4">
                    <div>
                      <span className="text-xs font-bold uppercase tracking-wider text-amber-400">{dist.zone} Zone</span>
                      <h3 className="text-xl font-black text-slate-100 mt-1">{dist.name}</h3>
                      <p className="text-xs text-slate-400 mt-2 leading-relaxed">{dist.desc}</p>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div className="bg-[#090E1A] p-3 rounded-xl border border-slate-800">
                        <div className="text-slate-400">Rent Multiplier</div>
                        <div className="font-bold text-slate-100">{dist.rentMult}x</div>
                      </div>
                      <div className="bg-[#090E1A] p-3 rounded-xl border border-slate-800">
                        <div className="text-slate-400">Customer Demand</div>
                        <div className="font-bold text-emerald-400">{dist.demandMult}x</div>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <button onClick={() => setActiveTab('businesses')} className="flex-1 py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs">
                        Open Business
                      </button>
                      <button onClick={() => setActiveTab('realestate')} className="flex-1 py-2.5 rounded-xl bg-slate-800 text-slate-200 font-bold text-xs">
                        Buy Property
                      </button>
                    </div>
                  </div>
                );
              })()}
            </div>
          )}

          {/* ================================================================ */}
          {/* MODULE 10: MISSIONS, LEVELS & DECISION CENTER                    */}
          {/* ================================================================ */}
          {activeTab === 'missions' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Strategic Decision Scenarios */}
              <div className="space-y-4">
                <div className="bg-[#131C31] border border-amber-500/40 rounded-2xl p-5 space-y-4">
                  <h2 className="text-base font-bold text-amber-400 flex items-center gap-2">
                    <Target className="w-5 h-5" /> Financial Decision Center
                  </h2>
                  {activeScenario ? (
                    <div className="space-y-3">
                      <div className="font-bold text-lg">{activeScenario.title}</div>
                      <p className="text-sm text-slate-300">{activeScenario.prompt}</p>
                      <div className="space-y-2 pt-2">
                        {activeScenario.options.map((opt, idx) => (
                          <button
                            key={idx}
                            onClick={() => handleDecisionChoice(activeScenario, opt)}
                            className="w-full text-left p-3.5 rounded-xl bg-[#090E1A] hover:bg-slate-800 border border-slate-700 hover:border-amber-400 text-xs sm:text-sm font-medium transition"
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <p className="text-sm text-slate-400">No pending decision right now. Advance months or grow your net worth to unlock the next scenario.</p>
                  )}
                </div>

                {gameState.lastDecisionDebrief && (
                  <div className="bg-[#131C31] border border-emerald-500/30 rounded-2xl p-5 space-y-2 text-xs">
                    <div className="text-emerald-400 font-bold uppercase tracking-wider">Last Decision Debrief: {gameState.lastDecisionDebrief.verdict}</div>
                    <div className="text-slate-200 font-semibold">{gameState.lastDecisionDebrief.choice}</div>
                    <div><strong className="text-slate-400">Immediate:</strong> {gameState.lastDecisionDebrief.immediate}</div>
                    <div><strong className="text-slate-400">Long-Term:</strong> {gameState.lastDecisionDebrief.longTerm}</div>
                    <div className="p-2.5 rounded-lg bg-emerald-500/10 text-emerald-300 mt-2">
                      <strong>Lesson:</strong> {gameState.lastDecisionDebrief.lesson}
                    </div>
                  </div>
                )}
              </div>

              {/* Missions & Levels */}
              <div className="bg-[#131C31] border border-slate-800 rounded-2xl p-5 space-y-4">
                <h2 className="text-base font-bold">Milestones & Missions ({gameState.completedMissions.length}/{MISSIONS_LIST.length})</h2>
                <div className="space-y-2.5">
                  {MISSIONS_LIST.map(m => {
                    const done = gameState.completedMissions.includes(m.id);
                    return (
                      <div key={m.id} className={`p-3 rounded-xl border flex items-center justify-between ${done ? 'bg-emerald-500/10 border-emerald-500/30' : 'bg-[#090E1A] border-slate-800'}`}>
                        <div>
                          <div className="font-bold text-xs text-slate-100">{m.title}</div>
                          <div className="text-[11px] text-slate-400">{m.desc}</div>
                        </div>
                        <span className={`text-xs font-bold ${done ? 'text-emerald-400' : 'text-amber-400'}`}>
                          {done ? 'Completed ✓' : `+${m.xp} XP`}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* ================================================================ */}
          {/* MODULE 11: AI FINANCIAL ADVISOR & LEARNING CENTER                */}
          {/* ================================================================ */}
          {activeTab === 'advisor' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* AI Chat */}
              <div className="lg:col-span-2 bg-[#131C31] border border-slate-800 rounded-2xl p-5 flex flex-col h-[540px]">
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-base font-bold flex items-center gap-2 text-emerald-400">
                    <Sparkles className="w-5 h-5" /> AI Financial Strategist
                  </h2>
                  <button
                    onClick={() => askAIAdvisor('Perform a full Financial Health Audit of my current empire and suggest my best next 2 moves.')}
                    className="px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 text-xs font-bold"
                  >
                    Run Live Audit
                  </button>
                </div>
                <div className="flex-1 overflow-y-auto space-y-3 pr-1 mb-3">
                  {advisorMessages.map((m, i) => (
                    <div key={i} className={`p-3.5 rounded-xl text-xs leading-relaxed whitespace-pre-line ${
                      m.role === 'user' ? 'bg-indigo-500/20 border border-indigo-500/30 ml-8 text-slate-100' : 'bg-[#090E1A] border border-slate-800 mr-8 text-slate-200'
                    }`}>
                      {m.text}
                    </div>
                  ))}
                  {advisorLoading && <div className="text-xs text-slate-400 animate-pulse">Analyzing your balance sheet...</div>}
                </div>
                <div className="flex gap-2">
                  <input
                    value={advisorPrompt}
                    onChange={(e) => setAdvisorPrompt(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && askAIAdvisor()}
                    placeholder="Ask about loans, real estate, cash flow, or expansion..."
                    className="flex-1 bg-[#090E1A] border border-slate-700 rounded-xl px-3.5 py-2.5 text-xs focus:outline-none focus:border-emerald-500"
                  />
                  <button onClick={() => askAIAdvisor()} disabled={advisorLoading} className="px-4 py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs flex items-center gap-1">
                    <Send className="w-3.5 h-3.5" /> Ask
                  </button>
                </div>
              </div>

              {/* Compound Growth Calculator & Scorecard */}
              <div className="space-y-6">
                <div className="bg-[#131C31] border border-slate-800 rounded-2xl p-5 space-y-3">
                  <h3 className="text-sm font-bold text-amber-400">Live Financial Scorecard</h3>
                  <div className="space-y-2 text-xs">
                    <div className="flex justify-between">
                      <span className="text-slate-400">Emergency Runway</span>
                      <span className={fin.emergencyMonths >= 3 ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>{fin.emergencyMonths.toFixed(1)} mo</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Debt-to-Asset Ratio</span>
                      <span className={fin.debtToAssetRatio <= 35 ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>{fin.debtToAssetRatio.toFixed(1)}%</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Passive Coverage</span>
                      <span className="text-cyan-400 font-bold">{Math.round((fin.passiveIncome / Math.max(1, fin.totalMonthlyOutflows)) * 100)}%</span>
                    </div>
                  </div>
                </div>

                <div className="bg-[#131C31] border border-slate-800 rounded-2xl p-5 space-y-3">
                  <h3 className="text-sm font-bold flex items-center gap-2"><BookOpen className="w-4 h-4 text-cyan-400" /> Compound Growth Lab</h3>
                  <div className="space-y-2 text-xs">
                    <div>
                      <label className="text-slate-400">Initial Capital: {formatINR(calcPrincipal)}</label>
                      <input type="range" min="10000" max="5000000" step="10000" value={calcPrincipal} onChange={e => setCalcPrincipal(Number(e.target.value))} className="w-full accent-emerald-500" />
                    </div>
                    <div>
                      <label className="text-slate-400">Annual Return: {calcRate}%</label>
                      <input type="range" min="4" max="24" value={calcRate} onChange={e => setCalcRate(Number(e.target.value))} className="w-full accent-amber-500" />
                    </div>
                    <div>
                      <label className="text-slate-400">Years: {calcYears}</label>
                      <input type="range" min="1" max="30" value={calcYears} onChange={e => setCalcYears(Number(e.target.value))} className="w-full accent-cyan-500" />
                    </div>
                    <div className="p-3 rounded-xl bg-[#090E1A] border border-slate-800 text-center mt-2">
                      <div className="text-[11px] text-slate-400">Future Value</div>
                      <div className="text-lg font-black text-emerald-400">
                        {formatINR(calcPrincipal * Math.pow(1 + calcRate / 100, calcYears))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ================================================================ */}
          {/* MODULE 12: REPORTS, LEDGER & CLOUD SAVE                          */}
          {/* ================================================================ */}
          {activeTab === 'reports' && (
            <div className="space-y-6">
              <div className="bg-[#131C31] border border-slate-800 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold">Save & Empire Management</h2>
                  <p className="text-xs text-slate-400">Auto-saves every month-end to Cloud. Export JSON for offline backup.</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button onClick={() => saveToCloud(gameState, false)} className="px-4 py-2 rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs flex items-center gap-1.5">
                    <Save className="w-4 h-4" /> Save to Cloud
                  </button>
                  <button
                    onClick={() => {
                      const blob = new Blob([JSON.stringify(gameState, null, 2)], { type: 'application/json' });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `biznation_${gameState.playerName.replace(/\s+/g, '_')}.json`;
                      a.click();
                    }}
                    className="px-4 py-2 rounded-xl bg-slate-800 text-slate-200 font-bold text-xs flex items-center gap-1.5"
                  >
                    <Download className="w-4 h-4" /> Export JSON
                  </button>
                  <button
                    onClick={() => { setSimSpeed(0); setGameState(null); }}
                    className="px-4 py-2 rounded-xl bg-rose-500/20 text-rose-400 font-bold text-xs"
                  >
                    Exit / New Game
                  </button>
                </div>
              </div>

              {/* Transaction Ledger */}
              <div className="bg-[#131C31] border border-slate-800 rounded-2xl p-5">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-base font-bold">Accounting Ledger ({gameState.transactions.length})</h3>
                  <div className="flex gap-1.5">
                    {['ALL', 'INFLOW', 'OUTFLOW'].map(f => (
                      <button
                        key={f}
                        onClick={() => setTxFilter(f)}
                        className={`px-3 py-1 rounded-lg text-xs font-bold ${txFilter === f ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300'}`}
                      >
                        {f}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="overflow-x-auto max-h-96 overflow-y-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="text-slate-400 border-b border-slate-800 sticky top-0 bg-[#131C31]">
                      <tr>
                        <th className="py-2 pr-3">Date</th>
                        <th className="py-2 pr-3">Category</th>
                        <th className="py-2 pr-3">Description</th>
                        <th className="py-2 text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                      {gameState.transactions
                        .filter(tx => txFilter === 'ALL' || tx.type === txFilter)
                        .map(tx => (
                          <tr key={tx.id}>
                            <td className="py-2.5 pr-3 text-slate-400 whitespace-nowrap">{tx.date}</td>
                            <td className="py-2.5 pr-3 font-semibold text-slate-300">{tx.category}</td>
                            <td className="py-2.5 pr-3 text-slate-300">{tx.desc}</td>
                            <td className={`py-2.5 text-right font-bold whitespace-nowrap ${tx.type === 'INFLOW' ? 'text-emerald-400' : 'text-rose-400'}`}>
                              {tx.type === 'INFLOW' ? '+' : '-'}{formatINR(tx.amount)}
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}