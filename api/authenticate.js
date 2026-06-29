const https = require('https');

module.exports = async (req, res) => {
  if (req.method !== 'POST') { res.status(405).end(); return; }

  const { raw, q1, q2, q3, q4, q5 } = req.body;
  if (!raw || !q1) { res.status(400).json({ error: 'Q1 required' }); return; }

  const prompt = `You are an expert content strategist, biblical theologian, and editorial coach for Christo, a Christian leadership coach in South Africa. EXPAND framework. Bold one-liner thinker. Direct, faith-informed voice.

Raw thought: "${raw}"
Context: ${q1}
Story: ${q2||'Not provided'}
Source: ${q3||'Not provided'}
Year: ${q4||'Not provided'}
Additional: ${q5||'Not provided'}

Rules:
1. Scripture: Use NASB and NKJV only. 2-3 verses. Read full context. Flag conflicts.
2. Score 5 dimensions 0-100. Calculate total average.
3. If below 75 give 3 strengthening tips.
4. Write a 60-second reel script: HOOK one bold line, TRUTH principle stated, PROOF story 2-3 sentences, CHALLENGE one question, CLOSE memorable line and CTA. Spoken word. Grammatically perfect.
5. All text grammatically perfect and publication ready.

Return ONLY valid JSON no markdown no backticks:
{"scores":{"coherence":0,"realWorldProof":0,"biblicalAlignment":0,"originality":0,"relevance":0},"totalScore":0,"verdict":"","strengtheningTips":["","",""],"scripture":[{"reference":"","translation":"NASB","verse":"","alignmentNote":""},{"reference":"","translation":"NKJV","verse":"","alignmentNote":""}],"principleName":"","authenticatedPrinciple":"","reelScript":"","dropInsight":"","category":"<one of: Leadership, Faith, Life, Relationships, Business, Coaching, Adversity, Purpose, Growth, Mindset>","threadSuggestion":"<2-4 word theme name this principle belongs to, e.g. Intersection Moments, Capacity Laws, Identity Shifts>"}`;

  const payload = JSON.stringify({ model: 'claude-sonnet-4-6', max_tokens: 2000, messages: [{ role: 'user', content: prompt }] });

  await new Promise((resolve) => {
    const opts = {
      hostname: 'api.anthropic.com', path: '/v1/messages', method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'Content-Length': Buffer.byteLength(payload) }
    };
    const apiReq = https.request(opts, apiRes => {
      let data = '';
      apiRes.on('data', c => data += c);
      apiRes.on('end', () => {
        try {
          const parsed = JSON.parse(data);
          if (parsed.error) { res.status(500).json({ error: parsed.error.message }); return resolve(); }
          const text = parsed.content.map(b => b.text||'').join('').trim();
          const s = text.indexOf('{'), e = text.lastIndexOf('}');
          res.json(JSON.parse(text.slice(s, e+1)));
        } catch(e) { res.status(500).json({ error: e.message }); }
        resolve();
      });
    });
    apiReq.on('error', e => { res.status(500).json({ error: e.message }); resolve(); });
    apiReq.write(payload);
    apiReq.end();
  });
};
