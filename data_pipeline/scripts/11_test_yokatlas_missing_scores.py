"""
11_test_yokatlas_missing_scores.py
YÖK Atlas'tan tek bir program için taban puan ve başarı sırası çekme testi.

Test Programı:
  Muş Alparslan Üniversitesi - Yazılım Mühendisliği
  Program Kodu: 107890053
  Seviye: Lisans
  URL: https://yokatlas.yok.gov.tr/lisans.php?y=107890053

Kullanım:
  python scripts/11_test_yokatlas_missing_scores.py
"""

import re
import requests
from bs4 import BeautifulSoup

# ── Test Parametreleri ────────────────────────────────────────────────────────
PROGRAM_CODE = "107890053"
PROGRAM_LEVEL = "Lisans"
URL = f"https://yokatlas.yok.gov.tr/lisans.php?y={PROGRAM_CODE}"

HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
                  "(KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36",
    "Accept-Language": "tr-TR,tr;q=0.9,en-US;q=0.8,en;q=0.7",
}

AYIRICI = "=" * 60


def main():
    print(f"\n{AYIRICI}")
    print("  YÖK ATLAS TEK PROGRAM TEST SCRİPTİ")
    print(AYIRICI)
    print(f"  Program Kodu : {PROGRAM_CODE}")
    print(f"  Seviye       : {PROGRAM_LEVEL}")
    print(f"  URL          : {URL}")
    print(AYIRICI)

    # ── Sayfayı çek ──────────────────────────────────────────────────────
    print("\n  [1] Sayfa çekiliyor...")
    try:
        response = requests.get(URL, headers=HEADERS, timeout=30)
        response.raise_for_status()
        response.encoding = "utf-8"
    except requests.RequestException as e:
        print(f"  [X] İstek hatası: {e}")
        return

    print(f"  [OK] HTTP {response.status_code} — {len(response.text)} karakter alındı")

    # ── HTML'i parse et ──────────────────────────────────────────────────
    print("\n  [2] HTML parse ediliyor...")
    soup = BeautifulSoup(response.text, "html.parser")

    page_title = soup.title.string.strip() if soup.title else "(başlık yok)"
    print(f"  Sayfa başlığı: {page_title}")

    # ── Taban puan ve başarı sırası ara ──────────────────────────────────
    print("\n  [3] Taban puan ve başarı sırası aranıyor...")

    taban_puan = None
    basari_sirasi = None

    html_text = response.text

    # Yöntem 1: Tablolardan ara
    tables = soup.find_all("table")
    print(f"  Bulunan tablo sayısı: {len(tables)}")

    for i, table in enumerate(tables):
        table_text = table.get_text()

        # "Taban Puan" veya "Taban Puanı" içeren satırları ara
        if "Taban Puan" in table_text or "taban puan" in table_text.lower():
            print(f"\n  [!] Tablo #{i} — 'Taban Puan' bulundu!")
            rows = table.find_all("tr")
            for row in rows:
                cells = row.find_all(["td", "th"])
                cell_texts = [c.get_text(strip=True) for c in cells]
                row_text = " | ".join(cell_texts)

                if "taban puan" in row_text.lower():
                    print(f"      → {row_text}")
                    # Sayısal değer çıkar
                    for cell in cells:
                        val = cell.get_text(strip=True).replace(",", ".")
                        try:
                            num = float(val)
                            if 100 < num < 600:  # Makul puan aralığı
                                taban_puan = num
                                print(f"      ✓ Taban Puan bulundu: {taban_puan}")
                        except ValueError:
                            pass

        # "Başarı Sırası" içeren satırları ara
        if "Başarı Sırası" in table_text or "başarı sırası" in table_text.lower():
            if "Tablo #{i}" not in str(locals().get("_printed_tables", [])):
                print(f"\n  [!] Tablo #{i} — 'Başarı Sırası' bulundu!")
            rows = table.find_all("tr")
            for row in rows:
                cells = row.find_all(["td", "th"])
                cell_texts = [c.get_text(strip=True) for c in cells]
                row_text = " | ".join(cell_texts)

                if "başarı sırası" in row_text.lower():
                    print(f"      → {row_text}")
                    for cell in cells:
                        val = cell.get_text(strip=True).replace(".", "").replace(",", "")
                        try:
                            num = int(val)
                            if num > 0:
                                basari_sirasi = num
                                print(f"      ✓ Başarı Sırası bulundu: {basari_sirasi}")
                        except ValueError:
                            pass

    # Yöntem 2: Regex ile tüm HTML'de ara
    if taban_puan is None:
        print("\n  [4] Tablo yöntemi başarısız, regex ile aranıyor...")

        # Taban puan regex
        puan_patterns = [
            r"[Tt]aban\s*[Pp]uan[ıi]?\s*[:\s]*(\d{3}[.,]\d+)",
            r"(\d{3}[.,]\d{3,})\s*</td>",
        ]
        for pat in puan_patterns:
            match = re.search(pat, html_text)
            if match:
                val = match.group(1).replace(",", ".")
                try:
                    taban_puan = float(val)
                    print(f"      ✓ Regex ile Taban Puan bulundu: {taban_puan}")
                    break
                except ValueError:
                    pass

    if basari_sirasi is None:
        # Başarı sırası regex
        sira_patterns = [
            r"[Bb]aşarı\s*[Ss]ırası\s*[:\s]*(\d[\d.]*)",
            r"[Ss]ıra\s*[:\s]*(\d[\d.]*)",
        ]
        for pat in sira_patterns:
            match = re.search(pat, html_text)
            if match:
                val = match.group(1).replace(".", "")
                try:
                    basari_sirasi = int(val)
                    print(f"      ✓ Regex ile Başarı Sırası bulundu: {basari_sirasi}")
                    break
                except ValueError:
                    pass

    # ── Sonuç ────────────────────────────────────────────────────────────
    print(f"\n{AYIRICI}")
    print("  SONUÇ")
    print(AYIRICI)
    print(f"  program_code  : {PROGRAM_CODE}")
    print(f"  taban_puan    : {taban_puan if taban_puan else 'BULUNAMADI'}")
    print(f"  basari_sirasi : {basari_sirasi if basari_sirasi else 'BULUNAMADI'}")
    print(AYIRICI)

    # ── Bulunamazsa HTML'in ilk 2000 karakterini yazdır ──────────────────
    if taban_puan is None and basari_sirasi is None:
        print("\n  [!] Hiçbir veri bulunamadı. HTML'in ilk 2000 karakteri:\n")
        print("-" * 60)
        print(response.text[:2000])
        print("-" * 60)

    print()


if __name__ == "__main__":
    main()
