import express from 'express';
import cors from 'cors';
import { chatWithAika } from './aika.js';

const app = express();
const port = process.env.PORT || 5001;

app.use(cors());
app.use(express.json());

app.post('/api/chat', async (req, res) => {
  // 1. Menangkap pesan baru, buku riwayat, mode, dll dari frontend
  const { message, history, mode, location, time, name } = req.body;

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
    // 3.5. Injeksi Kesadaran Konteks (Waktu dan Tempat) dalam format JSON
    let finalMessage = message;
    if (location || time) {
      const contextObj = {
        name: name || "User", // Mengambil nama dari frontend, default "User"
        time: time || "Unknown",
        place: location || "Room"
      };
      const contextPrefix = `[INFO SISTEM]: ${JSON.stringify(contextObj, null, 2)}\n\n`;
      finalMessage = contextPrefix + message;
    }

    // 4. Kirim buku riwayat yang sudah diterjemahkan, pesan baru, dan mode ke Otak
    const replyData = await chatWithAika(riwayatGemini, finalMessage, mode);
    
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

// Endpoint Text-to-Speech (VOICEVOX)
app.post('/api/tts', async (req, res) => {
  const { text } = req.body;
  if (!text) {
    return res.status(400).json({ error: "Teks kosong" });
  }

  try {
    // Memanggil API publik Voicevox (Speaker ID: 8 untuk Kasugabe Tsumugi)
    const response = await fetch(`https://api.tts.quest/v3/voicevox/synthesis?text=${encodeURIComponent(text)}&speaker=20`);
    
    if (!response.ok) {
      const errorData = await response.text();
      console.error("Voicevox Error:", errorData);
      return res.status(response.status).json({ error: "Gagal men-generate suara." });
    }

    const data = await response.json();

    // Mengembalikan URL streaming MP3 langsung ke frontend
    // Jadi backend tidak perlu mendownload file audio yang berat
    res.json({
      audioUrl: data.mp3StreamingUrl || data.mp3DownloadUrl || data.wavDownloadUrl
    });

  } catch (error) {
    console.error("Kesalahan TTS Voicevox:", error);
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