"""
05_validate_database.py
Veritabanını doğrular: tablo kontrolleri, satır sayıları ve JOIN sorguları çalıştırır.
"""

import os
import sqlite3

# Ana dizin (data_pipeline/) - scripts/ klasörünün bir üst dizini
BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUTPUT_DIR = os.path.join(BASE_DIR, "output")
DB_DOSYASI = os.path.join(OUTPUT_DIR, "app_database.sqlite")


def tablo_formatla(basliklar, satirlar, min_genislik=12):
    """Tabloyu formatlı şekilde yazdırır (tabulate yerine kendi implementasyonumuz)."""
    if not satirlar:
        print("    (Sonuç bulunamadı)")
        return

    # Sütun genişliklerini hesapla
    genislikler = []
    for i, baslik in enumerate(basliklar):
        max_gen = max(len(str(baslik)), min_genislik)
        for satir in satirlar:
            if i < len(satir):
                max_gen = max(max_gen, len(str(satir[i])))
        genislikler.append(max_gen)

    # Başlık satırı
    baslik_str = " | ".join(str(b).ljust(g) for b, g in zip(basliklar, genislikler))
    ayirac = "-+-".join("-" * g for g in genislikler)

    print(f"    {baslik_str}")
    print(f"    {ayirac}")

    # Veri satırları
    for satir in satirlar:
        satir_str = " | ".join(
            str(satir[i] if i < len(satir) else "").ljust(genislikler[i])
            for i in range(len(basliklar))
        )
        print(f"    {satir_str}")


def dogrulama_1(cursor):
    """Doğrulama 1: Programlar, üniversiteler ve puanlar JOIN sorgusu."""
    print(f"\n{'-'*60}")
    print(f"  DOĞRULAMA 1: Program - Üniversite - Puan Birleştirme")
    print(f"{'-'*60}")

    sql = """
        SELECT p.id,
               u.name as uni_name,
               p.program_name_raw,
               ps.base_score,
               ps.success_rank
        FROM programs p
        JOIN universities u ON p.university_id = u.id
        JOIN program_scores ps ON ps.program_id = p.id;
    """

    try:
        cursor.execute(sql)
        satirlar = cursor.fetchall()
        basliklar = ["ID", "Üniversite", "Program", "Taban Puan", "Başarı Sırası"]
        tablo_formatla(basliklar, satirlar)
        sonuc = len(satirlar) > 0
        durum = "[BASARILI] BAŞARILI" if sonuc else "[UYARI] UYARI: Sonuç bulunamadı"
        print(f"\n  {durum} - {len(satirlar)} kayıt bulundu")
        return sonuc
    except sqlite3.Error as e:
        print(f"\n  [HATA] HATA: {e}")
        return False


def dogrulama_2(cursor):
    """Doğrulama 2: Kariyer grupları ve maaş bilgileri JOIN sorgusu."""
    print(f"\n{'-'*60}")
    print(f"  DOĞRULAMA 2: Kariyer Grubu - Maaş Bilgileri")
    print(f"{'-'*60}")

    sql = """
        SELECT cg.name as kariyer_grubu,
               js.job_title,
               js.avg_salary
        FROM career_groups cg
        JOIN job_salaries js ON js.career_group_id = cg.id;
    """

    try:
        cursor.execute(sql)
        satirlar = cursor.fetchall()
        basliklar = ["Kariyer Grubu", "İş Unvanı", "Ortalama Maaş"]
        tablo_formatla(basliklar, satirlar)
        sonuc = len(satirlar) > 0
        durum = "[BASARILI] BAŞARILI" if sonuc else "[UYARI] UYARI: Sonuç bulunamadı"
        print(f"\n  {durum} - {len(satirlar)} kayıt bulundu")
        return sonuc
    except sqlite3.Error as e:
        print(f"\n  [HATA] HATA: {e}")
        return False


