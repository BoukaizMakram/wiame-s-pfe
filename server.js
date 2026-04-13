require('dotenv').config();
const express = require('express');
const cors = require('cors');
const OpenAI = require('openai');
const path = require('path');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname)));

const openai = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY,
});

app.post('/api/chat', async (req, res) => {
    const { message, instructions } = req.body;

    if (!message) {
        return res.status(400).json({ error: 'Message requis' });
    }

    // Build system prompt from HR instructions
    let systemPrompt = `Tu es Mack, un assistant IA amical et professionnel chez Enprico. Tu aides les enseignants et les managers en répondant à leurs questions. Réponds toujours en français, avec les accents corrects, de manière concise et utile.`;

    if (instructions && instructions.length > 0) {
        systemPrompt += `\n\nVoici les instructions fournies par l'équipe RH que tu dois suivre :\n`;
        instructions.forEach((inst, i) => {
            systemPrompt += `${i + 1}. ${inst}\n`;
        });
        systemPrompt += `\nBase tes réponses sur ces instructions quand elles sont pertinentes à la question posée.`;
    }

    try {
        const completion = await openai.chat.completions.create({
            model: 'gpt-4o-mini',
            messages: [
                { role: 'system', content: systemPrompt },
                { role: 'user', content: message },
            ],
            max_tokens: 300,
            temperature: 0.7,
        });

        const reply = completion.choices[0].message.content;
        res.json({ reply });
    } catch (error) {
        console.error('OpenAI error:', error.message);
        res.status(500).json({ error: 'Erreur lors de la génération de la réponse.' });
    }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Mack server running at http://localhost:${PORT}`);
});
