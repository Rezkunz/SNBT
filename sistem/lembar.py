"""Mengubah isi sheet tracker (.xlsx) menjadi web/data.js.

Dipanggil oleh perbarui-data.py, dan otomatis oleh server begitu berkas sheet-nya berubah.
"""
import calendar
import datetime as dt
import hashlib
import json
import re
import unicodedata

import openpyxl

from .setelan import AKAR, WEB, tulis_aman
from .tanggal import BULAN, POLA_BULAN, POLA_TANGGAL, cari_tanggal

KELUARAN = WEB / "data.js"

POLA_PERKIRAAN_BULAN = re.compile(rf"perkiraan\s+(?:awal\s+|pertengahan\s+|akhir\s+)?({POLA_BULAN})\s+(\d{{4}})", re.I)

# Halaman resmi yang pindah alamat (alamat lama menjawab 404 saat dicek 27 Des 2026).
# Hanya dipakai selama sheet masih memuat alamat lama; begitu sheet diperbaiki, baris ini tidak berpengaruh.
LINK_PINDAH = {
    "https://admission.itb.ac.id/id/program/sarjana/seleksi-siswa-unggul-itb":
        "https://admission.itb.ac.id/sarjana/ssu",
    "https://www.ntu.edu.sg/admissions/undergraduate/scholarships/scholarship-listings/detail/asean-undergraduate-scholarship":
        "https://www.ntu.edu.sg/admissions/undergraduate/scholarships-and-awards/scholarship-opportunities/detail/asean-undergraduate-scholarship",
}

peringatan = []


class SheetSalah(Exception):
    """Susunan sheet tidak seperti yang diharapkan. Pesannya bisa langsung dibaca pengguna."""


def bersih(nilai):
    return re.sub(r"\s+", " ", nilai).strip() if isinstance(nilai, str) else nilai


def slug(teks, maks=60):
    ascii_ = unicodedata.normalize("NFKD", teks).encode("ascii", "ignore").decode()
    hasil = re.sub(r"[^a-z0-9]+", "-", ascii_.lower()).strip("-")
    return hasil if len(hasil) <= maks else hasil[:maks].rsplit("-", 1)[0]


def huruf_besar(teks):
    return teks[:1].upper() + teks[1:]


def pecah_kurung(teks):
    """'1 Februari 2027 (diperpanjang ...). Tenggat ...' -> ('1 Februari 2027', 'Diperpanjang .... Tenggat ...')"""
    m = re.match(r"^([^(]+?)\s*\(([^()]*)\)(.*)$", teks)
    if not m:
        return teks, ""
    return m.group(1), huruf_besar((m.group(2) + m.group(3)).strip())


def baca_tenggat(teks, nama):
    ringkas, keterangan = pecah_kurung(teks)
    tenggat = {"ringkas": ringkas, "keterangan": keterangan, "jenis": "kosong", "tanggal": []}
    luar_kurung = re.sub(r"\([^()]*\)", "", teks)

    for m, mulai, akhir in cari_tanggal(luar_kurung):
        depan = luar_kurung[:m.start()]
        catatan = {"akhir": akhir.isoformat()}
        if mulai:
            catatan["mulai"] = mulai.isoformat()
        if re.search(r"sebelum\s*$", depan, re.I):
            # "Sebelum 14 Februari" berarti hari terakhirnya tanggal 13.
            catatan["akhir"] = (akhir - dt.timedelta(days=1)).isoformat()
            catatan["sebelum"] = True
        label = re.search(r"([^.;:]+):\s*$", depan)
        if label:
            catatan["label"] = label.group(1).strip()
        tenggat["tanggal"].append(catatan)

    if tenggat["tanggal"]:
        tenggat["jenis"] = "perkiraan" if "perkiraan" in luar_kurung.lower() else "pasti"
    else:
        m = POLA_PERKIRAAN_BULAN.search(luar_kurung)
        if m:
            bulan, tahun = BULAN[huruf_besar(m.group(1).lower())], int(m.group(2))
            akhir = dt.date(tahun, bulan, calendar.monthrange(tahun, bulan)[1])
            tenggat["jenis"] = "perkiraan"
            tenggat["tanggal"].append({"akhir": akhir.isoformat(), "sebulan": True})
    if re.search(r"\d{1,2}\s+\w+\s+\d{4}", luar_kurung) and not tenggat["tanggal"]:
        peringatan.append(f"Tenggat tidak terbaca: {nama}: {teks}")
    return tenggat


