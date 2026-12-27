"""Mengambil nama fakultas/sekolah/jurusan dari wikitext atau teks halaman resmi.

Aturan main: nama hanya diambil kalau tertulis di sumber. Tidak ada nama yang disusun sendiri.
"""
import html
import re

LEWATI = re.compile(r'sejarah|alumni|tokoh|rektor|pimpinan terdahulu|referensi|catatan|pranala|kontroversi|lihat pula|penganugerahan|prestasi|lambang|atribut|mars|himne|hymne|unit kegiatan|organisasi kemahasiswaan|organisasi mahasiswa|kemahasiswaan|lembaga kemahasiswaan|fasilitas|gedung|asrama|rumah sakit|perpustakaan|peringkat|pemeringkatan|penghargaan|galeri|bacaan|kerja ?sama|rusunawa|transportasi|lokasi|kampus$|sarana|visi|misi|insiden|kasus', re.I)
AWAL = r'(?:Fakultas|Sekolah Vokasi|Sekolah Pascasarjana|Sekolah Tinggi|Sekolah|Program Pendidikan Vokasi|Program Vokasi|Program Pascasarjana|Pascasarjana|Program Diploma|Jurusan|Departemen)'
NAMA = re.compile(r'^(?:\W|\d+[.)]?\s|[a-z][.)]\s)*(?:Dekan|Direktur|Ketua|Plt\.?|Plt\. Dekan)?\s*(' + AWAL + r'\b[^:|()\[\]{}=<>;•\n]*)', re.I)


def polos(t):
    t = re.sub(r'(?s)<!--.*?-->', '', t)
    t = re.sub(r'<ref[^>]*/\s*>', '', t); t = re.sub(r'(?s)<ref[^>]*>.*?</ref>', '', t)
    t = re.sub(r'\[\[(?:Berkas|File|Image|Gambar)\s*:(?:[^\[\]]|\[\[[^\]]*\]\])*\]\]', '', t, flags=re.I)

    def tautan(m):
        sasaran, _, tampil = m[1].partition('|')
        tampil = tampil or sasaran
        if re.match(r'\s*(Fakultas|Sekolah)\b', sasaran) and not re.search(r'Fakultas|Sekolah', tampil, re.I):
            s = re.split(r'\s*[(,]|\s+(?:Universitas|Institut|UIN|IPB|ITB)\b', sasaran)[0].strip()
            return s if tampil.lower() in s.lower() else tampil
        return tampil
    t = re.sub(r'\[\[([^\]]*)\]\]', tautan, t)
    t = re.sub(r'\[https?://\S+\s+([^\]]*)\]', r'\1', t); t = re.sub(r'\[https?://\S+\]', '', t)
    t = re.sub(r"'{2,}", '', t); t = re.sub(r'(?i)<br\s*/?>', '\n', t)
    t = re.sub(r'<[^>]+>', ' ', t)
    for _ in range(3): t = re.sub(r'(?s)\{\{(?:[^{}])*\}\}', ' ', t)
    return html.unescape(t).replace('\u200b', '').replace('\xa0', ' ')


def rapikan_nama(s):
    s = re.sub(r'\s+', ' ', s).strip(' .,-–—:;*"\'')
    s = re.split(r'\s+(?:Universitas|Institut Teknologi|Institut Pertanian|Institut Seni|UIN|IPB|ITB|UGM|yang|dengan|terdiri|memiliki|merupakan|adalah|didirikan|berdiri|pada tahun|di Kampus|di kampus|sejak|membuka|menyelenggarakan)\b', s)[0]
    s = re.split(r'\s+[-–—]\s+|\s*/\s*(?=[A-Z][a-z]+ of)|,\s*(?:Prof|Dr|Ir|dr|Drs|S\.|M\.)', s)[0].strip(' .,-–—:;')
    s = re.sub(r'\bDan\b', 'dan', s); s = re.sub(r'\s*&\s*', ' dan ', s)
    if s.isupper() or s.islower(): s = ' '.join(k if k in ('dan',) else (k if len(k) <= 5 and k.isupper() and k in ('MIPA', 'FKIP', 'IPS', 'IPA', 'IPB') else k.capitalize()) for k in s.replace('DAN', 'dan').split(' '))
    return s


def dari_wikitext(t):
    """Urutan [(jenis bagian, tingkat butir, teks)] tanpa bagian sejarah, alumni, dan sejenisnya."""
    lompat = 0; jalur = []; hasil = []
    for b in polos(t).split('\n'):
        m = re.match(r'^(=+)\s*(.+?)\s*\1\s*$', b)
        if m:
            tk = len(m[1])
            while jalur and jalur[-1][0] >= tk: jalur.pop()
            jalur.append((tk, m[2]))
            lompat = any(LEWATI.search(j) and not re.search(r'fakultas|program studi|jurusan', j, re.I) for _, j in jalur)
            if not lompat: hasil.append(('judul', tk, m[2]))
            continue
        if lompat or not jalur: continue
        b = b.strip()
        if not b: continue
        if b.startswith(('{|', '|}', '|-', '|+')): continue
        if b[0] in '|!':
            for sel in re.split(r'\|\||!!', b[1:]):
                sel = sel.split('|')[-1] if re.match(r'^\s*[a-z]+\s*=', sel) else sel
                if sel.strip(): hasil.append(('sel', 0, sel.strip()))
        elif b[0] in '*#:;': hasil.append(('butir', len(re.match(r'^[*#:;]+', b)[0]), b.lstrip('*#:; ').strip()))
        else: hasil.append(('teks', 0, b))
    return hasil


def unit(teks, politeknik=False):
    """Nama fakultas/sekolah (atau jurusan untuk politeknik) di awal sebuah butir, kalau ada."""
    if len(teks) > 260: return None
    m = NAMA.match(teks)
    if not m: return None
    s = rapikan_nama(m[1])
    if not re.match(r'(?i)(jurusan|departemen)\b' if politeknik else r'(?i)(fakultas|sekolah|program (?:pendidikan )?vokasi|pascasarjana|program pascasarjana)\b', s): return None
    if len(s.split()) < 2 or len(s) > 95: return None
    return s
