# HooKam — เว็บแอปแปลข้อความคำเมืองเหนือเป็นภาษากลาง

เว็บแอปพลิเคชันแปลข้อความคำเมืองเหนือ (Northern Thai) เป็นภาษาไทยกลาง (Central Thai) แบบเรียลไทม์ (Live Typing) โดยใช้สถาปัตยกรรมแบบผสม (**Hybrid NLP + LLM**) ระหว่างพจนานุกรมคำเมืองท้องถิ่น (`PyThaiNLP` + `SQLite`) และ `Google Gemini API`

## โครงสร้างโปรเจค

```text
HooKam/
├── data/
│   ├── kam_mueang_vocab.csv       # คลังคำศัพท์คำเมืองตั้งต้น (Source of Truth / Sync กับ Google Sheets)
│   └── hookam.db                  # ฐานข้อมูล SQLite (สร้างจากสคริปต์ import)
├── backend/
│   ├── app/
│   │   ├── main.py                # FastAPI entry point (กำลังจะพัฒนา)
│   │   ├── nlp/                   # ระบบตัดคำ PyThaiNLP + Custom Dictionary Lookup
│   │   └── services/              # เชื่อมต่อ Google Gemini API
│   └── requirements.txt           # Python dependencies
├── frontend/
│   └── .gitkeep                   # หน้าเว็บ Mobile-first + Live Typing (Debounce)
├── scripts/
│   └── build_sqlite.py            # สคริปต์แปลง CSV -> SQLite และตรวจสอบข้อมูลซ้ำ
├── .env.example                   # ตัวอย่างไฟล์ตั้งค่า API Key
├── .gitignore
└── README.md
```

## โครงสร้างไฟล์คำศัพท์ (`data/kam_mueang_vocab.csv`)

| คอลัมน์ | ความหมาย | ตัวอย่าง |
| :--- | :--- | :--- |
| `kam_mueang` | คำศัพท์คำเมืองเหนือ (ตัวเขียนภาษาไทย) | `ยะหยัง` |
| `pronunciation` | คำอ่านออกเสียง | `ยะ-หยัง` |
| `central_thai` | ความหมายภาษาไทยกลาง | `ทำอะไร` |
| `category` | หมวดหมู่คำศัพท์ | `คำถามและคำลงท้าย` |
| `province` | จังหวัด/ถิ่นที่ใช้เด่น | `ทั่วไป (ล้านนา)`, `เชียงใหม่`, `เชียงราย`, `ลำปาง`, `แพร่`, `น่าน` |

## การเริ่มต้นใช้งานเบื้องต้น

```bash
# 1. สร้าง Virtual Environment และติดตั้งแพ็กเกจ
python -m venv .venv
.venv\Scripts\activate
pip install -r backend/requirements.txt

# 2. (ทางเลือก) ตั้งค่า Gemini API Key สำหรับโหมด Hybrid AI
copy .env.example .env
# จากนั้นแก้ไขไฟล์ .env ใส่ GEMINI_API_KEY

# 3. แปลงไฟล์ CSV เป็นฐานข้อมูล SQLite
python scripts/build_sqlite.py

# 4. เปิดใช้งานเว็บแอป (FastAPI + Frontend)
uvicorn backend.app.main:app --reload
# เปิดเบราว์เซอร์ไปที่ http://127.0.0.1:8000
```
