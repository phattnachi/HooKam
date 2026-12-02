"""
บริการเรียบเรียงประโยคคำแปลด้วย Google Gemini API (Hybrid RAG Refinement)
รองรับทั้ง 2 ทิศทาง:
- km_to_th: คำเมืองเหนือ -> ภาษาไทยกลาง
- th_to_km: ภาษาไทยกลาง -> คำเมืองเหนือ (ตามถิ่น/จังหวัดที่เลือก)
"""

from __future__ import annotations

import os
from dataclasses import dataclass
from typing import List, Optional

from dotenv import load_dotenv

from ..nlp.segmenter import TokenBreakdown

load_dotenv()

SYSTEM_INSTRUCTION_KM_TO_TH = (
    "คุณคือผู้เชี่ยวชาญด้านภาษาถิ่นเหนือ (คำเมือง / ภาษาล้านนา) และภาษาไทยกลาง "
    "หน้าที่ของคุณคือเรียบเรียงประโยคคำเมืองเหนือให้เป็นภาษาไทยกลางที่สละสลวย เป็นธรรมชาติ "
    "และตรงตามบริบทและระดับความสุภาพของต้นฉบับ\n"
    "กติกา:\n"
    "1. ยึดความหมายจากข้อมูลพจนานุกรมคำเมืองที่แนบมาเป็นหลัก\n"
    "2. คงอารมณ์ น้ำเสียง และความสุภาพเดิมไว้ (เช่น คำลงท้าย เจ้า/ครับ/เน้อ)\n"
    "3. ตอบกลับเฉพาะประโยคคำแปลภาษาไทยกลางที่สมบูรณ์เท่านั้น ไม่ต้องอธิบายเพิ่มเติมหรือใส่เครื่องหมายคำพูด"
)

SYSTEM_INSTRUCTION_TH_TO_KM = (
    "คุณคือผู้เชี่ยวชาญด้านภาษาถิ่นเหนือ (คำเมือง / ภาษาล้านนา) "
    "หน้าที่ของคุณคือแปลและเรียบเรียงประโยคภาษาไทยกลางให้เป็นภาษาคำเมืองเหนือที่เป็นธรรมชาติ "
    "สอดคล้องกับสำเนียงและคำศัพท์ของจังหวัด/ถิ่นอ้างอิงที่กำหนด\n"
    "กติกา:\n"
    "1. ยึดคำศัพท์คำเมืองจากข้อมูลพจนานุกรมที่แนบมาเป็นหลัก\n"
    "2. ใช้รูปเขียนคำเมืองด้วยอักษรไทยที่คนภาคเหนืออ่านเข้าใจง่ายและเป็นธรรมชาติ (เช่น กิ๋น, เปิ้น, แอ่ว, บ่, เจ้า, เน้อ)\n"
    "3. ตอบกลับเฉพาะประโยคคำเมืองเหนือที่สมบูรณ์เท่านั้น ไม่ต้องอธิบายเพิ่มเติมหรือใส่เครื่องหมายคำพูด"
)


@dataclass
class RefinementResult:
    translated_text: Optional[str]
    used_ai: bool
    model: str
    error: Optional[str] = None


class GeminiRefinementService:
    def __init__(
        self,
        api_key: Optional[str] = None,
        model: Optional[str] = None,
    ) -> None:
        self.api_key = (api_key or os.getenv("GEMINI_API_KEY") or "").strip()
        self.model = (model or os.getenv("GEMINI_MODEL") or "gemini-3.8-flash").strip()
        self._client = None

        if self.api_key and self.api_key != "your_gemini_api_key_here":
            from google import genai

            self._client = genai.Client(api_key=self.api_key)

    @property
    def is_configured(self) -> bool:
        return self._client is not None

    @staticmethod
    def _format_prompt(
        original_text: str,
        breakdown: List[TokenBreakdown],
        province: Optional[str] = None,
        direction: str = "km_to_th",
    ) -> str:
        glossary_lines = []
        for item in breakdown:
            if item.matched:
                if direction == "th_to_km":
                    glossary_lines.append(
                        f"- {item.token} -> {item.kam_mueang} ({item.pronunciation}) "
                        f"[{item.category} | {item.province}]"
                    )
                else:
                    glossary_lines.append(
                        f"- {item.token} ({item.pronunciation}) = {item.central_thai} "
                        f"[{item.category} | {item.province}]"
                    )

        glossary_block = (
            "\n".join(glossary_lines)
            if glossary_lines
            else "- (ไม่พบคำศัพท์เฉพาะในพจนานุกรมท้องถิ่น ให้แปลตามความรู้ภาษาถิ่นเหนือ)"
        )
        province_hint = province or "ทั่วไป (ล้านนา)"

        if direction == "th_to_km":
            return (
                f"ข้อความภาษาไทยกลางต้นฉบับ: {original_text}\n"
                f"ถิ่น/จังหวัดเป้าหมาย: {province_hint}\n"
                f"คำศัพท์คำเมืองที่จับคู่ได้จากพจนานุกรม:\n{glossary_block}\n\n"
                f"จงเรียบเรียงเป็นประโยคคำเมืองเหนือที่เป็นธรรมชาติและตรงถิ่น:"
            )

        return (
            f"ข้อความคำเมืองต้นฉบับ: {original_text}\n"
            f"ถิ่น/จังหวัดอ้างอิง: {province_hint}\n"
            f"ข้อมูลคำศัพท์ที่จับคู่ได้จากพจนานุกรม:\n{glossary_block}\n\n"
            f"จงเรียบเรียงเป็นประโยคภาษาไทยกลางที่ถูกต้องและเป็นธรรมชาติ:"
        )

    def refine(
        self,
        original_text: str,
        breakdown: List[TokenBreakdown],
        province: Optional[str] = None,
        direction: str = "km_to_th",
        api_key_override: Optional[str] = None,
    ) -> RefinementResult:
        override = (api_key_override or "").strip()
        client = self._client
        if override and override != "your_gemini_api_key_here":
            from google import genai

            client = genai.Client(api_key=override)

        if client is None:
            return RefinementResult(
                translated_text=None,
                used_ai=False,
                model=self.model,
                error="ยังไม่ได้ตั้งค่า GEMINI_API_KEY (กดปุ่มเมนู ☰ เพื่อใส่ API Key)",
            )

        system_instruction = (
            SYSTEM_INSTRUCTION_TH_TO_KM
            if direction == "th_to_km"
            else SYSTEM_INSTRUCTION_KM_TO_TH
        )
        prompt = self._format_prompt(
            original_text, breakdown, province=province, direction=direction
        )

        try:
            if hasattr(client, "interactions"):
                interaction = client.interactions.create(
                    model=self.model,
                    system_instruction=system_instruction,
                    input=prompt,
                    store=False,
                )
                text = (interaction.output_text or "").strip()
            else:
                from google.genai import types

                response = client.models.generate_content(
                    model=self.model,
                    contents=prompt,
                    config=types.GenerateContentConfig(
                        system_instruction=system_instruction,
                        temperature=0.2,
                    ),
                )
                text = (response.text or "").strip()

            return RefinementResult(
                translated_text=text,
                used_ai=True,
                model=self.model,
            )
        except Exception as exc:
            return RefinementResult(
                translated_text=None,
                used_ai=False,
                model=self.model,
                error=str(exc),
            )
