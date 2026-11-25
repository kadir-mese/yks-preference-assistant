import os
import pandas as pd

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW_OSYM_DIR = os.path.join(BASE_DIR, "raw", "osym")

def inspect_excel(file_path):
    print("\n" + "=" * 80)
    print(f"Dosya: {os.path.basename(file_path)}")
    print("=" * 80)

    try:
        excel_file = pd.ExcelFile(file_path)
        print("Sayfalar:", excel_file.sheet_names)

        for sheet in excel_file.sheet_names:
            print("\n--- Sayfa:", sheet, "---")

            # İlk 15 satırı başlıksız oku ki gerçek başlık nerede görelim
            df_preview = pd.read_excel(file_path, sheet_name=sheet, header=None, nrows=15)

            print(df_preview.to_string())

            print("\nTahmini kolonlar için header=0 denemesi:")
            df = pd.read_excel(file_path, sheet_name=sheet, header=0, nrows=5)
            print(df.columns.tolist())
            print(df.head().to_string())

    except Exception as e:
        print(f"HATA: {e}")

def main():
    if not os.path.exists(RAW_OSYM_DIR):
        print(f"Klasör bulunamadı: {RAW_OSYM_DIR}")
        return

    files = [
        f for f in os.listdir(RAW_OSYM_DIR)
        if f.endswith(".xlsx") or f.endswith(".xls")
    ]

    if not files:
        print("raw/osym klasöründe Excel dosyası bulunamadı.")
        return

    print(f"{len(files)} Excel dosyası bulundu.")

    for file_name in files:
        file_path = os.path.join(RAW_OSYM_DIR, file_name)
        inspect_excel(file_path)

if __name__ == "__main__":
    main()
