import express from 'express';
import cors from 'cors';
import { chatWithAika } from './aika.js';

const app = express();
const port = process.env.PORT || 5001;

app.use(cors());
app.use(express.json());

app.post('/api/chat', async (req, res) => {
  // 1. Menangkap pesan baru DAN buku riwayat dari frontend
  const { message, history } = req.body;

  if (!message) {
    return res.status(400).json({ error: "Pesan kosong" });
  }

  // 2. Jika belum ada riwayat (obrolan baru), siapkan array kosong
  const riwayatMentah = history || [];

  // 3. Menerjemahkan riwayat React ke format mutlak Gemini
  const riwayatGemini = riwayatMentah.map((chat) => ({
    role: chat.role === 'aika' ? 'model' : 'user',
    parts: [{ text: chat.text }]
  }));

  // HAPUS pesan pertama jika itu dari 'model' (aturan mutlak Gemini)
  if (riwayatGemini.length > 0 && riwayatGemini[0].role === 'model') {
    riwayatGemini.shift();
    }

  try {
    // 4. Kirim buku riwayat yang sudah diterjemahkan dan pesan baru ke Otak
    const replyData = await chatWithAika(riwayatGemini, message);
    
    // 5. Kembalikan jawaban ke panggung
    res.json({ 
      reply: replyData.indonesian,
      japanese_reply: replyData.japanese,
      emotion: replyData.emotion 
    });
  } catch (error) {
    console.error("Backend Error:", error);
    
    // Membedakan error berdasarkan status code
    let pesanError = "Aduhh kepalaku pusing... kayaknya limit fero habis deh, coba lagi besok";
    
    if (error.status === 429) {
      // Quota exceeded - limit habis
      pesanError = "Aduhh kepalaku pusing... kayaknya limit fero habis deh, coba lagi besok";
    } else if (error.status === 503) {
      // Service Unavailable - High demand
      pesanError = "Bentar ya, otak aika lagi banyak permintaan, tunggu beberapa menit...";
    }
    
    res.json({ reply: pesanError });
  }
});

// Endpoint Text-to-Speech (ElevenLabs)
app.post('/api/tts', async (req, res) => {
  const { text } = req.body;
  if (!text) {
    return res.status(400).json({ error: "Teks kosong" });
  }

  const ELEVENLABS_API_KEY = process.env.ELEVENLABS_API_KEY;
  const ELEVENLABS_VOICE_ID = process.env.ELEVENLABS_VOICE_ID;

  if (!ELEVENLABS_API_KEY || !ELEVENLABS_VOICE_ID) {
    console.error("API Key ElevenLabs tidak diset!");
    return res.status(500).json({ error: "Konfigurasi server belum lengkap." });
  }

  try {
    const response = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${ELEVENLABS_VOICE_ID}?output_format=mp3_44100_128`, {
      method: 'POST',
      headers: {
        'Accept': 'audio/mpeg',
        'xi-api-key': ELEVENLABS_API_KEY,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        text: text,
        model_id: "eleven_multilingual_v2",
        voice_settings: {
          stability: 0.5,
          similarity_boost: 0.8
        }
      })
    });

    if (!response.ok) {
      const errorData = await response.text();
      console.error("ElevenLabs Error:", errorData);
      return res.status(response.status).json({ error: "Gagal men-generate suara." });
    }

    const arrayBuffer = await response.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    res.set({
      'Content-Type': 'audio/mpeg',
      'Content-Length': buffer.length
    });
    res.send(buffer);

  } catch (error) {
    console.error("Kesalahan TTS:", error);
    res.status(500).json({ error: "Terjadi kesalahan internal TTS." });
  }
});

// app.post('/api/chat', async (req, res) => {
//   const { message } = req.body;

//   if (!message) {
//     return res.status(400).json({ error: "Pesan kosong" });
//   }

//   const teks = message.toLowerCase();
//   let reply = "[santai] Otak utamaku sedang digembok Google. Tapi wujud fisikku masih di sini untukmu, Fero.";

//   console.log('📥 Pesan masuk (original):', message); // DEBUG
//   console.log('   Lowercase version:', teks); // DEBUG

//   // --- OTAK CADANGAN: Merespons sesuai kata kunci yang kamu ketik ---
//   if (teks.includes('kaget')) {
//     reply = "[kaget] Eh?! Jangan tiba-tiba begitu, mengagetkan sekali!";
//     console.log('✅ Matched: kaget');
//   } else if (teks.includes('angguk') || teks.includes('setuju')) {
//     reply = "[mengangguk] Iya, aku setuju denganmu.";
//     console.log('✅ Matched: mengangguk');
//   } else if (teks.includes('miring') || teks.includes('bingung')) {
//     reply = "[miring] Hng? Apa maksudmu, Sayang?";
//     console.log('✅ Matched: miring');
//   } else if (teks.includes('senyum') || teks.includes('tawa')) {
//     reply = "[senyum] Hehe, melihatmu tidak menyerah membuatku senang.";
//     console.log('✅ Matched: senyum/tawa');
//   } else if (teks.includes('sedih')) {
//     reply = "[sedih] Ahhh... jangan sedih dong. Aku di sini untuk menemanimu.";
//     console.log('✅ Matched: sedih');
//   } else if (teks.includes('marah') || teks.includes('kesal')) {
//     reply = "[marah] Jangan begadang terus dan perhatikan lambungmu!";
//     console.log('✅ Matched: marah/kesal');
//   } else {
//     console.log('❌ No match, using default: santai');
//   }

//   console.log('📤 Response yang dikirim:', reply); // DEBUG

//   // Memberikan jeda 1 detik agar terasa seperti AI sedang berpikir
//   setTimeout(() => {
//     res.json({ reply: reply });
//   }, 1000);
// });

// Kita hanya menjalankan app.listen jika di komputer lokalmu
if (process.env.NODE_ENV !== 'production') {
  app.listen(port, () => {
    console.log(`Server Aika berjalan di port ${port}`);
  });
}

// Baris mutlak agar Vercel bisa membaca otak ini
export default app;