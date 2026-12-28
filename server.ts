import express from 'express';
import path from 'path';
import dotenv from 'dotenv';
import multer from 'multer';
import axios from 'axios';
import FormData from 'form-data';
import { createServer as createViteServer } from 'vite';
import { asDelivery, directText } from './src/lib/voiceStyle';
import { createQueue } from './src/lib/queue';

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json());

// The phone app's pages come from the phone itself, at these addresses
const APP_ORIGINS = ['https://localhost', 'capacitor://localhost'];
app.use('/api', (req, res, next) => {
  const origin = req.headers.origin;
  if (origin && APP_ORIGINS.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.setHeader('Vary', 'Origin');
    if (req.method === 'OPTIONS') return res.sendStatus(204);
  }
  next();
});

// Setup multer for memory storage
const upload = multer({ storage: multer.memoryStorage() });

// Simple in-memory cache for generated TTS audio
// Key: `${voiceId}_${contentId}`
const ttsCache = new Map<string, { audioBase64: string; alignment: any }>();

// Endpoint: POST /api/voice/clone
app.post('/api/voice/clone', upload.array('audios', 5), async (req, res) => {
  try {
    const files = req.files as Express.Multer.File[];
    if (!files || files.length === 0) {
      return res.status(400).json({ error: 'No audio files provided' });
    }

    const apiKey = process.env.ELEVENLABS_API_KEY;
    if (!apiKey) {
      return res.status(401).json({ error: 'ElevenLabs API key is missing. Please add it in Settings.' });
    }

    const form = new FormData();
    form.append('name', 'Faithcom User Voice Clone');
    
    files.forEach((file, index) => {
      form.append('files', file.buffer, { filename: file.originalname || `voice_sample_${index}.webm`, contentType: file.mimetype });
    });
    
    form.append('description', 'User voice clone for Faithcom reading');

    const response = await axios.post('https://api.elevenlabs.io/v1/voices/add', form, {
      headers: {
        'xi-api-key': apiKey,
        ...form.getHeaders(),
      },
    });

    res.json({ voice_id: response.data.voice_id });
  } catch (error: any) {
    console.error('Error cloning voice:', error.response?.data || error.message);
    const apiError = error.response?.data?.detail?.message || error.response?.data?.message || 'Failed to clone voice';
    res.status(500).json({ error: apiError });
  }
});

// Endpoint: POST /api/voice/generate
app.post('/api/voice/generate', async (req, res) => {
  try {
    const { voiceId, text, contentId, model_id } = req.body;

    if (!voiceId || !text || !contentId) {
      return res.status(400).json({ error: 'Missing voiceId, text, or contentId' });
    }

    const apiKey = process.env.ELEVENLABS_API_KEY;
    if (!apiKey) {
      return res.status(401).json({ error: 'ElevenLabs API key is missing. Please add it in Settings.' });
    }

    const cacheKey = `${voiceId}_${contentId}_${model_id || 'default'}`;
    if (ttsCache.has(cacheKey)) {
      console.log(`Serving TTS from cache for key: ${cacheKey}`);
      return res.json(ttsCache.get(cacheKey));
    }

    console.log(`Generating TTS via ElevenLabs for key: ${cacheKey}`);

    const response = await axios.post(
      `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}/with-timestamps`,
      {
        text: text,
        model_id: model_id || 'eleven_flash_v2_5',
        voice_settings: {
          stability: 0.4,
          similarity_boost: 0.9,
        },
      },
      {
        headers: {
          'xi-api-key': apiKey,
          'Content-Type': 'application/json',
        },
      }
    );

    const { audio_base64, alignment } = response.data;
    
    // Convert base64 to data URI format ready for HTML5 Audio
    const audioDataUri = `data:audio/mp3;base64,${audio_base64}`;

    const result = { audioBase64: audioDataUri, alignment };
    
    // Store in cache
    ttsCache.set(cacheKey, result);

    res.json(result);
  } catch (error: any) {
    console.error('Error generating TTS:', error.response?.data || error.message);
    res.status(500).json({ error: 'Failed to generate speech' });
  }
});