def kelompok_status(status, nama):
    awal = status.split()[0].lower()
    # Legenda di sheet: "Akan buka" = diperkirakan buka sebentar lagi, atau tanggalnya perlu dicek.
    kelompok = {"buka": "buka", "akan": "akan", "ikut": "akan", "cek": "akan", "belum": "belum", "tutup": "tutup"}.get(awal)
    if not kelompok:
        peringatan.append(f"Status tidak dikenal, dianggap 'akan buka': {nama}: {status}")
    return kelompok or "akan"


def tabel(ws):
    """Baris-baris sheet sebagai dict, dengan alamat hyperlink menggantikan teks selnya."""
    judul = [bersih(c.value) for c in ws[1]]
    for baris in ws.iter_rows(min_row=2):
        if not any(c.value is not None for c in baris):
            continue
        isi = {}
        for j, c in zip(judul, baris):
            isi[j] = c.hyperlink.target if c.hyperlink and c.hyperlink.target else bersih(c.value)
        yield isi


def ambil(isi, awalan):
    """Kolom yang judulnya diawali teks tertentu, supaya 'Status (per 26 Des 2026)' tetap ketemu saat tanggalnya ganti."""
    for judul, nilai in isi.items():
        if judul and judul.startswith(awalan):
            return "" if nilai is None else str(nilai)
    raise SheetSalah(f"Kolom '{awalan}' tidak ditemukan. Kolom yang ada: {list(isi)}")


def baca_beasiswa(ws, jenjang):
    for isi in tabel(ws):
        nama = ambil(isi, "Nama program")
        jenis = ambil(isi, "Jenjang & jenis")
        status = ambil(isi, "Status")
        di = [w for w in ("dalam", "luar") if re.search(rf"\b{w}\b", jenis)]
        if not di:
            peringatan.append(f"Dalam/luar negeri tidak terbaca: {nama}: {jenis}")
        yield {
            "id": f"{jenjang.lower()}-{slug(nama)}", "jenjang": jenjang, "nama": nama,
            "penyelenggara": ambil(isi, "Penyelenggara"), "jenis": jenis, "di": di,
            "lokasi": ambil(isi, "Lokasi"), "status": status, "kelompok": kelompok_status(status, nama),
            "tenggat": baca_tenggat(ambil(isi, "Deadline"), nama), "timeline": ambil(isi, "Timeline"),
            "info": ambil(isi, "Tanggal upload"), "syarat": ambil(isi, "Persyaratan"),
            "benefit": ambil(isi, "Cakupan"), "cara": ambil(isi, "Cara pendaftaran"),
            "link": ambil(isi, "Link resmi"), "sumber": ambil(isi, "Sumber"),
            "catatan": ambil(isi, "Catatan"), "dicek": ambil(isi, "Tanggal dicek"),
        }


def baca_mandiri(ws):
    for isi in tabel(ws):
        nama = ambil(isi, "PTN")
        lokasi = ambil(isi, "Lokasi")
        status = ambil(isi, "Status")
        wilayah = lokasi.split(",")[-1].strip()
        singkatan = re.search(r"\(([^)]+)\)", nama)
        yield {
            "id": "mandiri-" + slug(singkatan.group(1) if singkatan else nama.split(" - ")[0]),
            "nama": nama, "lokasi": lokasi, "wilayah": "Jakarta" if "Jakarta" in wilayah else wilayah,
            "jalur": ambil(isi, "Jalur mandiri"), "status": status, "kelompok": kelompok_status(status, nama),
            "periode": ambil(isi, "Periode"), "tes": ambil(isi, "Tes"), "pengumuman": ambil(isi, "Pengumuman"),
            "biaya": ambil(isi, "Biaya"), "syarat": ambil(isi, "Persyaratan"), "cara": ambil(isi, "Cara pendaftaran"),
            "link": ambil(isi, "Link resmi"), "sumber": ambil(isi, "Sumber"), "catatan": ambil(isi, "Catatan"),
            "dicek": ambil(isi, "Tanggal dicek"),
        }


def persen(nilai):
    """'7,2%' atau 0.05 (sel berformat persen) -> 7.2 / 5.0"""
    if nilai is None:
        return None
    if isinstance(nilai, str):
        return float(nilai.replace("%", "").replace(",", "."))
    return round(nilai * 100, 2)


