const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');

// Read .env manually
const envPath = path.join(__dirname, '.env');
if (fs.existsSync(envPath)) {
  fs.readFileSync(envPath, 'utf8').split('\n').forEach(line => {
    const [k, ...v] = line.split('=');
    if (k && v.length) process.env[k.trim()] = v.join('=').trim();
  });
}

const API_KEY = process.env.ANTHROPIC_API_KEY;
const PUBLIC = path.join(__dirname, 'public');

const MIME = { '.html':'text/html', '.js':'application/javascript', '.css':'text/css', '.json':'application/json', '.png':'image/png', '.ico':'image/x-icon' };

const server = http.createServer((req, res) => {
  if (req.method === 'POST' && req.url === '/api/authenticate') {
    let body = '';
    req.on('data', c => body += c);
    req.on('end', () => {
      const { raw, q1, q2, q3, q4, q5 } = JSON.parse(body);
      if (!raw || !q1) { res.writeHead(400); res.end(JSON.stringify({error:'Q1 required'})); return; }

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
      const opts = {
        hostname: 'api.anthropic.com', path: '/v1/messages', method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-api-key': API_KEY, 'anthropic-version': '2023-06-01', 'Content-Length': Buffer.byteLength(payload) }
      };
      const apiReq = https.request(opts, apiRes => {
        let data = '';
        apiRes.on('data', c => data += c);
        apiRes.on('end', () => {
          try {
            const parsed = JSON.parse(data);
            if (parsed.error) { res.writeHead(500, {'Content-Type':'application/json'}); res.end(JSON.stringify({error:parsed.error.message})); return; }
            const text = parsed.content.map(b => b.text||'').join('').trim();
            const s = text.indexOf('{'), e = text.lastIndexOf('}');
            const json = JSON.parse(text.slice(s, e+1));
            res.writeHead(200, {'Content-Type':'application/json'});
            res.end(JSON.stringify(json));
          } catch(e) { res.writeHead(500, {'Content-Type':'application/json'}); res.end(JSON.stringify({error:e.message})); }
        });
      });
      apiReq.on('error', e => { res.writeHead(500, {'Content-Type':'application/json'}); res.end(JSON.stringify({error:e.message})); });
      apiReq.write(payload);
      apiReq.end();
    });
    return;
  }

  // Serve static files
  let filePath = path.join(PUBLIC, req.url === '/' ? 'index.html' : req.url);
  fs.readFile(filePath, (err, data) => {
    if (err) { res.writeHead(404); res.end('Not found'); return; }
    const ext = path.extname(filePath);
    res.writeHead(200, {'Content-Type': MIME[ext]||'text/plain'});
    res.end(data);
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log('Depth Drops running on port ' + PORT);
});
