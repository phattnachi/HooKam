"""
โหลดและค้นหาคำศัพท์คำเมืองจากฐานข้อมูล SQLite (data/hookam.db)
รองรับทั้งการค้นหา คำเมือง -> ภาษากลาง (Forward) และ ภาษากลาง -> คำเมือง (Reverse)
พร้อมให้ความสำคัญกับจังหวัด (province) ที่เลือก
"""

from __future__ import annotations

import csv
import re
import sqlite3
from dataclasses import dataclass
from pathlib import Path
from typing import Dict, List, Optional, Set

ROOT_DIR = Path(__file__).resolve().parents[3]
DEFAULT_DB_PATH = ROOT_DIR / "data" / "hookam.db"
DEFAULT_CSV_PATH = ROOT_DIR / "data" / "kam_mueang_vocab.csv"


def _extract_central_terms(central_thai: str) -> List[str]:
    """แตกความหมายภาษากลางที่คั่นด้วย '/' และตัดวงเล็บคำอธิบายออก"""
    terms: List[str] = []
    for part in central_thai.split("/"):
        cleaned = re.sub(r"\s*\([^)]*\)", "", part).strip()
        if cleaned:
            terms.append(cleaned)
    return terms


@dataclass(frozen=True)
class VocabEntry:
    kam_mueang: str
    pronunciation: str
    central_thai: str
    category: str
    province: str

    @property
    def primary_meaning(self) -> str:
        """คืนความหมายหลัก (ตัวแรกก่อนเครื่องหมาย '/') สำหรับทำคำแปลเบื้องต้น"""
        terms = _extract_central_terms(self.central_thai)
        return terms[0] if terms else self.central_thai.strip()


class KamMueangDictionary:
    def __init__(
        self,
        db_path: Path = DEFAULT_DB_PATH,
        csv_path: Path = DEFAULT_CSV_PATH,
    ) -> None:
        self.db_path = Path(db_path)
        self.csv_path = Path(csv_path)
        self._entries: Dict[str, List[VocabEntry]] = {}
        self._reverse_entries: Dict[str, List[VocabEntry]] = {}
        self.load()

    def load(self) -> None:
        self._entries.clear()
        self._reverse_entries.clear()
        if self.db_path.exists():
            self._load_from_sqlite()
        elif self.csv_path.exists():
            self._load_from_csv()
        else:
            raise FileNotFoundError(
                f"ไม่พบฐานข้อมูลคำศัพท์ทั้งที่ {self.db_path} และ {self.csv_path}"
            )

    def _add_entry(self, entry: VocabEntry) -> None:
        self._entries.setdefault(entry.kam_mueang, []).append(entry)
        for term in _extract_central_terms(entry.central_thai):
            self._reverse_entries.setdefault(term, []).append(entry)

    def _load_from_sqlite(self) -> None:
        conn = sqlite3.connect(self.db_path)
        try:
            cur = conn.cursor()
            cur.execute(
                """
                SELECT kam_mueang, pronunciation, central_thai, category, province
                FROM vocabulary
                """
            )
            for km, pron, ct, cat, prov in cur.fetchall():
                self._add_entry(
                    VocabEntry(
                        kam_mueang=km,
                        pronunciation=pron or "",
                        central_thai=ct,
                        category=cat or "",
                        province=prov or "ทั่วไป (ล้านนา)",
                    )
                )
        finally:
            conn.close()

    def _load_from_csv(self) -> None:
        with self.csv_path.open("r", encoding="utf-8-sig", newline="") as f:
            reader = csv.DictReader(f)
            for row in reader:
                km = (row.get("kam_mueang") or "").strip()
                ct = (row.get("central_thai") or "").strip()
                if not km or not ct:
                    continue
                self._add_entry(
                    VocabEntry(
                        kam_mueang=km,
                        pronunciation=(row.get("pronunciation") or "").strip(),
                        central_thai=ct,
                        category=(row.get("category") or "").strip(),
                        province=(row.get("province") or "ทั่วไป (ล้านนา)").strip(),
                    )
                )

    @property
    def size(self) -> int:
        return sum(len(v) for v in self._entries.values())

    def words(self) -> Set[str]:
        """คืนชุดคำศัพท์คำเมืองทั้งหมดเพื่อนำไปสร้าง Custom Dictionary ให้ PyThaiNLP"""
        return set(self._entries.keys())

    def central_words(self) -> Set[str]:
        """คืนชุดคำภาษากลางทั้งหมดสำหรับโหมดแปล ภาษากลาง -> คำเมือง"""
        return set(self._reverse_entries.keys())

    @staticmethod
    def _pick_by_province(
        candidates: Optional[List[VocabEntry]], province: Optional[str]
    ) -> Optional[VocabEntry]:
        if not candidates:
            return None

        if province:
            for item in candidates:
                if item.province == province:
                    return item

        for item in candidates:
            if item.province == "ทั่วไป (ล้านนา)":
                return item

        return candidates[0]

    def lookup(self, word: str, province: Optional[str] = None) -> Optional[VocabEntry]:
        """ค้นหา คำเมือง -> ภาษากลาง โดยให้ความสำคัญกับจังหวัดที่ระบุก่อน"""
        return self._pick_by_province(self._entries.get(word), province)

    def lookup_reverse(
        self, central_word: str, province: Optional[str] = None
    ) -> Optional[VocabEntry]:
        """ค้นหา ภาษากลาง -> คำเมือง โดยให้ความสำคัญกับจังหวัดที่ระบุก่อน"""
        return self._pick_by_province(self._reverse_entries.get(central_word), province)

    def find_alternatives(
        self,
        tokens: List[str],
        direction: str = "km_to_th",
        limit: int = 12,
    ) -> List[VocabEntry]:
        """
        ค้นหาคำแปลเพิ่มเติมและคำเทียบต่างถิ่นจากฐานข้อมูล
        เช่น พิมพ์ 'ไม่ใช่' จะได้ บ่ใจ้ (ทั่วไป), บ่ไจ้ (เชียงราย), บ่จ้าย (แพร่)
        หรือพิมพ์ 'บ่จ้าย' จะได้คำเทียบในจังหวัดอื่นที่มีความหมายเดียวกันด้วย
        """
        results: List[VocabEntry] = []
        seen: Set[tuple[str, str]] = set()

        def add_entry(e: VocabEntry) -> None:
            key = (e.kam_mueang, e.province)
            if key not in seen and len(results) < limit:
                seen.add(key)
                results.append(e)

        non_space = [t.strip() for t in tokens if t.strip()]
        for tok in non_space:
            if direction == "th_to_km":
                for entry in self._reverse_entries.get(tok, []):
                    add_entry(entry)
            else:
                direct = self._entries.get(tok, [])
                for entry in direct:
                    add_entry(entry)
                    # หาคำเทียบในจังหวัดอื่นที่มีความหมายหลักเดียวกัน
                    for term in _extract_central_terms(entry.central_thai):
                        for sibling in self._reverse_entries.get(term, []):
                            add_entry(sibling)

        return results