def angka(nilai):
    return int(nilai) if isinstance(nilai, float) and nilai.is_integer() else nilai


def baca_patokan(ws):
    ptn, prodi, catatan = [], [], []
    nomor = {}
    for baris in ws.iter_rows(min_row=2, values_only=True):
        _, nama_ptn, qs, pilihan, skor, kursi, ketat, tahun, sumber, link, cat = map(bersih, baris[:11])
        if not nama_ptn:
            continue
        if nama_ptn not in nomor:
            nomor[nama_ptn] = len(ptn)
            pendek = nama_ptn.split(" (")[0] if "(" in nama_ptn else nama_ptn.split()[0]
            ptn.append({"id": pendek, "nama": nama_ptn, "qs": qs, "tahun": tahun, "sumber": sumber, "link": link})
        if cat and cat not in catatan:
            catatan.append(cat)
        prodi.append([nomor[nama_ptn], pilihan, angka(skor), angka(kursi), persen(ketat),
                      catatan.index(cat) if cat else None])
    return ptn, prodi, catatan


def baris_mulai(ws, kolom, awalan):
    """Baris yang isinya persis sama didahulukan, lalu yang hanya diawali teks itu."""
    isi = {r: ws.cell(r, kolom).value for r in range(1, ws.max_row + 1)}
    cocok = [r for r, v in isi.items() if v == awalan] or [
        r for r, v in isi.items() if isinstance(v, str) and v.startswith(awalan)]
    if not cocok:
        raise SheetSalah(f"Bagian '{awalan}' tidak ditemukan di sheet {ws.title}")
    return cocok[0]


def blok(ws, kolom, awalan):
    """Baris-baris di bawah sebuah judul bagian, sampai baris kosong."""
    r = baris_mulai(ws, kolom, awalan) + 1
    while isinstance(ws.cell(r, kolom).value, str):
        yield bersih(ws.cell(r, kolom).value), bersih(ws.cell(r, kolom + 1).value)
        r += 1


def pecah_judul(teks):
    m = re.match(r"^([^:.]{3,40}):\s+(.+)$", teks)
    return {"judul": m.group(1), "isi": huruf_besar(m.group(2))} if m else {"judul": "", "isi": teks}


def acara(nama, teks):
    _, mulai, akhir = cari_tanggal(teks)[0]
    hasil = {"nama": nama, "akhir": akhir.isoformat()}
    if mulai:
        hasil["mulai"] = mulai.isoformat()
    return hasil


def baca_jadwal_utbk(ketentuan):
    baris = next(t for t in ketentuan if t.startswith("Jadwal:"))
    for potong in baris.removeprefix("Jadwal:").split(";"):
        m = POLA_TANGGAL.search(potong)
        if m:
            nama = huruf_besar(potong[:m.start()].strip())
            yield acara(nama + " UTBK-SNBT" if nama == "Pendaftaran" else nama, potong)


def baris_json(daftar):
    return "[\n" + ",\n".join("    " + json.dumps(x, ensure_ascii=False, separators=(",", ":")) for x in daftar) + "\n  ]"


def cari_sheet():
    calon = [p for p in AKAR.glob("*.xlsx") if not p.name.startswith("~$")]
    if len(calon) != 1:
        raise SheetSalah(f"Ada {len(calon)} file .xlsx di folder {AKAR.name}. Harus tepat satu, atau sebutkan namanya.")
    return calon[0]