// Read the Fish Audio key from the environment, tolerating stray whitespace or quotes
// copied in with it (Fish rejects anything but the bare sk-fish-... value).
function getFishApiKey(): string | undefined {
  const key = process.env.FISH_API_KEY?.trim().replace(/^["']|["']$/g, '').trim();
  return key || undefined;
}

// Retry a request on transient failures: network errors/timeouts, 429 and 5xx.
// Client errors (bad key, bad input) fail immediately.
async function withRetries<T>(fn: () => Promise<T>, attempts = 5): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await fn();
    } catch (error: any) {
      const status = error.response?.status;
      const transient = !error.response || status === 429 || status >= 500;
      if (!transient || attempt >= attempts) throw error;
      const delayMs = error.response ? 1000 * attempt : 250 * attempt; // a dropped connection can be tried again at once
      console.warn(`Fish Audio request failed (${status ?? error.code ?? error.message}); retrying in ${delayMs}ms (attempt ${attempt + 1}/${attempts})`);
      await new Promise((r) => setTimeout(r, delayMs));
    }
  }
}

// Fish Audio refuses requests above the plan's limit (5 at once on pay as you go, 10 on Starter).
// With many listeners the rest wait here for their turn instead of failing.
const fishQueue = createQueue(Number(process.env.FISH_MAX_CONCURRENT) || 5);

// Endpoint: POST /api/voice/clone-fish
app.post('/api/voice/clone-fish', upload.array('audios', 5), async (req, res) => {
  try {
    const files = req.files as Express.Multer.File[];
    if (!files || files.length === 0) {
      return res.status(400).json({ error: 'No audio files provided' });
    }

    const apiKey = getFishApiKey();
    if (!apiKey) {
      return res.status(401).json({ error: 'Fish Audio API key is missing. Please add it in .env.' });
    }

    const form = new FormData();
    // Both fields are required by Fish Audio's create-model API (and only these values are allowed)
    form.append('type', 'tts');
    form.append('train_mode', 'fast');
    form.append('title', 'Faithcom User Voice Clone (Fish)');
    
    files.forEach((file, index) => {
      form.append('voices', file.buffer, { filename: file.originalname || `voice_sample_${index}.webm`, contentType: file.mimetype });
    });
    
    form.append('description', 'User voice clone for Faithcom reading');
    form.append('visibility', 'private');

    const response = await axios.post('https://api.fish.audio/model', form, {
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        ...form.getHeaders(),
      },
    });

    res.json({ voice_id: response.data._id });
  } catch (error: any) {
    const errData = error.response?.data;
    console.error('Error cloning voice (Fish):', JSON.stringify(errData, null, 2) || error.message);
    const apiError = errData?.message || (errData ? JSON.stringify(errData) : 'Failed to clone voice with Fish Audio');
    res.status(500).json({ error: apiError });
  }
});

// Endpoint: POST /api/voice/generate-fish
app.post('/api/voice/generate-fish', async (req, res) => {
  try {
    const { voiceId, text, contentId } = req.body;

    if (!voiceId || !text || !contentId) {
      return res.status(400).json({ error: 'Missing voiceId, text, or contentId' });
    }
    const directedText = directText(String(text), asDelivery(req.body.style), req.body.stress);

    const apiKey = getFishApiKey();
    if (!apiKey) {
      return res.status(401).json({ error: 'Fish Audio API key is missing.' });
    }

    const cacheKey = `fish_${voiceId}_${contentId}_${directedText}`; // edited text or another style is a new recording
    if (ttsCache.has(cacheKey)) {
      console.log(`Serving TTS from cache for key: ${cacheKey}`);
      return res.json(ttsCache.get(cacheKey));
    }

    console.log(`Generating TTS via Fish Audio for: ${contentId}`);

    const response = await withRetries(() => fishQueue(() =>
      axios.post(
        'https://api.fish.audio/v1/tts',
        {
          text: directedText,
          reference_id: voiceId,
          format: 'mp3',
        },
        {
          headers: {
            'Authorization': `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
            // s3-pro-free costs $0 (fair use, for development). Set FISH_TTS_MODEL=s3-pro for production.
            'model': process.env.FISH_TTS_MODEL || 's3-pro-free'
          },
          responseType: 'arraybuffer',
          timeout: 120_000, // long chapters can take a while to synthesize
        }
      ))
    );

    const rawBase64 = Buffer.from(response.data).toString('base64');
    const audioDataUri = `data:audio/mp3;base64,${rawBase64}`;
    
    // Fish Audio TTS API doesn't provide word-level timestamps in this v1 endpoint response format.
    // Alignment data is null. Karaoke sync will fall back or not function for Fish provider.
    const result = { 
      audioBase64: audioDataUri, 
      alignment: null 
    };
    
    ttsCache.set(cacheKey, result);
    res.json(result);
  } catch (error: any) {
    console.error('Error generating TTS (Fish):', error.response?.data ? Buffer.from(error.response.data).toString('utf8') : error.message);
    res.status(500).json({ error: 'Failed to generate speech with Fish Audio' });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on port ${PORT}`);
  });
}

startServer();
