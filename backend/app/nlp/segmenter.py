"""
ระบบตัดคำด้วย PyThaiNLP + Custom Dictionary (Trie)
รองรับทั้ง 2 ทิศทาง:
- km_to_th: คำเมืองเหนือ -> ภาษาไทยกลาง
- th_to_km: ภาษาไทยกลาง -> คำเมืองเหนือ
"""

from __future__ import annotations

import re
from dataclasses import asdict, dataclass
from typing import Dict, List, Optional

from pythainlp.corpus.common import thai_words
from pythainlp.tokenize import Tokenizer
from pythainlp.util import dict_trie

from .dictionary import KamMueangDictionary


@dataclass
class TokenBreakdown:
    token: str
    matched: bool
    kam_mueang: Optional[str] = None
    pronunciation: Optional[str] = None
    central_thai: Optional[str] = None
    category: Optional[str] = None
    province: Optional[str] = None

    def to_dict(self) -> Dict[str, Optional[str | bool]]:
        return asdict(self)


class KamMueangSegmenter:
    def __init__(self, dictionary: Optional[KamMueangDictionary] = None) -> None:
        self.dictionary = dictionary or KamMueangDictionary()
        base_thai = set(thai_words())

        # Tokenizer ฝั่ง คำเมือง -> ภาษากลาง
        km_trie = dict_trie(base_thai | self.dictionary.words())
        self._km_tokenizer = Tokenizer(custom_dict=km_trie, engine="newmm")

        # Tokenizer ฝั่ง ภาษากลาง -> คำเมือง
        th_trie = dict_trie(base_thai | self.dictionary.central_words())
        self._th_tokenizer = Tokenizer(custom_dict=th_trie, engine="newmm")

    def segment(self, text: str, direction: str = "km_to_th") -> List[str]:
        """ตัดคำตามทิศทางการแปลที่เลือก"""
        cleaned = text.strip()
        if not cleaned:
            return []
        tokenizer = self._th_tokenizer if direction == "th_to_km" else self._km_tokenizer
        return tokenizer.word_tokenize(cleaned)

    def analyze(
        self,
        text: str,
        province: Optional[str] = None,
        direction: str = "km_to_th",
    ) -> List[TokenBreakdown]:
        """ตัดคำและจับคู่ความหมายรายคำจากฐานข้อมูล (รองรับทั้ง 2 ทิศทาง)"""
        tokens = self.segment(text, direction=direction)
        breakdown: List[TokenBreakdown] = []

        for tok in tokens:
            if not tok.strip():
                breakdown.append(TokenBreakdown(token=tok, matched=False))
                continue

            entry = (
                self.dictionary.lookup_reverse(tok, province=province)
                if direction == "th_to_km"
                else self.dictionary.lookup(tok, province=province)
            )

            if entry:
                breakdown.append(
                    TokenBreakdown(
                        token=tok,
                        matched=True,
                        kam_mueang=entry.kam_mueang,
                        pronunciation=entry.pronunciation,
                        central_thai=entry.central_thai,
                        category=entry.category,
                        province=entry.province,
                    )
                )
            else:
                breakdown.append(TokenBreakdown(token=tok, matched=False))

        return breakdown

    @staticmethod
    def build_baseline_translation(
        breakdown: List[TokenBreakdown], direction: str = "km_to_th"
    ) -> str:
        """สร้างคำแปลเบื้องต้นแบบแทนคำตรงตัว (Dictionary-only Baseline)"""
        parts: List[str] = []
        for item in breakdown:
            if direction == "th_to_km":
                if item.matched and item.kam_mueang:
                    parts.append(item.kam_mueang)
                else:
                    parts.append(item.token)
            else:
                if item.matched and item.central_thai:
                    primary = item.central_thai.split("/")[0]
                    clean = re.sub(r"\s*\([^)]*\)", "", primary).strip()
                    parts.append(clean)
                else:
                    parts.append(item.token)
        return "".join(parts)

    @staticmethod
    def dictionary_coverage(breakdown: List[TokenBreakdown]) -> float:
        """คำนวณร้อยละของคำที่พบในพจนานุกรม (ไม่นับช่องว่าง)"""
        non_space = [b for b in breakdown if b.token.strip()]
        if not non_space:
            return 0.0
        matched = sum(1 for b in non_space if b.matched)
        return round((matched / len(non_space)) * 100.0, 1)
