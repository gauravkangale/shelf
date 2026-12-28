import { useEffect, useRef, useState } from 'react';
import { Globe2, RefreshCw, ArrowUpRight } from 'lucide-react';
import './WorldBriefing.css';

const FEEDS = [
  { topic: 'world', category: 'World', url: 'https://feeds.bbci.co.uk/news/world/rss.xml' },
  { topic: 'economy', category: 'Economy', url: 'https://feeds.bbci.co.uk/news/business/rss.xml' }
];
const CACHE_KEY = 'shelf_world_briefing_v2';
const FRESH_MS = 15 * 60 * 1000;
const safeLink = value => {
  try { const url = new URL(value); return url.protocol === 'https:' && /(^|\.)bbc\.(com|co\.uk)$/.test(url.hostname) ? url.href : null; }
  catch { return null; }
};
const parseDate = value => {
  if (typeof value !== 'string') return null;
  const iso = /^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/.test(value) ? value.replace(' ','T') + 'Z' : value;
  const date = new Date(iso);
  return Number.isFinite(date.getTime()) ? date.toISOString() : null;
};
const sanitize = (items, category) => (Array.isArray(items) ? items : []).flatMap(item => {
  const link = safeLink(item.link);
  const date = parseDate(item.pubDate || item.date);
  const title = typeof item.title === 'string' ? item.title.trim().slice(0,240) : '';
  return link && title && date ? [{ link, title, date, category }] : [];
});
function cachedBriefing() {
  try {
    const value = JSON.parse(sessionStorage.getItem(CACHE_KEY) || 'null');
    if (!value || !Number.isFinite(value.updated)) return null;
    const stories = sanitize(value.stories?.filter(s=>s.category==='World'), 'World').concat(sanitize(value.stories?.filter(s=>s.category==='Economy'), 'Economy')).sort((a,b)=>Date.parse(b.date)-Date.parse(a.date));
    return stories.length ? { stories, updated:value.updated } : null;
  } catch { return null; }
}

export default function WorldBriefing() {
  const [briefing, setBriefing] = useState(cachedBriefing);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const lastFetch = useRef(0);
  useEffect(() => {
    const cache = cachedBriefing();
    if (refreshKey === 0 && cache && Date.now()-cache.updated < FRESH_MS) return;
    const controller = new AbortController();
    const timer = window.setTimeout(()=>controller.abort(),12000);
    let active = true;
    async function load() {
      setLoading(true); setError(false);
      lastFetch.current = Date.now();
      try {
        const results = await Promise.allSettled(FEEDS.map(async feed => {
          const url = (import.meta.env.DEV ? '' : (import.meta.env.VITE_API_BASE_URL || '')) + '/api/world-briefing/' + feed.topic;
          try {
            const response = await fetch(url,{signal:controller.signal,credentials:'omit'});
            if (!response.ok) throw Error('Feed unavailable');
            const xml = new DOMParser().parseFromString(await response.text(),'application/xml');
            const items = [...xml.querySelectorAll('rss channel item')].map(item=>({title:item.querySelector('title')?.textContent, link:item.querySelector('link')?.textContent, pubDate:item.querySelector('pubDate')?.textContent}));
            const valid = sanitize(items,feed.category).sort((a,b)=>Date.parse(b.date)-Date.parse(a.date));
            if (!valid.length) throw Error('Empty feed');
            return valid;
          } catch(err) {
            if (import.meta.env.DEV || controller.signal.aborted) throw err;
            const response = await fetch('https://api.rss2json.com/v1/api.json?rss_url='+encodeURIComponent(feed.url), {signal:controller.signal,credentials:'omit'});
            if (!response.ok) throw Error('Feed unavailable', { cause: err });
            const payload = await response.json();
            return sanitize(payload.items,feed.category).sort((a,b)=>Date.parse(b.date)-Date.parse(a.date));
          }
        }));
        if (!active) return;
        const world = results[0].status === 'fulfilled' ? results[0].value : [];
        const economy = results[1].status === 'fulfilled' ? results[1].value : [];
        const all = [...world, ...economy];
        if (!all.length) { setError(true); return; }
        const picked = [...world.slice(0,3)];
        const economyLead = economy.find(story=>!picked.some(item=>item.link===story.link));
        if (economyLead) picked.push(economyLead);
        const seen = new Set(picked.map(story=>story.link));
        for (const story of all) if (picked.length < 4 && !seen.has(story.link)) { picked.push(story); seen.add(story.link); }
        const value = { stories:picked.sort((a,b)=>Date.parse(b.date)-Date.parse(a.date)), updated:Date.now() };
        setBriefing(value);
        try { sessionStorage.setItem(CACHE_KEY,JSON.stringify(value)); } catch { /* No cache available. */ }
      } catch { if (active) setError(true); }
      finally { if (active) setLoading(false); }
    }
    load();
    return () => { active=false; clearTimeout(timer); controller.abort(); };
  },[refreshKey]);
  useEffect(()=>{
    const id=setInterval(()=>setRefreshKey(k=>k+1),FRESH_MS);
    return ()=>clearInterval(id);
  },[]);
  return <section className="world-briefing" aria-label="World briefing">
    <header className="wb-top"><div className="wb-label"><Globe2 size={17} strokeWidth={1.7}/><h3>World Briefing</h3></div>
      <button type="button" aria-label="Refresh world headlines" className={'wb-refresh'+(loading?' wb-loading':'')} disabled={loading} onClick={()=>{if(Date.now()-lastFetch.current>30000)setRefreshKey(k=>k+1);}}><RefreshCw size={14}/></button>
    </header>
    <div className="wb-subtitle"><span>{briefing && !briefing.stories.some(story=>story.category==='World') ? 'Economy headlines' : 'Global headlines'}</span><a href="https://www.bbc.com/news/world" target="_blank" rel="noopener noreferrer">BBC News <ArrowUpRight size={11}/></a></div>
    <div className="wb-list" aria-live="polite">
      {!briefing && <p className="wb-state">{loading?'Fetching headlines…':error?'Headlines unavailable. Try refreshing.':'Fetching headlines…'}</p>}
      {briefing?.stories.map(story=><a className="wb-story" href={story.link} target="_blank" rel="noopener noreferrer" key={story.link}>
        <span className="wb-kicker">{story.category} <span>·</span> {new Date(story.date).toLocaleDateString(undefined,{month:'short',day:'numeric'})}</span>
        <span className="wb-headline">{story.title}</span>
        <ArrowUpRight className="wb-arrow" size={13}/>
      </a>)}
    </div>
    {briefing && <footer className="wb-footer">{error?'Showing last available headlines': 'Updated '+new Date(briefing.updated).toLocaleTimeString(undefined,{hour:'2-digit',minute:'2-digit'})}</footer>}
  </section>;
}
