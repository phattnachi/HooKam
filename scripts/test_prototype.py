"""
สคริปต์ทดสอบ Prototype ระบบ Hybrid Translation:
1. ตัดคำด้วย PyThaiNLP + Custom Dictionary (412 คำเมือง)
2. จับคู่ความหมายรายคำจาก SQLite (Word-by-word breakdown)
3. สร้างคำแปลเบื้องต้น (Dictionary Baseline)
4. ส่งต่อให้ Google Gemini API เรียบเรียงประโยค (หากตั้งค่า GEMINI_API_KEY ใน .env)

วิธีใช้งาน:
  python scripts/test_prototype.py
  python scripts/test_prototype.py --text "เปิ้นกึ๊ดเติงหาตั๋วขนาดเน้อ" --province "เชียงใหม่"
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from backend.app.nlp.dictionary import KamMueangDictionary
from backend.app.nlp.segmenter import KamMueangSegmenter
from backend.app.services.gemini_service import GeminiRefinementService

SAMPLE_CASES = [
    ("ทั่วไป (ล้านนา)", "วันนี้เปิ้นไค่ไปแอ่วกาด กิ๋นข้าวซอยลำแต๊ๆ เจ้า"),
    ("เชียงใหม่", "จะอี้ก่ได้ ขะเจ้าบ่จ่างยะก๋านอันนี้ ต๋ามสบายเน้อ"),
    ("เชียงราย", "เมื่อเจ๊าตั๋วกิ๋นข้าวงายละกา วันพูกเฮาจะปิ๊กบ้านตางใด"),
    ("ลำปาง", "ผ่อลอ กาดกองต้าคนนักขนาด เตียวจนอิด กั๊ดต๊องปอละ"),
    ("แพร่", "บ่จ้ายจะไดเน้อ บ่าหนัดตี้กาดน้ำทองวันนี้ถูกขนาด กิ๋นขนมจีนน้ำย้อยตวย"),
    ("น่าน", "กาดเจ๊ามีบ่าแขว่นกับบ่าเต้าปะล้ำปะเหลือ อู้ม่วนจ๊าดม่วนเน้อ"),
]


def run_case(
    segmenter: KamMueangSegmenter,
    gemini: GeminiRefinementService,
    text: str,
    province: str | None = None,
) -> None:
    breakdown = segmenter.analyze(text, province=province)
    baseline = segmenter.build_baseline_translation(breakdown)
    coverage = segmenter.dictionary_coverage(breakdown)

    print("=" * 72)
    print(f"ถิ่นอ้างอิง : {province or 'ทั่วไป (ล้านนา)'}")
    print(f"ต้นฉบับ   : {text}")
    print(f"ผลตัดคำ   : {' | '.join(b.token for b in breakdown if b.token.strip())}")
    print(f"พบในคลัง  : {coverage}%")
    print("-" * 72)
    print(f"{'คำเมือง':<16} | {'คำอ่าน':<18} | {'ความหมายภาษากลาง':<26} | {'ถิ่น'}")
    print("-" * 72)
    for b in breakdown:
        if not b.token.strip():
            continue
        if b.matched:
            print(
                f"{b.token:<16} | {b.pronunciation or '-':<18} | "
                f"{b.central_thai or '-':<26} | {b.province or '-'}"
            )
        else:
            print(f"{b.token:<16} | {'-':<18} | {'(ใช้คำเดิม / ไม่พบในคลัง)':<26} | -")

    print("-" * 72)
    print(f"[Baseline แทนคำตรงตัว] : {baseline}")

    if gemini.is_configured:
        res = gemini.refine(text, breakdown, province=province)
        if res.used_ai and res.translated_text:
            print(f"[Hybrid + Gemini ({res.model})] : {res.translated_text}")
        else:
            print(f"[Gemini Error] : {res.error}")
    else:
        print(
            "[Hybrid + Gemini] : (ข้าม — ยังไม่ได้ตั้งค่า GEMINI_API_KEY ในไฟล์ .env)"
        )


def main() -> None:
    parser = argparse.ArgumentParser(description="ทดสอบ Prototype แปลคำเมือง HooKam")
    parser.add_argument("--text", type=str, help="ประโยคคำเมืองที่ต้องการทดสอบ")
    parser.add_argument("--province", type=str, default=None, help="จังหวัดอ้างอิง")
    args = parser.parse_args()

    dictionary = KamMueangDictionary()
    segmenter = KamMueangSegmenter(dictionary)
    gemini = GeminiRefinementService()

    print(
        f"โหลดคลังคำศัพท์สำเร็จ: {dictionary.size} คำ | "
        f"Gemini API: {'พร้อมใช้งาน (' + gemini.model + ')' if gemini.is_configured else 'ยังไม่ตั้งค่า .env'}"
    )

    if args.text:
        run_case(segmenter, gemini, args.text, province=args.province)
    else:
        for prov, sentence in SAMPLE_CASES:
            run_case(segmenter, gemini, sentence, province=prov)
    print("=" * 72)


if __name__ == "__main__":
    main()
