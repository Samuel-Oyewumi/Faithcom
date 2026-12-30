import express from 'express';
import path from 'path';
import dotenv from 'dotenv';
import multer from 'multer';
import axios from 'axios';
import FormData from 'form-data';
import { createServer as createViteServer } from 'vite';

// Shows the app on this computer. The Fish Audio voice server is supabase/functions/voice; what is left here
// is the ElevenLabs test provider, which only development builds can choose.
dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json());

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
