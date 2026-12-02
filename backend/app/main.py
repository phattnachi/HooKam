"""
HooKam FastAPI Backend
ให้บริการ API แปลข้อความคำเมืองเหนือ <-> ภาษากลางแบบ Hybrid (PyThaiNLP + SQLite + Gemini API)
พร้อมเสิร์ฟหน้าเว็บ Frontend จากโฟลเดอร์ frontend/
"""

from __future__ import annotations

import sqlite3
import time
from pathlib import Path
from typing import List, Literal, Optional

from fastapi import FastAPI, Header, Query
from fastapi.concurrency import run_in_threadpool
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from .nlp.dictionary import DEFAULT_DB_PATH, KamMueangDictionary
from .nlp.segmenter import KamMueangSegmenter
from .services.gemini_service import GeminiRefinementService

ROOT_DIR = Path(__file__).resolve().parents[2]
FRONTEND_DIR = ROOT_DIR / "frontend"

PROVINCES = [
    "ทั่วไป (ล้านนา)",
    "เชียงใหม่",
    "เชียงราย",
    "ลำปาง",
    "แพร่",
    "น่าน",
]

app = FastAPI(
    title="HooKam API",
    description="API แปลข้อความคำเมืองเหนือ <-> ภาษากลาง (Hybrid NLP + Gemini)",
    version="0.2.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# โหลดคลังคำศัพท์และตัวตัดคำครั้งเดียวตอนเปิดเซิร์ฟเวอร์
dictionary = KamMueangDictionary()
segmenter = KamMueangSegmenter(dictionary)
gemini_service = GeminiRefinementService()


class TranslateRequest(BaseModel):
    text: str = Field(..., max_length=1000, description="ข้อความต้นฉบับ")
    province: Optional[str] = Field(
        default="ทั่วไป (ล้านนา)", description="จังหวัด/ถิ่นอ้างอิง"
    )
    direction: Literal["km_to_th", "th_to_km"] = Field(
        default="km_to_th",
        description="ทิศทางการแปล: km_to_th (คำเมือง->ไทยกลาง) หรือ th_to_km (ไทยกลาง->คำเมือง)",
    )
    use_ai: bool = Field(
        default=True, description="เปิดใช้ Gemini API ช่วยเรียบเรียงประโยคหรือไม่"
    )


class TokenBreakdownOut(BaseModel):
    token: str
    matched: bool
    kam_mueang: Optional[str] = None
    pronunciation: Optional[str] = None
    central_thai: Optional[str] = None
    category: Optional[str] = None
    province: Optional[str] = None


class AlternativeEntryOut(BaseModel):
    kam_mueang: str
    pronunciation: str
    central_thai: str
    category: str
    province: str


class TranslateResponse(BaseModel):
    original_text: str
    province: str
    direction: Literal["km_to_th", "th_to_km"]
    translated_text: str
    baseline_translation: str
    used_ai: bool
    ai_model: str
    ai_error: Optional[str] = None
    coverage_percent: float
    elapsed_ms: int
    breakdown: List[TokenBreakdownOut]
    alternatives: List[AlternativeEntryOut] = Field(default_factory=list)


@app.get("/api/health")
def health_check():
    return {
        "status": "ok",
        "vocab_count": dictionary.size,
        "provinces": PROVINCES,
        "gemini_ready": gemini_service.is_configured,
        "gemini_model": gemini_service.model,
    }


@app.post("/api/translate", response_model=TranslateResponse)
async def translate_text(
    payload: TranslateRequest,
    x_gemini_api_key: Optional[str] = Header(default=None, alias="X-Gemini-API-Key"),
):
    start = time.perf_counter()
    text = payload.text.strip()
    province = payload.province or "ทั่วไป (ล้านนา)"
    direction = payload.direction

    if not text:
        return TranslateResponse(
            original_text="",
            province=province,
            direction=direction,
            translated_text="",
            baseline_translation="",
            used_ai=False,
            ai_model=gemini_service.model,
            coverage_percent=0.0,
            elapsed_ms=0,
            breakdown=[],
        )

    breakdown = segmenter.analyze(text, province=province, direction=direction)
    baseline = segmenter.build_baseline_translation(breakdown, direction=direction)
    coverage = segmenter.dictionary_coverage(breakdown)
    alt_entries = dictionary.find_alternatives(
        [b.token for b in breakdown if b.token.strip()],
        direction=direction,
        limit=12,
    )

    final_translation = baseline
    used_ai = False
    ai_error = None
    has_key = bool((x_gemini_api_key or "").strip()) or gemini_service.is_configured

    if payload.use_ai and has_key:
        refinement = await run_in_threadpool(
            gemini_service.refine, text, breakdown, province, direction, x_gemini_api_key
        )
        if refinement.used_ai and refinement.translated_text:
            final_translation = refinement.translated_text
            used_ai = True
        else:
            ai_error = refinement.error
    elif payload.use_ai and not has_key:
        ai_error = "ยังไม่ได้ตั้งค่า GEMINI_API_KEY (กดปุ่มเมนู ☰ เพื่อเพิ่ม API Key)"

    elapsed_ms = int((time.perf_counter() - start) * 1000)

    return TranslateResponse(
        original_text=text,
        province=province,
        direction=direction,
        translated_text=final_translation,
        baseline_translation=baseline,
        used_ai=used_ai,
        ai_model=gemini_service.model,
        ai_error=ai_error,
        coverage_percent=coverage,
        elapsed_ms=elapsed_ms,
        breakdown=[
            TokenBreakdownOut(**b.to_dict())
            for b in breakdown
            if b.token.strip()
        ],
        alternatives=[
            AlternativeEntryOut(
                kam_mueang=a.kam_mueang,
                pronunciation=a.pronunciation,
                central_thai=a.central_thai,
                category=a.category,
                province=a.province,
            )
            for a in alt_entries
        ],
    )


@app.get("/api/suggest")
def suggest_words(
    q: str = Query(default="", description="คำที่กำลังพิมพ์"),
    direction: Literal["km_to_th", "th_to_km"] = Query(default="km_to_th"),
    province: str = Query(default="ทั่วไป (ล้านนา)"),
    limit: int = Query(default=5, ge=1, le=10),
):
    query = q.strip()
    if not query or len(query) > 30 or not DEFAULT_DB_PATH.exists():
        return {"items": []}

    conn = sqlite3.connect(DEFAULT_DB_PATH)
    conn.row_factory = sqlite3.Row
    try:
        cur = conn.cursor()
        prefix = f"{query}%"
        contains = f"%{query}%"
        if direction == "th_to_km":
            cur.execute(
                """
                SELECT kam_mueang, pronunciation, central_thai, province
                FROM vocabulary
                WHERE central_thai LIKE ?
                ORDER BY
                    CASE WHEN central_thai LIKE ? THEN 0 ELSE 1 END,
                    CASE WHEN province = ? THEN 0 WHEN province = 'ทั่วไป (ล้านนา)' THEN 1 ELSE 2 END,
                    LENGTH(central_thai) ASC
                LIMIT ?
                """,
                (contains, prefix, province, limit),
            )
            items = [
                {
                    "source": row["central_thai"].split("/")[0].split("(")[0].strip(),
                    "target": row["kam_mueang"],
                    "pronunciation": row["pronunciation"] or "",
                    "province": row["province"],
                }
                for row in cur.fetchall()
            ]
        else:
            cur.execute(
                """
                SELECT kam_mueang, pronunciation, central_thai, province
                FROM vocabulary
                WHERE kam_mueang LIKE ?
                ORDER BY
                    CASE WHEN kam_mueang LIKE ? THEN 0 ELSE 1 END,
                    CASE WHEN province = ? THEN 0 WHEN province = 'ทั่วไป (ล้านนา)' THEN 1 ELSE 2 END,
                    LENGTH(kam_mueang) ASC
                LIMIT ?
                """,
                (contains, prefix, province, limit),
            )
            items = [
                {
                    "source": row["kam_mueang"],
                    "target": row["central_thai"].split("/")[0].split("(")[0].strip(),
                    "pronunciation": row["pronunciation"] or "",
                    "province": row["province"],
                }
                for row in cur.fetchall()
            ]

        # Deduplicate identical source+target pairs
        unique_items = []
        seen = set()
        for it in items:
            key = (it["source"], it["target"])
            if key not in seen and it["source"]:
                seen.add(key)
                unique_items.append(it)
        return {"items": unique_items}
    finally:
        conn.close()


@app.get("/api/vocab")
def search_vocabulary(
    q: str = Query(default="", description="คำค้นหา (คำเมืองหรือภาษากลาง)"),
    province: str = Query(default="", description="กรองตามจังหวัด"),
    limit: int = Query(default=40, ge=1, le=200),
):
    if not DEFAULT_DB_PATH.exists():
        return {"items": [], "total": 0}

    conn = sqlite3.connect(DEFAULT_DB_PATH)
    conn.row_factory = sqlite3.Row
    try:
        clauses = []
        params: list = []

        if q.strip():
            like = f"%{q.strip()}%"
            clauses.append(
                "(kam_mueang LIKE ? OR central_thai LIKE ? OR pronunciation LIKE ?)"
            )
            params.extend([like, like, like])

        if province.strip() and province.strip() != "ทั้งหมด":
            clauses.append("province = ?")
            params.append(province.strip())

        where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""

        cur = conn.cursor()
        cur.execute(f"SELECT COUNT(*) FROM vocabulary {where_sql}", params)
        total = cur.fetchone()[0]

        cur.execute(
            f"""
            SELECT kam_mueang, pronunciation, central_thai, category, province
            FROM vocabulary
            {where_sql}
            ORDER BY id ASC
            LIMIT ?
            """,
            [*params, limit],
        )
        items = [dict(row) for row in cur.fetchall()]
        return {"items": items, "total": total}
    finally:
        conn.close()


if FRONTEND_DIR.exists():
    app.mount("/static", StaticFiles(directory=FRONTEND_DIR), name="static")

    @app.get("/")
    def serve_index():
        return FileResponse(FRONTEND_DIR / "index.html")
