const RSS_FEEDS = Object.freeze({
  world: 'https://feeds.bbci.co.uk/news/world/rss.xml',
  economy: 'https://feeds.bbci.co.uk/news/business/rss.xml'
});
function createWorldBriefingHandler({ fetchImpl = fetch, now = Date.now } = {}) {
  const cache = new Map(), inflight = new Map();
  const ttl = 10 * 60 * 1000;
  async function getFeed(topic) {
    const saved = cache.get(topic);
    if (saved && now() - saved.time < ttl) return saved.xml;
    if (inflight.has(topic)) return inflight.get(topic);
    const pending = (async () => {
      const response = await fetchImpl(RSS_FEEDS[topic], { redirect: 'error', signal: AbortSignal.timeout(9000) });
      if (!response.ok) throw Error('Feed unavailable');
      const length = Number(response.headers.get('content-length') || 0);
      if (length > 512000) throw Error('Feed too large');
      const xml = await response.text();
      if (xml.length > 512000 || !/<rss\b/i.test(xml)) throw Error('Invalid feed');
      cache.set(topic,{xml,time:now()});
      return xml;
    })();
    inflight.set(topic,pending);
    try { return await pending; }
    finally { inflight.delete(topic); }
  }
  return async (req,res) => {
    const topic=req.params.topic;
    if (!Object.hasOwn(RSS_FEEDS,topic)) return res.status(404).json({error:'Unknown feed'});
    try {
      const xml=await getFeed(topic);
      res.set('Cache-Control','public, max-age=600');
      res.set('X-Content-Type-Options','nosniff');
      return res.type('application/rss+xml').send(xml);
    } catch {
      return res.status(502).json({error:'News feed temporarily unavailable'});
    }
  };
}
module.exports = { createWorldBriefingHandler };
