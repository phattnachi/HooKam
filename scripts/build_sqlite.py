"""
แปลงไฟล์คลังคำศัพท์ CSV (data/kam_mueang_vocab.csv) เป็นฐานข้อมูล SQLite (data/hookam.db)
พร้อมตรวจสอบความสมบูรณ์ของข้อมูลและรายงานสถิติตามจังหวัดและหมวดหมู่
"""

import csv
import sqlite3
from collections import Counter
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
CSV_PATH = ROOT_DIR / "data" / "kam_mueang_vocab.csv"
DB_PATH = ROOT_DIR / "data" / "hookam.db"


def build_database() -> None:
    if not CSV_PATH.exists():
        raise FileNotFoundError(f"ไม่พบไฟล์ CSV ที่: {CSV_PATH}")

    rows = []
    seen = set()
    duplicates = []

    with CSV_PATH.open("r", encoding="utf-8-sig", newline="") as f:
        reader = csv.DictReader(f)
        expected_cols = ["kam_mueang", "pronunciation", "central_thai", "category", "province"]
        if reader.fieldnames != expected_cols:
            raise ValueError(
                f"คอลัมน์ไม่ตรงตามรูปแบบที่กำหนด: พบ {reader.fieldnames}, ต้องการ {expected_cols}"
            )

        for idx, row in enumerate(reader, start=2):
            km = (row.get("kam_mueang") or "").strip()
            pron = (row.get("pronunciation") or "").strip()
            ct = (row.get("central_thai") or "").strip()
            cat = (row.get("category") or "").strip()
            prov = (row.get("province") or "ทั่วไป (ล้านนา)").strip()

            if not km or not ct:
                print(f"[ข้าม] แถวที่ {idx}: ข้อมูลไม่ครบ ({row})")
                continue

            key = (km, prov)
            if key in seen:
                duplicates.append((idx, km, prov))
                continue

            seen.add(key)
            rows.append((km, pron, ct, cat, prov))

    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    try:
        cur = conn.cursor()
        cur.execute("DROP TABLE IF EXISTS vocabulary")
        cur.execute(
            """
            CREATE TABLE vocabulary (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                kam_mueang TEXT NOT NULL,
                pronunciation TEXT,
                central_thai TEXT NOT NULL,
                category TEXT,
                province TEXT NOT NULL DEFAULT 'ทั่วไป (ล้านนา)',
                UNIQUE(kam_mueang, province)
            )
            """
        )
        cur.execute("CREATE INDEX idx_vocab_kam_mueang ON vocabulary(kam_mueang)")
        cur.execute("CREATE INDEX idx_vocab_category ON vocabulary(category)")
        cur.execute("CREATE INDEX idx_vocab_province ON vocabulary(province)")

        cur.executemany(
            """
            INSERT INTO vocabulary (kam_mueang, pronunciation, central_thai, category, province)
            VALUES (?, ?, ?, ?, ?)
            """,
            rows,
        )
        conn.commit()
    finally:
        conn.close()

    prov_counts = Counter(r[4] for r in rows)
    cat_counts = Counter(r[3] for r in rows)
    print(f"นำเข้าข้อมูลสำเร็จ: {len(rows)} คำ -> {DB_PATH}")
    if duplicates:
        print(f"พบคำซ้ำที่ถูกข้าม: {len(duplicates)} รายการ -> {duplicates}")

    print("\nสรุปจำนวนคำตามจังหวัด/ถิ่น:")
    for prov, cnt in prov_counts.most_common():
        print(f"  - {prov}: {cnt} คำ")

    print("\nสรุปจำนวนคำตามหมวดหมู่:")
    for cat, cnt in cat_counts.most_common():
        print(f"  - {cat}: {cnt} คำ")


if __name__ == "__main__":
    build_database()
