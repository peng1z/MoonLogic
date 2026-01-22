/* Standard Groq proxy using Node/Express. Keeps API key on server side. */
const express = require('express');
const fetch = require('node-fetch');
const cors = require('cors');
require('dotenv').config();

const app = express();
app.use(express.json());
app.use(cors()); // Enable CORS for all origins (can be restricted later)

const GROQ_KEY = process.env.GROQ_API_KEY;
// Official Groq OpenAI-compatible endpoint
const GROQ_ENDPOINT = 'https://api.groq.com/openai/v1/chat/completions';

app.post('/api/groq/chat', async (req, res) => {
  const { messages, model = 'llama3-8b-8192', temperature = 0.7, max_tokens = 500 } = req.body || {};

  if (!GROQ_KEY) {
    return res.status(500).json({ error: 'Groq key not configured in environment' });
  }

  try {
    const response = await fetch(GROQ_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${GROQ_KEY}`
      },
      body: JSON.stringify({
        messages,
        model,
        temperature,
        max_tokens,
        response_format: { type: 'json_object' } // Force JSON output for game logic
      })
    });

    const data = await response.json();

    if (data.error) {
      console.error('Groq API Error:', data.error);
      return res.status(data.error.status || 500).json(data);
    }

    res.json(data);
  } catch (e) {
    console.error('Proxy Exception:', e);
    res.status(500).json({ error: 'Proxy error', detail: String(e) });
  }
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => console.log(`Groq proxy listening on http://localhost:${PORT}`));
