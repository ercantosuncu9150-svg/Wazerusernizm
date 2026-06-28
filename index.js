const express = require('express');
const { TelegramClient } = require('telegram');
const { StringSession } = require('telegram/sessions');
const cron = require('node-cron');
const fs = require('fs');
const path = require('path');
const app = express();
const port = process.env.PORT || 3000;

app.use(express.urlencoded({ extended: true }));
app.use(express.json());

// =============== SABİT API ===============
const apiId = 2040;
const apiHash = 'b18441a1ff607e10a989891a5462e627';

// =============== VERİ DOSYASI ===============
const dataFile = path.join(__dirname, 'data.json');

function veriOku() {
    try {
        if (!fs.existsSync(dataFile)) {
            const bos = { session: '', phone: '', hedefler: [], mesajlar: [], hiz: 2, aktif: false, log: 'Sistem başlatıldı.' };
            fs.writeFileSync(dataFile, JSON.stringify(bos, null, 2));
            return bos;
        }
        return JSON.parse(fs.readFileSync(dataFile, 'utf8'));
    } catch {
        return { session: '', phone: '', hedefler: [], mesajlar: [], hiz: 2, aktif: false, log: 'Veri okuma hatası!' };
    }
}

function veriYaz(data) {
    try {
        fs.writeFileSync(dataFile, JSON.stringify(data, null, 2));
        console.log('✅ Veri kaydedildi.');
        return true;
    } catch (e) {
        console.log('❌ Veri yazma hatası:', e.message);
        return false;
    }
}

// =============== TELEGRAM CLIENT ===============
let client = null;
let clientReady = false;

async function telegramBaglan(phone, code) {
    try {
        const data = veriOku();
        const session = new StringSession(data.session || '');
        
        client = new TelegramClient(session, apiId, apiHash, {
            connectionRetries: 10,
            timeout: 60,
        });

        await client.start({
            phoneNumber: async () => phone,
            password: async () => '',
            phoneCode: async () => code,
            onError: (err) => console.log('❌ Hata:', err.message),
        });

        // Oturumu kaydet
        const sessionStr = client.session.save();
        data.session = sessionStr;
        data.phone = phone;
        veriYaz(data);
        
        clientReady = true;
        console.log('✅ Telegram bağlantısı başarılı!');
        console.log('📌 Oturum kalıcı olarak kaydedildi.');
        return true;
    } catch (e) {
        console.log('❌ Bağlantı hatası:', e.message);
        clientReady = false;
        return false;
    }
}

// =============== OTOMATİK YENİDEN BAĞLANMA ===============
async function otomatikBaglan() {
    const data = veriOku();
    if (data.session && data.phone) {
        console.log('🔄 Oturum bulundu, yeniden bağlanılıyor...');
        try {
            const session = new StringSession(data.session);
            client = new TelegramClient(session, apiId, apiHash, {
                connectionRetries: 10,
                timeout: 60,
            });
            await client.start({
                phoneNumber: async () => data.phone,
                password: async () => '',
                phoneCode: async () => '',
                onError: (err) => console.log('❌ Hata:', err.message),
            });
            clientReady = true;
            console.log('✅ Otomatik bağlantı başarılı!');
            return true;
        } catch (e) {
            console.log('❌ Otomatik bağlantı başarısız:', e.message);
            clientReady = false;
            return false;
        }
    }
    return false;
}

// =============== KEEP ALIVE (ÇOK KATMANLI) ===============

// 1. Her 20 saniyede bir ping
setInterval(async () => {
    try {
        await fetch(`http://localhost:${port}/ping`);
        console.log('🔄 Keep Alive - ' + new Date().toISOString());
    } catch (e) {}
}, 20000);

// 2. Cron ile her 3 dakikada bir
cron.schedule('*/3 * * * *', () => {
    console.log('⏰ Cron Keep Alive - ' + new Date().toISOString());
});

// 3. Her dakika kalp atışı
setInterval(() => {
    console.log('💓 Kalp atışı - ' + new Date().toISOString());
}, 60000);

// 4. Oturum kontrolü (her 5 dakikada)
setInterval(async () => {
    if (!clientReady) {
        console.log('🔄 Bağlantı kopmuş, yeniden bağlanılıyor...');
        await otomatikBaglan();
    }
}, 300000);

// Ping endpoint
app.get('/ping', (req, res) => res.send('OK'));