def baca(sumber):
    """Seluruh isi sheet sebagai dict. Peringatan kecil dikumpulkan di daftar `peringatan`."""
    peringatan.clear()
    wb = openpyxl.load_workbook(sumber, data_only=True)

    beasiswa = [*baca_beasiswa(wb["Beasiswa S1"], "S1"), *baca_beasiswa(wb["Beasiswa S2"], "S2")]
    mandiri = list(baca_mandiri(wb["Jalur Mandiri S1 PTN"]))
    ptn, prodi, catatan_prodi = baca_patokan(wb["Patokan UTBK"])

    ws = wb["Patokan Rapor SNBP"]
    rapor = [[r[1], bersih(r[2]), r[3]] for r in ws.iter_rows(min_row=2, values_only=True) if r[1]]
    contoh_rapor = next(ws.iter_rows(min_row=2, max_row=2, values_only=True))
    sumber_rapor = {"teks": contoh_rapor[4], "link": contoh_rapor[5], "catatan": contoh_rapor[6]}

    ws = wb["SNBP & Rapor"]
    jadwal = [(a, b) for a, b in blok(ws, 1, "Jadwal SNBP") if b]
    snbp = {
        "aturan": [pecah_judul(a) for a, _ in blok(ws, 1, "Aturan resmi SNBP")],
        "jadwal": [acara(a, b) for a, b in jadwal],
        "catatanJadwal": next(a for a, b in blok(ws, 1, "Jadwal SNBP") if not b),
        "catatanKuota": bersih(ws.cell(baris_mulai(ws, 1, "Angka resmi kuota"), 1).value),
        "catatanRapor": bersih(ws.cell(baris_mulai(ws, 1, "Patokan rapor hanya"), 1).value),
        "sumber": [{"nama": a, "link": b} for a, b in blok(ws, 1, "Sumber") if b and b.startswith("http")],
    }

    ws = wb["Simulasi UTBK"]
    ketentuan = [(a, b) for a, b in blok(ws, 1, "Ketentuan resmi UTBK")]
    awal = baris_mulai(ws, 1, "Subtes UTBK") + 1
    utbk = {
        "jadwal": list(baca_jadwal_utbk([a for a, _ in ketentuan])),
        "ketentuan": [pecah_judul(a) for a, b in ketentuan if not b],
        "sumber": [{"nama": a.rstrip(":"), "link": b} for a, b in ketentuan if b],
        "contoh": [angka(ws.cell(r, 2).value) for r in range(awal, awal + 8)],
    }

    ws = wb["Mulai di sini"]
    # Baris yang hanya berlaku untuk Google Sheets tidak ikut ke web.
    khusus_sheet = {"Tab Bantuan", "Pakai salinan sendiri"}
    panduan = {
        "penting": [{"judul": a, "isi": b} for a, b in blok(ws, 2, "6. Penting") if a not in khusus_sheet],
        "istilah": [{"judul": a, "isi": b} for a, b in blok(ws, 2, "7. Istilah")],
        "status": {a: b.removeprefix("Status beasiswa: ").removeprefix("Status beasiswa atau jalur mandiri: ")
                   for a, b in blok(ws, 2, "4. Arti warna") if b.startswith("Status")},
    }

    dicek = max(cari_tanggal(b["dicek"])[0][2] for b in beasiswa + mandiri)

    semua_id = [b["id"] for b in beasiswa + mandiri]
    ganda = {i for i in semua_id if semua_id.count(i) > 1}
    if ganda:
        raise SheetSalah(f"Ada nama program yang sama persis: {ganda}")
    for b in beasiswa + mandiri:
        if b["link"] in LINK_PINDAH:
            peringatan.append(f"Link di sheet sudah mati, web memakai alamat baru: {b['nama']}: {LINK_PINDAH[b['link']]}")
            b["link"] = LINK_PINDAH[b["link"]]
        if not b["link"].startswith("http"):
            peringatan.append(f"Link resmi kosong atau bukan alamat web: {b['nama']}")

    return {
        "dicek": dicek.isoformat(), "beasiswa": beasiswa, "mandiri": mandiri, "ptn": ptn, "prodi": prodi, "catatanProdi": catatan_prodi,
        "rapor": rapor, "sumberRapor": sumber_rapor, "snbp": snbp, "utbk": utbk, "panduan": panduan,
    }


def tulis(data):
    per_baris = {"beasiswa", "mandiri", "ptn", "prodi", "catatanProdi", "rapor"}
    rapi = {"snbp", "utbk", "panduan"}
    versi = hashlib.sha256(json.dumps(data, ensure_ascii=False, sort_keys=True).encode()).hexdigest()[:12]
    bagian = {k: baris_json(v) if k in per_baris else json.dumps(v, ensure_ascii=False, indent=1 if k in rapi else None)
              for k, v in {"versi": versi, **data}.items()}
    tulis_aman(
        KELUARAN,
        "/* Dibuat otomatis dari sheet .xlsx. Jangan diedit di sini: ubah sheet-nya, web ini menyusul sendiri.\n"
        "   prodi: [nomor PTN, nama, patokan skor, daya tampung, keketatan %, nomor catatan] */\n"
        "window.DATA = {\n" + ",\n".join(f'  "{k}": {v}' for k, v in bagian.items()) + "\n};\n")
    return versi
