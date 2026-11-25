"""
11_test_yokatlas_api.py
YÖK Atlas API'sini kullanarak program verilerini çekme testi.
"""

import json
import requests

# ── API Parametreleri ─────────────────────────────────────────────────────────
API_URL = "https://yokatlas.yok.gov.tr/api/tercih-kilavuz/search"
PROGRAM_CODE = "107890053"

HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36",
    "Content-Type": "application/json",
    "Referer": f"https://yokatlas.yok.gov.tr/lisans.php?y={PROGRAM_CODE}"
}

PAYLOAD = {
    "filters": {
        "kilavuzKodu": PROGRAM_CODE
    },
    "page": 0,
    "size": 20,
    "sortBy": "basariSirasi",
    "direction": "ASC"
}

AYIRICI = "=" * 60


def main():
    print(f"\n{AYIRICI}")
    print("  YÖK ATLAS API TEST SCRİPTİ")
    print(AYIRICI)
    print(f"  Hedef URL    : {API_URL}")
    print(f"  Program Kodu : {PROGRAM_CODE}")
    print(AYIRICI)

    try:
        # POST isteği gönder
        response = requests.post(API_URL, headers=HEADERS, json=PAYLOAD, timeout=30)

        # İstek başarılı mı?
        if response.status_code == 200:
            print("  [OK] İstek başarılı (HTTP 200)")
            data = response.json()

            # content var mı ve boş değil mi?
            if "content" in data and len(data["content"]) > 0:
                item = data["content"][0]

                print(f"\n{'-' * 40}")
                print(f"  Kılavuz Kodu : {item.get('kilavuzKodu')}")
                print(f"  Üniversite   : {item.get('universiteAdi')}")
                print(f"  Birim Adı    : {item.get('birimAdi')}")
                print(f"  Puan Türü    : {item.get('puanTuru')}")
                print(f"  Kontenjan    : {item.get('kontenjan')}")
                print(f"  Min Puan     : {item.get('minPuan')}")
                print(f"  Başarı Sırası: {item.get('basariSirasi')}")
                print(f"{'-' * 40}")
            else:
                print("\n  [!] İstek başarılı fakat 'content' boş döndü!")
                print("  Dönen Yanıt:")
                print(json.dumps(data, indent=2, ensure_ascii=False))
        else:
            print(f"\n  [X] HTTP Hata Kodu: {response.status_code}")
            print("  Yanıt İçeriği:")
            print(response.text)

    except Exception as e:
        print(f"\n  [X] Bir hata oluştu: {e}")

    print(f"\n{AYIRICI}\n")


if __name__ == "__main__":
    main()
