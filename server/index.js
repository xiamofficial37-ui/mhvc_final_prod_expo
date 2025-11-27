// Production-ready server: saves uploads to S3 if AWS env vars provided, else saves to local disk.
// Usage: set env vars in Render or locally: OPENAI_API_KEY (optional), AWS_BUCKET, AWS_REGION, AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY
const express = require('express');
const fetch = require('node-fetch');
const multer = require('multer');
const fs = require('fs');
const path = require('path');
const cors = require('cors');
const AWS = require('aws-sdk');
const { v4: uuidv4 } = require('uuid');
const Busboy = require('busboy');

const app = express();
app.use(cors({ origin: true }));
app.use(express.json({ limit: '1mb' }));

const UPLOAD_DIR = path.join(__dirname, 'uploads');
if(!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR);

const sessionsFile = path.join(__dirname, 'sessions.json');
if(!fs.existsSync(sessionsFile)) fs.writeFileSync(sessionsFile, '[]');

const OPENAI_KEY = process.env.OPENAI_API_KEY || '';
const AWS_BUCKET = process.env.AWS_BUCKET || '';
const AWS_REGION = process.env.AWS_REGION || '';
const AWS_ACCESS_KEY_ID = process.env.AWS_ACCESS_KEY_ID || '';
const AWS_SECRET_ACCESS_KEY = process.env.AWS_SECRET_ACCESS_KEY || '';

let s3 = null;
if(AWS_BUCKET && AWS_ACCESS_KEY_ID && AWS_SECRET_ACCESS_KEY){
  AWS.config.update({ region: AWS_REGION, accessKeyId: AWS_ACCESS_KEY_ID, secretAccessKey: AWS_SECRET_ACCESS_KEY });
  s3 = new AWS.S3();
  console.log('S3 enabled for uploads to bucket:', AWS_BUCKET);
} else {
  console.log('S3 not configured — using local disk for uploads');
}

function localGenerate(goal, mood, history){
  const templates = [
    `Record one 45-second reflection about one small win toward ${goal}.`,
    `Try a 60-second breathing + voice check-in, then say one intention related to ${goal}.`,
    `Describe one tiny action (under 5 minutes) you can do today toward ${goal}.`,
    `List one tiny barrier and a 1-minute plan to overcome it for ${goal}.`
  ];
  return templates[Math.floor(Math.random()*templates.length)];
}

app.post('/api/llm', async (req, res) => {
  try{
    const { goal='improve myself', mood='encouraging', history=[] } = req.body || {};
    if(OPENAI_KEY){
      const resp = await fetch('https://api.openai.com/v1/chat/completions', {
        method:'POST',
        headers:{ 'Content-Type':'application/json', 'Authorization': `Bearer ${OPENAI_KEY}` },
        body: JSON.stringify({ model: 'gpt-4o-mini', messages: [{role:'system', content:'You are a helpful micro-habit generator.'}, {role:'user', content:`Produce a single concise micro-task under 60 seconds for goal: ${goal}. Tone: ${mood}. Recent: ${history.slice(-1)[0] || 'none'}`}], max_tokens: 140, temperature: 0.7 })
      });
      const data = await resp.json();
      const text = data?.choices?.[0]?.message?.content?.trim() || localGenerate(goal,mood,history);
      return res.json({ task: text });
    } else {
      const t = localGenerate(goal,mood,history);
      return res.json({ task: t });
    }
  }catch(e){
    console.error(e);
    res.status(500).json({ error: 'LLM error' });
  }
});

// Multer for local disk fallback
const storage = multer.diskStorage({
  destination: function (req, file, cb) { cb(null, UPLOAD_DIR) },
  filename: function (req, file, cb) { const name = Date.now() + '-' + file.originalname; cb(null, name); }
})
const upload = multer({ storage: storage });

// If S3 configured, accept raw multipart via busboy to stream to S3
app.post('/api/upload', (req, res) => {
  if(s3){
    const busboy = new Busboy({ headers: req.headers });
    const fields = {};
    let uploaded = null;
    busboy.on('field', (name, val) => { fields[name] = val; });
    busboy.on('file', (name, file, info) => {
      const { filename, mimeType } = info;
      const key = `${Date.now()}-${uuidv4()}-${filename}`;
      const chunks = [];
      file.on('data', chunk => chunks.push(chunk));
      file.on('end', async () => {
        const buffer = Buffer.concat(chunks);
        try{
          await s3.putObject({ Bucket: AWS_BUCKET, Key: key, Body: buffer, ContentType: mimeType }).promise();
          uploaded = { key, url: `https://${AWS_BUCKET}.s3.${AWS_REGION}.amazonaws.com/${key}`, filename };
        }catch(err){
          console.error('S3 upload error', err);
        }
      });
    });
    busboy.on('finish', () => {
      if(!uploaded) return res.status(500).json({ error: 'upload failed' });
      try{
        const sessions = JSON.parse(fs.readFileSync(sessionsFile));
        const entry = { id: Date.now(), userId: fields.userId||'anon', date: fields.date||new Date().toISOString().slice(0,10), task: fields.task||'', path: uploaded.url, storage: 's3', createdAt: new Date().toISOString() };
        sessions.push(entry);
        fs.writeFileSync(sessionsFile, JSON.stringify(sessions, null, 2));
        return res.json({ ok:true, entry });
      }catch(e){ console.error(e); return res.status(500).json({ error: 'session save error' }); }
    });
    req.pipe(busboy);
  } else {
    // local disk path (multer)
    upload.single('audio')(req, res, (err) => {
      if(err) return res.status(500).json({ error: 'upload error' });
      try{
        const { userId, date, task } = req.body;
        const file = req.file;
        if(!file) return res.status(400).json({ error: 'no file' });
        const sessions = JSON.parse(fs.readFileSync(sessionsFile));
        const entry = { id: Date.now(), userId: userId||'anon', date: date||new Date().toISOString().slice(0,10), task: task||'', path: '/uploads/'+file.filename, storage: 'disk', createdAt: new Date().toISOString() };
        sessions.push(entry);
        fs.writeFileSync(sessionsFile, JSON.stringify(sessions, null, 2));
        return res.json({ ok:true, entry });
      }catch(e){ console.error(e); return res.status(500).json({ error: 'upload save error' }); }
    })
  }
});

const port = process.env.PORT || 4000;
app.listen(port, ()=> console.log('Server listening on', port));