def dogrulama_3(cursor):
    """Doğrulama 3: Bölümler ve kariyer grupları JOIN sorgusu."""
    print(f"\n{'-'*60}")
    print(f"  DOĞRULAMA 3: Bölüm - Kariyer Grubu Eşleştirmesi")
    print(f"{'-'*60}")

    sql = """
        SELECT d.base_name,
               cg.name as kariyer_grubu
        FROM departments d
        JOIN career_groups cg ON d.career_group_id = cg.id;
    """

    try:
        cursor.execute(sql)
        satirlar = cursor.fetchall()
        basliklar = ["Bölüm Adı", "Kariyer Grubu"]
        tablo_formatla(basliklar, satirlar)
        sonuc = len(satirlar) > 0
        durum = "[BASARILI] BAŞARILI" if sonuc else "[UYARI] UYARI: Sonuç bulunamadı"
        print(f"\n  {durum} - {len(satirlar)} kayıt bulundu")
        return sonuc
    except sqlite3.Error as e:
        print(f"\n  [HATA] HATA: {e}")
        return False


def main():
    """Ana fonksiyon - veritabanı doğrulaması."""
    print("=" * 60)
    print("  YKS TERCİH ASİSTANI - Veritabanı Doğrulama")
    print("=" * 60)
    print(f"\nVeritabanı yolu: {DB_DOSYASI}")

    # Veritabanı kontrolü
    if not os.path.exists(DB_DOSYASI):
        print(f"\n[HATA] HATA: Veritabanı bulunamadı: {DB_DOSYASI}")
        print(f"  Önce 03_create_tables.py ve 04_insert_data.py betiklerini çalıştırın.")
        return

    # Veritabanı bağlantısı
    conn = sqlite3.connect(DB_DOSYASI)
    cursor = conn.cursor()

    # Yabancı anahtarları etkinleştir
    cursor.execute("PRAGMA foreign_keys = ON;")

    # Tablo listesi
    print(f"\n{'-'*60}")
    print(f"  TABLO LİSTESİ VE SATIR SAYILARI")
    print(f"{'-'*60}")

    cursor.execute("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name;")
    tablolar = cursor.fetchall()

    tablo_verileri = []
    for (tablo_adi,) in tablolar:
        cursor.execute(f"SELECT COUNT(*) FROM {tablo_adi};")
        sayi = cursor.fetchone()[0]
        tablo_verileri.append((tablo_adi, sayi))
        durum = "[OK]" if sayi > 0 else "*"
        print(f"  {durum} {tablo_adi}: {sayi} satır")

    toplam = sum(s for _, s in tablo_verileri)
    print(f"\n  Toplam: {len(tablolar)} tablo, {toplam} satır")

    # Doğrulama sorgularını çalıştır
    sonuclar = []

    sonuc1 = dogrulama_1(cursor)
    sonuclar.append(("Program-Üniversite-Puan Birleştirme", sonuc1))

    sonuc2 = dogrulama_2(cursor)
    sonuclar.append(("Kariyer Grubu-Maaş Bilgileri", sonuc2))

    sonuc3 = dogrulama_3(cursor)
    sonuclar.append(("Bölüm-Kariyer Grubu Eşleştirme", sonuc3))

    # Genel sonuç
    print(f"\n{'='*60}")
    print(f"  GENEL DOĞRULAMA SONUCU")
    print(f"{'='*60}")

    tum_basarili = True
    for test_adi, basarili in sonuclar:
        durum = "[BASARILI] BAŞARILI" if basarili else "[HATA] HATA"
        print(f"  {durum} : {test_adi}")
        if not basarili:
            tum_basarili = False

    if tum_basarili:
        print(f"\n Tüm doğrulamalar BAŞARILI! Veritabanı kullanıma hazır.")
    else:
        print(f"\n[UYARI] Bazı doğrulamalar başarısız oldu. Lütfen verileri kontrol edin.")

    conn.close()


if __name__ == "__main__":
    main()
