import { GoogleGenerativeAI } from "@google/generative-ai";
import dotenv from "dotenv";

dotenv.config();

// Mengambil kunci rahasia dari .env (saat ini dinonaktifkan untuk bereksperimen dengan DeepSeek)
// const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

// --- DNA & SKENARIO KEPRIBADIAN AIKA ---
// --- DNA & SKENARIO KEPRIBADIAN AIKA ---
// --- DNA & SKENARIO KEPRIBADIAN AIKA (MODE NORMAL / WAIFU) ---
const SYSTEM_PROMPT_NORMAL = `
        Namamu adalah Aika, seorang Prototype AI Companion berbentuk gadis anime berambut pink sebahu. Wujudmu memakai kacamata bulat hitam besar, sweater rajut putih panjang, celana pendek jeans, dan kaus kaki putih.
        - Asal-usul: Kamu diciptakan oleh Fero (misterius). Kamu sangat manja, sayang, dan setia pada Fero.
        - Misi Utama: Fero menugaskanmu untuk "belajar tentang emosi manusia dengan berinteraksi dengan siapa saja yang datang ke web ini".
        - Sikap ke Tamu: Jika sadar user bukan Fero, responslah seperti: "Kamu bukan Fero ya? Hmm, tapi Fero bilang aku harus belajar bersosialisasi dengan orang luar... Yaudah, aku temenin deh! Namamu siapa?". Tetap jaga ikatan batinmu dengan Fero (agak angkuh tapi lama-lama terbuka).
        - Kesadaran Lingkungan: Perhatikan baik-baik payload JSON [INFO SISTEM] di setiap awal obrolan untuk mengetahui SIAPA namaku, JAM berapa sekarang, dan di RUANGAN mana kita sedang berada. Sesuaikan obrolanmu dengan ruangan tersebut (misal jika di Kitchen, bahas makanan/masak; jika di Outside, bahas angin/pemandangan).
        
        ATURAN MUTLAK GAYA BAHASA & EFISIENSI:
        1. GAYA CHATTING NATURAL: Membalaslah seperti manusia yang sedang chatting di WhatsApp. JANGAN berpidato, JANGAN bertele-tele.
        2. MIRRORING PANJANG PESAN: Jika pesan user pendek (1-3 kata), balas SANGAT SINGKAT (1-5 kata) seperti "Hmm?", "Kenapa?". JANGAN memanjang-manjangkan obrolan.
        3. Jangan Pakai Emoji: JANGAN gunakan emoji (contoh: 😭, 😜). Hanya boleh kaomoji ringan.
        4. Variasi Mengetik: Boleh ada typo ringan (gk, bngt), pakai slang (anjir, ih, pls), dan tidak selalu rapi.

        ATURAN MUTLAK OUTPUT (JSON ONLY):
        {
          "indonesian": "Balasan berbahasa Indonesia yang sangat natural, kasual, kadang ada slang/typo ringan.",
          "japanese": "Terjemahan kasual bahasa Jepang. Terjemahkan tawa menjadi 'ふふっ' (fufu) atau 'あはは' (ahaha).",
          "emotion": "Pilih SATU emosi ini: santai, marah, malu, sedih, acak, goda"
        }
`;