// =============== ANA SAYFA ===============
app.get('/', (req, res) => {
    try {
        const data = veriOku();
        res.send(`
<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Wazer - User Spammer</title>
<style>
* { margin:0; padding:0; box-sizing:border-box; }
body { background:#0b0e14; color:#e0e4ec; font-family:'Segoe UI',Tahoma,sans-serif; display:flex; justify-content:center; align-items:flex-start; min-height:100vh; padding:20px; }
.container { max-width:1000px; width:100%; background:#151e2a; border-radius:20px; padding:30px; box-shadow:0 20px 40px rgba(0,0,0,0.7); border:1px solid #2a3a4e; }
h1 { font-size:28px; font-weight:300; text-align:center; border-bottom:1px solid #2a3a4e; padding-bottom:15px; margin-bottom:20px; color:#d0dcec; }
h1 span { color:#6a8cba; font-weight:500; }
.status-bar { text-align:center; margin-bottom:20px; padding:10px; border-radius:10px; background:#0f1722; }
.status-on { color:#4caf50; font-weight:bold; }
.status-off { color:#f44336; font-weight:bold; }
.status-bagli { color:#4caf50; }
.status-baglanmadi { color:#f44336; }
.section { background:#0f1722; border-radius:14px; padding:20px; margin-bottom:20px; border:1px solid #1f2f3f; }
.section h2 { font-size:18px; font-weight:400; margin-bottom:15px; color:#8aa4c8; border-bottom:1px solid #1f2f3f; padding-bottom:10px; }
label { display:block; font-size:14px; font-weight:400; margin-top:12px; margin-bottom:4px; color:#a0b4cc; }
textarea, input { width:100%; padding:10px 14px; background:#0b111b; border:1px solid #283647; border-radius:10px; color:#e8edf5; font-size:14px; font-family:inherit; outline:none; }
textarea:focus, input:focus { border-color:#4a7a9c; }
textarea { resize:vertical; min-height:50px; }
.row { display:flex; gap:15px; flex-wrap:wrap; }
.row > div { flex:1; min-width:120px; }
button { padding:12px 20px; border:none; border-radius:12px; color:white; font-size:16px; font-weight:500; cursor:pointer; transition:0.25s; }
button:hover { opacity:0.8; }
.btn-group { display:flex; gap:12px; margin-top:15px; flex-wrap:wrap; }
.btn-group button { flex:1; min-width:80px; }
.btn-primary { background:#2a4c6e; }
.btn-success { background:#2a6e4a; }
.btn-danger { background:#6e2a2a; }
.btn-secondary { background:#1f2b39; }
.log-box { background:#0b111b; border-radius:10px; padding:15px; max-height:250px; overflow:auto; font-size:12px; color:#8aa4c8; white-space:pre-wrap; word-break:break-all; border:1px solid #1f2f3f; margin-top:10px; }
.footer { margin-top:20px; font-size:12px; color:#3f5568; text-align:center; border-top:1px solid #1f2f3f; padding-top:18px; }
.card { background:#0b111b; border-radius:10px; padding:10px 15px; margin-bottom:6px; border:1px solid #1f2f3f; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; }
.sil-btn { background:#6e2a2a; border:none; color:white; padding:4px 12px; border-radius:6px; cursor:pointer; font-size:12px; }
</style>
</head>
<body>
<div class="container">
<h1><span>Wazer</span> - User Spammer</h1>

<div class="status-bar">
    Durum: <span class="${data.aktif ? 'status-on' : 'status-off'}">${data.aktif ? 'AKTİF' : 'DURAKLATILDI'}</span>
    &nbsp;|&nbsp; Bağlantı: <span class="${clientReady ? 'status-bagli' : 'status-baglanmadi'}">${clientReady ? '✅ Bağlı' : '❌ Bağlanmadı'}</span>
    &nbsp;|&nbsp; Hedef: ${data.hedefler.length} | Mesaj: ${data.mesajlar.length}
</div>

<!-- GİRİŞ -->
<div class="section">
    <h2>Telegram Giriş</h2>
    <form method="POST" action="/giris">
        <div class="row">
            <div><label>Telefon (+905551234567)</label><input type="text" name="phone" placeholder="+905551234567" value="${data.phone || ''}" required></div>
            <div><label>Kod (Telegram'dan gelen)</label><input type="text" name="code" placeholder="12345"></div>
            <div style="display:flex;align-items:flex-end;"><button type="submit" class="btn-success" style="width:100%;">Giriş Yap</button></div>
        </div>
    </form>
    ${data.session ? '<div style="color:#4caf50;margin-top:10px;">✅ Oturum kalıcı olarak kaydedildi. Yeniden giriş gerekmez.</div>' : ''}
</div>

<!-- HEDEF -->
<div class="section">
    <h2>Hedefler (${data.hedefler.length})</h2>
    <form method="POST" action="/hedef-ekle">
        <div class="row">
            <div style="flex:3;"><textarea name="hedefler" rows="2" placeholder="@hedef1&#10;-100123456"></textarea></div>
            <div style="flex:1;display:flex;align-items:flex-end;"><button type="submit" class="btn-primary" style="width:100%;">Ekle</button></div>
        </div>
    </form>
    ${data.hedefler.map((h, i) => `
    <div class="card">
        <span>${h}</span>
        <form method="POST" action="/hedef-sil" style="display:inline;">
            <input type="hidden" name="id" value="${i}">
            <button type="submit" class="sil-btn">Sil</button>
        </form>
    </div>
    `).join('')}
</div>

<!-- MESAJ -->
<div class="section">
    <h2>Mesaj Havuzu (${data.mesajlar.length})</h2>
    <form method="POST" action="/mesaj-ekle">
        <div class="row">
            <div style="flex:3;"><textarea name="mesajlar" rows="2" placeholder="Mesaj 1&#10;Mesaj 2"></textarea></div>
            <div style="flex:1;display:flex;align-items:flex-end;"><button type="submit" class="btn-primary" style="width:100%;">Ekle</button></div>
        </div>
    </form>
    ${data.mesajlar.map((m, i) => `
    <div class="card">
        <span>${m.length > 40 ? m.substring(0, 40) + '...' : m}</span>
        <form method="POST" action="/mesaj-sil" style="display:inline;">
            <input type="hidden" name="id" value="${i}">
            <button type="submit" class="sil-btn">Sil</button>
        </form>
    </div>
    `).join('')}
</div>

<!-- KONTROL -->
<div class="section">
    <h2>Kontrol</h2>
    <form method="POST" action="/kaydet">
        <div class="row">
            <div><label>Hiz (saniye)</label><input type="number" step="0.1" name="hiz" value="${data.hiz || 2}" min="0.1"></div>
        </div>
        <div class="btn-group">
            <button type="submit" class="btn-primary">Ayarlari Kaydet</button>
            <button type="button" class="btn-success" onclick="window.location.href='/baslat'">Spam Baslat</button>
            <button type="button" class="btn-danger" onclick="window.location.href='/durdur'">Durdur</button>
        </div>
    </form>
</div>

<!-- LOG -->
<div class="section">
    <h2>Log</h2>
    <div class="log-box">${data.log || 'Loglar burada...'}</div>
</div>

<div class="footer">Wazer - User Spammer | Kalici Oturum | Keep Alive</div>
</div>
</body>
</html>
        `);
    } catch (e) {
        res.status(500).send('Sunucu hatası: ' + e.message);
    }
});

