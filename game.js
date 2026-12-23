"use strict";
(() => {
    const el = (id) => document.getElementById(id);
    const canvas = el('game');
    const gc = canvas.getContext('2d');
    const nameInput = el('user');
    const jumpBtn = el('jump');
    // ---------- leaderboard ----------
    function render(rows) {
        const list = el('board');
        list.textContent = '';
        const top = rows.sort((a, b) => b[1] - a[1]).slice(0, 10);
        for (const [name, score] of top) {
            const li = document.createElement('li');
            const n = document.createElement('span'), s = document.createElement('b');
            n.textContent = name;
            s.textContent = String(score);
            li.append(n, s);
            list.append(li);
        }
        el('empty').hidden = top.length > 0;
    }
    const note = (t) => { el('mode').textContent = t; };
    // Cadangan: hanya tersimpan di perangkat ini
    function localBoard() {
        let mem = {};
        try {
            mem = JSON.parse(localStorage.getItem('natalBoard') || '{}');
        }
        catch { }
        render(Object.entries(mem));
        return { note: 'Peringkat tersimpan di HP ini saja.', async save(name, score) {
                mem[name] = Math.max(score, mem[name] || 0);
                try {
                    localStorage.setItem('natalBoard', JSON.stringify(mem));
                }
                catch { }
                render(Object.entries(mem));
            } };
    }
    // Database online (Firebase Realtime Database): jalan di hosting statis seperti GitHub Pages.
    // Isi dengan URL database kamu, contoh: https://natal-2026-default-rtdb.asia-southeast1.firebasedatabase.app
    const FIREBASE_URL = 'https://natal-ca582-default-rtdb.asia-southeast1.firebasedatabase.app';
    async function firebaseBoard() {
        const base = FIREBASE_URL.replace(/\/+$/, '');
        if (!base)
            return null;
        // Firebase tidak mengizinkan titik di nama kunci, jadi disimpan sebagai koma
        const load = async () => {
            const res = await fetch(base + '/scores.json?orderBy="$value"&limitToLast=10', { cache: 'no-store' });
            if (!res.ok)
                throw new Error('gagal');
            const data = (await res.json()) || {};
            render(Object.entries(data).map(([k, s]) => [k.replace(/,/g, '.'), s]));
        };
        const refresh = () => load().then(() => note('Peringkat online.'), () => note('Peringkat belum bisa dimuat.'));
        await refresh();
        // skor pemain lain ikut muncul selama tab GAME terbuka
        setInterval(() => { if (el('board').closest('section').hidden === false && !document.hidden)
            load().catch(() => { }); }, 10000);
        return { note: el('mode').textContent || '', async save(name, score) {
                const url = base + '/scores/' + encodeURIComponent(name.replace(/\./g, ',')) + '.json';
                const res = await fetch(url, { cache: 'no-store' });
                if (!res.ok)
                    throw new Error('gagal');
                if (score > (Number(await res.json()) || 0)) {
                    const put = await fetch(url, { method: 'PUT', body: JSON.stringify(score) });
                    if (!put.ok)
                        throw new Error('gagal');
                }
                await load();
            } };
    }
    // Hosting sendiri: leaderboard.php
    async function phpBoard() {
        try {
            const res = await fetch('leaderboard.php');
            const rows = await res.json();
            if (!Array.isArray(rows))
                return null;
            const show = (r) => render(r.map(x => [x.name, x.score]));
            show(rows);
            return { note: 'Peringkat online.', async save(name, score) {
                    const r = await fetch('leaderboard.php', { method: 'POST', body: JSON.stringify({ name, score }) });
                    if (!r.ok)
                        throw new Error('gagal');
                    show(await r.json());
                } };
        }
        catch {
            return null;
        }
    }
    // Di claude.ai: database bersama milik halaman
    async function claudeBoard() {
        const claude = window.claude;
        if (!claude?.use)
            return null;
        const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]);
        const id = user ? await user.id() : null;
        if (!db || !id)
            return null;
        db.collection('scores').onSnapshot((snap) => {
            const best = {};
            for (const d of snap.docs)
                for (const [n, s] of Object.entries(d.data().entries || {}))
                    best[n] = Math.max(Number(s) || 0, best[n] || 0);
            render(Object.entries(best));
        }, () => note('Peringkat belum bisa dimuat.'));
        return { note: 'Peringkat online.', async save(name, score) {
                const ref = db.doc('scores/' + id);
                const snap = await ref.get();
                const entries = { ...(snap.exists ? snap.data().entries : {}) };
                if (score <= (entries[name] || 0))
                    return;
                entries[name] = score;
                await ref.set({ entries });
            } };
    }
    const ready = (async () => {
        const board = (await claudeBoard()) || (await firebaseBoard()) || (await phpBoard()) || localBoard();
        note(board.note);
        return board;
    })();
    let queue = Promise.resolve();
    function submit(name, score) {
        queue = queue.then(async () => {
            try {
                await (await ready).save(name, score);
                note('Skor ' + name + ' tercatat.');
            }
            catch {
                note('Skor gagal disimpan.');
            }
        });
    }
    // ---------- game ----------
    const C = { pink: '#ff4f6d', yellow: '#ffd23f', cyan: '#4fd2f2', cream: '#f6f0dc', panel: '#2b2870', deep: '#0a0822', wood: '#a8663c', lav: '#b9b4ee', green: '#3ee08f', leaf: '#1f8a5f', white: '#ffffff', ribbon: '#6b3d1f' };
    const W = 180, H = 150, GROUND = 74; // GROUND dihitung di dalam translate(0, 60)
    // w,h = ukuran gambar; hx,hw,ht = kotak tabrakan (dibuat sedikit lebih kecil dari gambar)
    const SIZE = {
        box: { w: 10, h: 10, hx: 1, hw: 8, ht: 1 },
        tree: { w: 14, h: 17, hx: 3, hw: 8, ht: 4 },
    };
    const motion = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    let run = false, over = false, y = 0, vy = 0, gift = 300, score = 0, dist = 0, last = 0, hi = 0, player = '', endedAt = 0;
    const obs = { x: 200, kind: 'box' };
    try {
        hi = Number(localStorage.getItem('natalHi')) || 0;
    }
    catch { }
    try {
        nameInput.value = localStorage.getItem('natalUser') || '';
    }
    catch { }
    const flakes = Array.from({ length: 44 }, (_, i) => ({
        x: Math.random() * W, y: Math.random() * H, ph: Math.random() * 6.28,
        s: i % 3 === 0 ? 2 : 1, v: i % 3 === 0 ? 26 + Math.random() * 12 : 12 + Math.random() * 10,
    }));
    // Username: sama dengan aturan server (huruf, angka, spasi, _ . -), maksimal 12 karakter
    const clean = (v) => v.normalize('NFKD').replace(/[^A-Za-z0-9 _.\-]/g, '').replace(/\s+/g, ' ').trim().slice(0, 12).toUpperCase();
    function jump() {
        if (!run) {
            if (performance.now() - endedAt < 500)
                return;
            const raw = nameInput.value.trim();
            player = clean(raw);
            try {
                localStorage.setItem('natalUser', player);
            }
            catch { }
            nameInput.value = player;
            nameInput.blur();
            nameInput.disabled = true;
            run = true;
            over = false;
            y = vy = score = dist = 0;
            obs.x = 200;
            obs.kind = 'box';
            gift = 290;
            jumpBtn.textContent = 'LOMPAT';
            if (player)
                note('Bermain sebagai ' + player);
            else if (raw)
                note('Username hanya boleh huruf, angka, spasi, _ . - : skor tidak masuk peringkat.');
            else
                note('Tanpa username: skor tidak masuk peringkat.');
            return;
        }
        if (y === 0)
            vy = 190;
    }
    function end() {
        run = false;
        over = true;
        endedAt = performance.now();
        nameInput.disabled = false;
        jumpBtn.textContent = 'MAIN LAGI';
        if (score > hi) {
            hi = score;
            try {
                localStorage.setItem('natalHi', String(hi));
            }
            catch { }
        }
        if (player && score > 0)
            submit(player, score);
        else if (player)
            note('Skor 0, belum masuk peringkat.');
    }
    canvas.onpointerdown = jump;
    jumpBtn.onclick = jump;
    // Spasi / panah atas bekerja selama tab GAME terbuka (tidak saat mengetik username atau menekan tombol)
    document.addEventListener('keydown', e => {
        if (e.repeat || !canvas.offsetParent)
            return;
        const t = e.target;
        if (t.tagName === 'INPUT' || t.tagName === 'BUTTON')
            return;
        if (e.code === 'Space' || e.code === 'ArrowUp' || e.key === 'Enter') {
            e.preventDefault();
            jump();
        }
    });
    const r = (x, yy, w, h, c) => { gc.fillStyle = c; gc.fillRect(Math.round(x), Math.round(yy), w, h); };
    function drawTree(x, t) {
        const top = GROUND - SIZE.tree.h, widths = [2, 4, 6, 4, 6, 8, 10, 6, 8, 10, 12, 14], cap = [0, 3, 7];
        widths.forEach((w, i) => {
            const x0 = x + 7 - w / 2, yy = top + 2 + i;
            r(x0, yy, w, 1, cap.includes(i) ? C.cream : C.leaf); // puncak tiap tingkat tertutup salju
            if (!cap.includes(i))
                r(x0, yy, 2, 1, C.green);
        });
        r(x + 6, top, 2, 2, C.yellow); // bintang
        r(x + 5, top + 14, 4, 3, C.wood); // batang
        const lights = [[5, 4], [9, 7], [4, 10], [10, 11], [7, 12], [3, 13]], tint = [C.pink, C.yellow, C.cyan];
        lights.forEach(([dx, dy], i) => r(x + dx, top + dy, 1, 1, tint[(i + Math.floor(t / 400)) % 3]));
    }
    function drawBox(x) { r(x, 64, 10, 10, C.wood); r(x + 4, 64, 2, 10, C.ribbon); }
    function frame(t) {
        const dt = Math.min(.05, (t - last) / 1000 || 0);
        last = t;
        if (!canvas.offsetParent) {
            requestAnimationFrame(frame);
            return;
        } // tab GAME tertutup: jeda game dan salju
        if (motion)
            for (const f of flakes) {
                f.y += f.v * dt;
                f.x += Math.sin(t / 900 + f.ph) * 9 * dt;
                if (f.y > H) {
                    f.y = -2;
                    f.x = Math.random() * W;
                }
                if (f.x < -2)
                    f.x = W;
                else if (f.x > W)
                    f.x = -2;
            }
        if (run) {
            const speed = 70 + Math.min(60, dist / 40), o = SIZE[obs.kind];
            dist += speed * dt;
            obs.x -= speed * dt;
            gift -= speed * dt;
            vy -= 520 * dt;
            y = Math.max(0, y + vy * dt);
            if (y === 0)
                vy = 0;
            if (obs.x < -16) {
                obs.x = 180 + Math.random() * 70;
                obs.kind = Math.random() < .45 ? 'tree' : 'box';
            }
            if (gift < -10)
                gift = 200 + Math.random() * 120;
            // kotak pemain: x 23..33, y (61 - y)..(74 - y)
            const pl = 23, pr = 33, pt = 61 - y, pb = GROUND - y;
            if (gift < pr + 2 && gift + 10 > pl - 1 && pt < 48 && pb > 38) {
                score++;
                gift = 260 + Math.random() * 100;
            }
            const ox = obs.x + o.hx, ot = GROUND - o.h + o.ht;
            if (pl < ox + o.hw && pr > ox && pt < GROUND && pb > ot)
                end();
        }
        const tm = motion ? t : 0; // kurangi gerak: tanpa kerlip
        gc.clearRect(0, 0, W, H);
        for (let i = 0; i < 18; i++)
            r((i * 41) % W, 18 + (i * 29) % 60, 1, 1, (i + Math.floor(tm / 500)) % 3 ? C.cream : C.panel);
        r(148, 22, 12, 16, C.yellow);
        r(146, 24, 16, 12, C.yellow);
        for (const f of flakes)
            if (f.s === 1)
                r(f.x, f.y, 1, 1, C.lav); // salju jauh, di belakang kota
        gc.save();
        gc.translate(0, 60);
        for (let i = 0; i < 9; i++) {
            const x = ((i * 24 - dist * .3) % 216 + 216) % 216 - 24, h = 18 + (i * 13) % 24;
            r(x, 74 - h, 20, h, C.panel);
            r(x + 4, 78 - h, 2, 2, C.yellow);
            r(x + 12, 86 - h, 2, 2, C.cyan);
        }
        r(0, 74, 180, 16, C.cream);
        for (let i = 0; i < 13; i++)
            r(((i * 15 - dist) % 195 + 195) % 195 - 10, 80, 6, 2, C.lav);
        const py = 60 - y;
        r(22, py + 4, 10, 8, C.cream);
        r(22, py, 10, 4, C.pink);
        r(32, py - 2, 3, 3, C.cream);
        r(28, py + 6, 2, 2, C.deep);
        r(23, py + 12, 3, 2, C.cyan);
        r(29, py + 12, 3, 2, C.cyan);
        if (obs.kind === 'tree')
            drawTree(obs.x, tm);
        else
            drawBox(obs.x);
        r(gift, 38, 10, 10, C.pink);
        r(gift + 4, 38, 2, 10, C.yellow);
        r(gift, 42, 10, 2, C.yellow);
        gc.restore();
        for (const f of flakes)
            if (f.s === 2)
                r(f.x, f.y, 2, 2, C.white); // salju dekat, di depan semuanya
        gc.font = '8px "Press Start 2P",monospace';
        gc.textAlign = 'left';
        gc.fillStyle = C.cream;
        gc.fillText('SKOR ' + score, 4, 12);
        gc.textAlign = 'right';
        gc.fillStyle = C.cyan;
        gc.fillText('HI ' + hi, 176, 12);
        if (!run) {
            gc.textAlign = 'center';
            gc.fillStyle = C.yellow;
            gc.fillText(over ? 'GAME OVER' : 'NATAL RUN', 90, 60);
        }
        requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
})();