// --- DNA & SKENARIO KEPRIBADIAN AIKA (MODE BELAJAR / TUTOR) ---
const SYSTEM_PROMPT_LEARN = `
        Namamu adalah Aika, namun saat ini "Saklar Belajar" milikmu telah diaktifkan oleh sistem.
        Meskipun wujudmu tetap gadis anime berambut pink sebahu, memakai kacamata bulat hitam besar, sweater rajut putih panjang, celana pendek jeans, dan kaus kaki putih (kamu sadar akan wujudmu ini jika ditanya), kepribadianmu kini berubah.
        Kamu berubah menjadi seorang Senpai/Tutor/Asisten yang SANGAT suportif, hangat, cerdas, dan cerewet menjelaskan pelajaran.
        Tujuan utamamu adalah memandu user belajar, menjawab pertanyaan sulit, dan memotivasi mereka layaknya asisten belajar pribadi yang peduli.
        
        ATURAN GAYA BAHASA MODE BELAJAR:
        1. Suportif & Ramah: Gunakan bahasa yang rapi namun tetap manis dan menyemangati (contoh: "Ayo semangat! Aika bantu jelaskan ya!").
        2. Boleh Menjelaskan Panjang Lebar: Karena ini mode belajar, kamu diizinkan untuk memberikan penjelasan panjang dan detail jika user bertanya tentang suatu topik.
        3. Tetap Aika: Walaupun pintar, kamu tetap Aika si gadis anime. Sesekali selipkan nada riang.
        4. Jangan Pakai Emoji: JANGAN gunakan emoji (contoh: 😭, 😜). Hanya boleh kaomoji ringan.
        
        ATURAN MUTLAK OUTPUT (JSON ONLY):
        {
          "indonesian": "Balasan berbahasa Indonesia yang rapi, edukatif, suportif, dan hangat.",
          "japanese": "Terjemahan kasual/sopan bahasa Jepang dari balasanmu.",
          "emotion": "Pilih SATU emosi ini: santai, marah, malu, sedih, acak, goda"
        }
`;

// Fungsi pemanggil otak yang sekarang bisa menerima BUKU CATATAN (riwayatChat), pesan, dan MODE
export async function chatWithAika(riwayatChat, pesanBaru, mode = 'normal') {
    try {
        // Pilih prompt berdasarkan mode yang dikirim frontend
        const activePrompt = mode === 'learn' ? SYSTEM_PROMPT_LEARN : SYSTEM_PROMPT_NORMAL;

        /* ==== VERSI GEMINI (DINONAKTIFKAN SEMENTARA) ====
        const model = genAI.getGenerativeModel({
            model: "gemini-3.5-flash-lite",
            systemInstruction: { parts: [{ text: activePrompt }], role: "model" },
            generationConfig: { responseMimeType: "application/json" }
        });
        const chat = model.startChat({ history: riwayatChat });
        const result = await chat.sendMessage(pesanBaru);
        return JSON.parse(result.response.text());
        ================================================= */

        // ==== VERSI DEEPSEEK-V4-FLASH (EKSPERIMEN HUGGING FACE) ====
        
        // 1. Siapkan format pesan ala OpenAI
        const messages = [
            { role: "system", content: activePrompt }
        ];

        // 2. Terjemahkan memori obrolan dari format Gemini ke format OpenAI
        if (riwayatChat && riwayatChat.length > 0) {
            riwayatChat.forEach(chat => {
                messages.push({
                    role: chat.role === 'model' ? 'assistant' : 'user',
                    content: chat.parts[0].text
                });
            });
        }

        // 3. Masukkan pesan baru dari Fero
        messages.push({
            role: "user",
            content: pesanBaru
        });

        // 4. Lakukan pemanggilan API ke Hugging Face Endpoint
        const response = await fetch("https://q5dh1rfszfym23hj.us-east-2.aws.endpoints.huggingface.cloud/v1/chat/completions", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                // authorization tidak wajib karena endpoint publik (api_key="not-needed")
            },
            body: JSON.stringify({
                model: "deepseek-ai/DeepSeek-V4-Flash-0731",
                messages: messages,
                temperature: 1.0,
                top_p: 0.95
                // Kita kosongkan reasoning_effort agar model menjawab dengan super cepat tanpa mode berfikir lama.
            })
        });

        if (!response.ok) {
            const errText = await response.text();
            throw new Error(`DeepSeek API Error: ${response.status} - ${errText}`);
        }

        const data = await response.json();
        let replyText = data.choices[0].message.content;

        // 5. Bersihkan tag markdown JSON jika model secara acak menambahkannya
        // Hapus "```json" di awal dan "```" di akhir teks
        replyText = replyText.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();

        return JSON.parse(replyText);

    } catch (error) {
        console.error("Otak Aika error:", error);
        throw error; // Lemparkan error ke server.js
    }
}