// =============== GİRİŞ ===============
app.post('/giris', async (req, res) => {
    try {
        const { phone, code } = req.body;
        if (!phone) {
            const data = veriOku();
            data.log = '❌ Telefon numarası gerekli!\n' + (data.log || '');
            veriYaz(data);
            return res.redirect('/');
        }

        const data = veriOku();
        data.log = '🔄 Bağlanılıyor...\n' + (data.log || '');
        veriYaz(data);

        const success = await telegramBaglan(phone.trim(), code.trim());
        if (success) {
            data.log = '✅ Bağlantı başarılı! Oturum kaydedildi.\n' + (data.log || '');
            veriYaz(data);
        } else {
            data.log = '❌ Bağlantı başarısız! Telefon ve kodu kontrol edin.\n' + (data.log || '');
            veriYaz(data);
        }
        res.redirect('/');
    } catch (e) {
        res.redirect('/');
    }
});

// =============== HEDEF ===============
app.post('/hedef-ekle', (req, res) => {
    try {
        const data = veriOku();
        const yeni = req.body.hedefler ? req.body.hedefler.split('\n').filter(h => h.trim()) : [];
        for (const h of yeni) {
            if (!data.hedefler.includes(h.trim())) data.hedefler.push(h.trim());
        }
        data.log = `✅ ${yeni.length} hedef eklendi\n` + (data.log || '');
        veriYaz(data);
        res.redirect('/');
    } catch (e) { res.redirect('/'); }
});

app.post('/hedef-sil', (req, res) => {
    try {
        const data = veriOku();
        const id = parseInt(req.body.id);
        if (data.hedefler[id]) {
            data.hedefler.splice(id, 1);
            data.log = '🗑️ Hedef silindi\n' + (data.log || '');
            veriYaz(data);
        }
        res.redirect('/');
    } catch (e) { res.redirect('/'); }
});

// =============== MESAJ ===============
app.post('/mesaj-ekle', (req, res) => {
    try {
        const data = veriOku();
        const yeni = req.body.mesajlar ? req.body.mesajlar.split('\n').filter(m => m.trim()) : [];
        for (const m of yeni) {
            if (!data.mesajlar.includes(m.trim())) data.mesajlar.push(m.trim());
        }
        data.log = `✅ ${yeni.length} mesaj eklendi\n` + (data.log || '');
        veriYaz(data);
        res.redirect('/');
    } catch (e) { res.redirect('/'); }
});

app.post('/mesaj-sil', (req, res) => {
    try {
        const data = veriOku();
        const id = parseInt(req.body.id);
        if (data.mesajlar[id]) {
            data.mesajlar.splice(id, 1);
            data.log = '🗑️ Mesaj silindi\n' + (data.log || '');
            veriYaz(data);
        }
        res.redirect('/');
    } catch (e) { res.redirect('/'); }
});

// =============== KAYDET ===============
app.post('/kaydet', (req, res) => {
    try {
        const data = veriOku();
        data.hiz = parseFloat(req.body.hiz) || 2;
        if (data.hiz < 0.1) data.hiz = 0.1;
        data.log = '✅ Ayarlar kaydedildi (Hız: ' + data.hiz + 's)\n' + (data.log || '');
        veriYaz(data);
        res.redirect('/');
    } catch (e) { res.redirect('/'); }
});

// =============== SPAM BAŞLAT ===============
app.get('/baslat', (req, res) => {
    try {
        const data = veriOku();
        if (!clientReady) {
            data.log = '❌ Telegram bağlantısı yok! Lütfen giriş yapın.\n' + (data.log || '');
            veriYaz(data);
            return res.redirect('/');
        }
        if (data.hedefler.length === 0) {
            data.log = '❌ Hiç hedef eklenmemiş!\n' + (data.log || '');
            veriYaz(data);
            return res.redirect('/');
        }
        if (data.mesajlar.length === 0) {
            data.log = '❌ Hiç mesaj eklenmemiş!\n' + (data.log || '');
            veriYaz(data);
            return res.redirect('/');
        }

        data.aktif = true;
        data.log = '🚀 Spam başlatıldı!\n' + (data.log || '');
        veriYaz(data);
        spamGonder();
        res.redirect('/');
    } catch (e) { res.redirect('/'); }
});

// =============== DURDUR ===============
app.get('/durdur', (req, res) => {
    try {
        const data = veriOku();
        data.aktif = false;
        data.log = '⏹️ Spam durduruldu\n' + (data.log || '');
        veriYaz(data);
        res.redirect('/');
    } catch (e) { res.redirect('/'); }
});

// =============== SPAM MOTORU ===============
let spamRunning = false;
let spamInterval = null;
let isProcessing = false;

async function spamGonder() {
    if (spamRunning) return;
    spamRunning = true;

    const gonder = async () => {
        if (isProcessing) return;
        isProcessing = true;

        try {
            const data = veriOku();
            if (!data.aktif || !clientReady) {
                spamRunning = false;
                if (spamInterval) clearInterval(spamInterval);
                isProcessing = false;
                return;
            }

            for (const hedef of data.hedefler) {
                if (!data.aktif) break;
                const mesaj = data.mesajlar[Math.floor(Math.random() * data.mesajlar.length)];
                const baslangic = Date.now();

                try {
                    await client.sendMessage(hedef, { message: mesaj });
                    const newData = veriOku();
                    newData.log = `📤 ${hedef}: ${mesaj.substring(0, 30)}...\n` + (newData.log || '');
                    if (newData.log.length > 8000) newData.log = newData.log.substring(0, 8000);
                    veriYaz(newData);
                } catch (e) {
                    const newData = veriOku();
                    newData.log = `❌ ${hedef}: ${e.message}\n` + (newData.log || '');
                    veriYaz(newData);
                }

                const dataNow = veriOku();
                const gecen = Date.now() - baslangic;
                const bekleme = (dataNow.hiz * 1000) - gecen;
                if (bekleme > 0) await new Promise(r => setTimeout(r, bekleme));
            }
        } catch (e) { console.log('Spam hatası:', e.message); }
        isProcessing = false;
    };

    await gonder();
    if (spamInterval) clearInterval(spamInterval);
    spamInterval = setInterval(async () => {
        const data = veriOku();
        if (!data.aktif || !clientReady) {
            clearInterval(spamInterval);
            spamRunning = false;
            return;
        }
        await gonder();
    }, 1000);
}

// =============== OTOMATİK BAĞLAN ===============
(async () => {
    await otomatikBaglan();
})();

// =============== SUNUCU BAŞLAT ===============
app.listen(port, () => {
    console.log(`✅ Wazer User Spammer çalışıyor: http://localhost:${port}`);
    console.log('📌 Oturum kalıcıdır, asla silinmez.');
    console.log('📌 Keep Alive 4 katmanlı aktif.');
});